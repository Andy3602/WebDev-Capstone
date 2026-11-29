# External Express backend integration

This remains a React + Vite frontend. No Next.js, Payload, MongoDB credentials, or server code is included.

Copy `.env.example` to `.env.local`, set `VITE_API_BASE_URL`, and restart Vite. Without this variable, explicit role preview mode uses temporary in-memory sample records, not real authentication.

## API contract

All endpoints below are relative to the configured base URL. JSON responses use the shapes in `src/services/api.ts` (string `id`, not MongoDB `_id`; serialize in Express).

- `POST /auth/login { email, password }` → `{ user, accessToken }`.
- `GET /auth/me` → User; support a secure HttpOnly session/refresh cookie for reload restoration.
- `POST /auth/logout` → invalidate session/refresh cookie.
- `GET /dashboard` → `{ subjects, announcements, users }`. Filter on server: students receive enrolled subjects and their personal topic progress; teachers receive assigned subjects; HOD receives their department. Do not expose unrelated users.
- `PATCH /users/me { name }` → updated User.
- `POST /subjects` → HOD-only subject creation.
- `PUT /subjects/:id` → HOD-only subject structure, unit/topic management, planned dates and teacher assignment. Validate IDs, teacher department, and references. Ignore/reject changes to coverage and revision fields on this endpoint.
- `DELETE /subjects/:id` → HOD-only deletion; cascade units/topics and associated revision records.
- `PATCH /subjects/:subjectId/topics/:topicId/progress { completed, actualDate }` → assigned teacher only; actualDate is `YYYY-MM-DD` when covered, null when pending. Validate date, reject future actual dates, and clear actual date on pending.
- `PATCH /subjects/:subjectId/topics/:topicId/revision { revised }` → enrolled student only. Upsert a MongoDB revision record keyed by authenticated student ID + subject ID + topic ID (unique index). Never accept a student ID from the client. Return the persisted record. This must not modify teacher coverage.
- `POST /announcements { id, title, body }` → publish for permitted department.
- `POST /users { id, name, email, role }` → HOD-only invitation/creation. Backend handles secure account activation, password setup, duplicate validation, and department assignment.
- `DELETE /users/:id` → HOD-only department member removal.

Implement JWT verification, bcrypt password hashing, expiry/refresh rotation, request validation, rate limiting, department scoping, and authorization in Express. Frontend guards are navigation aids, not security boundaries. Never trust client roles, IDs, or subject assignments.

Axios sends credentials and an in-memory Bearer token. Enable credentialed CORS for the exact frontend origin and secure cookie settings appropriate to your deployment; add CSRF protection for cookie-authenticated mutations. Return 401 for expired/invalid sessions and 403 for denied actions. No token is stored in localStorage.

Deploy the frontend with SPA history fallback to `index.html` for `/student/*`, `/teacher/*`, `/hod/*`, and `/login`.

Run `pnpm exec tsc --noEmit && pnpm build` to verify. The original dashboard UI remains in `src/App.tsx`; role interfaces reuse its shell, typography, palette, and cards.

## Units, coverage and student revisions

Subjects include `units: [{ id, title }]` and a `topics` array whose items reference `unitId`. Topics have `{ id, title, unitId, completed, plannedDate?, actualDate?, revised? }`. Dates are date-only ISO strings. Empty planned dates mean unscheduled. Uncovered topics are overdue only when their planned date is before the current local calendar day; a subject is behind schedule when at least one topic is overdue. Legacy topics without a valid unit appear under General topics.

`GET /dashboard` must join the authenticated student's MongoDB revision records onto each topic as `revised`. Teacher `completed`/`actualDate` fields describe shared syllabus coverage and remain distinct from personal revision. HOD reports aggregate teaching coverage, never revisions. Return department teachers (id/name only if needed) to support assignment and attribution.

The frontend waits for successful API mutations before updating its state; errors leave existing state unchanged. Persist records in Express/MongoDB and return them on subsequent dashboard requests for cross-device restoration. Without a configured backend, changes are in-memory only; this project does not itself connect to MongoDB or claim durable persistence.
