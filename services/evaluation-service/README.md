# Evaluation Service

The Evaluation Service owns scan batches, answer sheets, answer-key versions,
and raw evaluation results. Scan images are uploaded to S3-compatible Silo
storage; PostgreSQL stores only the object key, MIME type, and SHA-256 digest.

## Local setup

From this directory, copy `.env.example` to `.env`, configure the Silo endpoint
and credentials, then run:

```powershell
npm run db:generate
npm run db:migrate
npm run dev
```

In a second PowerShell terminal, run the worker from
`workers\evaluation-worker`:

```powershell
npm run dev
```

## API

All write and result endpoints require
`Authorization: Bearer <EVALUATION_INTERNAL_API_KEY>`.

- `POST /api/evaluation/answer-keys` registers an immutable answer-key version.
- `POST /api/evaluation/batches` registers a batch with an idempotency key and
  expected sheet count, exam ID, and shift ID.
- `POST /api/evaluation/batches/:batchId/sheets` accepts multipart fields
  `externalSheetId`, `candidateId`, `applicationId`, `dateOfBirth` (ISO
  datetime), `responses` (JSON object), and an `image` JPEG/PNG file.
- `GET /api/evaluation/sheets/:sheetId/result` retrieves raw marks after scoring.
- `GET /health` checks the HTTP service.

The worker processes one sheet per BullMQ job. Jobs use exponential retries;
exhausted jobs are recorded in the `evaluation-sheet-dead-letter` Redis queue.
Successful results and `evaluation.completed` events are committed together
through a database outbox. The event includes exam ID, shift ID, and date of
birth so the Result Service can normalise and rank without querying another
service's database.
