# Admit Card Service

The service consumes Allocation events, creates a PDF for each completed
allocation, stores it in S3-compatible Silo storage, and serves the PDF only
to the authenticated candidate who owns the application.

## Setup

Copy `.env.example` to `.env`. Configure the dedicated PostgreSQL schema,
RabbitMQ, the Candidate Service internal API key, the same `JWT_SECRET` used
by Candidate Service, and Silo's S3-compatible endpoint and credentials.

Run these commands from this directory:

```powershell
npm run db:generate
npm run db:migrate
npm run dev
```

Candidate photos are uploaded with an authenticated binary `PUT` request to
`/api/admit-cards/me/photo` using `image/jpeg` or `image/png`. The candidate
must have a photo in Silo before an admit card can be generated.

## API

- `GET /health`
- `PUT /api/admit-cards/me/photo` - upload the authenticated candidate's photo.
- `GET /api/admit-cards/me` - list the authenticated candidate's cards.
- `GET /api/admit-cards/:applicationId/download` - download an owned, active
  card.
- `GET /api/admit-cards/verify?token=...` - verify the opaque QR token without
  exposing candidate details.
- `POST /api/internal/admit-cards/:applicationId/revoke` - revoke a card;
  requires `Authorization: Bearer <INTERNAL_API_KEY>`.

The RabbitMQ worker consumes `allocation.completed` and `allocation.revoked`
from `parikshahub.events`. It uses durable retry and dead-letter queues and
deduplicates events in PostgreSQL.
