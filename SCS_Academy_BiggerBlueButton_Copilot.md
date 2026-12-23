# SCS Academy | BiggerBlueButton live classes
**Implementation brief for GitHub Copilot Agent • 23 December 2026**

## Assignment

Read this entire brief, applicable repository instructions and the current PROJECT_CONTEXT.md if present. Inspect the actual repository, implement the changes, run tests and builds, fix regressions and report results. Continue beyond a plan. This brief is self-contained. Use the current code as the authority for paths, conventions and authorization. Preserve unrelated work. Never print credentials or production student data.

Deliver a teacher-led BIM class inside SCS Academy for a target of 200+ learners in one room, typically one hour daily. The teacher shares Revit, audio and optional webcam. Learners listen and use public text chat. Automatically record, archive privately on cPanel, offer authenticated replay, import attendance and notify enrolled learners. Keep recordings long term with an independent backup. Build for the existing React/Vite apps, Express backend and MongoDB. BiggerBlueButton hosts the BigBlueButton classrooms.

Keep a short LIVE_CLASS_PROGRESS.md with milestones, changed paths, tests, blockers and the next unfinished task. On a resumed run, verify the diff before continuing. Work locally with mocks when credentials are missing. Leave production deployment, purchases, real mass mail, destructive migrations and remote deletion to an authorized operator.

## 1. Inspect the existing system

Start with package manifests, lockfiles, scripts, git status, auth middleware, role checks, enrollment and installment access policy, email delivery, routes and tests. Locate these anchors from the December project notes. Adapt names if the code has moved.

| Area | Existing anchors to inspect | Change |
|---|---|---|
| Backend | backend/src/modules/live-classes/, live-class-utils.test.js | Extend validators, handlers and services using existing patterns |
| Admin | AdminLiveClassManagement.jsx, TeacherDashboard.jsx | Provider selector, scheduling, host controls, reports and recovery |
| Learner | LiveClassesPage at /live-classes, existing API client and protected routes | Waiting room, join, replay, personal attendance |
| Storage | CPANEL_FTPS_SETUP_SUMMARY.md, basic-ftp, private resume storage | Separate streaming transfer for videos with its own remote directory |
| Data | live_classes, sequences, enrollments, admin and teacher identities | Preserve numeric class IDs and all legacy links |

Trace GET /api/live-classes/learner, GET /api/live-classes/teacher and existing /api/live-classes/admin CRUD, options and cancellation. Retain response compatibility, filters, animations, navigation and existing permissions. Preserve login, checkout, billing, course access and current notification flows. Reuse existing components and dependencies where practical.

## 2. Establish provider capabilities

The provider's 22 December support reply confirms iframe embedding, student locks, automatic recording and callbacks. They recommend Silver for the target group and describe a separate annual-plan option for a custom domain in a new tab. Use the embedded classroom as the default. Keep SCS branding in the surrounding page. Only use supported in-room branding options.

Before enabling production, verify the account's API access, exact single-room limit including staff, recording quotas, export format, retention, and supported domains. Confirm cPanel allows long-term video storage, concurrent streaming and required traffic. Treat these as release checks. Continue implementing and testing local paths without credentials.

Use official references for the deployed version. Verify actual response shapes with sanitized staging fixtures.

