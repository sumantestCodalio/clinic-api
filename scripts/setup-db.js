// Creates the schema and loads demo data: an admin, three doctors and two patients.
// Every demo account's password is "password123".
import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import { pool } from '../src/db.js';

const schema = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
const hash = bcrypt.hashSync('password123', 10);

const users = [
  ['Clinic Admin', 'admin@clinic.test', 'admin'],
  ['Dr. Maya Patel', 'maya@clinic.test', 'doctor'],
  ['Dr. Liam Chen', 'liam@clinic.test', 'doctor'],
  ['Dr. Sara Okafor', 'sara@clinic.test', 'doctor'],
  ['Alex Rivera', 'alex@example.com', 'patient'],
  ['Jordan Lee', 'jordan@example.com', 'patient']
];

const doctors = {
  'maya@clinic.test': ['Family Medicine', 'General check-ups, prescriptions and referrals.', 9, 17, 30],
  'liam@clinic.test': ['Pediatrics', 'Care for children from newborns to teens.', 8, 14, 30],
  'sara@clinic.test': ['Dermatology', 'Skin, hair and nail conditions.', 12, 18, 20]
};

const client = await pool.connect();
try {
  await client.query(schema);
  const ids = {};
  for (const [name, email, role] of users) {
    const { rows } = await client.query(
      'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id',
      [name, email, hash, role]
    );
    ids[email] = rows[0].id;
  }
  for (const [email, [specialty, bio, start, end, slot]] of Object.entries(doctors)) {
    await client.query(
      `INSERT INTO doctors (user_id, specialty, bio, start_hour, end_hour, slot_minutes)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [ids[email], specialty, bio, start, end, slot]
    );
  }
  console.log(`Database ready: ${users.length} users, ${Object.keys(doctors).length} doctors.`);
} finally {
  client.release();
  await pool.end();
}
