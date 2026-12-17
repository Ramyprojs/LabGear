# Insufficient-Evidence Diagnosis Case (M4)

## Scenario Report (Initial Ambiguous Evidence)
A student reports:
> *"I tried to borrow 2 Rigol DS1054Z Oscilloscopes for ECE212 around 11:15 AM, clicked Submit, and the confirmation banner never appeared—now I am not sure whether my request failed, timed out, or got saved."*

## Why the Initial Evidence Is Insufficient to Identify a Root Cause
With only the user's narrative and no HTTP/database inspection, **at least four distinct root causes** produce the exact same symptom ("no confirmation banner appeared on screen"):

1. **Client-side / network drop before server receipt** (request never reached `POST /api/loans`, e.g., browser offline or server down).
2. **Server-side validation rejection (`400 Bad Request` or `422 Unprocessable Entity`)** where a validation rule failed (e.g., invalid 6-digit Student ID or return date > 14 days) and the user missed or navigated away from the alert banner.
3. **Lost HTTP response after server commit** (`POST /api/loans` inserted the `Pending` loan into SQLite and committed, but the TCP connection dropped before the browser rendered the `201 Created` confirmation banner).
4. **Concurrent stock depletion / stale catalog state** where another student's checkout reduced `available_stock` below `requestedQuantity` between catalog load and form submission (`422` validation failure).

Because no HTTP status code, request payload, or database snapshot is included in the initial report, guessing any one of those four causes would be unjustified (blindly retrying `POST /api/loans` could even create a duplicate loan row if Cause #3 occurred).

## Required Additional Evidence to Isolate the Root Cause
To diagnose definitively, collect these three artifacts in order:

1. **Browser DevTools Network Trace (HAR / Status + Request Payload)**:
   - Inspect `POST /api/loans` in Chrome/Firefox DevTools -> Network tab: confirm whether the request was sent, what JSON payload was transmitted, and whether the browser received `201 Created`, `400/422`, `(failed) net::ERR_CONNECTION_REFUSED`, or `aborted`.
2. **Server Request & Error Logs**:
   - Check the Node.js Express stdout/stderr logs around `11:15 AM` for incoming `POST /api/loans`, `AppError` codes (`MISSING_FIELDS`, `VALIDATION_ERROR`), or unhandled `500` exceptions.
3. **Authoritative Database Verification (`SELECT` query)**:
   - Run a parameterized read check:
     ```sql
     SELECT id, student_id, equipment_id, requested_quantity, status, created_at
     FROM loans
     WHERE student_id = '240814'
     ORDER BY id DESC;
     ```
   - And read `GET /api/loans?studentId=240814` before advising the student whether to resubmit.

## Resolution Rule
Only after confirming **zero matching rows** in SQLite and checking `available_stock` in `equipment` should the student resubmit; if a `Pending` row already exists (Cause #3), display the existing Loan ID rather than creating a duplicate request.
