# SCS Academy / Skillpath Platform - Complete AI Project Context

Last verified against the repository: 2026-12-19

This file is the primary handoff document for AI agents working on this repository. It describes the implementation as it exists today. It is not a substitute for reading the affected source file before editing. When this document conflicts with source code or current deployment configuration, source code and deployed environment configuration are authoritative.

## 1. Project identity

- Product: SCS Academy training and learning platform.
- Repository/workspace name: `skillpath-platform`
- Primary subject: BIM, Revit, Navisworks, computational design, architecture/engineering/construction training, and related professional training.
- Git repository: `scstrainingacademy/learning-platform`
- Main branch observed: `main`
- Repository is a private npm workspaces monorepo.
- The implementation is split into three applications:
  1. learner-facing public React application;
  2. separate admin/teacher React application;
  3. Node.js/Express API.
- MongoDB is the persistent runtime database.
- The platform supports learner accounts, course management, enrollments, reviews, support, notifications, mock interviews, live classes, coupons/promotions, Razorpay checkout, file storage, and admin operations.

## 2. Repository map

```text
Tranning-Platfom/
├── package.json                 # npm workspaces and top-level dev/build scripts
├── package-lock.json            # npm lockfile
├── README.md                    # setup, environment, deployment, and API notes
├── PROJECT_CONTEXT.md           # this AI handoff document
├── CPANEL_FTPS_SETUP_SUMMARY.md # cPanel FTPS setup notes
├── .gitignore                   # excludes env files, node_modules, dist, and coverage
├── frontend/                    # public learner application
│   ├── public/
│   │   ├── images/
│   │   ├── videos/
│   │   ├── _redirects
│   │   └── logo.png
│   ├── src/
│   │   ├── app/App.jsx
│   │   ├── app/PageSkeleton.jsx
│   │   ├── features/courses/components/
│   │   ├── features/landing/components/
│   │   ├── features/landing/pages/
│   │   ├── features/learner/components/
│   │   ├── features/learner/pages/
│   │   ├── services/api.js
│   │   ├── services/cart.js
│   │   ├── index.css
│   │   └── main.jsx
│   ├── vite.config.js
│   └── package.json
├── admin/                       # admin and teacher application
│   ├── public/
│   ├── src/
│   │   ├── app/AdminApp.jsx
│   │   ├── auth/
│   │   ├── features/live-classes/
│   │   ├── pages/
│   │   ├── services/api.js
│   │   ├── index.css
│   │   └── main.jsx
│   ├── vite.config.js
│   └── package.json
└── backend/
    ├── src/
    │   ├── app.js
    │   ├── server.js
    │   ├── data/
    │   ├── modules/
    │   ├── scripts/
    │   └── utils/
    ├── package.json
    └── .env                     # local secret-bearing environment file; never commit
```

## 3. Technology stack

### Root

- npm workspaces
- `concurrently` for starting all development applications
- Package type: `"type": "module"`

### Learner frontend

- React 18
- React Router DOM 7
- Vite 6
- Tailwind CSS 4 with `@tailwindcss/vite`
- Framer Motion
- Lucide React
- No TypeScript; use JavaScript and JSX.
- Browser storage: `localStorage` and `sessionStorage`
- Google Identity Services loaded in-browser
- Razorpay Checkout JavaScript loaded by the checkout page

### Admin frontend

- React 18
- React Router DOM package is installed, but the admin app mainly uses URL search/history state and app-level state
- Vite 6
- Tailwind CSS 4
- Lucide React
- `react-image-crop`
- Imports and renders the learner profile page component for an admin learner-profile preview

### Backend

- Node.js 20 or newer
- ES modules
- Express 4
- MongoDB Node.js driver 6
- Multer for multipart uploads
- Nodemailer and/or Resend for email
- Twilio for SMS
- Google Auth Library for Google ID-token verification
- Cloudinary for legacy image storage
- `basic-ftp` for cPanel FTPS private storage
- Razorpay SDK
- Node built-in test runner

## 4. Root npm scripts

```bash
npm install
npm run dev
npm run build
npm start
npm run dev:frontend
npm run dev:admin
npm run dev:backend
```

Script behavior:

- `npm run dev` concurrently starts backend, frontend, and admin.
- `npm run dev:frontend` starts only learner frontend on port 5173.
- `npm run dev:admin` starts only admin frontend on port 5174.
- `npm run dev:backend` starts backend in Node watch mode.
- `npm start` starts the backend only.
- `npm run build` runs build scripts for all workspaces that define them.
- Backend has no compile step.

## 5. Local ports and routing

| Application | Local address |
| --- | --- |
| Learner frontend | `http://127.0.0.1:5173` |
| Admin frontend | `http://127.0.0.1:5174` |
| Backend health endpoint | `http://127.0.0.1:3001/api/health` |

Both Vite applications proxy `/api` requests to `127.0.0.1:3001`.

If the frontend receives an `/api` 502 or `ECONNREFUSED`, first verify:

1. MongoDB credentials and network access.
2. Backend startup succeeded.
3. `MONGODB_URI` is configured.
4. Backend is listening on port 3001.
5. Vite proxy configuration.

Frontend-only startup does not start the backend.

## 6. Learner/public frontend

### Entry points

- `frontend/src/main.jsx` creates the React root and renders `App`.
- `frontend/src/app/App.jsx` contains the learner/public router.
- `frontend/src/app/PageSkeleton.jsx` provides loading UI.
- `frontend/src/index.css` contains Tailwind import and shared customer-page styles.

### Learner routes

