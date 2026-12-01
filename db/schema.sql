-- Clinic Appointments schema. Safe to run again: it drops and recreates everything.

DROP TABLE IF EXISTS appointments;
DROP TABLE IF EXISTS doctors;
DROP TABLE IF EXISTS users;
DROP TYPE IF EXISTS user_role;
DROP TYPE IF EXISTS appointment_status;

CREATE TYPE user_role AS ENUM ('patient', 'doctor', 'admin');
CREATE TYPE appointment_status AS ENUM ('booked', 'completed', 'cancelled');

CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          user_role NOT NULL DEFAULT 'patient',
  phone         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- A doctor is a user with a specialty and working hours (whole hours, clinic time).
CREATE TABLE doctors (
  id            SERIAL PRIMARY KEY,
  user_id       INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  specialty     TEXT NOT NULL,
  bio           TEXT,
  start_hour    SMALLINT NOT NULL DEFAULT 9  CHECK (start_hour BETWEEN 0 AND 23),
  end_hour      SMALLINT NOT NULL DEFAULT 17 CHECK (end_hour BETWEEN 1 AND 24),
  slot_minutes  SMALLINT NOT NULL DEFAULT 30 CHECK (slot_minutes IN (15, 20, 30, 60)),
  CHECK (end_hour > start_hour)
);

CREATE TABLE appointments (
  id          SERIAL PRIMARY KEY,
  doctor_id   INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  patient_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  starts_at   TIMESTAMPTZ NOT NULL,
  ends_at     TIMESTAMPTZ NOT NULL,
  reason      TEXT NOT NULL,
  status      appointment_status NOT NULL DEFAULT 'booked',
  notes       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (ends_at > starts_at)
);

-- One live booking per doctor per slot; a cancelled one frees the slot.
CREATE UNIQUE INDEX appointments_one_live_per_slot
  ON appointments (doctor_id, starts_at)
  WHERE status <> 'cancelled';

CREATE INDEX appointments_patient ON appointments (patient_id, starts_at);
