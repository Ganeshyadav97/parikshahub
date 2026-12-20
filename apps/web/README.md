# ParikshaHub Web

React, Vite, JavaScript, Tailwind CSS and React Router frontend for the
ParikshaHub candidate portal. API calls use the separately configured
microservices; the browser never receives database credentials, admin API
keys, or notification-provider credentials.

## Local setup

From the repository root:

```powershell
Copy-Item apps\web\.env.example apps\web\.env
npm install
npm run dev --workspace=@parikshahub/web
```

The Vite server prints its local URL (normally `http://localhost:5173`). Start
the backend services separately. Set each `VITE_*_API_URL` to a reachable
public API gateway in deployment; do not put internal service keys or secrets
in Vite variables because they are embedded in the browser bundle.

Production build and preview:

```powershell
npm run build --workspace=@parikshahub/web
npm run preview --workspace=@parikshahub/web
```

Vercel can build this Vite application with `apps/web` as the project root and
`npm run build` / `dist` as the build command/output directory. Configure all
API URLs for the deployed gateway in Vercel's environment settings.

## Implemented candidate flows

- Public landing page, candidate registration and login.
- Candidate profile, admit-card list/download/QR token verification, and
  authenticated notification history.
- Candidate-scoped payment and fee-waiver history, plus published-result
  lookup. Payment entries remain read-only until a provider checkout flow is
  implemented; the portal never marks a payment successful.
- Application creation using the existing allocation `POST
  /api/allocations/applications` contract. The form requires the exam shift ID,
  district codes and application number because the backend has no public
  endpoint for discovering shifts/districts or generating those values.
- Fee-waiver submission uses the authenticated candidate identity, and
  payment history/status queries are scoped to that identity.
- Admin sign-in uses a short-lived role-bearing JWT. Service API keys and
  `ADMIN_JWT_SECRET` remain server-side; the browser stores the admin token in
  memory only.

Provisioning an admin account is operator-only. Run Candidate Service's
`npm run db:migrate`, then use `npm run admin:create` from
`services/candidate-service` after setting `ADMIN_EMAIL`, `ADMIN_NAME`, and
`ADMIN_PASSWORD` in the process environment.

Candidate JWTs and refresh tokens are held in memory only. The API client
refreshes an expired access token through the existing candidate refresh
endpoint while the page session remains active; reloading the browser requires
signing in again.

## Backend capabilities not exposed to the browser

- Admin accounts are provisioned by an operator through Candidate Service's
  `admin:create` command. The admin JWT secret must be identical across the
  Candidate, Payment, Exam, Allocation, Evaluation and Result services.
- Admin access is now authenticated, but management screens remain limited by
  missing list/search/update APIs, including application listings, centre and
  shift listings, evaluation status lists and notification DLQ controls.
- There is no candidate application list/status endpoint, public exam/shift
  or district lookup.
- Payment records have no real provider checkout or payment retry API; the
  portal displays only backend-confirmed states.
- Notification history has no read/unread field. The UI shows delivery status
  and channel only.
- Dashboard aggregate metrics, centre/shift listing and update endpoints,
  allocation status/merit lists, evaluation batch/sheet listing, admin
  notification/DLQ endpoints, and selection/admit-card aggregate reports are
  not currently available as suitable frontend APIs.

The frontend does not mock these missing capabilities. It shows explicit
unavailable states and only renders backend-confirmed data.
