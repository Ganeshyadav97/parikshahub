# Result Service

The Result Service owns immutable normalisation versions, received evaluation
events, revision requests, publication snapshots, and a `result.published`
outbox. Its PostgreSQL URL uses the service-owned `result` schema.

## Local setup

From this directory, copy `.env.example` to `.env`, configure a private
`RESULT_INTERNAL_API_KEY`, then run:

```powershell
npm run db:generate
npm run db:migrate
npm run dev
```

In another PowerShell terminal, configure and run the worker:

```powershell
cd ..\..\workers\result-worker
Copy-Item .env.example .env
npm run dev
```

The Result Worker consumes `evaluation.completed`, retries transient failures,
routes exhausted events to `result-events-dlq`, publishes due snapshots, and
delivers `result.published` from the transactional outbox.

## Configure a publication

Before evaluations are published, register an immutable normalisation version
through `POST /api/results/normalisations`. It includes the overall mean and
standard deviation, one shift mean and standard deviation per shift, an
expected result count, and a future `publicationAt`. The worker publishes the
cohort only when that time has arrived and the expected number of applications
has been received. Earlier or incomplete results remain unavailable.

Normalised marks use:

`((rawMarks - shiftMean) / shiftStandardDeviation) * overallStandardDeviation + overallMean`

The result is rounded to two decimal places. Merit ranks sort by normalised
marks descending, wrong answers ascending, then date of birth ascending.
Candidates tied on all three criteria share a rank.

## API

Internal API routes require
`Authorization: Bearer <RESULT_INTERNAL_API_KEY>`. Admin-protected routes also
accept a short-lived admin JWT from Candidate Service; configure `ADMIN_JWT_SECRET`
to the same value in both services. The candidate lookup requires a Candidate
Service JWT signed with the shared `JWT_SECRET`.

- `POST /api/results/normalisations` registers an immutable publication and
  normalisation version.
- `POST /api/results/revisions` records an explicit correction reason for an
  already received evaluation (`applicationId`, `evaluationId`, `reason`).
  Existing published snapshots are never modified. To publish a correction,
  register a new future normalisation/publication version; it creates a new
  ranked snapshot while preserving the previous version.
- `GET /api/results/applications/:applicationId` returns the latest snapshot
  only after its configured publication time.
- `GET /api/results/me` returns only the authenticated candidate's latest
  visible published result per application. It excludes results before their
  configured publication time and does not accept a candidate or application
  ID from the caller.
- `GET /health` checks the HTTP service.

The `evaluation.completed` contract requires `examId`, `shiftId`,
`dateOfBirth`, raw marks, wrong-answer count, answer-key version, application
and candidate IDs, and a stable evaluation/event ID. The Evaluation Service
includes those context fields on newly ingested sheets; legacy sheets without
shift/date-of-birth context are routed to the Result Worker dead-letter queue
instead of being ranked with fabricated values.
