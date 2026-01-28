// src/services/whatsappService.ts
import axios from 'axios';
import dotenv from 'dotenv';
import { getTranslation } from '../utils/translations.js';
import type { Language } from '../utils/translations.js';
import type { ParsedDailyUpdate } from './messageParser.js';
import prisma from '../utils/db.js';

dotenv.config();

const WA_ACCESS_TOKEN = process.env.WA_ACCESS_TOKEN;
const WA_PHONE_NUMBER_ID = process.env.WA_PHONE_NUMBER_ID;

const API_VERSION = 'v19.0'; // Or the latest API version you want to use
const WA_API_URL = `https://graph.facebook.com/${API_VERSION}/${WA_PHONE_NUMBER_ID}/messages`;

export async function sendWhatsAppMessage(recipientNumber: string, messageBody: string): Promise<boolean> {
  if (!WA_ACCESS_TOKEN || !WA_PHONE_NUMBER_ID) {
    console.error('WhatsApp API credentials are not set.');
    return false;
  }

  try {
    const response = await axios.post(
      WA_API_URL,
      {
        messaging_product: 'whatsapp',
        to: recipientNumber,
        type: 'text',
        text: {
          body: messageBody,
        },
      },
      {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${WA_ACCESS_TOKEN}`,
        },
      }
    );

    console.log('WhatsApp message sent successfully:', response.data);
    return true;
  } catch (error: any) {
    console.error('Error sending WhatsApp message:', error.response?.data || error.message);
    return false;
  }
}

export async function sendDailyUpdateToParent(
  parentNumber: string,
  language: Language,
  className: string,
  dailyUpdate: ParsedDailyUpdate
): Promise<boolean> {
  const message = getTranslation(language, 'dailyUpdate.header', { className }) + '\n\n' +
                  getTranslation(language, 'dailyUpdate.subject', { subjectName: dailyUpdate.subjectName }) + '\n' +
                  getTranslation(language, 'dailyUpdate.topic', { topicCovered: dailyUpdate.topicCovered }) + '\n' +
                  getTranslation(language, 'dailyUpdate.homework', { homeworkDescription: dailyUpdate.homeworkDescription }) + '\n' +
                  getTranslation(language, 'dailyUpdate.understanding', { understanding: dailyUpdate.understanding }) + '\n\n' +
                  getTranslation(language, 'dailyUpdate.footer');
  
  return sendWhatsAppMessage(parentNumber, message);
}

export async function sendAnnouncementToRecipient(
  recipientNumber: string,
  language: Language,
  schoolName: string,
  title: string | null,
  content: string
): Promise<boolean> {
  let message = getTranslation(language, 'announcement.header', { schoolName }) + '\n\n';
  if (title) {
    message += getTranslation(language, 'announcement.title', { title }) + '\n\n';
  }
  message += getTranslation(language, 'announcement.message', { content }) + '\n\n' +
             getTranslation(language, 'announcement.footer');
  
  return sendWhatsAppMessage(recipientNumber, message);
}

export async function sendMonthlySummaryToParent(
  parentNumber: string,
  language: Language,
  studentName: string,
  className: string,
  schoolName: string,
  attendancePercentage: number,
  topicsCovered: string[], // Array of topics
  teacherNote: string
): Promise<boolean> {
  const topicsString = topicsCovered.join(', ');
  const message = getTranslation(language, 'monthlySummary.header', { studentName, className }) + '\n\n' +
                  getTranslation(language, 'monthlySummary.percentage', { percentage: attendancePercentage.toString() }) + '\n' +
                  getTranslation(language, 'monthlySummary.topicsCovered', { topics: topicsString }) + '\n' +
                  getTranslation(language, 'monthlySummary.teacherNote', { note: teacherNote }) + '\n\n' +
                  getTranslation(language, 'monthlySummary.footer', { schoolName });

  return sendWhatsAppMessage(parentNumber, message);
}

export async function generateAndSendMonthlySummaries(): Promise<void> {
  console.log('Starting monthly summary generation...');
  
  try {
    // Get all students with their parents and classes
    const students = await prisma.student.findMany({
      include: {
        parent: true,
        class: {
          include: {
            school: true,
            teacher: true
          }
        }
      }
    });

    for (const student of students) {
      if (!student.parent || !student.class) continue;

      // Calculate attendance percentage for the last month
      const lastMonth = new Date();
      lastMonth.setMonth(lastMonth.getMonth() - 1);
      lastMonth.setDate(1);
      lastMonth.setHours(0, 0, 0, 0);
      
      const thisMonth = new Date();
      thisMonth.setDate(1);
      thisMonth.setHours(0, 0, 0, 0);

      const attendanceRecords = await prisma.attendanceRecord.findMany({
        where: {
          studentId: student.id,
          attendance: {
            date: {
              gte: lastMonth,
              lt: thisMonth
            }
          }
        }
      });

      const totalDays = attendanceRecords.length;
      const presentDays = attendanceRecords.filter(record => record.status === 'P').length;
      const attendancePercentage = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

      // Get topics covered in the last month
      const dailyUpdates = await prisma.message.findMany({
        where: {
          type: 'daily_update',
          classId: student.classId,
          createdAt: {
            gte: lastMonth,
            lt: thisMonth
          }
        }
      });

      const topicsCovered = dailyUpdates
        .map(update => {
          const parsed = update.parsedContent as any;
          return parsed?.topicCovered;
        })
        .filter(topic => topic)
        .slice(0, 10); // Limit to 10 topics

      // Generate teacher note based on understanding
      const understandingCounts = dailyUpdates.reduce((acc, update) => {
        const parsed = update.parsedContent as any;
        const understanding = parsed?.understanding;
        if (understanding) {
          acc[understanding] = (acc[understanding] || 0) + 1;
        }
        return acc;
      }, {} as Record<string, number>);

      let teacherNote = 'Good progress this month.';
      if ((understandingCounts['Weak'] || 0) > (understandingCounts['Good'] || 0)) {
        teacherNote = 'Needs more attention and practice.';
      } else if ((understandingCounts['Average'] || 0) > (understandingCounts['Good'] || 0)) {
        teacherNote = 'Making steady progress, keep it up!';
      }

      // Send monthly summary
      await sendMonthlySummaryToParent(
        student.parent.whatsappNumber,
        student.parent.prefferedLanguage as Language,
        `${student.firstName} ${student.lastName}`,
        student.class.name,
        student.class.school.name,
        attendancePercentage,
        topicsCovered,
        teacherNote
      );

      console.log(`Monthly summary sent to parent of ${student.firstName} ${student.lastName}`);
    }

    console.log('Monthly summary generation completed.');
  } catch (error) {
    console.error('Error generating monthly summaries:', error);
  }
}