| Route | Component | Purpose |
| --- | --- | --- |
| `/` | `HomePage` | Homepage, marketing sections, featured courses, banners, support entry |
| `/courses` | `CoursesPage` | Search/filter public course catalogue |
| `/courses/:slug` | `CourseDetailsPage` | Course detail, curriculum, preview, reviews, purchase/enrollment |
| `/bim` | `BimPage` | BIM educational guide |
| `/about` | `AboutPage` | Organization and platform content |
| `/support` | `SupportPage` | FAQs and contact/support form |
| `/dashboard` | `MyLearning` | Learner courses and progress |
| `/live-classes` | `LiveClassesPage` | Learner live-class schedule |
| `/cart` | `CartPage` | Shopping cart |
| `/checkout` | `CheckoutPage` | Coupon/full payment, eligible course installments, Razorpay checkout, payment recovery |
| `/orders` | `PurchaseHistoryPage` | Order history and receipt downloads |
| `/profile` | `ScsProfilePage` | Learner profile |
| `/account-settings` | `AccountSettingsPage` | Profile, password, phone, 2FA, marketing preferences |
| `/payment-method` | `PaymentMethodPage` | Payment-method UI |
| `/login` | `AuthEntryPage` | Opens global login modal |
| `/privacy-policy` | `PrivacyPolicyPage` | Privacy policy |
| `/terms-and-conditions` | `TermsAndConditionsPage` | Terms |
| `/refund-policy` | `RefundPolicyPage` | Refund/cancellation policy |
| `*` | `PlaceholderPage` | 404-style page |

Routing uses `BrowserRouter`. `App.jsx` also:

- scrolls to top on route changes;
- renders the global `AuthModal`;
- renders cart feedback notifications;
- dispatches and consumes custom DOM events.

### Shared components

- `Navbar.jsx`: authentication state, account menu, cart count, navigation, mobile menu.
- `Footer.jsx`: footer information and contact/campaign links.
- `AuthModal.jsx`: OTP login/signup, password login, two-factor OTP login, Google sign-in.
- `CourseCard.jsx`: reusable course-card display.
- `DashboardSidebar.jsx`: learner dashboard navigation.

### Authentication browser state

Learner keys:

- `scs_session_token`: bearer token in `localStorage`
- `scs_user`: basic learner data in `localStorage`
- `scs_cart`: cart items in `localStorage`
- `scs_saved_courses`: saved-for-later courses in `localStorage`
- `scs_checkout_redirect`: checkout continuation flag in `localStorage`
- `scs_pending_payment`: pending Razorpay confirmation in `sessionStorage`

Important:

- Browser state is not authority. Backend verifies learner bearer tokens and database enrollment/payment state.
- The cart stores display/pricing data, but checkout prices and coupons are recalculated by the backend.
- Logging out removes learner token and user data; it does not necessarily remove cart unless the UI calls the cart helper.

Custom browser events used across components include:

- `scs-auth`
- `scs-auth-state`
- `scs-cart-updated`
- `scs-cart-feedback`
- `scs-contact-complete`

### Learner API client

`frontend/src/services/api.js`:

- reads `VITE_API_BASE_URL` or falls back to same-origin relative paths;
- reads the learner token from `localStorage`;
- adds `Authorization: Bearer <token>` when present;
- parses JSON and produces friendly request errors;
- exports `getJson`, `postJson`, `patchJson`, `deleteJson`, `uploadFile`, and `getBlob`.

Do not bypass this client unless a download or multipart flow requires a custom implementation.

### Cart behavior

`frontend/src/services/cart.js` manages cart and saved-course state.

Catalog cart IDs use `catalog-<numericId>`.
Mock-interview cart IDs use `mock-interview-<numericId>`.

The checkout rejects unknown or unsupported cart IDs and asks the user to remove them.

## 7. Admin/teacher frontend

### Entry and sessions

- `admin/src/main.jsx` creates the React root.
- `admin/src/app/AdminApp.jsx` chooses:
  - password-reset/login screen;
  - login screen when unauthenticated;
  - `TeacherDashboard` for a `teacher` role;
  - learner profile preview with `AdminDashboardPage` for `learnerProfile`;
  - regular role-aware `AdminDashboardPage`.
- `admin/src/auth/adminSession.js` stores the admin bearer token in `sessionStorage`.
- `admin/src/auth/useAdminSession.js` verifies `/api/admin-auth/me`, handles expiration, and signs out.
- Admin sessions expire after 8 hours.

### Admin roles

| Role | Scope |
| --- | --- |
| `owner` | Full administrative access |
| `course_manager` | Courses, curriculum, course content, mock interviews, live classes, learners, promotions |
| `support` | Support tickets, learner support actions, learner profile/status operations |
| `finance` | Financial analytics/orders/refunds/enrollments visibility |
| `teacher` | Teacher live-class list and assigned-class view |

Role restrictions in the React UI are only UX. Backend `requireAdminRoles` middleware is the security boundary.

### Admin navigation areas

The main dashboard includes:

- Dashboard overview and audit log
- Courses
- Live classes
- Homepage featured-course selection
- Learners
- Enrollments
- Analytics/reports
- Learning/course structure and curriculum
- Learner tools
- Payment/order tools
- Coupons and promotions
- CMS content
- Campaigns
- Support tickets
- Reviews
- Platform settings and integration status
- Admin sign-in/profile/security
- Admin account and role management

The current tool-panel IDs include `analytics`, `learning`, `learners`, `payments`, `content`, and `settings`. The exact role visibility is enforced in `AdminDashboardPage.jsx` and mirrored/checked again by backend routes.

