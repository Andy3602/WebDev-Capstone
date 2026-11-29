import mongoose from 'mongoose';
const schema=new mongoose.Schema({studentId:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},subjectId:{type:mongoose.Schema.Types.ObjectId,ref:'Subject',required:true},revisedTopics:[mongoose.Schema.Types.ObjectId]},{timestamps:true}); schema.index({studentId:1,subjectId:1},{unique:true}); export default mongoose.model('Progress',schema);
