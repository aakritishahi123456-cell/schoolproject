import dotenv from 'dotenv';
import express from 'express';
import cron from 'node-cron';
import { parseIncomingMessage } from './services/messageParser.js';
import type { ParsedDailyUpdate, ParsedAttendance, ParsedAnnouncement } from './services/messageParser.js';
import prisma from './utils/db.js';
import { validateTeacher, validateClass, validateAdmin } from './services/validationService.js';
import { saveDailyUpdate, saveAttendance, saveAnnouncement } from './services/dataStorageService.js';
import { sendDailyUpdateToParent, sendWhatsAppMessage, sendAnnouncementToRecipient, generateAndSendMonthlySummaries } from './services/whatsappService.js';
import { getTranslation } from './utils/translations.js';
import type { Language } from './utils/translations.js';
import adminRoutes from './routes/admin.js';

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());

// Admin API routes
app.use('/api/admin', adminRoutes);

app.get('/', (req, res) => {
  res.send('School Communication System Backend is running!');
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Monthly summary cron job - runs on the 1st of every month at 9 AM
cron.schedule('0 9 1 * *', async () => {
  console.log('Running monthly summary generation...');
  await generateAndSendMonthlySummaries();
}, {
  timezone: "Asia/Kathmandu"
});

// Webhook verification endpoint
app.get('/webhook', (req, res) => {
  const verifyToken = process.env.VERIFY_TOKEN;
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode && token) {
    if (mode === 'subscribe' && token === verifyToken) {
      console.log('Webhook verified!');
      res.status(200).send(challenge);
    } else {
      res.sendStatus(403);
    }
  } else {
    res.sendStatus(400);
  }
});

// Webhook to receive messages
app.post('/webhook', async (req, res) => {
  const body = req.body;

  console.log('Incoming webhook body:', JSON.stringify(body, null, 2));

  // Check if this is a WhatsApp message event
  if (body.object === 'whatsapp_business_account') {
    if (body.entry && body.entry[0] && body.entry[0].changes && body.entry[0].changes[0] && body.entry[0].changes[0].value && body.entry[0].changes[0].value.messages && body.entry[0].changes[0].value.messages[0]) {
      const message = body.entry[0].changes[0].value.messages[0];
      const businessPhoneNumberId = body.entry[0].changes[0].value.metadata.phone_number_id;
      const senderNumber = message.from;
      const messageBody = message.text ? message.text.body : '';

      console.log(`Received message from ${senderNumber}: ${messageBody}`);

      const parsedMessage = parseIncomingMessage(messageBody);
      console.log('Parsed Message:', parsedMessage);

      // First check if this is an admin sending an announcement
      const adminValidation = await validateAdmin(senderNumber);
      if (adminValidation.isValid && parsedMessage.type === 'ANNOUNCEMENT') {
        const announcement = parsedMessage as ParsedAnnouncement;
        const admin = adminValidation.admin!;
        
        console.log('Processing announcement from admin:', admin.firstName);
        await saveAnnouncement(admin, announcement, messageBody);
        
        // Get all parents in the school
        const parentsInSchool = await prisma.parent.findMany({
          include: {
            students: {
              include: {
                class: true
              }
            }
          }
        });

        const uniqueParents = parentsInSchool.filter(parent => 
          parent.students.some((student: any) => student.class?.schoolId === admin.schoolId)
        );

        for (const parent of uniqueParents) {
          await sendAnnouncementToRecipient(
            parent.whatsappNumber,
            parent.prefferedLanguage as Language,
            admin.school.name,
            announcement.title || null,
            announcement.content
          );
        }

        await sendWhatsAppMessage(senderNumber, getTranslation('en', 'success.announcementSent'));
        return res.sendStatus(200);
      }

      // Validate teacher for daily updates and attendance
      const teacherValidation = await validateTeacher(senderNumber);
      if (!teacherValidation.isValid) {
        console.error('Teacher validation failed:', teacherValidation.error);
        await sendWhatsAppMessage(senderNumber, getTranslation('en', 'errors.teacherNotFound'));
        return res.sendStatus(200);
      }
      const teacher = teacherValidation.teacher!;

      if (parsedMessage.type === 'DAILY_UPDATE') {
        const dailyUpdate = parsedMessage as ParsedDailyUpdate;
        const classValidation = await validateClass(teacher.id, dailyUpdate.className, teacher.schoolId);
        if (!classValidation.isValid) {
          console.error('Class validation failed:', classValidation.error);
          await sendWhatsAppMessage(senderNumber, getTranslation('en', 'errors.classNotFound', { className: dailyUpdate.className }));
          return res.sendStatus(200);
        }
        const classEntry = classValidation.class!;
        console.log('Validated daily update for Class:', classEntry.name, 'by Teacher:', teacher.firstName);

        await saveDailyUpdate(teacher, classEntry, dailyUpdate, messageBody);
        
        // Retrieve parents of students in this class
        const studentsWithParents = await prisma.student.findMany({
          where: { classId: classEntry.id },
          include: { parent: true },
        });

        for (const student of studentsWithParents) {
          if (student.parentId && student.parent) {
            // Send message to parent
            await sendDailyUpdateToParent(
              student.parent.whatsappNumber,
              student.parent.prefferedLanguage as Language,
              classEntry.name,
              dailyUpdate
            );
          }
        }
        await sendWhatsAppMessage(senderNumber, getTranslation('en', 'success.dailyUpdateSaved', { className: classEntry.name }));

      } else if (parsedMessage.type === 'ATTENDANCE') {
        const attendance = parsedMessage as ParsedAttendance;
        const teacherClasses = await prisma.class.findMany({
          where: { teacherId: teacher.id },
          take: 1,
        });

        if (teacherClasses.length === 0) {
          console.error('Teacher has no classes assigned for attendance.');
          await sendWhatsAppMessage(senderNumber, getTranslation('en', 'errors.classNotFound', { className: 'your class' })); // Generic message for now
          return res.sendStatus(200);
        }
        const classEntry = teacherClasses[0];
        if (!classEntry) {
          console.error('Class entry is undefined.');
          return res.sendStatus(200);
        }
        console.log('Validated attendance for Class:', classEntry.name, 'by Teacher:', teacher.firstName);

        // Before saving attendance, check if attendance record count matches student count
        const studentCount = await prisma.student.count({ where: { classId: classEntry.id } });
        if (studentCount !== attendance.attendanceRecords.length) {
          console.error('Attendance record count mismatch.');
          await sendWhatsAppMessage(senderNumber, getTranslation('en', 'errors.attendanceMismatch'));
          return res.sendStatus(200);
        }

        await saveAttendance(teacher, classEntry, attendance, messageBody);
        await sendWhatsAppMessage(senderNumber, getTranslation('en', 'success.attendanceSaved', { className: classEntry.name }));
        // TODO: Send monthly summary
      } else {
        console.warn('Unknown message type received:', messageBody);
        await sendWhatsAppMessage(senderNumber, getTranslation('en', 'errors.unknownMessage'));
      }
    }
  }

  res.sendStatus(200);
});

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});

// Ensure Prisma client disconnects when the app closes
process.on('beforeExit', async () => {
  await prisma.$disconnect();
});