### Admin API client

`admin/src/services/api.js`:

- reads `VITE_API_BASE_URL`;
- reads the admin token from `sessionStorage`;
- adds the bearer token;
- clears session state and dispatches `admin-session-expired` on HTTP 401;
- retries login 502 responses briefly;
- supports API JSON requests, blob downloads, and authenticated file downloads.

### Teacher dashboard

`TeacherDashboard.jsx` and `AdminLiveClassManagement.jsx` provide:

- current teacher account/session display;
- live classes assigned to or associated with the teacher;
- status-aware class display;
- live-class management controls for teacher-related operations.

## 8. Backend entry and middleware

### Server startup

`backend/src/server.js`:

1. loads `backend/src/app.js`;
2. calls `connectDatabase()` from auth service;
3. starts Express on `HOST` or `0.0.0.0`;
4. starts on `PORT` or 3001.
5. MongoDB connection failure sets process exit code instead of starting the HTTP listener.

### Express application

`backend/src/app.js` configures:

- `dotenv/config`
- `trust proxy = 1`
- CORS
- JSON body limit 10 MB
- URL-encoded body limit 10 MB
- raw JSON for the Razorpay webhook
- public health endpoint
- cPanel-backed public image endpoint
- feature route mounts
- global error middleware

Webhook raw-body handling is important:

```text
POST /api/payments/webhook
```

must receive raw bytes before `express.json()` is applied. Signature validation depends on the raw request body.

CORS allows:

- explicit `CORS_ORIGINS`
- `FRONTEND_ORIGIN`
- `ADMIN_APP_URL`
- `LEARNER_APP_URL`
- `VITE_LEARNER_SITE_URL`
- localhost/127.0.0.1
- `scstrainingacademy.com` and subdomains
- `scstrainingacademy.netlify.app` and subdomains

For a new production frontend domain, add it to the backend CORS configuration or environment allowlist.

### Error handling

The global middleware:

- maps Multer errors to 400 responses with upload-specific messages;
- maps JSON syntax errors to 400;
- logs unexpected errors;
- returns `error.statusCode || 500`;
- hides unexpected server error details behind a generic message.

Do not catch and silently return a fake success response. Reuse existing status/error conventions.

## 9. Backend module map

| Prefix | Module | Responsibility |
| --- | --- | --- |
| `/api/health` | app | health response |
| `/api/courses` | courses | public/admin catalogue, covers, homepage featured |
| `/api/mock-interviews` | mock-interviews | mock-interview catalogue and admin CRUD |
| `/api/enrollments` | enrollments | learner enrollment and learning list |
| `/api/auth` | auth | learner OTP/password/Google/profile/security/uploads |
| `/api/admin-auth` | admin-auth | admin login/session/security/admin users/profile |
| `/api/admin` | admin-workspace | overview, learners, enrollments, profiles, audit |
| `/api/admin/platform` | admin-platform | analytics, curriculum, CMS, coupons, promotions, reports, support |
| `/api/platform` | admin-platform public router | public CMS, course content, coupons, reviews |
| `/api/support` | admin-platform support router | public/authenticated support and learner reviews |
| `/api/payments` | payments | Razorpay orders, verification, refunds, receipts |
| `/api/notifications` | notifications | learner notification CRUD |
| `/api/live-classes` | live-classes | learner/teacher/admin live-class operations |
| `/api/images/:category/:filename` | app/cPanel storage | private cPanel-backed public image delivery |

## 10. Learner authentication

### Authentication methods

Learner sign-in supports:

- email or phone OTP login;
- email or phone OTP signup;
- password login;
- optional password setup/change;
- password + phone OTP two-factor login;
- Google ID-token sign-in;
- optional phone verification.

Identifiers:

- email must match a basic email pattern;
- phone must use E.164, for example `+919876543210`.

OTP details:

- six digits;
- 10-minute expiry;
- 60-second resend cooldown;
- maximum five incorrect attempts;
- challenge is identified by identifier and purpose;
- OTP is hashed before storage;
- OTP hash fallback secret is development-only if `OTP_SECRET` is absent.

Learner sessions:

- 30-day TTL;
- random 32-byte token shown once;
- SHA-256 OTP-hash helper also stores session token hash;
- MongoDB TTL index removes expired sessions;
- suspended users cannot authenticate.

Password details:

- password attempts and login policy are implemented in backend auth service;
- passwords are stored with salt/hash fields, not plaintext;
- inspect `backend/src/modules/auth/service.js` before changing password rules.

Google sign-in:

- frontend uses `VITE_GOOGLE_CLIENT_ID`;
- backend verifies against `GOOGLE_CLIENT_ID`;
- Google token must be an ID token with a verified email;
- Google identity is linked or created in MongoDB.

## 11. Admin authentication

Admin login sources:

- database-managed `admin_users`;
- environment-configured `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_ROLE`;
- additional environment accounts from `ADMIN_USERS_JSON`;
- secure database overrides for changed credentials.

Admin roles: `owner`, `course_manager`, `support`, `finance`, `teacher`.

Admin sessions:

- 8-hour TTL;
- token hash stored in `admin_sessions`;
- MongoDB TTL index removes expired sessions;
- token stored in browser `sessionStorage`;
- session is revalidated on app load.

Admin security features:

- one-time email-change OTP;
- 10-minute email-change OTP;
- password-reset email token;
- 30-minute reset-token TTL;
- 60-second resend cooldown;
- five incorrect OTP attempts;
- password reset link uses `ADMIN_APP_URL`;
- production reset links require HTTPS.

