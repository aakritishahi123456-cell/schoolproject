// src/services/messageParser.ts

export interface ParsedDailyUpdate {
  type: 'DAILY_UPDATE';
  className: string;
  subjectName: string;
  topicCovered: string;
  homeworkDescription: string;
  understanding: 'Good' | 'Average' | 'Weak';
}

export interface ParsedAttendance {
  type: 'ATTENDANCE';
  attendanceRecords: string[]; // e.g., ['P', 'P', 'A', 'P', 'P']
}

export interface ParsedAnnouncement {
  type: 'ANNOUNCEMENT';
  title?: string;
  content: string;
}

export type ParsedMessage = ParsedDailyUpdate | ParsedAttendance | ParsedAnnouncement | { type: 'UNKNOWN' };

export function parseIncomingMessage(messageBody: string): ParsedMessage {
  // Regex for Daily Update
  const dailyUpdateRegex = /Class:\s*(?<className>[^\n]+)\nSubject:\s*(?<subjectName>[^\n]+)\nTopic:\s*(?<topicCovered>[^\n]+)\nHomework:\s*(?<homeworkDescription>[^\n]+)\nUnderstanding:\s*(?<understanding>Good|Average|Weak)/i;
  const dailyUpdateMatch = messageBody.match(dailyUpdateRegex);

  if (dailyUpdateMatch?.groups) {
    const { className, subjectName, topicCovered, homeworkDescription, understanding } = dailyUpdateMatch.groups;
    if (className && subjectName && topicCovered && homeworkDescription && understanding) {
      return {
        type: 'DAILY_UPDATE',
        className: className.trim(),
        subjectName: subjectName.trim(),
        topicCovered: topicCovered.trim(),
        homeworkDescription: homeworkDescription.trim(),
        understanding: understanding.trim() as 'Good' | 'Average' | 'Weak',
      };
    }
  }

  // Regex for Attendance
  const attendanceRegex = /Attendance:\s*(?<records>[P,A,\s]+)/i;
  const attendanceMatch = messageBody.match(attendanceRegex);

  if (attendanceMatch?.groups?.records) {
    const records = attendanceMatch.groups.records.split(',').map(s => s.trim().toUpperCase());
    if (records.every(r => ['P', 'A'].includes(r))) {
      return {
        type: 'ATTENDANCE',
        attendanceRecords: records,
      };
    }
  }

  // Regex for Announcement (with optional title)
  const announcementWithTitleRegex = /Announcement:\s*(?<title>[^\n]+)\nMessage:\s*(?<content>[\s\S]+)/i;
  const announcementWithTitleMatch = messageBody.match(announcementWithTitleRegex);

  if (announcementWithTitleMatch?.groups) {
    const { title, content } = announcementWithTitleMatch.groups;
    if (title && content) {
      return {
        type: 'ANNOUNCEMENT',
        title: title.trim(),
        content: content.trim(),
      };
    }
  }

  // Regex for Announcement (without title)
  const announcementRegex = /Announcement:\s*(?<content>[\s\S]+)/i;
  const announcementMatch = messageBody.match(announcementRegex);

  if (announcementMatch?.groups?.content) {
    return {
      type: 'ANNOUNCEMENT',
      content: announcementMatch.groups.content.trim(),
    };
  }

  return { type: 'UNKNOWN' };
}
