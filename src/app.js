import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.js';
import doctorRoutes from './routes/doctors.js';
import appointmentRoutes from './routes/appointments.js';
import { requireAuth } from './auth.js';

export const app = express();

app.use(cors({ origin: process.env.WEB_ORIGIN || 'http://localhost:5173' }));
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/appointments', requireAuth, appointmentRoutes);

app.use((req, res) => res.status(404).json({ error: 'Not found.' }));

// Express 5 sends a rejected async handler here.
app.use((err, req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong.' });
});
