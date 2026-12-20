# Payment Service candidate APIs

The Payment Service owns payment and fee-waiver records. It does not expose
provider credentials or payment internals to candidate responses.

## Candidate authentication

Set `JWT_SECRET` to the same value configured in Candidate Service. Set
`ALLOCATION_SERVICE_URL` and `ALLOCATION_INTERNAL_API_KEY` so payment creation
can verify the application owner through Allocation Service. Candidate
identity is taken from the verified JWT, never from a request body.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/payments?page=1&limit=20` | Paginated candidate payment history |
| `GET` | `/api/payments/:paymentId` | Candidate-owned payment details |
| `GET` | `/api/payments/:paymentId/status` | Candidate-owned payment status |
| `GET` | `/api/payments/fee-waivers` | Candidate fee-waiver history |
| `POST` | `/api/payments` | Create an idempotent pending record for an owned application |
| `POST` | `/api/payments/fee-waivers` | Submit a fee-waiver request for an application |

All candidate routes require `Authorization: Bearer <candidate-access-token>`.
Payment creation and fee-waiver submission verify application ownership with
the internal Allocation endpoint before writing a record. If Allocation
cannot confirm ownership, the request fails closed.

Payment records currently remain `PENDING` until a verified provider webhook
updates them. Checkout and payment retry are not available; the service does
not simulate successful payments.

Admin refunds and waiver review accept an admin JWT issued by Candidate
Service or the existing server-side `PAYMENT_ADMIN_API_KEY`.
