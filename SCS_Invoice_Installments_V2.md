# SCS Academy | Full payment and installment billing • V2

Use this as the single implementation brief. It supersedes the earlier invoice prompt. Read the latest PROJECT_CONTEXT.md (uploaded copy PROJECT_CONTEXT(2).md) and this entire file before editing. If both context versions exist, use the one documenting installmentPaymentOrderIds and the 30-day rule.

Act as the senior engineer responsible for this change. Work inside my existing repository. Implement the automated billing system across the learner app, backend, background processing and admin app. Make the actual edits, add migrations, run checks, fix regressions and deliver a setup guide. Continue after planning. Do not stop at a design, example, scaffold or list of proposed files.

Target repository: scstrainingacademy/learning-platform, npm workspace skillpath-platform. This brief incorporates the 19 December 2026 PROJECT_CONTEXT handoff. It is a specification for editing the actual checkout, not evidence of deployed behavior.

## 1. Start with the repository

Read applicable AGENTS.md files, PROJECT_CONTEXT.md if present, README, workspace manifests, lockfile and relevant tests. Check git status and preserve unrelated and uncommitted work. The following map comes from the project overview. Resolve differences against the working tree.

- Node 20+ ESM, Express 4, official MongoDB driver, npm workspaces. Keep existing conventions. Avoid adding another ORM or replacing authentication.
- Inspect backend/src/app.js for middleware order, backend/src/modules/ for /api/payments, orders, coupons, enrollments, refunds, settings, role checks and audit, and backend/src/utils/ for Nodemailer and cPanel FTPS.
- Trace /cart, /checkout and /orders through frontend/src/app/App.jsx, the learner feature pages and frontend/src/services/api.js. Find every current receipt button, success state, deep link and email.
- Trace admin/src/app/AdminApp.jsx, admin/src/pages/AdminDashboardPage.jsx, admin/src/auth/ and admin/src/services/api.js. Check actual finance permissions.
- Locate the current receipt generator and format, stored receipts, payment verification, raw webhook body handling, enrollment side effects, notifications, mock interview purchases and existing refund actions. Identify what can be extended. Keep old URLs, existing receipt access and API consumers working. Do not create a competing checkout, second webhook route, duplicate receipts or two confirmation emails.
- Record the current flow, planned edits and baseline check results in a short progress checklist. Keep it updated across phases. Proceed with implementation. If context runs low, record exact remaining work and commands in the repository so another session can resume.

Work locally using synthetic data, sandbox credentials when available and isolated test databases. Never print credentials, send real customer mail, capture real funds, issue real refunds, deploy, change live dashboards, run production migrations or rewrite legal policies. The overview mentions demo checkout disclosures. Keep demo and live records, numbering, provider keys, recipients and storage isolated. Preserve existing live behavior behind a staged rollout flag. Flag any conflict between implementation and public disclosures in the release checklist.

### Required integration map

Verify these contracts against the current controllers and clients. Capture baseline response fixtures and write regression tests before modifying the payment path. Mark proposed additions separately from existing routes.

| Existing contract | Required integration |
| --- | --- |
| POST /api/platform/coupons/validate and POST /api/payments/create-order | Preserve coupon preview and final server recalculation. Extend order creation with validated billing and totals. Keep the existing Razorpay key ID response. Inspect current rupee and paise units before converting. |
| POST /api/payments/verify-signature | Preserve ownership checks, HMAC validation and existing capture-if-needed logic. On timeout fetch current status before any retry. Never run a second capture in the invoice worker. |
| POST /api/payments/webhook | Preserve raw bytes before express.json(), x-razorpay-signature and payment.captured. Both this route and verify-signature must reach the same settlement function. Other event types below are additions to verify and configure. |
| POST /api/payments/failure | Record an attempt only. A browser dismissal or delayed failure must not cancel a captured order. Preserve pending recovery. |
| GET /api/payments/my-orders | Extend existing results additively with billing status and allowed actions. Keep old response shape and identifiers. Never embed PDF bytes or archive paths. |
| GET /api/payments/my-orders/:id/receipt | Inspect current media type and preserve the existing printable receipt contract. If already compatible, serve the archived PDF through this handler. If JSON or HTML, retain it and add a separate authorized PDF operation. Both views must use the same source snapshot. |
| GET /api/payments/orders and POST /api/payments/orders/:id/refund | Extend current owner/finance tools. Link adjustments only to authoritative outcomes. Preserve existing eligibility and access rules. No refund initiation from retry or download. |
| GET and PUT /api/admin/platform/settings | Integrate owner-only billing controls. Preserve unrelated platform settings. Use protected separate storage if current settings leak to a public or wider response. |
| GET /api/admin/platform/reports/export and GET /api/admin/audit-log | Reuse reporting and audit conventions. Keep audit visibility owner-only even when finance can see a document timeline. |
| POST /api/enrollments | Preserve standalone free enrollment and rejection of paid items. Never issue a fake captured receipt for a free enrollment. |

