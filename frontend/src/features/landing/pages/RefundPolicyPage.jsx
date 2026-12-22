import React, { useEffect, useState } from 'react';
import Navbar from '../components/Navbar.jsx';
import Footer from '../components/Footer.jsx';

const sections = [
  { id: 'introduction', label: 'Introduction' },
  { id: 'no-refund', label: 'No Refund Policy' },
  { id: 'non-refundable', label: 'Non-Refundable Circumstances' },
  { id: 'cancellation', label: 'Course Cancellation and Withdrawal' },
  { id: 'failed-transactions', label: 'Failed or Pending Transactions' },
  { id: 'duplicate-payments', label: 'Duplicate or Incorrect Payments' },
  { id: 'course-access', label: 'Course Access Issues' },
  { id: 'rescheduling', label: 'Cancellation or Rescheduling by SCS Academy' },
  { id: 'exceptional-circumstances', label: 'Exceptional Circumstances' },
  { id: 'refund-processing', label: 'Refund Processing' },
  { id: 'acceptance', label: 'Acceptance of Policy' },
  { id: 'amendments', label: 'Amendments to This Policy' },
  { id: 'contact', label: 'Contact Information' },
];

function RefundSection({ id, number, title, children }) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-[#dde2ea] py-10 first:border-t-0 first:pt-0">
      <h2 className="customer-page-section-title mb-10 text-[#1b2233]">
        {title}
      </h2>
      <div className="space-y-4 text-base leading-7 text-[#3c4558] [&_strong]:font-semibold [&_strong]:text-[#1b2233] [&_a]:font-semibold [&_a]:text-[#2347a8] [&_a]:underline [&_a]:underline-offset-2">
        {children}
      </div>
    </section>
  );
}