Owner-only operations include named admin account CRUD. Environment-configured accounts can have database overrides, but environment variables remain source identity.

## 12. MongoDB data model

Default database:

- `skillpath`
- overridden by `MONGODB_DB`

The implementation creates collections and indexes lazily. Core collections observed:

| Collection | Purpose |
| --- | --- |
| `users` | learner accounts |
| `profiles` | learner profile, photo, resume, settings |
| `sessions` | learner bearer-session records |
| `otp_challenges` | learner OTP challenges |
| `password_login_attempts` | password login attempt control |
| `courses` | course catalogue, status, cover, details, curriculum metadata |
| `enrollments` | learner course enrollments and progress |
| `mock_interviews` | mock-interview offerings |
| `live_classes` | live class schedules |
| `orders` | Razorpay and purchase records |
| `coupons` | discount rules and usage |
| `promotions` | timed homepage/course promotions |
| `course_reviews` | learner course reviews |
| `support_tickets` | public and authenticated support requests |
| `notifications` | learner notifications |
| `platform_settings` | homepage featured courses and platform settings |
| `content`-backed collections | CMS announcements/FAQs/content managed through admin |
| `sequences` | numeric ID allocation for courses, mock interviews, live classes |
| `admin_users` | database-managed admin accounts |
| `admin_sessions` | admin sessions |
| `admin_profiles` | admin profile and photo |
| `admin_auth_overrides` | email/password overrides |
| `admin_email_change_challenges` | admin email OTP |
| `admin_password_reset_tokens` | admin password reset tokens |
| `admin_audit_logs` | admin action audit history |

Enrollment records may additionally contain installment fields:

- `installmentPlan`: whether the enrollment uses installment payments;
- `installmentTotalMinor`: full course price in integer minor units;
- `installmentPaidMinor`: successfully captured amount in minor units;
- `installmentPaymentOrderIds`: Razorpay order IDs already applied;
- `nextInstallmentDueAt`: date/time when the next payment becomes payable;
- `purchasePrice` and `purchaseCurrency`: recorded purchase metadata.

Indexes include:

- unique learner identifiers, phone, and Google IDs;
- TTL indexes for OTP/session/reset records;
- unique course, mock-interview, live-class IDs;
- unique enrollment by course and learner;
- unique coupon codes;
- unique Razorpay order ID;
- unique pending installment settlement order per learner/course when settlement is in progress;
- support ticket status/update ordering;
- review course/status/update and one-review-per-user indexes;
- notification user/time and event-key uniqueness;
- live-class schedule/status ordering.

ID allocation:

- Courses, mock interviews, and live classes use numeric IDs in MongoDB `sequences`.
- Cart IDs prefix the numeric ID so the frontend can distinguish catalog courses and mock interviews.

Catalog initialization:

- Removes records that look like demo courses:
  - `demoKey` containing `demo`;
  - title beginning `DEMO:`;
  - specific legacy demo title.
- Removes related enrollments, live classes, reviews, promotions, coupons, and homepage settings.
- Rebuilds sequences from the highest existing numeric records.
- Public course list includes `status: 'published'` and legacy records with no `status`.
- Draft and archived courses are omitted from public course APIs.

Do not seed or overwrite production data casually. Read `persistent-store.js` before changing initialization or cleanup behavior.

## 13. Course and curriculum model

Course fields are defined by `validateCourse` and `courseFields` in the backend.

Required fields:

- `title`
- `category`
- `level`
- `duration`
- `hours`
- `price`
- `oldPrice`

Allowed course levels:

- `Beginner`
- `Intermediate`
- `Advanced`
- `Foundation`
- `Career Track`

Course types:

- `online`
- `offline`

Statuses:

- `draft`
- `published`
- `archived`

Course detail fields include:

- card description
- description
- instructor
- level/category
- course type
- duration/hours/lesson count
- lecture/assignment/project/practice durations
- image and color
- preview video URL
- brochure URL
- language
- learning outcomes
- course includes
- live batches
- instructor profile
- requirements
- audience
- certificate configuration
- recording access
- live status
- sections and lessons

Curriculum:

- course sections contain lessons;
- lessons contain title, description, video URL, duration minutes, and preview flag;
- public preview lessons can be visible before enrollment;
- full course content requires a matching enrollment.
- course content endpoint removes curriculum for users who are not entitled to it? It is the backend that decides preview vs enrolled content. Read `listCourseContent` before changing access behavior.

Course content API:

```text
GET /api/platform/courses/:courseId/content
```

It should return public preview and enrolled content according to current learner authorization.

## 14. Enrollment and live-class behavior

Standalone enrollment:

- requires a valid learner bearer token;
- only allows published courses;
- allows price `0` free courses;
- rejects paid courses with a redirect to secure checkout;
- stores one unique enrollment per learner/course;
- creates a notification only on first enrollment.

Enrollment progress:

- stored in `enrollments`;
- updated by course manager/owner backend routes;
- included in learner dashboard and admin enrollment views.

Live classes:

- associated with a course;
- include schedule, duration, teacher, meeting URL, status, and other class fields;
- derived status categories: upcoming, live, completed, cancelled;
- incomplete legacy records are skipped safely;
- learners see classes for their enrolled courses;
- teachers see classes associated with their account name or course instructor;
- owner/course-manager roles perform admin live-class CRUD.

## 15. Mock interviews

Mock interviews are separate purchasable cart items.

Public API only returns `published` interviews.

Fields include:

- type
- practice-for area
- interview day
- duration
- price/old price
- interviewer
- image and crop/zoom values
- status

Only owner/course-manager roles can manage mock interviews.

