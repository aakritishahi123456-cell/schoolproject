// src/routes/admin.ts
import express from 'express';
import prisma from '../utils/db.js';
import { sendAnnouncementToRecipient } from '../services/whatsappService.js';
import type { Language } from '../utils/translations.js';

const router = express.Router();

// Get school statistics
router.get('/stats/:schoolId', async (req, res) => {
  try {
    const { schoolId } = req.params;

    const stats = await Promise.all([
      prisma.teacher.count({ where: { schoolId } }),
      prisma.class.count({ where: { schoolId } }),
      prisma.student.count({ 
        where: { 
          class: { schoolId } 
        } 
      }),
      prisma.parent.count({
        where: {
          students: {
            some: {
              class: { schoolId }
            }
          }
        }
      }),
      prisma.message.count({
        where: {
          OR: [
            { teacher: { schoolId } },
            { class: { schoolId } }
          ],
          createdAt: {
            gte: new Date(new Date().setDate(new Date().getDate() - 30))
          }
        }
      })
    ]);

    res.json({
      teachers: stats[0],
      classes: stats[1],
      students: stats[2],
      parents: stats[3],
      messagesLast30Days: stats[4]
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

// Get recent messages
router.get('/messages/:schoolId', async (req, res) => {
  try {
    const { schoolId } = req.params;
    const { limit = 50, offset = 0 } = req.query;

    const messages = await prisma.message.findMany({
      where: {
        OR: [
          { teacher: { schoolId } },
          { class: { schoolId } }
        ]
      },
      include: {
        teacher: {
          select: {
            firstName: true,
            lastName: true
          }
        },
        class: {
          select: {
            name: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      },
      take: Number(limit),
      skip: Number(offset)
    });

    res.json(messages);
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

// Get attendance summary
router.get('/attendance/:schoolId', async (req, res) => {
  try {
    const { schoolId } = req.params;
    const { startDate, endDate } = req.query;

    const whereClause: any = {
      class: { schoolId }
    };

    if (startDate && endDate) {
      whereClause.date = {
        gte: new Date(startDate as string),
        lte: new Date(endDate as string)
      };
    }

    const attendanceData = await prisma.attendance.findMany({
      where: whereClause,
      include: {
        class: {
          select: {
            name: true
          }
        },
        records: {
          include: {
            student: {
              select: {
                firstName: true,
                lastName: true,
                rollNumber: true
              }
            }
          }
        }
      },
      orderBy: {
        date: 'desc'
      }
    });

    // Calculate attendance percentages by class
    const classAttendance = attendanceData.reduce((acc, attendance) => {
      const className = attendance.class.name;
      if (!acc[className]) {
        acc[className] = {
          totalDays: 0,
          totalPresent: 0,
          students: {}
        };
      }

      acc[className].totalDays++;
      
      attendance.records.forEach(record => {
        const studentName = `${record.student.firstName} ${record.student.lastName}`;
        if (!acc[className].students[studentName]) {
          acc[className].students[studentName] = {
            present: 0,
            total: 0,
            rollNumber: record.student.rollNumber
          };
        }
        
        acc[className].students[studentName].total++;
        if (record.status === 'P') {
          acc[className].students[studentName].present++;
          acc[className].totalPresent++;
        }
      });

      return acc;
    }, {} as any);

    // Calculate percentages
    Object.keys(classAttendance).forEach(className => {
      const classData = classAttendance[className];
      Object.keys(classData.students).forEach(studentName => {
        const studentData = classData.students[studentName];
        studentData.percentage = studentData.total > 0 
          ? Math.round((studentData.present / studentData.total) * 100)
          : 0;
      });
    });

    res.json(classAttendance);
  } catch (error) {
    console.error('Error fetching attendance:', error);
    res.status(500).json({ error: 'Failed to fetch attendance data' });
  }
});

// Send announcement (alternative to WhatsApp)
router.post('/announcement/:schoolId', async (req, res) => {
  try {
    const { schoolId } = req.params;
    const { title, content, adminId } = req.body;

    if (!content) {
      return res.status(400).json({ error: 'Content is required' });
    }

    // Save announcement
    const announcement = await prisma.announcement.create({
      data: {
        schoolId,
        adminId: adminId || null,
        title: title || null,
        content,
        sentToNumbers: []
      }
    });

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
      parent.students.some((student: any) => student.class?.schoolId === schoolId)
    );

    // Get school name
    const school = await prisma.school.findUnique({
      where: { id: schoolId },
      select: { name: true }
    });

    if (!school) {
      return res.status(404).json({ error: 'School not found' });
    }

    // Send to all parents
    const sentNumbers: string[] = [];
    for (const parent of uniqueParents) {
      const success = await sendAnnouncementToRecipient(
        parent.whatsappNumber,
        parent.prefferedLanguage as Language,
        school.name,
        title,
        content
      );
      
      if (success) {
        sentNumbers.push(parent.whatsappNumber);
      }
    }

    // Update announcement with sent numbers
    await prisma.announcement.update({
      where: { id: announcement.id },
      data: { sentToNumbers: sentNumbers }
    });

    res.json({
      success: true,
      announcementId: announcement.id,
      sentTo: sentNumbers.length,
      totalParents: uniqueParents.length
    });

  } catch (error) {
    console.error('Error sending announcement:', error);
    res.status(500).json({ error: 'Failed to send announcement' });
  }
});

// Get teachers for a school
router.get('/teachers/:schoolId', async (req, res) => {
  try {
    const { schoolId } = req.params;

    const teachers = await prisma.teacher.findMany({
      where: { schoolId },
      include: {
        classes: {
          select: {
            id: true,
            name: true
          }
        }
      },
      orderBy: {
        firstName: 'asc'
      }
    });

    res.json(teachers);
  } catch (error) {
    console.error('Error fetching teachers:', error);
    res.status(500).json({ error: 'Failed to fetch teachers' });
  }
});

// Get classes for a school
router.get('/classes/:schoolId', async (req, res) => {
  try {
    const { schoolId } = req.params;

    const classes = await prisma.class.findMany({
      where: { schoolId },
      include: {
        teacher: {
          select: {
            firstName: true,
            lastName: true
          }
        },
        students: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            rollNumber: true
          },
          orderBy: {
            rollNumber: 'asc'
          }
        }
      },
      orderBy: {
        name: 'asc'
      }
    });

    res.json(classes);
  } catch (error) {
    console.error('Error fetching classes:', error);
    res.status(500).json({ error: 'Failed to fetch classes' });
  }
});

export default router;