function RefundPolicyPage() {
  const [active, setActive] = useState(sections[0].id);

  useEffect(() => {
    const targets = sections.map(({ id }) => document.getElementById(id)).filter(Boolean);
    const observer = 'IntersectionObserver' in window
      ? new IntersectionObserver(
        (entries) => {
          const visible = entries.filter((entry) => entry.isIntersecting)
            .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
          if (visible[0]) setActive(visible[0].target.id);
        },
        { rootMargin: '-90px 0px -65% 0px', threshold: 0 },
      )
      : null;
    targets.forEach((target) => observer?.observe(target));
    return () => observer?.disconnect();
  }, []);

  return (
    <div className="min-h-screen bg-white font-['DM_Sans',_sans-serif] text-[#1b2233]">
      <Navbar />

      <main>
        <section className="border-b border-[#dde2ea] bg-white">
          <div className="customer-page-container customer-page-vertical-section grid gap-10 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-16">
            <div>
              <h1 className="customer-page-title text-[#1b2233]">Refund and Cancellation Policy</h1>
              <p className="customer-page-lead mb-0 max-w-[40rem] text-[#3c4558]">
                This policy explains the refund, cancellation, failed transaction, duplicate payment, and course access terms for purchases made through SCS Academy.
              </p>
            </div>
            <div>
              <h2 className="m-0 mb-1 text-base font-semibold text-[#1b2233]">At a glance</h2>
              <dl className="m-0 divide-y divide-[#e4e8ee] border-y border-[#dde2ea]">
                {[
                  ['Purchases', 'Successful purchases are generally final and non-refundable.'],
                  ['Duplicate payments', 'Verified duplicate or incorrect payments may be corrected.'],
                  ['Course access', 'Payment issues affecting course access are investigated by support.'],
                  ['Exceptions', 'Statutory rights and exceptional circumstances may require a refund.'],
                ].map(([term, detail]) => (
                  <div key={term} className="grid grid-cols-[116px_1fr] gap-4 py-3 text-sm leading-6">
                    <dt className="font-semibold text-[#1b2233]">{term}</dt>
                    <dd className="m-0 text-[#4a5368]">{detail}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        <div className="customer-page-container customer-page-vertical-section grid gap-10 lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-20">
          <aside className="lg:sticky lg:top-8 lg:h-fit">
            <nav aria-label="Refund policy contents">
              <p className="m-0 mb-3 text-sm font-semibold text-[#1b2233]">Contents</p>
              <ul className="m-0 grid list-none gap-x-6 p-0 sm:grid-cols-2 lg:grid-cols-1 lg:border-l lg:border-[#dde2ea]">
                {sections.map(({ id, label }) => (
                  <li key={id}>
                    <a
                      href={`#${id}`}
                      aria-current={active === id ? 'true' : undefined}
                      className={`-ml-px block py-1.5 text-[14px] no-underline transition-colors lg:border-l-2 lg:pl-4 ${
                        active === id
                          ? 'font-semibold text-[#2347a8] lg:border-[#2347a8]'
                          : 'text-[#5a6275] hover:text-[#1b2233] lg:border-transparent'
                      }`}
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>

          <article className="min-w-0 max-w-[700px]">
            <RefundSection id="introduction" number="1" title="Introduction">
              <p>This Refund and Cancellation Policy governs all purchases, payments, enrollments, and cancellations related to courses, training programs, mock interviews, assessments, digital learning resources, and other paid educational services offered by SCS Academy.</p>
              <p>Learners are advised to carefully review all course details, eligibility requirements, fees, and applicable terms before completing any purchase.</p>
            </RefundSection>

            <RefundSection id="no-refund" number="2" title="No Refund Policy">
              <p>All valid and successfully completed purchases on SCS Academy are final and non-refundable for voluntary cancellations, except where otherwise required by applicable law.</p>
              <p>Once payment has been successfully processed and the purchased service has been made available as agreed, learners are not entitled to refunds, whether partial or full, on the grounds of personal preference, change of circumstances, or non-utilization of the purchased service.</p>
            </RefundSection>

            <RefundSection id="non-refundable" number="3" title="Non-Refundable Circumstances">
              <p>Subject to applicable law, refunds will not ordinarily be provided in the following circumstances:</p>
              <ul className="list-disc space-y-2 pl-5">
                <li>Change of mind after completing a purchase.</li>
                <li>Incorrect selection of a course or training program.</li>
                <li>Personal, professional, or scheduling conflicts.</li>
                <li>Failure to attend scheduled classes or training sessions.</li>
                <li>Failure to access, utilize, or complete available course materials.</li>
                <li>Voluntary withdrawal from an enrolled program.</li>
                <li>Lack of interest or inability to continue learning.</li>
                <li>Technical difficulties arising solely from the learner's device, software, or internet connection, provided the service remains available as agreed.</li>
                <li>Failure to meet disclosed course completion requirements.</li>
              </ul>
            </RefundSection>

            <RefundSection id="cancellation" number="4" title="Course Cancellation and Withdrawal">
              <p>Learners may voluntarily discontinue their participation in any purchased course or training program. However, such cancellation or withdrawal does not entitle the learner to a refund of the amount paid, except where required under applicable law.</p>
            </RefundSection>

            <RefundSection id="failed-transactions" number="5" title="Failed or Pending Transactions">
              <p>If a payment fails or remains pending despite an amount being deducted from the learner's bank account, the applicable reversal will be handled in accordance with the policies and procedures of the respective bank, payment gateway, or payment service provider and applicable regulatory requirements.</p>
              <p>Learners are advised to verify their transaction status before initiating another payment to avoid duplicate charges.</p>
            </RefundSection>

            <RefundSection id="duplicate-payments" number="6" title="Duplicate or Incorrect Payments">
              <p>In the event of a duplicate payment, incorrect deduction, or payment-related technical error, learners may contact the SCS Academy support team with the relevant transaction details.</p>
              <p>Such cases will be investigated, and any necessary payment correction or refund will be processed following verification and in accordance with applicable requirements.</p>
            </RefundSection>

            <RefundSection id="course-access" number="7" title="Course Access Issues">
              <p>If a learner has successfully completed a payment but has not received access to the purchased course, training program, or service, the learner should contact our support team.</p>
              <p>SCS Academy will investigate the issue and take appropriate measures to restore access, deliver the purchased service, or provide an applicable remedy.</p>
            </RefundSection>

            <RefundSection id="rescheduling" number="8" title="Program Cancellation or Rescheduling by SCS Academy">
              <p>SCS Academy reserves the right to reschedule or modify training programs due to operational requirements, technical difficulties, instructor availability, or unforeseen circumstances.</p>
              <p>Affected learners will be notified of relevant changes. Where a purchased service cannot be delivered as agreed, an appropriate resolution will be provided in accordance with applicable consumer protection laws.</p>
            </RefundSection>

            <RefundSection id="exceptional-circumstances" number="9" title="Exceptional Circumstances">
              <p>Notwithstanding the general non-refundable payment policy, refund requests or payment disputes may be reviewed under exceptional circumstances, including:</p>
              <ul className="list-disc space-y-2 pl-5">
                <li>Verified duplicate or erroneous transactions.</li>
                <li>Failure to deliver the purchased service.</li>
                <li>Material discrepancies between advertised and delivered services.</li>
                <li>Unauthorized transactions, subject to applicable banking procedures.</li>
                <li>Circumstances in which a refund is required under applicable law.</li>
              </ul>
              <p><strong>Nothing in this policy shall exclude, restrict, or override any statutory rights available to consumers.</strong></p>
            </RefundSection>

            <RefundSection id="refund-processing" number="10" title="Refund Processing">
              <p>Where a refund is approved or legally required, the amount will generally be returned through the original payment method.</p>
              <p>The processing timeline may vary depending on the payment gateway, issuing bank, payment method, and applicable regulatory requirements.</p>
            </RefundSection>

            <RefundSection id="acceptance" number="11" title="Acceptance of Policy">
              <p>By completing a purchase through SCS Academy, the learner acknowledges that they have read, understood, and agreed to this Refund and Cancellation Policy, along with the applicable <a href="/terms-and-conditions">Terms and Conditions</a>.</p>
              <p>Learners are responsible for reviewing the relevant course information and payment terms before completing their purchase.</p>
            </RefundSection>

            <RefundSection id="amendments" number="12" title="Amendments to This Policy">
              <p>SCS Academy reserves the right to modify, update, or revise this Refund and Cancellation Policy as necessary to reflect changes in its services, operational practices, or legal requirements.</p>
              <p>Updated policies will be published on the official website with the revised effective date. Such amendments shall not retrospectively restrict existing consumer rights.</p>
            </RefundSection>

            <RefundSection id="contact" number="13" title="Contact Information">
              <p>For any questions, concerns, payment discrepancies, or grievances regarding this Refund and Cancellation Policy, please contact our support team.</p>
              <p className="mb-3 font-semibold text-[#1b2233]">SCS Academy</p>
              <ul className="space-y-2">
                <li><strong>Website:</strong> <a href="https://www.scstrainingacademy.com">www.scstrainingacademy.com</a></li>
                <li><strong>Email:</strong> <a href="mailto:support@scstrainingacademy.com">support@scstrainingacademy.com</a></li>
                <li><strong>Contact Number:</strong> [XX-XXXXXXXXXX]</li>
                <li><strong>Grievance Officer:</strong> [XXXXXX XXXXX]</li>
                <li><strong>Support Portal:</strong> <a className="break-all" href="/support">www.scstrainingacademy.com/support</a></li>
              </ul>
            </RefundSection>
          </article>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default RefundPolicyPage;
