# Live Class Progress

Last updated: 23 December 2026

## Milestones

- Existing manual live-class scheduling, learner/teacher/admin listings, email queue and cPanel FTPS storage inspected.
- Added a server-only BiggerBlueButton adapter with strict HTTPS/boolean configuration and safe XML parsing.
- Added newly created teacher/admin accounts and published teacher profiles to live-class teacher dropdown options.
- Removed the manual-provider option from the new-class UI; new classes use BiggerBlueButton.
- Blocked teacher start actions before the scheduled start time in both UI and server.
- Added course image, title, and description to teacher assigned-class cards.
- Added learner polling that shows “Class ended” and moves the class to completed after End for Everyone.
- Fixed explicit `completed` status so it cannot be overwritten by schedule-derived `live` status after End for Everyone.
- Added BBB start, join, status, end and recording-callback routes.
- Added session and durable callback-job MongoDB structures.
- Added learner and teacher classroom iframe entry points.
- Added an additive live-class migration with dry-run support.
- Added BBB configuration and JWT verification regression tests.

## Changed paths

- `backend/src/modules/live-classes/bbb-provider.js`
- `backend/src/modules/live-classes/controller.js`
- `backend/src/modules/live-classes/routes.js`
- `backend/src/modules/live-classes/live-class-utils.js`
- `backend/src/modules/live-classes/bbb-provider.test.js`
- `backend/src/modules/live-classes/live-class-utils.test.js`
- `backend/src/scripts/migrate-live-classes.js`
- `backend/package.json`
- `frontend/src/features/learner/pages/LiveClassesPage.jsx`
- `admin/src/features/live-classes/AdminLiveClassManagement.jsx`
- `admin/src/pages/TeacherDashboard.jsx`
- `backend/src/app.js`
- `.env.example`

## Verification
- Backend focused live-class tests: 9 passed, 0 failed.
- Learner production build: passed.
- Admin production build: passed.
- Both builds reported existing chunk-size warnings only.

Pending provider/environment verification:

- Run migration dry-run against a disposable/staging database.
- Verify the real BBB API response shape and callback signature.
- Verify recording export/MP4 access and cPanel transfer.
- Verify real attendance reconciliation and protected range playback.
- Verify the 200-person room and replay capacity with the provider.

## Provider configuration

Use secure Render environment variables:

- `BBB_ENABLED`
- `BBB_API_URL`
- `BBB_SECRET`
- `BBB_RECORDING_CALLBACK_URL`
- `BBB_AUTO_RECORD`
- `BBB_ARCHIVE_ENABLED`
- `BBB_AUTO_DELETE_AFTER_BACKUP`
- `PUBLIC_API_URL`
- `LEARNER_APP_URL`
- `ADMIN_APP_URL`

Do not place the BBB secret in source, browser variables or chat.

## Next unfinished task

Complete recording import/export, FTPS range streaming, attendance CSV reconciliation and backup deletion safeguards, then run the staging walkthrough.
