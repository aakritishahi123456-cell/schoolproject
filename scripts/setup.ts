// scripts/setup.ts
import prisma from '../src/utils/db.js';
import type { Language } from '../src/utils/translations.js';

interface SchoolData {
  name: string;
  address: string;
  contactEmail: string;
  contactPhone: string;
}

interface AdminData {
  firstName: string;
  lastName: string;
  whatsappNumber: string;
}

interface TeacherData {
  firstName: string;
  lastName: string;
  whatsappNumber: string;
}

interface ClassData {
  name: string;
  teacherIndex: number; // Index in teachers array
}

interface StudentData {
  firstName: string;
  lastName: string;
  rollNumber: string;
  classIndex: number; // Index in classes array
  parentIndex: number; // Index in parents array
}

interface ParentData {
  firstName: string;
  lastName: string;
  whatsappNumber: string;
  preferredLanguage: Language;
}

// Sample data for Kathmandu Public School pilot
const sampleSchool: SchoolData = {
  name: "Kathmandu Public School",
  address: "Kathmandu, Nepal",
  contactEmail: "info@kathmandupublicschool.edu.np",
  contactPhone: "+9771234567890"
};

const sampleAdmin: AdminData = {
  firstName: "Rajesh",
  lastName: "Sharma",
  whatsappNumber: "+9779800000001"
};

const sampleTeachers: TeacherData[] = [
  { firstName: "Ram", lastName: "Sharma", whatsappNumber: "+9779812345678" },
  { firstName: "Sita", lastName: "Devi", whatsappNumber: "+9779823456789" },
  { firstName: "Hari", lastName: "Prasad", whatsappNumber: "+9779834567890" },
  { firstName: "Gita", lastName: "Thapa", whatsappNumber: "+9779845678901" },
  { firstName: "Krishna", lastName: "Rai", whatsappNumber: "+9779856789012" }
];

const sampleClasses: ClassData[] = [
  { name: "Grade 5A", teacherIndex: 0 },
  { name: "Grade 5B", teacherIndex: 1 },
  { name: "Grade 6A", teacherIndex: 2 },
  { name: "Grade 6B", teacherIndex: 3 },
  { name: "Grade 7A", teacherIndex: 4 }
];

const sampleParents: ParentData[] = [
  { firstName: "John", lastName: "Doe", whatsappNumber: "+9779860000001", preferredLanguage: "en" },
  { firstName: "रमेश", lastName: "थापा", whatsappNumber: "+9779860000002", preferredLanguage: "ne" },
  { firstName: "Mary", lastName: "Smith", whatsappNumber: "+9779860000003", preferredLanguage: "en" },
  { firstName: "सुनिता", lastName: "श्रेष्ठ", whatsappNumber: "+9779860000004", preferredLanguage: "ne" },
  { firstName: "David", lastName: "Johnson", whatsappNumber: "+9779860000005", preferredLanguage: "en" },
  { firstName: "कमला", lastName: "गुरुङ", whatsappNumber: "+9779860000006", preferredLanguage: "ne" },
  { firstName: "Sarah", lastName: "Wilson", whatsappNumber: "+9779860000007", preferredLanguage: "en" },
  { firstName: "बिमला", lastName: "तामाङ", whatsappNumber: "+9779860000008", preferredLanguage: "ne" },
  { firstName: "Michael", lastName: "Brown", whatsappNumber: "+9779860000009", preferredLanguage: "en" },
  { firstName: "राधा", lastName: "पौडेल", whatsappNumber: "+9779860000010", preferredLanguage: "ne" }
];

const sampleStudents: StudentData[] = [
  { firstName: "Alice", lastName: "Doe", rollNumber: "01", classIndex: 0, parentIndex: 0 },
  { firstName: "सुमन", lastName: "थापा", rollNumber: "02", classIndex: 0, parentIndex: 1 },
  { firstName: "Bob", lastName: "Smith", rollNumber: "01", classIndex: 1, parentIndex: 2 },
  { firstName: "अनिता", lastName: "श्रेष्ठ", rollNumber: "02", classIndex: 1, parentIndex: 3 },
  { firstName: "Charlie", lastName: "Johnson", rollNumber: "01", classIndex: 2, parentIndex: 4 },
  { firstName: "प्रिया", lastName: "गुरुङ", rollNumber: "02", classIndex: 2, parentIndex: 5 },
  { firstName: "Diana", lastName: "Wilson", rollNumber: "01", classIndex: 3, parentIndex: 6 },
  { firstName: "राज", lastName: "तामाङ", rollNumber: "02", classIndex: 3, parentIndex: 7 },
  { firstName: "Edward", lastName: "Brown", rollNumber: "01", classIndex: 4, parentIndex: 8 },
  { firstName: "सरस्वती", lastName: "पौडेल", rollNumber: "02", classIndex: 4, parentIndex: 9 }
];