## 16. Support, reviews, and notifications

Support:

- public contact endpoint is rate-limited per IP:
  - 5 submissions per 15-minute window;
  - in-memory window state resets on process restart.
- authenticated support tickets require a learner token;
- public CMS support ticket submissions and ticket identity verification are available to support/owner roles;
- support can send a login code for a learner;
- public FAQ/announcement content can be loaded from CMS.

Reviews:

- learner review submission/deletion requires learner auth;
- review uniqueness is one per user/course;
- review visibility can be moderated by admin.

Notifications:

- learner-only endpoint;
- sorted newest first;
- limit is clamped to 1-50;
- notifications exclude wishlist entries;
- supports mark-read, read-all, and clear;
- notification IDs are MongoDB ObjectIds.

Notification types include account, course, enrollment, payment, and platform activity.

## 17. Payments and checkout

The code includes functional Razorpay integration:

- create payment order;
- validate coupon server-side;
- verify Razorpay HMAC signature;
- verify payment ID, amount, currency, and order ownership;
- capture authorized payment if needed;
- settle payment;
- grant course/mock-interview enrollments;
- increment coupon usage;
- create success/failure/pending notifications;
- retain order history;
- generate printable/receipt data;
- owner/finance refunds;
- webhook confirmation.

Course installments:

- Courses priced at ₹1,00,000 or more are eligible.
- Initial payment and every later payment are capped at ₹50,000.
- A smaller final payment covers the remaining balance.
- The next payment becomes due 30 days after each successfully captured payment.
- Installment enrollment starts after the first successful installment.
- Installments support exactly one course; mixed carts and mock interviews are not supported.
- Coupons cannot be combined with installment payments.
- The backend recalculates the total, paid amount, remaining balance, payment number, and due date.
- The backend rejects an installment order until the stored due date has arrived.
- Duplicate pending installment orders and duplicate captured installment application are guarded by MongoDB indexes/updates and payment-order IDs.
- Checkout shows the installment schedule and blocks payment while the next due date is in the future.
- Course-detail and learning pages show the outstanding balance and next due date.

Security and authority:

- Cart display prices are not authoritative.
- Backend fetches or recalculates course/interview prices.
- Coupon eligibility and discount are recalculated server-side.
- Standalone free-course enrollment is handled separately.
- Paid courses cannot be enrolled through the free enrollment endpoint.
- Payment signature, captured status, amount, and currency are checked.

Checkout UI:

- requires learner login;
- loads Razorpay Checkout;
- stores pending payment data in `sessionStorage`;
- retries confirmation when the page loads with saved pending payment data;
- clears the full cart after full-payment confirmation;
- removes only the installment course from the cart after a confirmed installment;
- calls `/api/payments/failure` if available.

Razorpay webhook:

```text
POST /api/payments/webhook
Header: x-razorpay-signature
Event: payment.captured
```

Uses `RAZORPAY_WEBHOOK_SECRET`, not `RAZORPAY_KEY_SECRET`.

Payment caveat:

The public Terms and Privacy pages currently contain legacy/demo language claiming enrollment and checkout are incomplete. The implementation also contains MongoDB-backed enrollments and Razorpay order/payment logic. Do not update or rely on the public legal copy without a business/legal decision.

The Refund Policy is a detailed customer-facing policy, but product/payment status must be confirmed before it is treated as a live commercial policy.

## 18. File and media storage

### Cloudinary legacy mode

Default upload mode is legacy.

Used for:

- course cover uploads;
- profile photos where cPanel FTPS is not enabled;
- some existing public media migration paths.

Course cover upload:

- JPEG, PNG, or WebP;
- 5 MB max;
- owner/course-manager only;
- existing image URL can also be stored without uploading.

Learner avatar:

- JPEG, PNG, or WebP;
- 2 MB max;
- stored in Cloudinary or cPanel/private storage depending on configuration.

Learner resume:

- max 5 MB;
- existing legacy data may be stored in MongoDB;
- cPanel FTPS storage can be used for private resume files.

Admin avatar:

- JPEG, PNG, or WebP;
- 2 MB max;
- private admin profile photo.

### cPanel FTPS mode

Set `UPLOAD_FILE_STORAGE=cpanel-ftps`.

Private directories:

- learner avatars: `profile_photos/`
- admin avatars: `admin_profile/`
- learner resumes: `resumes/`
- public migrated images: category-based folders

Public cPanel image endpoint:

```text
GET /api/images/:category/:filename
```

It serves a private cPanel file through the API and sets a public cache header.

Image migration script:

```bash
npm run migrate:cpanel-images --workspace @skillpath/backend -- --dry-run
npm run migrate:cpanel-images --workspace @skillpath/backend
```

Read `src/scripts/migrate-cpanel-images.js` and `CPANEL_FTPS_SETUP_SUMMARY.md` before running the real migration.

Private profile and resume endpoints require learner/admin auth. Existing Cloudinary or MongoDB data remains readable; migration is not automatic.

## 19. Environment variables

Never copy real values or credentials into code, docs, screenshots, or chat. `.env` and `.env.*` files are excluded by `.gitignore`, except `.env.example`.

### Server/database

- `MONGODB_URI`
- `MONGODB_DB`
- `PORT`
- `HOST`
- `NODE_ENV`
- `CORS_ORIGINS`
- `FRONTEND_ORIGIN`
- `LEARNER_APP_URL`
- `VITE_LEARNER_SITE_URL`
- `ADMIN_APP_URL`
- `PUBLIC_API_URL`

### Learner/admin auth

