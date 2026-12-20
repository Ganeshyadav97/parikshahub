# Exam Service

The Exam Service owns exam configuration, districts, centres, shift-specific
capacity, questions, and versioned answer keys. It uses its own PostgreSQL
schema and does not access the Allocation Service database.

## Local setup

1. Copy `.env.example` to `.env`, set a long, unique `EXAM_ADMIN_API_KEY`,
   and set the shared `ADMIN_JWT_SECRET` used by Candidate Service.
2. From this directory, install dependencies and generate the Prisma client:

   ```powershell
   npm install
   npm run db:generate
   npm run db:migrate
   npm run dev
   ```

`DATABASE_URL` must point to a PostgreSQL database and use the `exam` schema.
The migration command applies the checked-in migrations without resetting data.

## API

All `/api/exams` routes require either an admin JWT issued by Candidate
Service or `Authorization: Bearer <EXAM_ADMIN_API_KEY>` for existing
server-to-server callers. The admin JWT secret must match Candidate Service.
`GET /health` is public.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/exams` | List exams and their latest answer-key version |
| `GET` | `/api/exams/:id` | Read exam, shift capacities, questions, and answer keys |
| `POST` | `/api/exams` | Create a draft exam (`code`, `title`) |
| `POST` | `/api/exams/:id/shifts` | Add a shift; overlapping times on the same exam date are rejected |
| `POST` | `/api/exams/districts` | Create a district |
| `POST` | `/api/exams/centres` | Create a centre in an existing district |
| `PUT` | `/api/exams/capacities` | Set centre/shift capacity and accessibility seat counts |
| `POST` | `/api/exams/questions` | Add a question to a draft exam |
| `POST` | `/api/exams/answer-key-versions` | Add the next immutable answer-key version |
| `POST` | `/api/exams/:id/finalize` | Validate required configuration and make it immutable |

Finalization requires at least one shift, one capacity configuration for each
shift, at least one question, and a latest answer-key version covering every
question. Ground-floor and scribe-supported counts are each bounded by the
shift capacity; they may overlap and are not additive.
