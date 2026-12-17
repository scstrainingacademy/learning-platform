# SCS Academy Platform — AI Project Context

This document is a working orientation guide for AI assistants and developers. Use it to understand the repository before making changes. Source code and runtime data remain authoritative; this document is a summary, not a substitute for checking the relevant implementation.

## 1. What this platform is

This repository contains the SCS Academy training platform: a public learning and course-discovery website, a learner area, an admin application, and an Express API. The platform is focused on BIM (Building Information Modeling) and related digital workflows for the architecture, engineering, and construction sector.

The site includes BIM learning material and a dynamic course catalogue. Course records, course descriptions, curriculum, prices, schedules, instructors, and media can be managed through the platform; do not assume that values visible in one local database are permanent product facts.

The codebase contains integrations for authentication, course management, enrollments, notifications, support, media storage, and payments. **Important status caveat:** the current Privacy Policy and Terms & Conditions describe the website/course enrollment as a developing demonstration platform and say checkout/payment processing is not complete. Treat this public legal copy as a product-status disclosure. Do not tell users a payment, enrollment, schedule, certification, or job outcome is live or guaranteed without confirming current deployment and business requirements.

## 2. Repository layout

This is a private npm workspaces monorepo:

```text
/
├── package.json                  # Workspace scripts
├── package-lock.json
├── README.md                     # Setup, deployment, environment, and API reference
├── PROJECT_CONTEXT.md            # This AI-oriented overview
├── frontend/                     # Learner-facing React/Vite website
├── admin/                        # Admin/teacher React/Vite application
└── backend/                      # Express API and MongoDB integrations
```

### Learner-facing frontend

Key locations:

- `frontend/src/main.jsx` — client entry point.
- `frontend/src/app/App.jsx` — React Router, global authentication modal, and route table.
- `frontend/src/features/landing/pages/` — public landing, courses, About, support, BIM guide, policies, and account-facing pages.
- `frontend/src/features/landing/components/` — shared public navigation, footer, authentication, and contact form.
- `frontend/src/features/learner/pages/` — dashboard, live classes, and purchase history.
- `frontend/src/features/learner/components/` — learner dashboard navigation.
- `frontend/src/features/courses/components/` — reusable course-card UI.
- `frontend/src/services/api.js` — shared learner API client; attaches the learner session token from local storage.
- `frontend/public/images/` and `frontend/public/videos/` — root-served static media.

The frontend uses React 18, React Router 7, Vite 6, Tailwind CSS 4 through the Vite plugin, Framer Motion, and Lucide icons. Most page styling follows the existing Tailwind utility-class patterns. The marketing palette commonly uses warm cream, brown, burgundy, and orange accents; check the target page before introducing new colors or layout conventions.

### Admin application

Key locations:

- `admin/src/main.jsx` and `admin/src/app/AdminApp.jsx` — admin entry and session-based screen selection.
- `admin/src/pages/AdminDashboardPage.jsx` — main role-aware dashboard and management panels.
- `admin/src/pages/TeacherDashboard.jsx` — teacher-specific experience.
- `admin/src/auth/` — admin session, login, and session hooks.
- `admin/src/services/api.js` — API client that adds the admin bearer token and handles expired sessions.
- `admin/src/features/live-classes/` — live-class management.

The admin app is a separate Vite application. It shares the learner profile page by importing it from `frontend/src/`.

### Backend

Key locations:

- `backend/src/server.js` — loads the Express app, connects to MongoDB, and starts the HTTP server.
- `backend/src/app.js` — CORS, body parsing, health/media endpoints, API route mounting, and centralized error handling.
- `backend/src/modules/` — feature routes and controllers.
- `backend/src/data/persistent-store.js` — MongoDB-backed catalog initialization, indexes, ID sequences, and audit recording.
- `backend/src/data/seed.js` and `store.js` — seed/in-memory data utilities; do not assume these replace the MongoDB runtime catalog.
- `backend/src/utils/` — mail, image/file storage, Cloudinary, cPanel FTPS, and validation helpers.

The backend is Node.js ESM, requires Node 20 or newer, and uses Express 4 and the official MongoDB driver.

## 3. Application routes

### Learner/public website

Routes are declared in `frontend/src/app/App.jsx`:

- `/` — marketing homepage, featured courses, learning-path sections, and shared navigation/footer.
- `/about` — About SCS Training Academy.
- `/courses` and `/courses/:slug` — dynamic catalogue and course detail/curriculum pages.
- `/bim` — public BIM learning guide.
- `/support` — FAQs and support/contact form.
- `/privacy-policy`, `/terms-and-conditions`, `/refund-policy` — policy pages; refund policy is currently a placeholder.
- `/dashboard` — learner learning area.
- `/cart`, `/checkout` — course/interview selection and checkout UX.
- `/orders` — purchase history and receipts.
- `/live-classes` — learner live-class list.
- `/profile`, `/account-settings`, `/payment-method` — profile and account settings.
- `/login` — dispatches the global authentication UI.