- `OTP_SECRET`
- `GOOGLE_CLIENT_ID`
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`
- `ADMIN_ROLE`
- `ADMIN_USERS_JSON`

### Email

- `RESEND_API_KEY`
- `RESEND_FROM`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_SECURE`
- `SMTP_USER`
- `SMTP_PASSWORD`
- `SMTP_FROM`
- `SMTP_CONNECTION_TIMEOUT`
- `SMTP_GREETING_TIMEOUT`
- `SMTP_SOCKET_TIMEOUT`
- `SUPPORT_EMAIL`

Email delivery prefers Resend when `RESEND_API_KEY` exists. If it fails and SMTP credentials exist, backend falls back to SMTP. If no delivery provider is configured, OTP/email features fail explicitly.

### SMS

- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`
- `TWILIO_FROM_NUMBER`

### Payments

- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`

Use test keys locally. Do not expose server secrets in frontend variables.

### Cloudinary

- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`

### cPanel FTPS

- `UPLOAD_FILE_STORAGE`
- `CPANEL_FTPS_HOST`
- `CPANEL_FTPS_TLS_SERVERNAME`
- `CPANEL_FTPS_PORT`
- `CPANEL_FTPS_USERNAME`
- `CPANEL_FTPS_PASSWORD`
- `CPANEL_FTPS_REMOTE_DIR`

FTPS:

- TLS verification is required;
- IP hosts may require the certificate DNS name;
- passive FTP connectivity must work from the deployed backend;
- the password belongs only in deployment secrets;
- the remote directory should be outside `public_html`.

### Frontend

- `VITE_API_BASE_URL`
- `VITE_GOOGLE_CLIENT_ID`
- `VITE_RAZORPAY_KEY_ID` (the implementation mainly obtains Razorpay key ID from the backend response)
- `VITE_LEARNER_SITE_URL`

`VITE_*` variables are public after build. Never use them for secrets.

## 20. API reference

### Health and public

```text
GET  /api/health
GET  /api/courses
GET  /api/courses/homepage-featured
GET  /api/mock-interviews
GET  /api/platform/content
GET  /api/platform/courses/:courseId/content
GET  /api/platform/courses/:courseId/reviews
POST /api/platform/coupons/validate
POST /api/support/contact
GET  /api/images/:category/:filename
```

### Learner auth

```text
POST /api/auth/request-otp
POST /api/auth/verify-otp
POST /api/auth/google
POST /api/auth/password-login
GET  /api/auth/profile
PATCH /api/auth/profile
PATCH /api/auth/profile/notifications
PATCH /api/auth/profile/security/password
POST /api/auth/profile/phone/request-otp
POST /api/auth/profile/phone/verify-otp
POST /api/auth/profile/security/two-factor/request-otp
POST /api/auth/profile/security/two-factor/verify-otp
POST /api/auth/profile/avatar
GET  /api/auth/profile/avatar
DELETE /api/auth/profile/avatar
POST /api/auth/profile/resume
GET  /api/auth/profile/resume
DELETE /api/auth/profile/resume
```

### Learner learning/support/payments

```text
GET  /api/enrollments/my
POST /api/enrollments
GET  /api/live-classes/learner
GET  /api/notifications
PATCH /api/notifications/:id/read
POST /api/notifications/read-all
POST /api/notifications/clear
POST /api/support/tickets
POST /api/support/reviews
DELETE /api/support/reviews/:courseId
POST /api/payments/create-order
POST /api/payments/verify-signature
POST /api/payments/failure
GET  /api/payments/my-orders
GET  /api/payments/my-orders/:id/receipt
POST /api/payments/webhook
```

### Admin auth

```text
POST /api/admin-auth/login
POST /api/admin-auth/password-reset
GET  /api/admin-auth/me
POST /api/admin-auth/logout
GET  /api/admin-auth/account/profile
PATCH /api/admin-auth/account/profile
GET  /api/admin-auth/account/profile/photo
DELETE /api/admin-auth/account/profile/photo
POST /api/admin-auth/account/email/request
POST /api/admin-auth/account/email/verify
POST /api/admin-auth/account/password-reset
GET  /api/admin-auth/users
POST /api/admin-auth/users
PATCH /api/admin-auth/users/:id
DELETE /api/admin-auth/users/:id
```

### Admin workspace/platform

```text
GET  /api/admin/overview
GET  /api/admin/audit-log
GET  /api/admin/learners
GET  /api/admin/learners/:id/profile
GET  /api/admin/learners/:id/avatar
GET  /api/admin/learners/:id/resume
PATCH /api/admin/learners/:id/profile
POST /api/admin/learners/:id/request-login-code
PATCH /api/admin/learners/:id/status
GET  /api/admin/enrollments
PATCH /api/admin/enrollments/:id/progress

