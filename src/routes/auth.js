import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../db.js';
import { requireAuth, signToken } from '../auth.js';

const router = Router();

const publicUser = ({ id, name, email, role, phone }) => ({ id, name, email, role, phone });

// Patients sign themselves up. Doctors and admins are created by an admin.
router.post('/register', async (req, res) => {
  const { name, email, password, phone } = req.body;
  if (!name || !email || !password || password.length < 8) {
    return res.status(422).json({ error: 'Name, email and a password of at least 8 characters are required.' });
  }
  try {
    const { rows } = await query(
      `INSERT INTO users (name, email, password_hash, phone) VALUES ($1, lower($2), $3, $4)
       RETURNING id, name, email, role, phone`,
      [name, email, bcrypt.hashSync(password, 10), phone || null]
    );
    res.status(201).json({ token: signToken(rows[0]), user: rows[0] });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'An account with that email already exists.' });
    throw e;
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const { rows } = await query('SELECT * FROM users WHERE email = lower($1)', [email || '']);
  const user = rows[0];
  if (!user || !bcrypt.compareSync(password || '', user.password_hash)) {
    return res.status(401).json({ error: 'Wrong email or password.' });
  }
  res.json({ token: signToken(user), user: publicUser(user) });
});

router.get('/me', requireAuth, async (req, res) => {
  const { rows } = await query('SELECT * FROM users WHERE id = $1', [req.user.id]);
  if (!rows[0]) return res.status(404).json({ error: 'Account not found.' });
  res.json(publicUser(rows[0]));
});

export default router;