Proposed additions only when the existing operations cannot satisfy the contract: GET /api/payments/my-orders/:id/billing, GET /api/payments/my-orders/:id/documents/:documentId/pdf and POST /api/payments/my-orders/:id/documents/:documentId/resend. Use the project's actual order identifier and verify document-to-order-to-buyer association every time. Put matching staff operations under the guarded payments/orders namespace. For status return order, payment, fulfillment, document and mail states, safe reference, allowed actions and retry guidance. For processing return a clear pending state. Return 202 for queued work, 429 with retry guidance for throttling, and a consistent non-disclosing response for inaccessible records. Ensure parameter routes do not shadow existing paths.

### Execution order

1. Prove current checkout and legacy receipts with baseline tests. Build the billing settings, quote and snapshot behind a feature flag.
2. Complete one working vertical slice first. Use a test purchase, verified settlement, durable job, original PDF, private retrieval in PurchaseHistoryPage and captured test email. Trace one full payment and a complete multi-payment course through all stages.
3. Finish multi-item flows, finance controls, optional verification, adjustments, reports, scheduled recovery and historical compatibility. Finish all requested phases even if one external credential is missing.
4. Run the full acceptance matrix and document only actual results. Keep BILLING_PROGRESS.md with each phase, affected paths, tests, decisions and remaining blockers.

## 2. Outcome and business configuration

For an ordinary fully paid purchase that qualifies for immediate invoicing, confirm payment and fulfill the purchased items once. Create one original branded paid document per order, display it at confirmation and in /orders, archive it privately and automatically email the PDF. Retrying a job, refreshing the page, resending or downloading must retain the same number, content and original bytes. A PDF, email or storage failure must never reverse a confirmed payment or require the buyer to pay again.

Build versioned Billing Settings using existing settings infrastructure. Include a readiness screen listing missing values, an owner-only edit and preview workflow, audit history, effective dates and separate test configuration. Protect numbering and tax changes from concurrent edits. Keep secrets outside the UI.

| Group | Required decisions or values |
| --- | --- |
| Seller | Legal entity, SCS Academy trade name, approved logo, registered address, state and code, country, PIN, support email, phone, website, optional company identifiers and authorized authentication details |
| Tax | Registration status and GSTIN as applicable, course/service tax category, SAC, effective rate or explicit exemption, inclusive/exclusive price, approved place-of-supply rules, reverse charge, rounding, applicable statutory fields |
| Documents | Applicable type, approved financial-year series and last used number, time zone Asia/Kolkata, approved footer and policy URL, treatment of advances, installments, refunds and corrections |
| Delivery | Verified sender, support destination, learner website origin, private archive configuration, retry and retention policy, optional verification QR |

Never guess the legal name, tax status, place of supply, 18% rate, SAC, existing number sequence or tax exemption. Use conspicuously watermarked TEST / SAMPLE data only in tests and previews. Provide an actionable readiness error before enabling new live billing when required inputs are absent. For money already captured, preserve fulfillment and queue a visible billing-review exception until resolved.

Implement document selection for approved scenarios. A non-GST seller uses a commercial invoice or receipt without GST collection. A registered taxable sale uses a tax invoice. Handle applicable exempt/composition supplies as bills of supply. Treat payment acknowledgment and tax issuance as separate events where required. For advances or installments, link payment receipts or applicable vouchers to the order and adjust against the final invoice without billing twice. Do not introduce a new installment checkout. Gate unsupported cases for review before accepting them. A mandatory e-invoice requires successful IRP registration, IRN and official signed QR before final issue. If provider details are missing, expose this as a blocked integration with an explicit interface and tests. Never fabricate IRP results or silently substitute an ordinary PDF. Have accounts review the applicable rules and issuance deadlines before rollout.

## 3. Checkout, pricing and order snapshot

Use JavaScript/JSX, React 18, Tailwind 4 and the existing CheckoutPage and cart.js. In full-payment mode support catalog-<numericId> and mock-interview-<numericId> independently, including a mixed cart where the numeric IDs match. Retain unknown-ID rejection. Use actual selling price and verify the meaning of oldPrice before displaying any discount. Never double-count promotional savings. Preserve published, legacy and archived visibility rules for new purchases. Historical invoices must remain readable after a product is archived.

