import 'dotenv/config';
import dns from 'dns';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/User.js';
import Subject from './models/Subject.js';
dns.setServers(['1.1.1.1', '8.8.8.8']);

const mongoUrl = process.env.MONGOURL || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/syllabustrack';
await mongoose.connect(mongoUrl);
await User.deleteMany({});
await Subject.deleteMany({});

const password = await bcrypt.hash('Password123!', 12);
const [hod, teacher] = await User.create([
  { name: 'Dr. Ananya Rao', email: 'hod@syllabustrack.local', password, role: 'HOD' },
  { name: 'Prof. Vikram Singh', email: 'teacher@syllabustrack.local', password, role: 'Teacher' },
  { name: 'Aarav Sharma', email: 'student@syllabustrack.local', password, role: 'Student' }
]);

const subjectTemplates = [
  {
    subjectName: 'Data Structures', subjectCode: 'CS201', semester: 'Semester 3',
    units: [
      { name: 'Foundations', topics: [{ name: 'Complexity analysis', plannedDate: new Date(Date.now() - 86400000), isCovered: true, actualDate: new Date() }, { name: 'Arrays and linked lists', plannedDate: new Date(Date.now() + 86400000) }] },
      { name: 'Trees & graphs', topics: [{ name: 'Binary search trees', plannedDate: new Date(Date.now() + 5 * 86400000) }, { name: 'Graph traversal', plannedDate: new Date(Date.now() + 8 * 86400000) }] },
    ],
  },
  {
    subjectName: 'Database Systems', subjectCode: 'CS302', semester: 'Semester 4',
    units: [
      { name: 'Relational databases', topics: [{ name: 'ER modelling', plannedDate: new Date(Date.now() - 2 * 86400000), isCovered: true, actualDate: new Date() }, { name: 'SQL queries', plannedDate: new Date(Date.now() + 2 * 86400000) }] },
      { name: 'Database design', topics: [{ name: 'Normalization', plannedDate: new Date(Date.now() + 5 * 86400000) }, { name: 'Transactions', plannedDate: new Date(Date.now() + 8 * 86400000) }] },
    ],
  },
  {
    subjectName: 'Operating Systems', subjectCode: 'CS303', semester: 'Semester 4',
    units: [
      { name: 'Core concepts', topics: [{ name: 'Processes and threads', plannedDate: new Date(Date.now() - 86400000), isCovered: true, actualDate: new Date() }, { name: 'CPU scheduling', plannedDate: new Date(Date.now() + 3 * 86400000) }] },
      { name: 'Memory and storage', topics: [{ name: 'Virtual memory', plannedDate: new Date(Date.now() + 6 * 86400000) }, { name: 'File systems', plannedDate: new Date(Date.now() + 9 * 86400000) }] },
    ],
  },
  {
    subjectName: 'Computer Networks', subjectCode: 'CS304', semester: 'Semester 4',
    units: [
      { name: 'Network foundations', topics: [{ name: 'OSI and TCP/IP models', plannedDate: new Date(Date.now() - 3 * 86400000), isCovered: true, actualDate: new Date() }, { name: 'IP addressing', plannedDate: new Date(Date.now() + 2 * 86400000) }] },
      { name: 'Network services', topics: [{ name: 'Routing protocols', plannedDate: new Date(Date.now() + 5 * 86400000) }, { name: 'Network security', plannedDate: new Date(Date.now() + 10 * 86400000) }] },
    ],
  },
  {
    subjectName: 'Software Engineering', subjectCode: 'CS305', semester: 'Semester 4',
    units: [
      { name: 'Development process', topics: [{ name: 'Requirements engineering', plannedDate: new Date(Date.now() - 2 * 86400000), isCovered: true, actualDate: new Date() }, { name: 'Agile planning', plannedDate: new Date(Date.now() + 3 * 86400000) }] },
      { name: 'Quality assurance', topics: [{ name: 'Testing strategies', plannedDate: new Date(Date.now() + 6 * 86400000) }, { name: 'Continuous integration', plannedDate: new Date(Date.now() + 10 * 86400000) }] },
    ],
  },
]
await Subject.create(subjectTemplates.map(subject => ({ ...subject, assignedTeacher: teacher._id, createdBy: hod._id })))

console.log('Seed complete');
await mongoose.disconnect();
