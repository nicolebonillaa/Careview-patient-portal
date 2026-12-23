# CareView API

All routes need a logged-in session. The patient is taken from the
session, never from the URL.

| Route | Description |
| --- | --- |
| GET /auth/login | Start SMART on FHIR login with Epic |
| GET /auth/callback | Epic redirects here after login |
| GET /auth/me | Logged-in patient's name |
| GET /api/medications | Medication orders |
| GET /api/labs | Laboratory results |
| GET /api/allergies | Allergies |
| GET /api/conditions | Problem list |
| GET /api/appointments | Appointments |
| GET /health | Health check (no login needed) |

## Errors

    { "error": "Not logged in", "code": "ERROR" }

401 not logged in or session expired, 429 too many requests,
502 Epic's API returned an error.

## Example: GET /api/conditions

    { "conditions": [ { "id": "...", "name": "Polycystic ovaries",
      "status": "active", "onset": "2005-09-20" } ] }