1. Add accessible billing details before Razorpay opens. Prefill editable profile data. Collect name, email, contact as needed, address, city, state/code, PIN and country. Provide “Buying for a business?” with legal name, GSTIN where applicable, billing email and registered address. Separate billing recipient from enrolled learner. Save defaults only by explicit choice. Validate on both sides, including state, PIN and GSTIN structure. Format checks alone do not verify registration.
2. Extend the existing server quote. Accept product IDs and coupon input. Reload authoritative eligibility, prices, discount limits, access rights and tax settings. Reject unsupported destinations or missing tax decisions clearly. Bind a versioned quote to the authenticated user, cart and billing details. If price, details or tax change before order creation, show revised totals for confirmation. Invalidate stale quotes.
3. Calculate in integer paise with deterministic decimal or rational tax arithmetic. Allocate cart discounts by eligible line and distribute leftover paise deterministically. Calculate each applicable tax component using approved rules. Preserve inclusive totals. For exclusive prices add tax once. Show original, discount, taxable base, tax split, final INR total and paid amount consistently. Never deduct gateway fees from the customer invoice.
4. Store an immutable purchase snapshot before payment, linked to internal and provider order IDs. Include seller and buyer, billing recipient, items, batch or interview references, quantity, prices, discount allocation, tax inputs and breakdown, configuration version and currency. Prevent repeated submissions from creating duplicate payable orders. Support retries after failed attempts and existing coupon reservation logic.
5. Test examples only, assuming 18% and the stated allocation. ₹15,000 less ₹5,000 before exclusive tax yields ₹10,000 taxable and ₹11,800 due. Approved intra-state split gives ₹900 + ₹900, inter-state gives ₹1,800 IGST. ₹11,800 inclusive at that rate stays ₹11,800. Include mixed-rate carts, fractional paise, zero-price enrollments and invalid coupons.

## 3A. Existing installment checkout | mandatory implementation

Apply this section to every installment purchase. It takes precedence over generic full-payment examples, coupon handling, cart cleanup, document count and fulfillment language elsewhere. The updated project handoff describes an existing installment flow. Extend that flow in place. Do not build another EMI system, add auto-debits, collect interest, charge late fees, introduce prepayment or change who can enroll.

### Trace and preserve these rules

Read backend/test/installments.test.js first. Search the repository for installmentTotalMinor, installmentPaidMinor, installmentPaymentOrderIds and nextInstallmentDueAt. Follow all writes and reads through the pricing, order, capture, enrollment, notification, checkout, CourseDetailsPage, MyLearning and PurchaseHistoryPage paths. Identify actual request fields before editing. Verify the database safeguards by running integration tests. Do not infer provider partial-payment support. Multiple installment orders belong to one course purchase.

| Decision | Required behavior |
| --- | --- |
| Eligibility at initial purchase | Existing server price threshold is ₹1,00,000 inclusive of the boundary (10,000,000 paise). Keep the exact price basis found in source. Reject an ineligible installment request on the backend. Do not change an existing plan when the catalog price changes. |
| Cart | Exactly one eligible course. Reject coupons, multiple courses, mock interviews and mixed carts in installment mode, even through direct API calls. Clear stale coupon previews when switching modes. Normal full payment retains existing eligible carts and discounts. |
| Amount | Enforce the server's existing scheduled amount, at most ₹50,000 (5,000,000 paise) per capture including the first, with the smaller remainder last. Reject client overrides. Never add a tax surcharge above this cap or allow a negative or zero payable order. |
| Timing | Next payable instant is 30 days after the preceding successful capture. Use a trusted timestamp following the existing server rule. Do not substitute order creation, webhook delivery, retry or PDF generation time. Persist the result once. Reject early attempts, permit payment at the boundary and after. Never infer automatic collection. |
| Access | First confirmed installment activates the existing enrollment. Later installments preserve enrollment identity, progress, lessons and access. Do not increment coupon counts, reset progress or replay the first enrollment notification. |
| Completion | At zero remaining, mark the plan fully paid, clear nextInstallmentDueAt, remove the pay button and reject further orders. Keep every prior receipt. |

**Known discrepancy.** The handoff reports that overdue access is described as paused in UI while the content endpoint checks enrollment only. Do not introduce a lockout or promise automatic suspension. Use “Payment overdue” with an action to complete the due payment where appropriate. Flag the separate access-policy decision for review. The placeholder PaymentMethodPage is outside this checkout flow. Leave it alone.

### Data ownership, retries and consistency

