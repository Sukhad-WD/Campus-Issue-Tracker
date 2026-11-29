import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import connectDB from './config/db';
import userRoutes from './routes/userRoutes';
import issueRoutes from './routes/issueRoutes';

dotenv.config();

// Refuse to start without a JWT secret. Without it, tokens could be forged.
if (!process.env.JWT_SECRET) {
  console.error('FATAL: JWT_SECRET is not set. Add it to your .env file (or your hosting environment variables).');
  process.exit(1);
}

connectDB();

const app = express();

// CORS: only allow browsers on the websites listed in CLIENT_URL to call this API.
// Use a comma-separated list for several sites, e.g.
//   CLIENT_URL=https://my-app.vercel.app,http://localhost:3000
const allowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean);

if (allowedOrigins.length === 0) {
  console.warn('WARNING: CLIENT_URL is not set, so any website can call this API. Set CLIENT_URL to your frontend address.');
}

app.use(cors({ origin: allowedOrigins.length > 0 ? allowedOrigins : true }));
app.use(express.json());

app.use('/api/users', userRoutes);
app.use('/api/issues', issueRoutes);

app.get('/', (req, res) => {
  res.send('API is running...');
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
});
