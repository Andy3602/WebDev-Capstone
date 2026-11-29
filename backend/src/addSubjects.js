import 'dotenv/config'
import dns from 'dns'
import mongoose from 'mongoose'
import Subject from './models/Subject.js'
import User from './models/User.js'

dns.setServers(['1.1.1.1', '8.8.8.8'])

const mongoUrl = process.env.MONGOURL || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/syllabustrack'
await mongoose.connect(mongoUrl)

const hod = await User.findOne({ role: 'HOD' })
const teacher = await User.findOne({ role: 'Teacher' })
if (!hod || !teacher) throw new Error('Create or seed an HOD and Teacher account before adding subjects.')

const subjects = [
  ['Database Systems', 'CS302'],
  ['Operating Systems', 'CS303'],
  ['Computer Networks', 'CS304'],
  ['Software Engineering', 'CS305'],
].map(([subjectName, subjectCode], index) => ({
  subjectName,
  subjectCode,
  semester: 'Semester 4',
  assignedTeacher: teacher._id,
  createdBy: hod._id,
  units: [
    { name: 'Unit 1 · Foundations', topics: [{ name: `${subjectName} fundamentals`, isCovered: index === 0 }, { name: `${subjectName} core principles` }] },
    { name: 'Unit 2 · Applications', topics: [{ name: `${subjectName} applications` }, { name: 'Practice & revision' }] },
  ],
}))

for (const subject of subjects) {
  await Subject.updateOne({ subjectCode: subject.subjectCode }, { $setOnInsert: subject }, { upsert: true })
}

console.log('Additional subjects added (existing subjects were preserved).')
await mongoose.disconnect()