1. Preserve enrollment fields installmentPlan, installmentTotalMinor, installmentPaidMinor, installmentPaymentOrderIds, nextInstallmentDueAt, purchasePrice and purchaseCurrency. Verify the actual type and units of each. Treat installmentPlan as a flag where applicable. Do not use the boolean as a plan identifier. Use a stable purchase identifier linking the first order, the enrollment when available, all subsequent orders and documents. Never group solely by course ID or email. Do not create a second mutable balance authority.
2. Before the first payment, freeze the approved plan total, pricing/tax basis, seller, bill-to and product snapshot. On later payments resolve the same buyer and plan from the authenticated session. Derive amounts and sequence from stored facts. Preserve existing plans if current price, course publication or billing settings change. Where legacy tax data is missing, flag review and keep historical access. Do not invent values, retrospectively charge tax or silently convert a student to a different plan.
3. Reuse the unique pending settlement order guard per learner/course. Handle double clicks, two tabs, network loss and expired attempts. Reuse a valid pending order for that installment or return its recovery state. Check authoritative provider status before retiring a pending attempt. Prevent a simultaneous full-price purchase from billing the same outstanding obligation twice.
4. On verified capture compare currency and amount with the specific installment order, not the whole course. Require the correct learner, course, plan, provider order and expected sequence. Atomically apply each Razorpay order ID once under the existing guard. Persist a unique provider payment reference too. Compare the expected prior balance to the stored state before updating. Save installment number, captured amount, timestamp, paid-before, paid-after, remaining-after and next due at that moment alongside durable document work. One real capture conflicting with a previously settled installment goes to reconciliation, never silently discarded or automatically applied to the next installment.
5. A replay of an applied order must return its own receipt and snapshot without moving today's balance or due date. A stale callback for installment 1 arriving after installment 3 must not restore installment 1's state. Keep current plan status separate from historical receipt status. Recover missing billing work for an applied order without applying the money again. Do not send duplicate emails on callback/webhook races.
6. Audit legacy plans read-only before migration. Compare distinct applied order IDs, captured sums, paid amount, total, next due and existing receipts. Produce an exception report for missing orders, duplicated IDs, unknown units, overpayments and inconsistent data. Do not zero balances, change due dates or infer historic capture dates from today's clock. Test restart and repeat migration.

### Tax documents, receipts and the final statement

Every accepted installment needs a downloadable payment acknowledgment reflecting only that capture. Give it a unique receipt reference or use an approved combined document that provides the same acknowledgment. Associate it with the individual payment and the purchase. Do not assume every payment creates a new tax invoice. Use a separate uniqueness rule for each document type and taxable supply scope.

- Configure an accounts-approved invoice timing and allocation policy. Support linking payments to an existing full purchase invoice, approved staged invoices, or applicable advance vouchers adjusted on invoicing. Do not decide the legal issuance date from the final payment date alone. Track mandatory invoice issuance tasks independently of receipt jobs. Do not collect GST again on money already invoiced. If instructions are missing, preserve verified payment evidence and show billing review. Never fabricate a tax document.
- Confirm whether the existing course price is the gross payable amount. Store base, component taxes and gross distinctly. If exclusive pricing is authorized for new plans, show the entire tax-inclusive payable schedule before checkout and validate each charge against the cap. Do not silently reinterpret installmentTotalMinor or alter a contract already in progress. If the pricing basis conflicts with the current implementation, block that new configuration pending approval.
- For approved proportional allocations use integer paise and cumulative rounding, with the final slice absorbing residual paise. Reconcile allocated base plus taxes to the corresponding gross and cumulative totals to the approved plan. Never compute fresh tax on a receipt that merely settles an issued invoice. Separate invoiced value, tax, receipts, applied advances and cash collected in reports.
- After the last payment make one final paid statement available with payment history, total received, zero balance and references to applicable issued invoices. Reuse a suitable final document if it already contains this information. If a full invoice exists, link it unchanged. A statement must never book a second sale. Bundle final documents into one confirmation email per payment where feasible.
- Refunds link to the exact installment capture and original document. Track gross captures, confirmed refunds, net cash and approved contractual adjustments separately. Never automatically reopen a settled plan, demand repayment, shift the due date or revoke access based solely on a refund. Flag unresolved balance effects for finance review.

### What a learner and finance staff should see

- Checkout shows total payable, paid to date, amount due now, balance after this payment, installment number, and dates. Future dates dependent on actual payment are estimates. Clearly distinguish waiting, due, overdue, verification pending, paid installment and paid in full. Re-fetch authoritative state when a timer expires. CourseDetailsPage and MyLearning should agree with checkout.
- Success page headline for a partial plan should read “Installment 2 received” with “Partially paid” on the course balance. On the last capture show “Course paid in full”. Use “Download receipt” and “View payment history”. Show invoice links only for actually issued invoices.
- Each A4 PDF and email must distinguish “This payment” from “Total paid to date”. Show purchase reference, receipt number, course, installment number, capture date and transaction reference, full agreed amount, cumulative paid, remaining and next payable date as of that capture. Do not label the entire course PAID while there is a balance. Never rewrite an old receipt to reflect later payments.
- Group /orders by purchase with an expandable timeline of captures, document links, separate resend actions and a final summary. Keep all original order references accessible. Present a Pay installment action only when allowed, routing to existing checkout. Never expose another learner's receipt by substituting a sibling order or document ID.
- In admin payments, filter by full payment, installment, due, overdue, completed and exceptions. Show a single purchase total per plan, amount collected in the selected period, cumulative paid, outstanding and next due. Drill down to orders, documents, delivery attempts and adjustments. Use a consistent as-of timestamp for aging. Do not sum repeated course totals from receipt rows.

### Required deterministic test fixtures