GET  /api/admin/platform/analytics
GET  /api/admin/platform/reports/export
GET  /api/admin/platform/learners
POST /api/admin/platform/enrollments
PATCH /api/admin/platform/enrollments/:id/progress
DELETE /api/admin/platform/enrollments/:id
POST /api/admin/platform/enrollments/:id/transfer
GET  /api/admin/platform/courses/:courseId/sections
POST /api/admin/platform/courses/:courseId/sections
PATCH /api/admin/platform/courses/:courseId/sections/:sectionId
DELETE /api/admin/platform/courses/:courseId/sections/:sectionId
POST /api/admin/platform/courses/:courseId/sections/:sectionId/lessons
PATCH /api/admin/platform/courses/:courseId/sections/:sectionId/lessons/:lessonId
DELETE /api/admin/platform/courses/:courseId/sections/:sectionId/lessons/:lessonId
POST /api/admin/platform/courses/import
GET  /api/admin/platform/coupons
POST /api/admin/platform/coupons
PATCH /api/admin/platform/coupons/:id
GET  /api/admin/platform/promotions
POST /api/admin/platform/promotions
DELETE /api/admin/platform/promotions/:id
GET  /api/admin/platform/settings
PUT  /api/admin/platform/settings
POST /api/admin/platform/content-banner-image
GET  /api/admin/platform/content/:type
POST /api/admin/platform/content/:type
PATCH /api/admin/platform/content/:type/:id
DELETE /api/admin/platform/content/:type/:id
POST /api/admin/platform/campaigns/send
GET  /api/admin/platform/support/tickets
PATCH /api/admin/platform/support/tickets/:id
DELETE /api/admin/platform/support/tickets/:id
POST /api/admin/platform/support/tickets/:id/verify-identity
POST /api/admin/platform/support/tickets/:id/login-code
GET  /api/admin/platform/reviews
```

### Course, interview, and live-class admin APIs

```text
GET  /api/courses/admin
GET  /api/courses/admin/homepage-featured
POST /api/courses/image
POST /api/courses
PUT  /api/courses/admin/homepage-featured
PATCH /api/courses/:id
DELETE /api/courses/:id

GET  /api/mock-interviews/admin
POST /api/mock-interviews
PATCH /api/mock-interviews/:id
DELETE /api/mock-interviews/:id

GET  /api/live-classes/teacher
GET  /api/live-classes/admin/options
GET  /api/live-classes/admin
POST /api/live-classes/admin
PUT  /api/live-classes/admin/:id
POST /api/live-classes/admin/:id/cancel
DELETE /api/live-classes/admin/:id

