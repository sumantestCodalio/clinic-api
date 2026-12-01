# Clinic API

The backend of **Clinic Appointments**: patients find a doctor, book a free slot and manage their visits; doctors see their schedule and mark visits completed; admins see the whole clinic's calendar.

The web app lives in a separate repository, **clinic-web**.

## Stack

Node 20, Express 5, PostgreSQL (`pg`), JWT auth (`jsonwebtoken`, `bcryptjs`).

## Run it

```bash
cp .env.example .env        # set DATABASE_URL and JWT_SECRET
createdb clinic
npm install
npm run db:setup            # schema + demo data
npm run dev                 # http://localhost:4000
```

Demo accounts (password `password123`): `admin@clinic.test`, `maya@clinic.test` (doctor), `alex@example.com` (patient).

## Data model

| Table | What it holds |
| --- | --- |
| `users` | Everyone who signs in: `patient`, `doctor` or `admin`. |
| `doctors` | A doctor's specialty, bio, working hours and slot length. |
| `appointments` | A booking: doctor, patient, start/end, reason, status (`booked`, `completed`, `cancelled`). One live booking per doctor per slot. |

## Endpoints

All under `/api`. Endpoints marked 🔒 need `Authorization: Bearer <token>`.

| Method | Path | Who | What |
| --- | --- | --- | --- |
| POST | `/auth/register` | anyone | Patient sign-up; returns a token. |
| POST | `/auth/login` | anyone | Returns a token and the user. |
| GET | `/auth/me` 🔒 | signed in | The current user. |
| GET | `/doctors?specialty=` | anyone | Doctors, optionally filtered by specialty. |
| GET | `/doctors/:id` | anyone | One doctor. |
| GET | `/doctors/:id/slots?date=YYYY-MM-DD` | anyone | Free slots that day. |
| POST | `/appointments` 🔒 | patient | Book a slot: `{ doctorId, startsAt, reason }`. 409 if just taken. |
| GET | `/appointments/mine` 🔒 | patient, doctor | Your bookings, or your schedule. |
| GET | `/appointments?from=&to=` 🔒 | admin | Every appointment between two dates. |
| PATCH | `/appointments/:id` 🔒 | patient, doctor, admin | `{ status: "cancelled" }` (patient/admin) or `{ status: "completed", notes }` (doctor/admin). |