async function setupPilotData() {
  console.log('🚀 Starting pilot data setup...');

  try {
    // 1. Create School
    console.log('📚 Creating school...');
    const school = await prisma.school.create({
      data: sampleSchool
    });
    console.log(`✅ School created: ${school.name}`);

    // 2. Create Admin
    console.log('👨‍💼 Creating school admin...');
    const admin = await prisma.schoolAdmin.create({
      data: {
        ...sampleAdmin,
        schoolId: school.id
      }
    });
    console.log(`✅ Admin created: ${admin.firstName} ${admin.lastName}`);

    // 3. Create Teachers
    console.log('👩‍🏫 Creating teachers...');
    const teachers = [];
    for (const teacherData of sampleTeachers) {
      const teacher = await prisma.teacher.create({
        data: {
          ...teacherData,
          schoolId: school.id
        }
      });
      teachers.push(teacher);
      console.log(`✅ Teacher created: ${teacher.firstName} ${teacher.lastName}`);
    }

    // 4. Create Classes
    console.log('🏫 Creating classes...');
    const classes = [];
    for (const classData of sampleClasses) {
      const teacher = teachers[classData.teacherIndex];
      if (!teacher) {
        console.error(`Teacher not found at index ${classData.teacherIndex}`);
        continue;
      }
      
      const classEntry = await prisma.class.create({
        data: {
          name: classData.name,
          schoolId: school.id,
          teacherId: teacher.id
        }
      });
      classes.push(classEntry);
      console.log(`✅ Class created: ${classEntry.name} (Teacher: ${teacher.firstName})`);
    }

    // 5. Create Parents
    console.log('👨‍👩‍👧‍👦 Creating parents...');
    const parents = [];
    for (const parentData of sampleParents) {
      const parent = await prisma.parent.create({
        data: {
          firstName: parentData.firstName,
          lastName: parentData.lastName,
          whatsappNumber: parentData.whatsappNumber,
          prefferedLanguage: parentData.preferredLanguage
        }
      });
      parents.push(parent);
      console.log(`✅ Parent created: ${parent.firstName} ${parent.lastName} (${parent.prefferedLanguage})`);
    }

    // 6. Create Students
    console.log('👦👧 Creating students...');
    for (const studentData of sampleStudents) {
      const classEntry = classes[studentData.classIndex];
      const parent = parents[studentData.parentIndex];
      
      if (!classEntry) {
        console.error(`Class not found at index ${studentData.classIndex}`);
        continue;
      }
      
      if (!parent) {
        console.error(`Parent not found at index ${studentData.parentIndex}`);
        continue;
      }
      
      const student = await prisma.student.create({
        data: {
          firstName: studentData.firstName,
          lastName: studentData.lastName,
          rollNumber: studentData.rollNumber,
          classId: classEntry.id,
          parentId: parent.id
        }
      });
      console.log(`✅ Student created: ${student.firstName} ${student.lastName} (Class: ${classEntry.name})`);
    }

    console.log('\n🎉 Pilot data setup completed successfully!');
    console.log('\n📊 Summary:');
    console.log(`- School: ${school.name}`);
    console.log(`- Admin: 1`);
    console.log(`- Teachers: ${teachers.length}`);
    console.log(`- Classes: ${classes.length}`);
    console.log(`- Parents: ${parents.length}`);
    console.log(`- Students: ${sampleStudents.length}`);

    console.log('\n📱 WhatsApp Numbers for Testing:');
    console.log(`Admin: ${admin.whatsappNumber}`);
    console.log('Teachers:');
    teachers.forEach((teacher, index) => {
      console.log(`  ${teacher.firstName} ${teacher.lastName}: ${teacher.whatsappNumber}`);
    });
    console.log('Parents:');
    parents.forEach((parent, index) => {
      console.log(`  ${parent.firstName} ${parent.lastName}: ${parent.whatsappNumber} (${parent.prefferedLanguage})`);
    });

    console.log('\n📝 Sample Messages for Testing:');
    console.log('\n🧑‍🏫 Teacher Daily Update (send from teacher WhatsApp):');
    console.log(`Class: Grade 5A
Subject: Mathematics
Topic: Addition and Subtraction
Homework: Complete exercises 1-10 on page 25
Understanding: Good`);

    console.log('\n📅 Teacher Attendance (send from teacher WhatsApp):');
    console.log('Attendance: P,A');

    console.log('\n📢 Admin Announcement (send from admin WhatsApp):');
    console.log(`Announcement: School Holiday
Message: Tomorrow is a public holiday. School will be closed. Regular classes will resume the day after.`);

  } catch (error) {
    console.error('❌ Error setting up pilot data:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run the setup if this file is executed directly
if (require.main === module) {
  setupPilotData()
    .then(() => {
      console.log('✅ Setup completed successfully!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Setup failed:', error);
      process.exit(1);
    });
}

export { setupPilotData };