GET  /api/payments/orders
POST /api/payments/orders/:id/refund
```

For exact query parameters, request bodies, and validation rules, read the relevant `routes.js` and `controller.js`.

## 21. Authorization rules

Learner routes call `getAuthenticatedUser(token)` and inspect MongoDB session/user state.

Admin routes call `getAdminSession(token)` and optionally `requireAdminRoles(...)`.

Admin role matrix:

- owner:
  - full platform administration;
  - settings;
  - admin account management;
  - audit log;
  - analytics/export;
  - refunds.
- course_manager:
  - course/catalog/curriculum;
  - mock interviews;
  - live classes;
  - learner/enrollment visibility;
  - promotions/coupons.
- support:
  - learner profiles/status;
  - support tickets;
  - reviews/content access;
  - enrollment visibility.
- finance:
  - analytics/export;
  - orders/refunds;
  - enrollment visibility.
- teacher:
  - teacher live-class endpoint/dashboard.

Never implement authorization only in React. Always repeat enforcement in backend middleware/controller.

## 22. UI and styling conventions

Learner frontend:

- Tailwind CSS 4 utilities.
- Uses warm cream, burgundy, brown, orange, navy/blue for customer pages.
- Shared customer page classes in `frontend/src/index.css`.
- Marketing and landing sections frequently use custom CSS.
- Static media should live in `frontend/public/images` or `frontend/public/videos`.
- Root-relative paths are used for public assets, for example `/images/logo.png`.
- Framer Motion is used for some animated sections.

Admin frontend:

- Tailwind CSS 4 utilities.
- Custom violet palette mapping in `admin/src/index.css` to brand burgundy/orange.
- Dense management table/card layout.
- Several campaign/settings surfaces deliberately override rounded corners.
- Live-class dialogs use custom overlay/dialog animations.
- Shares `ScsProfilePage` with learner frontend.

Before changing global styles, inspect the target component and both desktop/mobile behavior.

## 23. Static assets

Learner/public static assets:

- `frontend/public/images/`
- `frontend/public/videos/`
- `frontend/public/logo.png`

Admin/static assets:

- `admin/public/logo.png`
- `_redirects`

There are many static landing media files, including:

- course guidance images;
- industry/software partner logos;
- About-section imagery;
- story and learning section backgrounds;
- course preview and hero videos;
- instructor imagery.

For public assets, preserve root-relative URL paths. Do not move a media file unless all references are updated.

## 24. Tests and validation

Backend tests use Node's built-in test runner.

Current test files:

- `backend/src/modules/live-classes/live-class-utils.test.js`
- `backend/src/utils/validation.test.js`
- `backend/src/modules/admin-platform/contact-email.test.js`
- `backend/test/installments.test.js`

The installment tests cover:

- ₹1,00,000 threshold eligibility;
- ₹50,000 payment cap and smaller final balance;
- the 30-day due-date interval.

Test command:

```bash
npm test --workspace @skillpath/backend
```

Focused builds:

```bash
npm run build --workspace @skillpath/frontend
npm run build --workspace @skillpath/admin
```

Full build:

```bash
npm run build
```

Known build behavior:

- Vite may emit large-chunk warnings.
- A warning does not necessarily indicate a build failure.
- Backend has no compile step.

Smallest relevant validation:

- backend logic: run backend tests and targeted Node test file when possible;
- frontend-only change: build the relevant frontend/admin workspace;
- cross-workspace API change: build both frontend and admin plus run backend tests;
- route/auth change: verify relevant API manually and inspect role middleware.

## 25. Known discrepancies and stale areas

AI agents must not assume these pages are more current than implementation:

1. Privacy Policy and Terms & Conditions currently say:
   - accounts/login are demo or do not create accounts;
   - demo enrollment is server-memory data;
   - checkout/payment is not complete.

2. The implementation now has:
   - MongoDB learner users/sessions/profiles;
   - MongoDB enrollments;
   - Razorpay order/signature/webhook/refund logic;
   - Razorpay course installments for eligible courses;
   - MongoDB order history and receipts.

3. Do not automatically edit legal text unless explicitly requested. If payment/legal status is part of the change, ask the user to confirm current public claims and compliance requirements.

4. Refund Policy is detailed and may conflict with actual deployment/status. Treat it as content requiring legal/business review.

5. Privacy Policy contains placeholder or legacy content such as Lorem Ipsum in its contact section; do not expand or preserve placeholder copy unless the task specifically involves that page.

6. `README.md` is setup/reference documentation but may lag source behavior. Source code is authoritative for route and validation details.

7. `frontend/src/features/landing/pages/PaymentMethodPage.jsx` is a placeholder "Coming soon" page.

8. Installment checkout has been implemented, but overdue-access enforcement is incomplete. The UI describes overdue access as paused and blocks another payment until the due date, while the course-content endpoint currently uses enrollment as the access switch and does not server-enforce overdue paid access. Do not describe overdue access as automatically paused until this is implemented and tested end-to-end.

## 26. Working agreements for AI agents

1. Read relevant route, controller/service, frontend API client, and UI component before editing.
2. Make surgical changes. Avoid unrelated formatting/refactors.
3. Preserve existing app patterns and naming.
4. Keep server validation and authorization in the backend.
5. Never trust client prices, cart totals, coupon values, admin role, enrollment state, or payment state.
6. Recalculate or verify business values server-side.
7. Do not invent course titles, prices, durations, schedules, instructors, certificates, or job outcomes; use current MongoDB/API data or ask.
8. Do not commit secrets or environment files.
9. Do not put server credentials in `VITE_*` variables.
10. For a payment change, check key configuration, webhook setup, order ownership, signature validation, amount/currency, and idempotency.
11. For auth change, inspect session TTL, challenge TTL, attempts, role middleware, and account suspension behavior.
12. For upload change, inspect Multer limits/filter and both legacy/cPanel storage paths.
13. For course change, preserve published/draft/archived behavior and public preview rules.
14. For live-class change, preserve complete-record filtering and derived status behavior.
15. For user-facing copy, distinguish implementation state from business guarantees.
16. Preserve public and private API boundaries.
17. Add focused tests for behavior changed by the patch.
18. Run the smallest relevant build/test and report warnings separately from failures.
19. Inspect git diff after editing.

## 27. Change-impact checklist

Before implementing:

- Which workspace is affected: frontend, admin, backend, or all?
- Is MongoDB schema/index behavior changed?
- Is authentication or authorization affected?
- Is public/draft/archived status affected?
- Is a payment or enrollment amount authoritative?
- Is a webhook or callback involved?
- Is file storage legacy or cPanel?
- Does the change add or remove an API route?
- Does CORS or Vite proxy need updating?
- Does the public page need navigation/footer updates?
- Does admin role visibility need backend route protection?
- Does the change require environment variables?
- Are existing browser storage keys affected?
- Is the public legal/status copy now misleading?
- What is the smallest test/build that proves the change?

## 28. Before a deployment

Verify:

- `MONGODB_URI` and `MONGODB_DB` are set correctly;
- backend is started on the intended host/port;
- frontend/admin build API URLs are correct;
- CORS origins include deployed domains;
- MongoDB network allowlist includes the backend host;
- Google client IDs match frontend/backend and authorized origins;
- email provider credentials are valid;
- Twilio credentials are set only if phone OTP is required;
- Razorpay test/live mode is intentional;
- webhook URL and `RAZORPAY_WEBHOOK_SECRET` are configured;
- Cloudinary credentials or cPanel FTPS mode are intentional;
- cPanel passive ports and TLS certificate name are reachable;
- admin environment/database credentials are secure;
- public legal copy matches deployment status;
- static public asset URLs remain valid.

## 29. Debugging quick reference

### API unavailable

- Check backend process.
- Check MongoDB connection.
- Check `/api/health`.
- Check Vite proxy.
- Check CORS for production domains.

### Learner login fails

- Verify identifier format.
- Check OTP_SECRET and email/SMS provider.
- Check account status.
- Check learner session TTL.
- Check password/two-factor state.

### Admin login fails

- Check `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_ROLE`, or `ADMIN_USERS_JSON`.
- Check database-managed `admin_users`.
- Check overrides/status.
- Check 8-hour session or sessionStorage state.

### Course missing publicly

- Check status:
  - `published` is public;
  - `draft` and `archived` are not public;
  - legacy no-status courses may still be public.
- Check demo-course cleanup initialization.
- Check course ID and homepage featured settings.

### Payment stuck

- Check `RAZORPAY_KEY_SECRET`;
- check webhook secret;
- check webhook event and signature;
- verify order ownership;
- verify amount/currency/payment status;
- inspect `sessionStorage` pending payment;
- inspect order status in MongoDB.
- For installments, check `installmentTotalMinor`, `installmentPaidMinor`, `nextInstallmentDueAt`, and `installmentPaymentOrderIds`;
- verify no duplicate pending installment order exists;
- verify that the installment is for exactly one eligible course and is not using coupons or mock-interview items.

### Upload fails

- Check Multer max size.
- Check MIME type.
- Check Cloudinary credentials.
- Check cPanel FTPS remote directory, TLS, passive mode, certificate hostname, and password.

### Live class missing

- Check complete live-class record fields.
- Check course status/association.
- Check enrollment for learner.
- Check teacher name/account/profile/course instructor.
- Check derived status and schedule.
