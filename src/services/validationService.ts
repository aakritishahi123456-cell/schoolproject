// src/services/validationService.ts
import prisma from '../utils/db.js';
import type { ParsedDailyUpdate } from './messageParser.js';

export interface TeacherValidationResult {
  isValid: boolean;
  teacher?: {
    id: string;
    firstName: string;
    lastName: string;
    schoolId: string;
    whatsappNumber: string;
  };
  error?: string;
}

export interface ClassValidationResult {
  isValid: boolean;
  class?: {
    id: string;
    name: string;
    schoolId: string;
    teacherId: string;
  };
  error?: string;
}

export interface AdminValidationResult {
  isValid: boolean;
  admin?: {
    id: string;
    firstName: string;
    lastName: string;
    schoolId: string;
    whatsappNumber: string;
    school: {
      id: string;
      name: string;
    };
  };
  error?: string;
}

export async function validateTeacher(whatsappNumber: string): Promise<TeacherValidationResult> {
  const teacher = await prisma.teacher.findUnique({
    where: { whatsappNumber },
  });

  if (!teacher) {
    return { isValid: false, error: 'Teacher not registered or WhatsApp number incorrect.' };
  }

  return { isValid: true, teacher: teacher };
}

export async function validateAdmin(whatsappNumber: string): Promise<AdminValidationResult> {
  const admin = await prisma.schoolAdmin.findUnique({
    where: { whatsappNumber },
    include: {
      school: {
        select: {
          id: true,
          name: true,
        }
      }
    }
  });

  if (!admin) {
    return { isValid: false, error: 'Admin not registered or WhatsApp number incorrect.' };
  }

  return { isValid: true, admin: admin };
}

export async function validateClass(
  teacherId: string,
  className: string,
  schoolId: string
): Promise<ClassValidationResult> {
  const classEntry = await prisma.class.findFirst({
    where: {
      name: className,
      schoolId: schoolId,
      teacherId: teacherId, // Ensure the teacher is assigned to this class
    },
  });

  if (!classEntry) {
    return { isValid: false, error: `Class "${className}" not found or teacher not assigned to it.` };
  }

  return { isValid: true, class: classEntry };
}

// For now, subject validation will be implicit, as we don't have a separate Subject model.
// The subjectName will be stored as-is in the message content.
// In a future iteration, we might add a Subject model and link it to classes.
