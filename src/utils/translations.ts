// src/utils/translations.ts

export const translations = {
  en: {
    dailyUpdate: {
      header: "📚 Daily Update for {{className}}",
      subject: "Subject: {{subjectName}}",
      topic: "Topic Covered: {{topicCovered}}",
      homework: "📝 Homework: {{homeworkDescription}}",
      understanding: "Understanding Level: {{understanding}}",
      footer: "Have a great day! 🌟",
    },
    monthlySummary: {
      header: "📊 Monthly Summary for {{studentName}} - {{className}}",
      percentage: "📅 Attendance: {{percentage}}%",
      topicsCovered: "📖 Topics Covered: {{topics}}",
      teacherNote: "👩‍🏫 Teacher's Note: {{note}}",
      footer: "Keep up the good work! 🎓\n\nBest regards,\n{{schoolName}}",
    },
    announcement: {
      header: "📢 Announcement from {{schoolName}}",
      title: "📌 {{title}}",
      message: "{{content}}",
      footer: "For more details, contact the school office. 📞",
    },
    errors: {
      teacherNotFound: "❌ Error: Teacher not registered or WhatsApp number incorrect. Please contact school admin.",
      classNotFound: "❌ Error: Class '{{className}}' not found or you are not assigned to it. Please check your input or contact school admin.",
      unknownMessage: "❌ Error: Unknown message format. Please use the specified formats:\n\n📚 Daily Update:\nClass: [Name]\nSubject: [Subject]\nTopic: [Topic]\nHomework: [Homework]\nUnderstanding: Good/Average/Weak\n\n📅 Attendance:\nAttendance: P,P,A,P,P\n\n📢 Announcement (Admin only):\nAnnouncement: [Title]\nMessage: [Content]",
      attendanceMismatch: "❌ Error: Attendance record count does not match student count in class. Please ensure you mark P/A for all students.",
      duplicateAttendance: "⚠️ Warning: Attendance for today has already been recorded for this class.",
    },
    success: {
      dailyUpdateSaved: "✅ Daily update for {{className}} saved successfully. Messages will be sent to parents shortly.",
      attendanceSaved: "✅ Attendance for {{className}} saved successfully.",
      announcementSent: "✅ Announcement sent successfully to all parents in the school.",
    },
  },
  ne: {
    dailyUpdate: {
      header: "📚 {{className}} को लागि दैनिक अपडेट",
      subject: "विषय: {{subjectName}}",
      topic: "पढाइएको विषय: {{topicCovered}}",
      homework: "📝 गृहकार्य: {{homeworkDescription}}",
      understanding: "बुझाइको स्तर: {{understanding}}",
      footer: "तपाईंको दिन शुभ रहोस्! 🌟",
    },
    monthlySummary: {
      header: "📊 {{studentName}} - {{className}} को मासिक सारांश",
      percentage: "📅 उपस्थिति: {{percentage}}%",
      topicsCovered: "📖 पढाइएका विषयहरू: {{topics}}",
      teacherNote: "👩‍🏫 शिक्षकको टिप्पणी: {{note}}",
      footer: "राम्रो काम जारी राख्नुहोस्! 🎓\n\nशुभकामना सहित,\n{{schoolName}}",
    },
    announcement: {
      header: "📢 {{schoolName}} बाट सूचना",
      title: "📌 {{title}}",
      message: "{{content}}",
      footer: "थप जानकारीका लागि विद्यालय कार्यालयमा सम्पर्क गर्नुहोस्। 📞",
    },
    errors: {
      teacherNotFound: "❌ त्रुटि: शिक्षक दर्ता भएको छैन वा व्हाट्सएप नम्बर गलत छ। कृपया विद्यालय प्रशासनसँग सम्पर्क गर्नुहोस्।",
      classNotFound: "❌ त्रुटि: कक्षा '{{className}}' फेला परेन वा तपाईंलाई यो कक्षामा तोकिएको छैन। कृपया आफ्नो इनपुट जाँच गर्नुहोस् वा विद्यालय प्रशासनसँग सम्पर्क गर्नुहोस्।",
      unknownMessage: "❌ त्रुटि: अज्ञात सन्देश ढाँचा। कृपया तोकिएको ढाँचा प्रयोग गर्नुहोस्:\n\n📚 दैनिक अपडेट:\nClass: [नाम]\nSubject: [विषय]\nTopic: [विषय]\nHomework: [गृहकार्य]\nUnderstanding: Good/Average/Weak\n\n📅 उपस्थिति:\nAttendance: P,P,A,P,P\n\n📢 सूचना (प्रशासक मात्र):\nAnnouncement: [शीर्षक]\nMessage: [सामग्री]",
      attendanceMismatch: "❌ त्रुटि: उपस्थितिको रेकर्ड संख्या र कक्षामा विद्यार्थीहरूको संख्या मिलेन। कृपया सबै विद्यार्थीहरूको लागि P/A चिन्ह लगाउनुहोस्।",
      duplicateAttendance: "⚠️ चेतावनी: आजको लागि यो कक्षाको उपस्थिति पहिले नै रेकर्ड गरिएको छ।",
    },
    success: {
      dailyUpdateSaved: "✅ {{className}} को लागि दैनिक अपडेट सफलतापूर्वक सुरक्षित गरियो। सन्देशहरू चाँडै अभिभावकहरूलाई पठाइनेछ।",
      attendanceSaved: "✅ {{className}} को उपस्थिति सफलतापूर्वक सुरक्षित गरियो।",
      announcementSent: "✅ सूचना सफलतापूर्वक विद्यालयका सबै अभिभावकहरूलाई पठाइयो।",
    },
  },
};

export type Language = 'en' | 'ne';

export function getTranslation(lang: Language, key: string, replacements: { [key: string]: string } = {}): string {
  let text = key.split('.').reduce((o, i) => o[i], translations[lang] as any);
  
  if (!text) {
    console.warn(`Translation not found for key: ${key} in language: ${lang}`);
    return key;
  }
  
  for (const [placeholder, value] of Object.entries(replacements)) {
    text = text.replace(new RegExp(`{{${placeholder}}}`, 'g'), value);
  }
  return text;
}