Use a fake server clock and test-only data. Amounts below are agreed gross INR payable, with no additional charges. Dates assume on-time capture at the same time of day. Use actual timestamps for the assertions.

| Capture | This payment | Cumulative paid | Remaining | Next payable |
| --- | ---: | ---: | ---: | --- |
| 1 on 19 Dec 2026 | ₹50,000 | ₹50,000 | ₹1,50,000 | 18 Jan 2027 |
| 2 on 18 Jan 2027 | ₹50,000 | ₹1,00,000 | ₹1,00,000 | 17 Feb 2027 |
| 3 on 17 Feb 2027 | ₹50,000 | ₹1,50,000 | ₹50,000 | 19 Mar 2027 |
| 4 on 19 Mar 2027 | ₹50,000 | ₹2,00,000 | ₹0 | None |

- Assert four distinct capture acknowledgments, one course enrollment, four applied order IDs, ₹2,00,000 collected, zero outstanding, no fifth order, and one final summary. Compare with one full payment of the same approved gross without coupon. Never count the statement as revenue. Download receipt 1 after capture 4 and verify unchanged bytes.
- ₹99,999.99 is below threshold if fractional prices are supported. Test ₹99,999, ₹1,00,000, ₹1,00,001 and ₹1,25,500. The last schedule is ₹50,000 + ₹50,000 + ₹25,500. Test one paise remaining at the arithmetic layer. Verify the same guards through direct requests.
- Test one millisecond early, exact due time, late capture, retry after failure, year and fiscal boundaries, two concurrent requests, unexpected duplicate real capture, no payment before due and no balance movement on failed payment. A second capture delayed by five days shifts its next due by five days. A delayed webhook for an on-time capture does not.
- Test coupon and mixed-cart rejection in installment mode and continued full-payment support. Verify scs_pending_payment recovery, installment-only cart removal and preservation of unrelated items. Verify new pricing does not change a historical plan. Test partial refunds, missing archive, unavailable mail provider and a crash after applying installment 2.
- Run node --test backend/test/installments.test.js from the repository root plus the full workspace checks below. Extend the tests beyond the existing three pricing and timing checks. Supply test PDFs for an intermediate receipt, smaller final payment and settled statement. Record evidence in BILLING_PROGRESS.md.

## 4. Verify Razorpay and fulfill exactly once per purchase

- Use the existing backend order ID saved for this buyer to verify the Checkout signature with Razorpay's official integration. Do not accept a client-selected order ID as authority. Fetch authoritative payment/order data server-side when needed. Match order binding, account/environment, currency, amount and captured status. An authorized payment alone is pending. Do not change the account's capture mode.
- Verify webhook signatures against the exact raw request bytes before JSON transformation using RAZORPAY_WEBHOOK_SECRET. Preserve other JSON routes. Reject invalid signatures. Validate expected event schema and environment. Persist verified events durably before acknowledging promptly, and return a retryable error on persistence failure. Deduplicate by environment, provider and x-razorpay-event-id. Minimize retained payload data.
- Handle payment.captured, order.paid, payment.failed and relevant refund events including refund.processed and refund.failed. Validate actual account event support. Route verified callbacks, events and reconciliation through one business operation. Distinct event IDs can describe the same payment. Protect finalization with unique keys and conditional updates. Late failures must never downgrade a paid order. A failed attempt must not permanently invalidate another successful attempt.
- Persist payment, order transition, enrollment or interview entitlement, coupon redemption and durable billing work consistently. Use MongoDB transactions where supported and keep external calls outside retryable transactions. Where unavailable use recoverable conditional transitions, unique entitlements and repair jobs. If dependencies are required for correctness, fail readiness clearly. Test crashes between writes. Put amount mismatches or conflicting payments into review without issuing a paid document.
- Schedule bounded reconciliation of stale pending orders, missed events, paid orders missing documents, expired jobs and unresolved refunds against provider data. Use pagination, rate limits, locking and alerts. Never depend on the learner returning to the browser.

### Repository-specific settlement checks

For the full-payment path find the code that already settles orders, grants course and mock-interview access, increments coupon usage and creates payment notifications. Extend it with a durable billing intent keyed to the eligible order. Record the intent atomically with settlement or make paid orders with missing work discoverable after crashes. Do not repeat those existing side effects inside the PDF generator. Use the existing notifications event-key uniqueness if adding an invoice-ready notification. Test that opening an old receipt cannot trigger enrollment, coupon use, notifications or new mail.

## 5. Persistence, numbering and jobs

Inspect persistent-store.js and lazy index setup first. Reuse orders, platform_settings, admin_audit_logs and existing enrollment constraints. Use a dedicated billing counter collection or isolated namespace that cannot be reset by catalogue initialization or demo cleanup. Prove serial continuity across two restarts. Verify unique constraints are ready before workers start. New unique fields on legacy orders require partial indexes or a tested migration. Respect MONGODB_DB and guard tests against the configured application database. Do not run demo cleanup on business records.