The navbar and footer are shared across public pages. Update `App.jsx` when adding a route, and wire it into navigation only when appropriate.

### Admin application

The admin UI runs separately from the learner router. `AdminApp.jsx` selects login, teacher dashboard, or the role-aware admin dashboard based on the admin session and current URL.

Main management areas in `AdminDashboardPage.jsx` include:

- Reports and analytics
- Course content and course details
- Learners, learner profiles, and enrollments
- Orders, refunds, coupons, and promotions
- CMS content, announcements, and campaigns
- Support tickets and course reviews
- Settings and admin access
- Live-class management

Admin roles are `owner`, `course_manager`, `support`, `finance`, and `teacher`. Backend route guards are authoritative; hiding a UI control is not a substitute for server-side authorization. `teacher` users have a dedicated dashboard and live-class routes.

## 4. Main platform capabilities

### Course discovery and learning

- Public course catalogue and homepage featured-course selection.
- Course details, published curriculum, preview lessons, and enrolled-learner content.
- Admin-managed course details, status, cover images, curriculum, and homepage selection.
- BIM educational content and tool/workflow explanations.
- Course catalogue data is dynamic. Prefer API/database values over hard-coded course names, prices, durations, or schedules.
- Public course APIs expose published courses (and older records without a status); drafts and archived courses are not public.
- Preview lessons can be visible before enrollment; full course content depends on enrollment.

### Learner accounts

- Sign-in/sign-up by email or phone OTP.
- Password sign-in, Google sign-in, profile management, optional password setup, and optional phone-based two-factor verification.
- Profile photo and resume upload/download/removal.
- Learner course dashboard, enrollment progress, notifications, live classes, purchase history, and receipts.
- Optional email-marketing consent is separate from required service messages.

### Support and engagement

- Public support/contact form and FAQs.
- Authenticated support tickets and course reviews.
- Mock interview listings.
- Learner notifications for platform activity.
- Admin-managed support, content, promotions, and email campaigns.

### Payments and enrollment

The repository includes Razorpay order creation, signature checks, payment webhooks, order history, receipt generation, and admin refund handling. Amounts/coupon eligibility are recalculated server-side and payment verification is performed by backend code.

However, current public legal pages say checkout and enrollment are demonstration functionality and payment processing is not complete. Before changing payment-related copy or diagnosing a live transaction, check the deployed service, environment configuration, webhook configuration, and current legal/product status.

## 5. Backend API map

All API paths are mounted in `backend/src/app.js`. Detailed route declarations live in each module's `routes.js`.

| API area | Route prefix | Main responsibility |
| --- | --- | --- |
| Health | `/api/health` | Service health response |
| Courses | `/api/courses` | Public/admin course catalogue, featured courses, course CRUD, image upload |
| Auth | `/api/auth` | Learner OTP, Google/password login, profile, security, photo/resume |
| Admin auth | `/api/admin-auth` | Admin login/session, profile, email/password recovery, admin-user management |
| Enrollments | `/api/enrollments` | Learner enrollments and progress |
| Course content | `/api/platform/courses/:courseId/content` | Published course curriculum, previews, enrolled content |
| Platform content | `/api/platform` | Public CMS content, reviews, coupons, and platform data |
| Admin workspace | `/api/admin` | Analytics, learners, enrollments, progress, audit log |
| Admin platform | `/api/admin/platform` | Course sections/lessons, CMS, promotions, reviews, coupons, settings, and management functions |
| Payments | `/api/payments` | Orders, verification, webhook, receipts, admin refunds |
| Mock interviews | `/api/mock-interviews` | Public and admin mock-interview catalogue |
| Live classes | `/api/live-classes` | Learner, teacher, and admin live-class operations |
| Notifications | `/api/notifications` | Learner notifications, read/clear actions |
| Support | `/api/support` | Contact, ticket, and review-related requests |
| Images | `/api/images/:category/:filename` | Public cPanel-backed image delivery |

Use the relevant feature module rather than adding unrelated handlers to `app.js`. `backend/README` is represented by the root `README.md`, which has a more extensive endpoint list.

## 6. Data and integrations

### MongoDB

MongoDB is the persistent database; the default database name is `skillpath` (`MONGODB_DB` can override it). Core collections include users, profiles, sessions, OTP challenges, courses, enrollments, orders, coupons, mock interviews, live classes, notifications, support tickets, course reviews, admin users/profiles/sessions, platform settings, and audit logs. Some course curriculum is embedded in course documents.

