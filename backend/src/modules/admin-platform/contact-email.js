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
  const detailItems = details.map(([label, value]) => `
                <li style="margin:0 0 4px;"><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</li>`).join('');
  const safeBody = escapeHtml(body).replace(/\r\n|\r|\n/g, '<br>');
  const html = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
  <body style="margin:0;padding:0;background:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#202124;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#ffffff;">
      <tr>
        <td align="left" style="padding:24px 28px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:680px;">
            <tr><td style="font-size:15px;line-height:1.6;">
              <p style="margin:0 0 18px;">Hi Team,</p>
              <p style="margin:0 0 18px;">A new enquiry has been submitted through the SCS Training Academy website.</p>
              <p style="margin:0 0 8px;"><strong>Enquiry Details:</strong></p>
              <ul style="margin:0 0 18px;padding-left:22px;">${detailItems}
              </ul>
              <p style="margin:0 0 6px;"><strong>Message:</strong></p>
              <p style="margin:0 0 18px;overflow-wrap:anywhere;">${safeBody}</p>
              <p style="margin:0 0 18px;">Reply to this email to respond directly to the requester.</p>
              <p style="margin:0;">Warm Regards,<br><strong>Team SCS Academy</strong></p>
              <p style="margin:18px 0 0;"><img src="${LOGO_URL}" alt="SCS Training Academy" width="250" style="display:block;width:250px;max-width:100%;height:auto;border:0;"></p>
              <p style="margin:22px 0 0;color:#6b7078;font-size:12px;">This is an automated notification from the SCS Training Academy website.</p>
            </td></tr>
          </table>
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
  <body style="margin:0;padding:0;background:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#202124;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#ffffff;">
      <tr>
        <td align="left" style="padding:24px 28px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:680px;">
            <tr><td style="font-size:15px;line-height:1.6;">
              <p style="margin:0 0 18px;">Dear ${escapeHtml(name)},</p>
              <p style="margin:0 0 18px;">Thank you for reaching out to <strong>SCS Academy</strong>!</p>
              <p style="margin:0 0 18px;">We have successfully received your enquiry and appreciate your interest in our academy. Our team will review your message and get back to you as soon as possible.</p>
              <p style="margin:0 0 8px;"><strong>Your Enquiry Details:</strong></p>
              <ul style="margin:0 0 18px;padding-left:22px;">
                <li style="margin:0 0 4px;"><strong>Name:</strong> ${escapeHtml(name)}</li>
                <li style="margin:0 0 4px;"><strong>Email:</strong> ${escapeHtml(email)}</li>
                <li style="margin:0 0 4px;"><strong>Subject:</strong> ${escapeHtml(enquirySubject)}</li>
                <li><strong>Message:</strong><br>${escapeHtml(body).replace(/\r\n|\r|\n/g, '<br>')}</li>
              </ul>
              <p style="margin:0 0 18px;">Whether you're looking to enhance your professional skills, explore our training programs, or seek assistance, we're here to help you take the next step in your learning journey.</p>
              <p style="margin:0 0 18px;">In the meantime, feel free to explore our courses and training programs at <a href="https://scstrainingacademy.com" style="color:#1155cc;">scstrainingacademy.com</a>.</p>
              <p style="margin:0 0 18px;">Thank you for choosing SCS Academy. We look forward to connecting with you!</p>
              <p style="margin:0;">Warm Regards,<br><strong>Team SCS Academy</strong><br><em>Empowering Skills. Building Careers.</em></p>
              <p style="margin:18px 0 0;"><img src="${LOGO_URL}" alt="SCS Training Academy" width="250" style="display:block;width:250px;max-width:100%;height:auto;border:0;"></p>
              <p style="margin:22px 0 0;color:#6b7078;font-size:12px;">This is an automated acknowledgement email. Please do not reply directly to this email.</p>
            </td></tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject: acknowledgementSubject, text, html };
}