Reuse collections where practical. Add validated models or repository functions, schema versions, timestamps and indexes for the following logical records.

| Record | Integrity requirement |
| --- | --- |
| Payment attempts and events | Unique provider payment/event keys scoped by environment, linked order and safe status history |
| Billing documents | Original per seller, environment, order and applicable issuance scope. Separate linked adjustments or installment records. Unique fiscal series and serial. Index buyer/date, order, status and invoice search |
| Counters | Unique seller, environment, document series and India financial year. Atomic increments with collision protection |
| Work and deliveries | Unique work key, attempts, due time, lease owner/expiry, last safe error, completion and provider message reference |
| Adjustments and audit | Unique refund ID per environment, original reference, cumulative amounts, actor, reason, time and changes |

- Fiscal year rolls over at 1 April 00:00 Asia/Kolkata using the issue date. Example SCS/26-27/00001. Enforce approved GST series characters and 16-character limit where applicable. Guard overflow. Never use count+1. Never reuse numbers. Reserve and bind numbers durably with an audit trail for voids or failed reservations. Preview and download must not increment counters.
- Store issued seller, buyer, lines, tax, amounts, currency, issue/payment timestamps, provider references, document and template version, archive key, checksum and applicable IRP data immutably. Track operational statuses separately. A name change, course price edit or branding update must not change old PDFs.
- Keep payment, fulfillment, document, archive and email state separate. For example, a captured payment may have an active enrollment, a ready invoice and a failed email. Expose each relevant state in the API.
- Implement a durable outbox or equivalent using existing infrastructure. Include a runnable worker, start script, job leases, bounded concurrency, exponential backoff with jitter, finite attempts, exhausted-job review, safe replay and restart recovery. Do not rely on in-memory timers in a sleeping web instance. Document the actual Render worker or scheduler needed.
- Provide idempotent index/migration scripts with dry-run, duplicate analysis, backup and rollback notes. Test twice against fixtures. Keep historical receipts accessible. Never silently renumber, re-tax, re-email or backdate old purchases. Offer a separate audited dry-run report for missing historical records.

## 6. Professional PDF, private storage and delivery

Use the existing PDF stack if suitable. Otherwise choose server-side HTML/CSS with Puppeteer and a supported Chromium build, or PDFKit if deployment resources favor it. Implement one working renderer. Document dependencies, font packaging, browser setup if used and memory limits. Escape dynamic content, allow only approved local assets and disable arbitrary remote requests or file access from templates. Bound render time and clean up resources.

**Design for a student who needs a printable proof of payment.** Use A4 portrait, 16 mm margins, white background, existing logo in original proportions, charcoal typography, one restrained brand accent, thin rules and right-aligned tabular amounts. Embed licensed fonts with ₹ and required name glyphs. Use selectable text. Aim for one page for a normal course and repeat table headings on longer documents. Never clip addresses, split totals awkwardly, overlap the footer or shrink the entire page to fit.

1. Header with brand, correct document title, number, issue date and accurate PAID or other status.
2. Seller and Bill To blocks with applicable registered addresses, GSTIN, state codes, place of supply and contact details. Include a separate learner reference if appropriate.
3. Line table with clear course/service description, applicable SAC, quantity, rate, discount, taxable value and applicable tax rates and amounts. Use a separate tax table if needed.
4. Display subtotal, discount, taxable amount, applicable CGST/SGST/UTGST or IGST, other approved charges, rounding, grand total, amount paid, balance and amount in Indian words including paise. Avoid double subtraction. Include applicable reverse charge, statutory declarations and authentication.
5. Show payment method, transaction reference, order reference and payment time in IST. Exclude sensitive card or bank information. Add approved support, policy link and page count. Do not invent signatures or refund language.
6. Implement optional authenticity QR using an opaque high-entropy reference with revocation and rate limits. Public verification returns only minimal authenticity status and a masked reference, never buyer details, transaction identifiers or PDF access. Keep it distinct from statutory QR codes.

Read CPANEL_FTPS_SETUP_SUMMARY.md and the existing basic-ftp private upload helper. Never add invoices to GET /api/images/:category/:filename, its allowed categories, image migrations or any other publicly cached route. Explicitly test that a private file cannot be fetched via that handler. Preserve UPLOAD_FILE_STORAGE behavior for avatars and resumes. In legacy mode do not switch all uploads or put invoices on public Cloudinary. Configure private billing storage independently when necessary. Check CPANEL_FTPS_TLS_SERVERNAME and passive connectivity from the deployment host.

Archive the original PDF privately. Reuse explicit cPanel FTPS with certificate and hostname verification if configured. Use a dedicated private directory outside public_html and all public asset routes. Validate directory isolation, restrict credentials, use server-generated safe keys, temporary upload then publish, verify checksum/size and handle an interrupted transfer. Never use an invoice number containing slashes directly as a path. Use a safe filename such as SCS-26-27-00001.pdf. Prevent overwrites and fail closed on integrity mismatch. No public storage fallback. Use private test storage locally. Document backup and restore checks.

