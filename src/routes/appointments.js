import { Router } from 'express';
import { query } from '../db.js';
import { requireRole } from '../auth.js';

const router = Router();

const APPOINTMENT_FIELDS = `
  a.id, a.starts_at, a.ends_at, a.reason, a.status, a.notes,
  d.id AS doctor_id, du.name AS doctor_name, d.specialty,
  p.id AS patient_id, p.name AS patient_name, p.email AS patient_email`;

const APPOINTMENT_JOINS = `
  FROM appointments a
  JOIN doctors d ON d.id = a.doctor_id
  JOIN users du ON du.id = d.user_id
  JOIN users p ON p.id = a.patient_id`;

// A patient books a free slot for themselves.
router.post('/', requireRole('patient'), async (req, res) => {
  const { doctorId, startsAt, reason } = req.body;
  if (!doctorId || !startsAt || !reason?.trim()) {
    return res.status(422).json({ error: 'Pick a doctor, a time and say why you are coming in.' });
  }
  const { rows: doctors } = await query('SELECT slot_minutes FROM doctors WHERE id = $1', [doctorId]);
  if (!doctors[0]) return res.status(404).json({ error: 'Doctor not found.' });
  try {
    const { rows } = await query(
      `INSERT INTO appointments (doctor_id, patient_id, starts_at, ends_at, reason)
       VALUES ($1, $2, $3::timestamptz, $3::timestamptz + make_interval(mins => $4), $5)
       RETURNING id`,
      [doctorId, req.user.id, startsAt, doctors[0].slot_minutes, reason.trim()]
    );
    res.status(201).json({ id: rows[0].id });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'That time was just taken. Pick another.' });
    throw e;
  }
});

// The signed-in user's appointments: a patient's bookings, or a doctor's schedule.
router.get('/mine', async (req, res) => {
  const column = req.user.role === 'doctor' ? 'd.user_id' : 'a.patient_id';
  const { rows } = await query(
    `SELECT ${APPOINTMENT_FIELDS} ${APPOINTMENT_JOINS} WHERE ${column} = $1 ORDER BY a.starts_at`,
    [req.user.id]
  );
  res.json(rows);
});

// The whole clinic between two dates, for the admin calendar.
router.get('/', requireRole('admin'), async (req, res) => {
  const { from, to } = req.query;
  const { rows } = await query(
    `SELECT ${APPOINTMENT_FIELDS} ${APPOINTMENT_JOINS}
      WHERE a.starts_at >= $1::date AND a.starts_at < $2::date + 1
      ORDER BY a.starts_at`,
    [from, to]
  );
  res.json(rows);
});

// The patient who booked it, or an admin, cancels; a doctor or admin marks it completed.
router.patch('/:id', async (req, res) => {
  const { status, notes } = req.body;
  if (!['cancelled', 'completed'].includes(status)) {
    return res.status(422).json({ error: 'Status must be cancelled or completed.' });
  }
  const { rows } = await query(
    `SELECT a.patient_id, a.status, d.user_id AS doctor_user_id
       FROM appointments a JOIN doctors d ON d.id = a.doctor_id WHERE a.id = $1`,
    [req.params.id]
  );
  const appointment = rows[0];
  if (!appointment) return res.status(404).json({ error: 'Appointment not found.' });
  if (appointment.status !== 'booked') return res.status(409).json({ error: `It is already ${appointment.status}.` });

  const { id, role } = req.user;
  const allowed =
    role === 'admin' ||
    (status === 'cancelled' && appointment.patient_id === id) ||
    (status === 'completed' && appointment.doctor_user_id === id);
  if (!allowed) return res.status(403).json({ error: 'Not allowed.' });

  await query('UPDATE appointments SET status = $2, notes = COALESCE($3, notes) WHERE id = $1', [
    req.params.id,
    status,
    notes || null
  ]);
  res.json({ ok: true });
});

export default router;
