const BRAND_NAME = 'SCS Training Academy';
const LOGO_URL = 'https://scstrainingacademy.com/images/logo.png';

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function makeSubject(name, requestType, source) {
  const safeName = String(name).replace(/[\r\n]+/g, ' ').trim();
  const category = requestType === 'account_recovery'
    ? 'Account recovery request'
    : source === 'footer_contact_form'
      ? 'Course guidance enquiry'
      : 'Contact enquiry';
  return `${category} from ${safeName} | ${BRAND_NAME}`;
}

export function buildContactNotificationEmail({
  name,
  email,
  phone,
  profile,
  specialization,
  requestType,
  accountIdentifier,
  consentToContact,
  source,
  ticketId,
  body,
}) {
  const subject = makeSubject(name, requestType, source);
  const details = [
    ['Name', name],
    ['Email', email],
    ['Phone', phone],
    ...(profile ? [['Profile', profile]] : []),
    ...(specialization ? [['Specialisation', specialization]] : []),
    ...(requestType === 'account_recovery'
      ? [['Account email or phone', accountIdentifier || 'Not remembered']]
      : []),
    ...(consentToContact ? [['Consent to contact', 'Yes']] : []),
    ['Ticket ID', ticketId],
  ];
  const text = [
    'A new enquiry has been submitted through the SCS Training Academy website.',
    '',
    ...details.map(([label, value]) => `${label}: ${value}`),
    '',
    'Message:',
    body,
    '',
    'Reply to this email to respond directly to the requester.',
    BRAND_NAME,
  ].join('\n');
  const detailRows = details.map(([label, value]) => `
    <tr>
      <th align="left" style="padding:12px 14px;border-bottom:1px solid #e8e8ec;color:#5f6368;font-size:13px;font-weight:600;vertical-align:top;">${escapeHtml(label)}</th>
      <td style="padding:12px 14px;border-bottom:1px solid #e8e8ec;color:#202124;font-size:14px;line-height:1.5;vertical-align:top;">${escapeHtml(value)}</td>
    </tr>`).join('');
  const safeBody = escapeHtml(body).replace(/\r\n|\r|\n/g, '<br>');
  const html = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
  <body style="margin:0;padding:24px 12px;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#202124;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e2e4e8;border-radius:10px;overflow:hidden;">
      <tr>
        <td style="padding:24px 28px;border-bottom:1px solid #eceef1;">
          <img src="${LOGO_URL}" alt="${BRAND_NAME}" width="190" style="display:block;width:190px;max-width:100%;height:auto;border:0;">
        </td>
      </tr>
      <tr>
        <td style="padding:28px 28px 12px;">
          <p style="margin:0 0 8px;color:#8b1e2d;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">SCS Training Academy</p>
          <h1 style="margin:0;color:#202124;font-size:22px;line-height:1.35;">A new request needs your attention</h1>
          <p style="margin:10px 0 0;color:#5f6368;font-size:14px;line-height:1.6;">A visitor submitted a request through the website.</p>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 28px 8px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e8e8ec;border-collapse:collapse;">
            ${detailRows}
          </table>
        </td>
      </tr>
      <tr>
        <td style="padding:20px 28px 28px;">
          <h2 style="margin:0 0 10px;color:#202124;font-size:15px;">Message</h2>
          <div style="padding:16px;background:#f8f8fa;border-left:3px solid #b78b2e;border-radius:4px;color:#303134;font-size:14px;line-height:1.65;overflow-wrap:anywhere;">${safeBody}</div>
          <p style="margin:20px 0 0;color:#5f6368;font-size:13px;line-height:1.6;">Reply to this email to respond directly to the requester.</p>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 28px;background:#f8f8fa;border-top:1px solid #eceef1;color:#6b7078;font-size:12px;line-height:1.6;">
          <strong style="color:#34363a;">${BRAND_NAME}</strong><br>
          This is an automated notification from the SCS Training Academy website.
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

export function buildContactAcknowledgementEmail({ name, email, subject: enquirySubject, body }) {
  const acknowledgementSubject = 'We received your enquiry | SCS Academy';
  const text = [
    `Dear ${name},`,
    '',
    'Thank you for reaching out to SCS Academy!',
    '',
    'We have successfully received your enquiry and appreciate your interest in our academy. Our team will review your message and get back to you as soon as possible.',
    '',
    'Your Enquiry Details:',
    `Name: ${name}`,
    `Email: ${email}`,
    `Subject: ${enquirySubject}`,
    'Message:',
    body,
    '',
    "Whether you're looking to enhance your professional skills, explore our training programs, or seek assistance, we're here to help you take the next step in your learning journey.",
    '',
    'In the meantime, feel free to explore our courses and training programs at https://scstrainingacademy.com',
    '',
    'Thank you for choosing SCS Academy. We look forward to connecting with you!',
    '',
    'Warm Regards,',
    'Team SCS Academy',
    'Empowering Skills. Building Careers.',
    '',
    'This is an automated acknowledgement email. Please do not reply directly to this email.',
  ].join('\n');
  const html = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
  <body style="margin:0;padding:24px 12px;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#202124;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e2e4e8;border-radius:10px;overflow:hidden;">
      <tr>
        <td style="padding:24px 28px;border-bottom:1px solid #eceef1;">
          <img src="${LOGO_URL}" alt="${BRAND_NAME}" width="190" style="display:block;width:190px;max-width:100%;height:auto;border:0;">
        </td>
      </tr>
      <tr>
        <td style="padding:28px;color:#303134;font-size:14px;line-height:1.7;">
          <h1 style="margin:0 0 20px;color:#8b1e2d;font-size:22px;line-height:1.35;">Enquiry received</h1>
          <p style="margin:0 0 16px;">Dear ${escapeHtml(name)},</p>
          <p style="margin:0 0 16px;">Thank you for reaching out to <strong>SCS Academy</strong>!</p>
          <p style="margin:0 0 22px;">We have successfully received your enquiry and appreciate your interest in our academy. Our team will review your message and get back to you as soon as possible.</p>
          <h2 style="margin:0 0 10px;color:#202124;font-size:16px;">Your Enquiry Details</h2>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px;border:1px solid #e8e8ec;border-collapse:collapse;">
            <tr><th align="left" style="padding:11px 13px;border-bottom:1px solid #e8e8ec;color:#5f6368;font-size:13px;text-align:left;">Name</th><td style="padding:11px 13px;border-bottom:1px solid #e8e8ec;">${escapeHtml(name)}</td></tr>
            <tr><th align="left" style="padding:11px 13px;border-bottom:1px solid #e8e8ec;color:#5f6368;font-size:13px;text-align:left;">Email</th><td style="padding:11px 13px;border-bottom:1px solid #e8e8ec;overflow-wrap:anywhere;">${escapeHtml(email)}</td></tr>
            <tr><th align="left" style="padding:11px 13px;border-bottom:1px solid #e8e8ec;color:#5f6368;font-size:13px;text-align:left;">Subject</th><td style="padding:11px 13px;border-bottom:1px solid #e8e8ec;">${escapeHtml(enquirySubject)}</td></tr>
            <tr><th align="left" style="padding:11px 13px;color:#5f6368;font-size:13px;text-align:left;vertical-align:top;">Message</th><td style="padding:11px 13px;line-height:1.6;">${escapeHtml(body).replace(/\r\n|\r|\n/g, '<br>')}</td></tr>
          </table>
          <p style="margin:0 0 16px;">Whether you're looking to enhance your professional skills, explore our training programs, or seek assistance, we're here to help you take the next step in your learning journey.</p>
          <p style="margin:0 0 16px;">In the meantime, feel free to explore our courses and training programs at <a href="https://scstrainingacademy.com" style="color:#8b1e2d;text-decoration:underline;">scstrainingacademy.com</a>.</p>
          <p style="margin:0 0 20px;">Thank you for choosing SCS Academy. We look forward to connecting with you!</p>
          <p style="margin:0;">Warm Regards,<br><strong>Team SCS Academy</strong><br><span style="color:#6b7078;font-style:italic;">Empowering Skills. Building Careers.</span></p>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 28px;background:#f8f8fa;border-top:1px solid #eceef1;color:#6b7078;font-size:12px;line-height:1.6;">
          This is an automated acknowledgement email. Please do not reply directly to this email.
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject: acknowledgementSubject, text, html };
}