Extend the existing email utility to support a PDF attachment on both transports. Prefer Resend when RESEND_API_KEY is present with RESEND_FROM, then use the configured Nodemailer SMTP fallback on definitive failure. Use SMTP directly when it is the only configured provider. Preserve OTP, support and campaign behavior. Verify the same PDF checksum, filename and application/pdf MIME for both. Never invoke both providers on success. Record ambiguous provider outcomes for reconciliation before fallback. If neither is configured, expose a failed delivery without breaking downloads. Keep timing limits and SUPPORT_EMAIL. For phone-only learners collect and verify a billing email with a separate purpose using existing verification conventions, or show a pending-email state with authenticated download. Never assume a typed address is verified. Email only the authorized verified recipient. For a new corporate destination, require verification or approved authorization before exposing billing data. Include branded HTML and plain text, original PDF attachment, an authenticated link to /orders and support access. Example subject “Payment confirmed | SCS Academy invoice {number}”. Use accurate entitlement wording for courses versus interviews. Track queued, accepted, failed and confirmed delivery separately where supported. SMTP acceptance alone does not prove inbox delivery. Ensure automatic jobs and manual resend are distinct, rate-limited and audited. Handle ambiguous SMTP timeouts explicitly to limit duplicates. Never send to an arbitrary address supplied to a resend endpoint.

## 7. API and user experience

Extend actual API conventions. Document final method, path, authorization, request and response examples, error codes and pagination. The following are operations, not mandatory new routes.

| Operation | Expected behavior |
| --- | --- |
| Quote and create order | Authenticate, validate snapshot and server total, return safe checkout data |
| Verify and fetch order status | Return payment, enrollment and document states with safe next actions |
| List and view my documents | Scope database queries by authenticated buyer and return a minimal summary |
| Preview and download | Authorize ownership or permitted staff on every request, stream PDF inline or attachment with private no-store headers |
| Resend | Authorize, throttle, enqueue once and return accepted status |
| Verify authenticity | Public minimal response through opaque reference only |
| Admin list, detail, export, retry, reconcile, settings | Enforce permissions per action and log sensitive access |

Use the existing bearer clients for authenticated PDF bytes. A plain browser link cannot supply a local-storage bearer token. Support Blob preview and download with URL cleanup, print fallback and login return to the intended order. Never put session tokens in URLs. Handle unauthenticated, forbidden or missing, processing, validation, conflict, throttled and temporarily unavailable states without leaking other customers' existence. Validate filters and pagination, limit downloads and protect against path traversal, injection and spreadsheet formulas in exports.

**Learner UI**

- Retain scs_checkout_redirect and scs_pending_payment session recovery, scs-auth, scs-auth-state and scs-cart-updated behavior. Scope any pending recovery to the signed-in buyer, avoid storing new sensitive billing data in browser storage and handle account switches. Preserve existing full cart cleanup for the confirmed full-payment checkout and remove only the paid course for an installment, once after verified fulfillment even when PDF generation is pending. Never clear a newly populated cart on a stale retry.
- In PurchaseHistoryPage use getBlob from frontend/src/services/api.js and getAuthenticatedUser(token) on the backend. Preserve VITE_API_BASE_URL. Use LEARNER_APP_URL for trusted email links. Avoid open redirects.
- Match current site components, typography, spacing and responsive breakpoints. Keep the navbar, footer, existing routes, analytics and unrelated pages intact. Add accessible labels, focus handling, keyboard controls and readable status text.
- Pending confirmation shows “We’re confirming your payment. Please don’t pay again.” Poll the backend with bounded backoff, stop on unmount, offer refresh and support after timeout. Handle reloads without resubmitting the order. Show a new payment action only when safe.
- Confirmed shows amount, date, purchased items, reference and correct next action. Show “Preparing your invoice” until the file exists. Show “Download invoice” when ready. Keep course access available if billing fails. Never claim the email was delivered without evidence.
- Extend /orders with search by number, year/date/status filters, pagination, preview, download, print, resend, support and linked credit notes. Include mobile cards, loading, empty, historical receipt and retry states. Keep existing order history intact.

**Admin UI**

