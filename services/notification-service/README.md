# Notification Service

The Notification Service owns the `notification` PostgreSQL schema and the
Notification Worker consumes ParikshaHub events from RabbitMQ. Candidate-facing
requests only read persisted delivery records; provider calls happen in the
worker, not in API requests.

## Event contracts

The worker validates the event envelope and payload before processing. It
consumes these current routing keys from `parikshahub.events`:

| Routing key | Notification |
| --- | --- |
| `candidate.registered` | Registration confirmation |
| `payment.succeeded` | Payment confirmation (the payment outbox's current key) |
| `payment.success` | Accepted compatibility alias |
| `application.submitted` | Application reference confirmation |
| `allocation.completed` | Centre, date, shift, and seat details |
| `admit_card.generated` | Secure candidate-portal admit-card link |
| `result.published` | Secure result lookup notification for the published cohort |

`result.published` contains aggregate publication metadata. For that event, the
worker reads the published candidate/application list from the authenticated
Result Service endpoint, then resolves candidate email and phone through the
authenticated Candidate Service endpoint. It verifies the returned cohort
count before creating notification rows. Neither service's database is read
directly.

The repository does not yet define a `selection.published` payload or producer.
Such events are moved to the event DLQ with
`SELECTION_PUBLISHED_CONTRACT_UNAVAILABLE`; no recipient or message fields are
guessed.

The Admit Card Service inserts an `admit_card.generated` outbox row in the same
transaction that changes a card to `READY`. Its publisher sends the event only
after RabbitMQ confirms it, so retries cannot publish a card event before the
card state is durable.

## Processing and delivery

1. RabbitMQ delivers an event to the durable `notification-events` queue.
2. The worker validates the contract, checks the event receipt, resolves
   recipient details, and transactionally stores the event receipt and
   per-channel notification rows.
3. Only after that database transaction commits does the worker acknowledge
   the original RabbitMQ message.
4. A recovery poller places pending rows into the durable BullMQ
   `notification-delivery` queue using the notification ID as the job ID.
5. Delivery retries use configurable exponential backoff. Exhausted jobs are
   persisted as `FAILED` and copied to the durable BullMQ
   `notification-delivery-dlq` queue.

Transient event-resolution failures are republished to a RabbitMQ retry
queue, with exponential message expiration. Invalid contracts, event-ID
conflicts, and exhausted retries go to `notification-events-dlq`. Both DLQs
retain the error and original event/notification reference for operator
inspection. RabbitMQ retry and DLQ messages are confirmed before the original
message is acknowledged.

On worker restart, stale `PROCESSING` rows return to `PENDING`, and pending
rows are re-enqueued with deterministic job IDs. Notification persistence has
event-receipt and `(eventId, candidateId, channel)` uniqueness constraints.
Provider delivery is at-least-once across the unavoidable window where a
provider accepts a message but the database update fails; provider adapters
include the notification ID where supported, but exactly-once external
delivery is not claimed.

## Providers

The worker defaults to `EMAIL_PROVIDER=mock` and `SMS_PROVIDER=mock`. Mock
providers log the simulated recipient and store a `mock:*` provider reference
with the successful notification row. Do not use real candidate data with
mock logging enabled.

For real delivery:

- Email: set `EMAIL_PROVIDER=sendgrid`, `SENDGRID_API_KEY`, and `EMAIL_FROM`.
- SMS: set `SMS_PROVIDER=twilio`, `TWILIO_ACCOUNT_SID`,
  `TWILIO_AUTH_TOKEN`, and `TWILIO_FROM_NUMBER`.

Credentials must be supplied through environment variables or a secret
manager. They are not stored in source code.

## APIs

- `GET /health`
- `GET /api/notifications/:candidateId`
- `GET /api/notifications/:candidateId/status`

The two candidate endpoints require `Authorization: Bearer <candidate JWT>`.
The token's `candidateId` must match the path parameter; otherwise the request
is rejected. The API returns at most the latest 100 records.

## Configuration and startup

Existing Docker Compose infrastructure already provides PostgreSQL, RabbitMQ,
and Redis; this repository does not define application Dockerfiles, so these
service processes run from the workspace. Copy the service environment example.
The worker loads this same `.env`; configure `CANDIDATE_SERVICE_URL`,
`CANDIDATE_INTERNAL_API_KEY`, `RESULT_SERVICE_URL`, and
`RESULT_INTERNAL_API_KEY` to match their respective services. `JWT_SECRET`
must match Candidate Service.

```powershell
Copy-Item services\notification-service\.env.example services\notification-service\.env
# Configure the service URLs and shared keys; provider credentials are only
# needed when using a non-mock delivery provider.
docker compose up -d postgres rabbitmq redis
npm run db:generate --workspace=@parikshahub/notification-service
npm run db:migrate --workspace=@parikshahub/notification-service
npm run db:migrate --workspace=@parikshahub/admit-card-service
```

Start the API and worker in separate PowerShell terminals:

```powershell
npm run dev --workspace=@parikshahub/notification-service
```

```powershell
npm run dev --workspace=@parikshahub/notification-worker
```

The worker supports `NOTIFICATION_MAX_ATTEMPTS`,
`NOTIFICATION_DELIVERY_RETRY_BASE_DELAY_MS`,
`NOTIFICATION_EVENT_MAX_RETRIES`,
`NOTIFICATION_EVENT_RETRY_BASE_DELAY_MS`,
`NOTIFICATION_EVENT_RETRY_MAX_DELAY_MS`, and
`NOTIFICATION_WORKER_CONCURRENCY`. See the service `.env.example` for defaults
and service URLs.

## Tests and verification

Run the focused Notification tests with:

```powershell
npm test --workspace=@parikshahub/notification-service
npm test --workspace=@parikshahub/notification-worker
```

These are unit tests and do not require live PostgreSQL, RabbitMQ, Redis,
SendGrid, or Twilio. A live end-to-end integration run requires Docker Engine,
configured service secrets, and reachable provider credentials.
