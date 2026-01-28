// src/services/dataStorageService.ts
import prisma from '../utils/db.js';
import type { ParsedDailyUpdate, ParsedAttendance, ParsedAnnouncement } from './messageParser.js';
import type { Teacher, Class, SchoolAdmin } from '@prisma/client';

export async function saveDailyUpdate(
  teacher: { id: string; firstName: string; lastName: string; schoolId: string; whatsappNumber: string; },
  classEntry: { id: string; name: string; schoolId: string; teacherId: string; },
  dailyUpdate: ParsedDailyUpdate,
  originalMessageBody: string
): Promise<void> {
  await prisma.message.create({
    data: {
      type: 'daily_update',
      content: originalMessageBody,
      parsedContent: dailyUpdate as any, // Store as JSON
      teacherId: teacher.id,
      classId: classEntry.id,
      // student and parent IDs will be populated when sending to specific parents/students
    },
  });
  console.log(`Daily update saved for class ${classEntry.name} by teacher ${teacher.firstName}`);
}

export async function saveAttendance(
  teacher: { id: string; firstName: string; lastName: string; schoolId: string; whatsappNumber: string; },
  classEntry: { id: string; name: string; schoolId: string; teacherId: string; },
  attendanceData: ParsedAttendance,
  originalMessageBody: string
): Promise<void> {
  // Find all students in the class
  const studentsInClass = await prisma.student.findMany({
    where: { classId: classEntry.id },
    orderBy: { rollNumber: 'asc' }, // Assume attendance records match roll number order
  });

  if (studentsInClass.length !== attendanceData.attendanceRecords.length) {
    console.warn(
      `Attendance record count (${attendanceData.attendanceRecords.length}) does not match student count in class (${studentsInClass.length}). Skipping save.`
    );
    // TODO: Send error message to teacher about mismatch
    return;
  }

  // Check if attendance for today already exists
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const existingAttendance = await prisma.attendance.findFirst({
    where: {
      classId: classEntry.id,
      date: {
        gte: today,
        lt: new Date(today.getTime() + 24 * 60 * 60 * 1000)
      }
    }
  });

  if (existingAttendance) {
    console.warn(`Attendance for class ${classEntry.name} already exists for today. Skipping save.`);
    return;
  }

  // Create an attendance entry for the day and class
  const attendanceEntry = await prisma.attendance.create({
    data: {
      teacherId: teacher.id,
      classId: classEntry.id,
      date: new Date(), // Current date
    },
  });

  // Create individual attendance records for each student
  const attendanceRecordsToCreate = studentsInClass.map((student, index) => ({
    attendanceId: attendanceEntry.id,
    studentId: student.id,
    status: attendanceData.attendanceRecords[index] || 'A', // Default to absent if undefined
  }));

  await prisma.attendanceRecord.createMany({
    data: attendanceRecordsToCreate,
  });

  console.log(`Attendance saved for class ${classEntry.name} by teacher ${teacher.firstName}`);
}

export async function saveAnnouncement(
  admin: { id: string; firstName: string; lastName: string; schoolId: string; whatsappNumber: string; school: { id: string; name: string; }; },
  announcement: ParsedAnnouncement,
  originalMessageBody: string
): Promise<void> {
  await prisma.announcement.create({
    data: {
      schoolId: admin.schoolId,
      adminId: admin.id,
      title: announcement.title || null,
      content: announcement.content,
      sentToNumbers: [], // Will be populated when messages are sent
    },
  });
  console.log(`Announcement saved by admin ${admin.firstName} for school ${admin.schoolId}`);
}