- Add an Invoices subview inside the existing payments panel of AdminDashboardPage.jsx and Billing under settings. Preserve its search/history state and TeacherDashboard. Reuse admin/src/services/api.js blob helpers and admin-session-expired handling, getAdminSession(token) and requireAdminRoles on the server. Use existing admin palette mapping and scoped styles. Keep learner and staff tokens separate. Map to existing server roles. Restrict settings to owner and finance actions to explicitly permitted roles. Do not give teacher or course_manager financial access by default. Limit support to existing approved scope.
- Provide date-filtered totals for captured collections, successful refunds, net collections, tax by component after adjustments, document counts, pending work and failed deliveries. Define date basis and avoid duplicate totals across attempts and line items. Show pending payments from orders even if no invoice exists.
- Add searchable paginated table, detail view with timeline, authorized preview/download, resend, retry failed stage, reconcile, audit, monthly CSV/Excel exports and bounded private monthly PDF bundles. Expire temporary exports and recheck access. Keep sensitive information masked where possible.
- Integrate current refund handling. Do not add automatic refunds, change refund eligibility or issue money on document actions. On confirmed full or partial refunds preserve the original, prevent cumulative over-refunds, handle duplicates, record status and link applicable credit notes or vouchers using approved proportional tax adjustments. Failed refunds never reduce confirmed revenue. Route corrections through audited adjustments. Never allow arbitrary edits or hard deletion of issued documents.

## 8. Required verification and final handoff

Write automated tests using the repository's Node test runner and existing UI tooling. Add isolated integration tests for MongoDB indexes and concurrency. Mock Razorpay, SMTP and FTPS at their boundaries for deterministic tests. Exercise the real PDF renderer. Keep integration credentials optional for local checks and report skipped external tests.

| Scenario | Acceptance condition |
| --- | --- |
| Full payment callback first, webhook first, browser closed, duplicate and reordered events | One paid order, one entitlement per item, one original document and one automatic delivery job |
| Invalid signature, unrelated payment, wrong amount, currency mismatch or authorized only | No premature paid document, access or coupon redemption |
| Concurrent buyers and repeated clicks | Distinct sequential numbers across purchases, stable identity on retries |
| Crash after payment, numbering, upload or email submission | Recover without losing fulfillment or creating a second original |
| New fiscal year, existing series, settings change and old receipt | Correct sequence and unchanged previous PDF checksum |
| Individual, business, mixed cart, interview, coupon, free purchase, advances and partial refunds | Correct approved type, exact paise totals and matching entitlements |
| PDF failure, storage outage, mail failure, lost webhook | Visible recovery path and working reconciliation without double charging |
| Another learner, revoked access, teacher, expired session, guessed URL or public QR | No private data or file exposure |
| Long names, Indian scripts, ₹, multi-page cart and print | Inspect rendered pages for glyphs, margins, totals and page breaks |
| Mobile 360 px, tablet, desktop and keyboard navigation | Checkout, confirmation, /orders and admin workflows remain usable |
| Missing configuration, legacy data and disabled rollout | Safe status, clear setup instructions and existing flow preserved |

For local acceptance use npm run dev, verify http://127.0.0.1:3001/api/health, learner port 5173 and admin port 5174 with the existing /api proxies. Confirm the new worker actually runs in development. Run a test with a suspended learner, expired admin session and a phone-only account. Check browser reload with scs_pending_payment, successful Resend, definitive failure to SMTP, neither transport, and no repeated fallback after an uncertain send. Test both roles allowed and all three roles denied for financial document access. Verify the public image endpoint cannot retrieve an invoice.

Check scripts before running. Expected commands include npm test --workspace @skillpath/backend, npm run build --workspace @skillpath/frontend and npm run build --workspace @skillpath/admin. Run npm run build and inspect git diff and git diff --check. Report Vite chunk warnings separately. Run relevant lint, integration and UI checks, inspect sample PDFs and fix introduced failures. Test one complete sandbox purchase from checkout through PDF download and email capture when configured. If credentials are missing, execute the equivalent local end-to-end path with fixtures and mark sandbox testing outstanding.

Deliver in the repository:

- Working implementation, lockfile updates, tests, dry-run migrations, worker scripts and synthetic sample PDFs for individual, business and multi-item cases. Keep generated private files and secrets out of git.
- An example environment file with names only or safe development defaults. Reuse RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, existing SMTP_* and CPANEL_FTPS_* settings. Document the separate private invoice root, worker, rollout flags and any new variables. Keep secrets backend-only.
- A setup and recovery guide with exact commands, actual webhook URL and event list, test/live separation, MongoDB requirements, private directory permissions, mail checks, Render worker startup, Netlify routing, monitoring, reconciliation, migration, staged release and rollback. Rollback must preserve issued records and pending work.
- Final report listing changed files and behavior, commands and results, sample PDF locations, remaining client/CA inputs, manual provider setup and any unverified or blocked items. Distinguish implemented, tested locally, tested in sandbox and ready for live use. Never claim completion for unfinished work.

Reference official Razorpay guidance at [Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) and [webhook validation](https://razorpay.com/docs/webhooks/validate-test/). Check [CBIC invoice rules](https://cbic-gst.gov.in/gst-invoice-rules.html) and [GST e-invoicing](https://einvoice6.gst.gov.in/content/einvoice-mandate/) against current amendments and approved business requirements before production.