- [BiggerBlueButton API](https://docs.biggerbluebutton.com/api/reference/)
- [Attendance CSV](https://docs.biggerbluebutton.com/api/attendance-reports/)
- [BigBlueButton API and recording callbacks](https://docs.bigbluebutton.org/development/api/)
- [Provider settings](https://biggerbluebutton.com/settings)

## 3. Configuration and persistence

Extend the existing configuration loader and example environment file. These are proposed server settings. Map existing equivalents instead of duplicating them.

```dotenv
BBB_ENABLED=false
BBB_API_URL=
BBB_SECRET=
BBB_RECORDING_CALLBACK_URL=
BBB_ALLOWED_FRAME_ORIGINS=
BBB_ALLOWED_EXPORT_HOSTS=
BBB_AUTO_RECORD=true
BBB_ARCHIVE_ENABLED=false
BBB_AUTO_DELETE_AFTER_BACKUP=false
CPANEL_RECORDINGS_REMOTE_DIR=
```

Use the canonical learner origin from server config for email links. Supply the exact HTTPS API base and secret from the provider on Render. Set the callback to the public backend route in section 5. Reuse CPANEL_FTPS_HOST, CPANEL_FTPS_TLS_SERVERNAME, CPANEL_FTPS_PORT, CPANEL_FTPS_USERNAME and CPANEL_FTPS_PASSWORD where appropriate. Keep the existing upload mode and resume directory unchanged. Keep all secrets out of VITE variables, browser bundles, Git and logs. Parse booleans strictly. If disabled, preserve manual classes. If required configuration is missing, fail the affected operation safely with an actionable admin message.

Use additive, repeatable migrations with dry-run counts and rollback notes. Inspect existing duplicates before creating indexes.

- **live_classes** — Keep current schedule, duration, course, teacher and derived status. Add provider (legacy default manual), stable assignedTeacherId, recording choice and optional current session reference. Accept a missing external URL for valid BBB classes only. Keep skipping incomplete legacy records. Resolve older teacher-name associations to verified account IDs before granting host access. Surface ambiguous mappings to an admin.
- **Session history** — Keep class ID, attempt number, unique external meetingID per occurrence, provider internalMeetingID, state, actual start/end and sanitized failure. Only one active attempt per class. A restart after a confirmed end gets a fresh attempt. Keep previous reports and recordings.
- **live_class_recordings** — Unique provider + recordID, class/session/course references, format, state, private object path, byte count, integrity evidence, duration, verification and backup timestamps, cleanup status and retry metadata. Keep signed URLs transient.
- **live_class_attendance** — Unique session + learner, first join, last leave, attended seconds, denominator, percentage, status and reconciliation flags. Keep replay progress separate by learner + recording.
- **Jobs** — Reuse an existing durable queue or use MongoDB jobs with unique deduplication keys, atomic claims, expiring leases, bounded retries and next-run indexes. Recover interrupted jobs after process restarts.

Review any course deletion cascade. Preserve archived media and ownership references under the retention policy, revoke student access when required and flag orphaned records for admin review.

## 4. Schedule and notify

Extend the class form for owner/course_manager within existing scope. Keep manual meetings available. For BBB select a course, assigned teacher, title, description, local date/time, duration and recording choice. Default to student listen-only with public chat. Validate required fields server-side. Interpret India schedules in Asia/Kolkata and store UTC. Save the schedule first. Create the provider meeting when the teacher starts.

After a successful write, enqueue one email per eligible enrolled learner. Deduplicate by class, schedule revision, event and recipient. Handle reschedule and cancellation, suppress stale queued mail and avoid notifying the whole course again on unrelated edits. Use existing templates, HTML escaping, plain-text fallback and delivery retry tracking.

Include course, class, teacher, date, time with zone, duration, description, Join Live Class and View Attendance. Link to authenticated SCS pages such as /live-class/:classId and /live-classes/:classId/attendance. Restore the intended local destination after login. Explain attendance is collected automatically. Never email a provider join URL or mark attendance from a link click.

## 5. Backend contract and meeting lifecycle

Use these proposed routes under /api, adapting existing equivalents. Validate IDs and ownership on every request. Use existing session/JWT, CSRF protection where applicable, rate limiting and standard error responses.

| Method and route | Permission and outcome |
|---|---|
| POST /live-classes/:id/start | Assigned teacher, create once or resume active session |
| POST /live-classes/:id/join | Eligible learner or assigned teacher, issue role-specific join |
| GET /live-classes/:id/status | Authorized participants, minimal state and next action |
| POST /live-classes/:id/end | Assigned host or authorized emergency administrator, audited |
| POST /live-classes/webhooks/recording-ready | Provider signature required, accept verified events only |
| GET /live-classes/:id/attendance | Learner sees self, scoped teacher/admin sees roster |
| GET /recordings | Filter by current course access, paginate |
| GET or HEAD /recordings/:id/stream | Recheck access, serve verified private media |
| PUT /recordings/:id/progress | Save caller's bounded playback position |
| POST /recordings/:id/retry | Authorized administrator, deduplicated recovery |

Implement a server-only provider adapter. Sign the exact serialized request per provider documentation with the supported checksum configuration. Enforce HTTPS, timeouts and bounded responses. Parse XML safely with external entities disabled. Check provider returncode even on HTTP 200. Handle CSV separately. Redact sensitive query strings, JWTs, join links and provider secrets.

1. On Start, reject cancelled, unauthorized or invalid schedules. Acquire an atomic start claim. Check isMeetingRunning/getMeetingInfo on retries. Reconcile ambiguous timeouts using the same meetingID. Prevent duplicate classrooms on double-clicks.
2. Call create with unique meetingID, title, record=true, autoStartRecording=true, allowStartStopRecording=false for automatic recording, and meta_bbb-recording-ready-url. Honor an authorized recording-off choice. Show recording notice before joining and in class.
3. For chat-only viewers set lockSettingsDisableMic=true, lockSettingsDisableCam=true, lockSettingsDisablePrivateChat=true, lockSettingsDisablePublicChat=false and lockSettingsLockOnJoin=true. Restrict screen sharing and presentation to the teacher. Verify actual permissions in both roles.
4. Persist internalMeetingID and confirmed state. Derive MODERATOR from authenticated assigned teacher and VIEWER from current enrollment and course entitlement. Ignore client-supplied role, meetingID, display identity and userID. Include stable opaque participant references. Use server-generated join links just in time, no-store responses and minimal browser retention. Check supported replay protections and document any link-sharing limits.
5. Show waiting state before host arrival. Schedule time alone cannot prove a meeting is running. Cache short status checks per session to avoid 200 simultaneous provider polls. Rejoin the same session after a refresh. Distinguish Leave from End for everyone. Confirm end via provider state, reconcile external ends and trigger attendance import independently of recording.

## 6. Build the classroom experience

Keep the existing design system, responsive navigation and loading states. Add accessible controls, keyboard focus, readable error states and a full-height classroom on mobile.

- Teacher dashboard shows assigned classes with Start, Rejoin, Leave, End for everyone with confirmation, View Attendance and Recording Status. Protect moderator actions server-side.
- Learner tabs show Live Now, Upcoming, Completed, Recordings and My Attendance. Show clear states for waiting, cancelled, ended, access expired, disconnected and provider unavailable. Provide retry without creating another meeting.
- Render the authorized join destination inside /live-class/:classId using a titled iframe. Restrict sources to verified HTTPS origins, including documented redirects. Configure CSP frame-src and Permissions Policy on the actual learner and admin hosts. Allow fullscreen and necessary media capabilities only for the relevant role and origin. Test teacher screen capture from a user gesture. Preserve existing security headers. Never attempt cross-origin DOM manipulation.
- Check desktop Chrome/Edge and mobile learner browsers. Test third-party cookie restrictions, blocked microphone, screen-share failures, fullscreen exit, refresh and network recovery. If embedding fails, show an actionable error and offer an explicitly selected authorized fallback only if configured. Avoid redirect loops.

## 7. Archive recordings reliably

Implement the following workflow in the backend and a durable worker.

1. Accept the standard form-encoded signed_parameters callback. Verify the documented HS256 JWT with the provider shared secret, pin the algorithm, validate applicable claims and map the event to a known session. Reject forged events. Quarantine mismatched IDs. Store the event/job durably before acknowledging it. Duplicate or delayed events must produce one logical import. Never fetch arbitrary callback URLs.
2. Query getRecordings for the specific meeting and match the expected recordID. Reconcile pending sessions periodically if callbacks are lost. Handle delayed processing, multiple parts, recording disabled, unavailable exports and empty results. Do not advertise a recording before verification.
3. **A playback page is not a downloadable MP4.** Verify the actual account export response using a short staging lesson. Use a documented MP4 download mechanism only. If absent, set export_required, retain the source, show admin instructions and support a verified manual import via the private storage workflow. Never scrape the player, guess an export URL or save HTML as video.
4. Stream from approved provider download hosts to a private cPanel directory outside public_html, using certificate-verified FTPS and passive mode as required. Validate redirect targets, block private network destinations, bound size and time, and refresh expired export links through the API. Use server-generated paths such as courses/{courseId}/{classId}/{recordId}.mp4 with validated safe components. Use backpressure and temporary .part files. Avoid whole-file RAM buffering and dependence on persistent Render local disk.
5. Verify transferred byte count and integrity with a trusted checksum or remote read-back comparison. Validate playable media and duration, finalize by rename, then publish the database record. Recover from crashes between rename and database update. On failure keep the original and retry with backoff. Surface exhausted retries and storage quota alerts.
6. Track backup independently from playback readiness. Keep automatic provider deletion **off by default**. Only allow cleanup after explicit enablement, verified private copy, successful playback, verified independent backup and matching provider record ID. Audit deleteRecordings and confirm the result. If unsupported, show an admin cleanup checklist. Never delete a provider copy during development or a failed import.

## 8. Protect replay and track progress

FTPS moves files. Playback needs an authenticated HTTP delivery layer. Implement a storage adapter for the actual host. Prefer a private origin supporting byte ranges behind authorization. If using backend streaming, verify efficient offset reads, bounded connections and cancellation on client disconnect. If unavailable, flag playback configuration as pending and keep media private. Document a compatible private origin option. Never expose permanent public paths or FTPS credentials.

Support HEAD, ordinary GET, valid single byte ranges with 206 and Content-Range, and unsatisfiable ranges with 416. Use correct MIME and length headers. Integrate with the existing auth model. If a native video element cannot send the application's bearer header, use an appropriately scoped secure session or short-lived authorized playback mechanism. Test seeking after expiry and cross-origin browser behavior.

Include title, teacher, date, duration, resume position, play/pause, ±10 seconds, speed, volume and fullscreen. Save progress periodically and on pause/end. Clamp positions to duration. Hiding download controls cannot prevent copying. Confirm bandwidth and concurrent playback performance separately from live-room capacity.

## 9. Reconcile attendance

Call getAttendanceReport by internalMeetingID after the session, parse the CSV with a proper parser and store UTC timestamps. Use Time Attended (s) for actual participation. A learner leaving and returning must not receive credit for the gap. Avoid double counting multiple tabs or overlapping sessions.

The documented CSV lists names but no guaranteed external account ID. Pass userID on join and verify whether participant events expose it. Prefer verified identity events. Otherwise assign a short unique opaque session reference in the server-generated display name and check it survives in the CSV. Keep unmatched or conflicting rows for review. Never auto-match by name alone. Protect exported spreadsheets against formula injection.

Use actual confirmed teaching time as the proposed denominator. For restarts merge valid teaching intervals and intersect attendance with them. Cap at 100%. Keep missing reports, ambiguous identities and zero-duration sessions pending. Mark absences only after successful reconciliation against the eligible roster. Proposed configurable threshold is 75%. For a 60-minute class, 45 minutes is Present, 30 is Partial and zero is Absent. Save policy and denominator for audit. Restrict individual reports to the learner and authorized staff.

## 10. Prove the implementation

Use repository test conventions, fake credentials, synthetic accounts, mocked provider responses and isolated temporary storage. Add regression tests for the existing live-class utilities. Run relevant backend tests, both frontend builds, lint and type checks where configured. Record exact commands, pass/fail counts and unexecuted checks.

| Test | Required result |
|---|---|
| Feature off, existing manual link, incomplete legacy row | Manual flow works, invalid data remains filtered |
| Schedule, edit, cancel, email retry | Correct recipients, time zone and deduplication |
| Two simultaneous starts, create timeout, refresh | One active meeting, same teacher resumes |
| Wrong teacher, forged role, expired installment access, guessed recording ID | Access denied without private metadata |
| Teacher plus two students with the same name | Teacher shares Revit, viewers chat only, attendance stays separate |
| Forged, duplicate, delayed and missing callback | Rejected or safely reconciled, no duplicate transfer |
| XML error, HTML playback URL, expired download | Safe failure or refreshed export, source retained |
| FTPS drop, disk full, worker restart, checksum mismatch | Recoverable job, no premature publication or deletion |
| Range seek, revoked access, progress resume | Correct HTTP responses and per-user isolation |
| Missing report, reconnect, two tabs, late report | Pending when uncertain, accurate attendance after reconciliation |
| Backup unavailable, delete flag off | No provider deletion |

### Staging and release checklist

- [ ] Document setup for obtaining the account API base and secret, deploying the HTTPS callback and configuring both frontend origins. Supply example values without secrets.
- [ ] Verify migrations on a disposable copy. Deploy compatible backend and worker first, followed by admin and learner apps. Enable for a test course before wider rollout.
- [ ] Run a short recorded class with two test learners. Confirm audio, readable Revit details, chat, attendee mapping, callback, real MP4 availability, FTPS integrity and protected replay. Use a mail sandbox.
- [ ] With explicit authorization, validate provider capacity for the planned class plus teacher. Simulate application join bursts against mocks. Confirm cPanel traffic policy and test replay capacity separately.
- [ ] Document alerts for stuck meetings, missing reports, export failures, queue age, storage and backup failures. Redact tokens and private learner information.
- [ ] Document rollback. Stop new BBB starts, allow active rooms to finish, preserve callbacks and pending transfers, disable cleanup, restore compatible UI and retain all data. Keep manual scheduling available.

## Final response expected from Copilot

Summarize what works in the learner, teacher and admin apps. List changed files, migrations, environment variable names, exact start/build/test commands, test outcomes and rollback steps. Separate locally verified behavior from provider-dependent checks. Give the operator a numbered staging walkthrough and name any exact missing permission or configuration. Do not claim a real MP4 transfer, 200-person class, live deployment or permanent backup without evidence.
