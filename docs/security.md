# Security notes

CareView is a portfolio project that uses Epic's sandbox and synthetic data only.
It is not HIPAA-compliant and has never held real patient data. These notes
describe what it does and what a real deployment would need.

## What data is stored

| Where | What |
| --- | --- |
| `users` | FHIR patient ID, role, display name (staff only), created and last-login times |
| `sessions` | Session row with expiry and the OAuth tokens, encrypted |
| `audit_log` | Who did what, to which patient, when, result, IP, user agent |

## What is not stored

- No clinical data. Medications, labs, allergies, conditions and appointments are
  fetched from the FHIR server on each request and are never written to the database.
- No passwords. Patients sign in through Epic's own login page.
- The Epic client secret and encryption key live only in environment variables.

## How tokens are protected

- OAuth access and refresh tokens are encrypted with AES-256-GCM before they are
  written to the database. The key comes from the environment.
- Tokens never reach the browser. The browser only holds an opaque session ID.
- The login uses the authorization code flow with PKCE and a random `state` value.

## Sessions and cookies

- The session cookie is `HttpOnly`, `SameSite=Lax`, and `Secure` in production.
- A new session ID is issued at every login.
- Sessions end after 15 minutes of inactivity (enforced on the server) or after 8
  hours, whichever comes first. Logout deletes the session row. When Epic rejects an
  expired access token, the server refreshes it once and retries once; if the
  refresh fails, the session is ended.

## Access control

- Three roles: patient, clinician, admin. Every API route declares which roles it allows.
- A patient's ID is read from the database for the logged-in user, never from the
  URL or request body, so one patient cannot request another's data.
- Admins can read the audit log and nothing clinical.
- Demo mode (`DEMO_MODE=true`) adds passwordless login routes for a synthetic patient,
  clinician and admin. They are only registered when that flag is on and must never
  be enabled in a deployment that holds real data. Clinician routes read only from
  the synthetic demo FHIR server, never from Epic.

## Request protection

- State-changing requests must come from our own origin and carry a custom header
  (CSRF defense on top of `SameSite=Lax`).
- Content Security Policy and other headers are set with `helmet`.
- Rate limiting is on for all routes.
- Request logs strip query strings so login codes never reach the logs.

## Audit log

- Logins, failed logins, logouts, timeouts, denied requests and every read of
  patient data are recorded.
- The app has no code path that updates or deletes audit rows.

## Dependency checks

- `npm audit` run on Dec 24, 2026. Web: 0 findings. Server: 4 high findings, all
  through the `prisma` CLI package (`effect` ReDoS, `mysql2` SQL injection under
  MySQL's NO_BACKSLASH_ESCAPES mode). The CLI is used only for migrations and client
  generation; it is listed as an optional peer of `@prisma/client`, so `npm audit
  --omit=dev` still reports it, but the running server never loads it. The app
  uses Postgres via `pg`, so the `mysql2` issue does not apply. The fix requires a
  major upgrade (Prisma 8), which is deferred. Plan: re-run `npm audit` before
  deploying, and make sure the production image does not install the CLI.

## What a production version would add

- Encryption at rest for the database and backups, with keys in a managed key service.
- A signed business associate agreement (BAA) with the hosting provider and every
  service that touches patient data.
- Database-level protection for audit rows (no update or delete permission), plus
  alerting on unusual access.
- Regular access reviews, MFA for staff accounts, and a retention policy.
- Centralized logging, backups with restore tests, and an incident response plan.
- Independent security testing before any real data is used.