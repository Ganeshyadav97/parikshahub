# Candidate and Admin Authentication

Candidate Service owns candidate accounts, admin accounts, and candidate
refresh tokens. Admin accounts are not self-registered and do not share
candidate credentials.

## Database setup

Set `DATABASE_URL`, `JWT_SECRET`, and `ADMIN_JWT_SECRET` in `.env`. The
`JWT_SECRET` must match the value configured in Payment and Result services.
The `ADMIN_JWT_SECRET` must be the same in Candidate, Payment, Exam,
Allocation, Evaluation, and Result services. Use separate, high-entropy random
values for the candidate and admin secrets.

From this directory:

```powershell
npm install
npm run db:generate
npm run db:migrate
npm run build
```

## Provision an administrator

There is no public admin registration endpoint. Create an account with the
operator-only script after migrations have run:

```powershell
$env:ADMIN_EMAIL = "admin@example.test"
$env:ADMIN_NAME = "Portal Administrator"
$securePassword = Read-Host "Admin password" -AsSecureString
$env:ADMIN_PASSWORD = [System.Net.NetworkCredential]::new("", $securePassword).Password
npm run admin:create
Remove-Item Env:\ADMIN_PASSWORD
Remove-Item Env:\ADMIN_EMAIL
Remove-Item Env:\ADMIN_NAME
```

The password must be at least 12 characters. The script hashes it before
storage and never overwrites an existing account. Account activation and
revocation are controlled through the service database's `isActive` field.

## Authentication

- `POST /api/auth/login` issues candidate access and refresh tokens.
- `POST /api/auth/admin/login` issues a 15-minute default admin JWT with the
  `ADMIN` role. Configure `ADMIN_JWT_EXPIRES_IN` to adjust the lifetime.
- Admin JWTs are signed with `ADMIN_JWT_SECRET` and include the configured
  issuer/audience. Payment, Exam, Allocation, Evaluation, and Result services
  accept the role-bearing token for their protected admin routes while
  retaining existing service keys for internal callers.
- Admin sessions do not have a refresh token; administrators must sign in
  again after the short-lived token expires.