The database is initialized by `backend/src/modules/auth/service.js` and `backend/src/data/persistent-store.js`; indexes, TTL behavior, and cleanup logic live there. Avoid changing collection behavior without checking all readers/writers and existing indexes.

### External services

The codebase supports:

- MongoDB for application data.
- Google Identity Services / Google OAuth token verification for learner sign-in.
- SMTP via Nodemailer for OTP, support, and admin email workflows.
- Twilio for SMS OTP.
- Razorpay for payment/order integration.
- Cloudinary for image uploads in the default storage path.
- Optional explicit FTPS/cPanel storage for profile photos, resumes, and migrated public images.

Relevant environment-variable *names* include:

- Database/server: `MONGODB_URI`, `MONGODB_DB`, `PORT`, `HOST`, `CORS_ORIGINS`.
- Learner auth: `OTP_SECRET`, `GOOGLE_CLIENT_ID`.
- Email/SMS: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, `SUPPORT_EMAIL`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`.
- Admin: `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_ROLE`, `ADMIN_USERS_JSON`, `ADMIN_APP_URL`.
- Payments: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`.
- Media: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
- Optional FTPS: `UPLOAD_FILE_STORAGE`, `CPANEL_FTPS_HOST`, `CPANEL_FTPS_TLS_SERVERNAME`, `CPANEL_FTPS_PORT`, `CPANEL_FTPS_USERNAME`, `CPANEL_FTPS_PASSWORD`, `CPANEL_FTPS_REMOTE_DIR`.
- Frontend build: `VITE_API_BASE_URL`, `VITE_GOOGLE_CLIENT_ID`.

Never put actual credentials, tokens, private keys, or production URLs containing secrets in this document or in frontend code. Frontend variables are public once bundled; never put server secrets in a `VITE_*` variable.

## 7. Local development and validation

Run commands from the repository root unless noted:

```bash
npm install
npm run dev
npm run build
npm test --workspace @skillpath/backend
```

`npm run dev` starts the API, learner frontend, and admin app together:

| App | Local URL | Default port |
| --- | --- | --- |
| Learner frontend | `http://127.0.0.1:5173` | 5173 |
| Admin application | `http://127.0.0.1:5174` | 5174 |
| Backend API | `http://127.0.0.1:3001/api/health` | 3001 |

Both Vite apps proxy `/api` to `127.0.0.1:3001`. A Vite `ECONNREFUSED` or 502 for `/api/*` usually means the backend is stopped or failed to start (often MongoDB/environment configuration); frontend-only startup does not start the API.

Useful focused commands:

```bash
npm run dev:frontend
npm run dev:admin
npm run dev:backend
npm run build --workspace @skillpath/frontend
npm run build --workspace @skillpath/admin
npm test --workspace @skillpath/backend
```

The root `npm run build` builds all workspaces that define a build script. Backend tests use Node's built-in test runner; current focused tests are under `backend/src/**`.

The image migration script is operational, not a routine validation command:

```bash
npm run migrate:cpanel-images --workspace @skillpath/backend -- --dry-run
npm run migrate:cpanel-images --workspace @skillpath/backend
```

Read `README.md` and the script before running a non-dry-run migration.

## 8. Working agreements for AI-assisted changes

1. Read the relevant route, component, API client, and tests before editing. Keep changes scoped to the user's request.
2. Preserve existing behavior and UI patterns. Shared learner/public UI belongs in `frontend/`; admin-only management belongs in `admin/`; server validation and access control belong in `backend/`.
3. Keep authorization checks on the server. Do not trust client-supplied prices, enrollment state, role, or payment status.
4. Treat course catalogue values, curriculum, prices, duration, dates, instructors, certification, and job outcomes as data/business facts. Do not invent them; check the current source or ask for confirmation.
5. Surface errors using existing patterns. Avoid silent catches, fake successful fallbacks, and broad unrelated refactors.
6. Do not commit credentials or personal data. Use environment-variable placeholders in docs and keep real secrets in deployment secret stores.
7. Run the smallest relevant test/build after code changes. A successful frontend build may still show the known Vite large-chunk warning; report it without treating it as a build failure.
8. For deployment, full environment setup, endpoint details, and storage/payment configuration, consult `README.md`.

## 9. Source-of-truth guide

- Product behavior: implementation in the relevant frontend/backend modules.
- Available course titles, prices, schedules, and published curriculum: current MongoDB/API data, not this document or static marketing copy.
- Current public claims and product-status caveats: `frontend/src/features/landing/pages/TermsAndConditionsPage.jsx` and `PrivacyPolicyPage.jsx`.
- Local setup, environment, deployment, and integration configuration: root `README.md`.
- Frontend routes: `frontend/src/app/App.jsx`.
- Backend middleware and route mounts: `backend/src/app.js`.
