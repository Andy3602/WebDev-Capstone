import dns from 'dns';
import express from 'express';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import serverless from 'serverless-http';
import authRoutes from '../../backend/src/routes/auth.js';
import subjectRoutes from '../../backend/src/routes/subjects.js';
import topicRoutes from '../../backend/src/routes/topics.js';
import progressRoutes from '../../backend/src/routes/progress.js';
import userRoutes from '../../backend/src/routes/users.js';

dns.setServers(['1.1.1.1', '8.8.8.8']);

const app = express();
app.use(express.json());
app.use(cookieParser());
app.get('/api/health', (_, res) => res.json({ ok: true, service: 'SyllabusTrack API' }));
app.use('/api/auth', authRoutes);
app.use('/api/subjects', subjectRoutes);
app.use('/api/topics', topicRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/users', userRoutes);

let connectionPromise;
const connectDatabase = () => {
  if (!connectionPromise) {
    const mongoUrl = process.env.MONGOURL || process.env.MONGODB_URI;
    if (!mongoUrl) throw new Error('MONGOURL is not configured');
    connectionPromise = mongoose.connect(mongoUrl).catch((error) => {
      connectionPromise = undefined;
      throw error;
    });
  }
  return connectionPromise;
};

const proxy = serverless(app);
export const handler = async (event, context) => {
  try {
    await connectDatabase();
    return await proxy(event, context);
  } catch (error) {
    console.error('SyllabusTrack function error:', error.message);
    return { statusCode: 500, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'Database connection failed' }) };
  }
};
