import { Router } from 'express';
import { query } from '../db.js';

const router = Router();

const DOCTOR_FIELDS = `d.id, u.name, d.specialty, d.bio, d.start_hour, d.end_hour, d.slot_minutes`;

router.get('/', async (req, res) => {
  const { specialty } = req.query;
  const { rows } = await query(
    `SELECT ${DOCTOR_FIELDS} FROM doctors d JOIN users u ON u.id = d.user_id
     WHERE ($1::text IS NULL OR d.specialty ILIKE $1)
     ORDER BY u.name`,
    [specialty ? `%${specialty}%` : null]
  );
  res.json(rows);
});

router.get('/:id', async (req, res) => {
  const { rows } = await query(
    `SELECT ${DOCTOR_FIELDS} FROM doctors d JOIN users u ON u.id = d.user_id WHERE d.id = $1`,
    [req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Doctor not found.' });
  res.json(rows[0]);
});

/**
 * The free slots of one doctor on one day (?date=YYYY-MM-DD): every slot inside the
 * doctor's working hours that has no live booking and has not already started.
 */
router.get('/:id/slots', async (req, res) => {
  const { date } = req.query;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
    return res.status(422).json({ error: 'Pass a date as YYYY-MM-DD.' });
  }
  const { rows } = await query(
    `SELECT gs AS starts_at, gs + make_interval(mins => d.slot_minutes) AS ends_at
       FROM doctors d,
            generate_series(
              $2::date + make_interval(hours => d.start_hour),
              $2::date + make_interval(hours => d.end_hour) - make_interval(mins => d.slot_minutes),
              make_interval(mins => d.slot_minutes)
            ) AS gs
      WHERE d.id = $1
        AND gs > NOW()
        AND NOT EXISTS (
          SELECT 1 FROM appointments a
           WHERE a.doctor_id = d.id AND a.starts_at = gs AND a.status <> 'cancelled'
        )
      ORDER BY gs`,
    [req.params.id, date]
  );
  res.json(rows);
});

export default router;
