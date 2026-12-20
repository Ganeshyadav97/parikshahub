# Allocation Service

The Allocation Service owns applications, seat inventory, assignments,
eligibility records, and an append-only allocation audit trail. Seat inventory
is the capacity boundary: each assignment references one unique seat, and the
database prevents assigning that seat or candidate twice.

## Database setup

Copy `.env.example` to `.env`, configure a dedicated Allocation PostgreSQL
schema and set `ALLOCATION_INTERNAL_API_KEY`. Then run:

```powershell
npm run db:generate
npm run db:migrate
npm run dev
```

`GET /api/allocations/applications/:applicationId/audit` is an internal,
API-key-protected endpoint for viewing assignment, ineligibility, revocation,
and eligibility-restoration history.

Centre addresses are required when creating new centres. Existing centre
addresses can be updated with the internal
`PATCH /api/allocations/centres/:centreId/address` endpoint. Allocation
completion and revocation events are persisted in the transactional outbox and
published to RabbitMQ after database commit.

## Tests

`npm test` runs isolated eligibility-ordering and seat-selection tests.
Database-backed concurrency and event-flow scenarios are run separately:

```powershell
$env:ALLOCATION_TEST_DATABASE_URL="postgresql://pariksha:pariksha_dev@localhost:5432/parikshahub?schema=allocation_test"
$env:DATABASE_URL=$env:ALLOCATION_TEST_DATABASE_URL
npm run db:migrate
npm run test:integration
```

Use only a disposable `allocation_test` schema. The integration suite rejects
other schema names and deletes only records created by its own test run.
