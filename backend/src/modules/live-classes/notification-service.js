import { sendEmail } from '../../utils/mail.js';
import { createNotificationForUsers } from '../notifications/service.js';

const MAX_ATTEMPTS = 5;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LOGO_URL = 'https://scstrainingacademy.com/images/logo.png';

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatScheduledAt(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value || 'Not available');
  return date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'full',
    timeStyle: 'short',
  });
}

function formatClassDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not available';
  return date.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function formatClassTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not available';
  return date.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function getClassEndTime(liveClass) {
  const start = new Date(liveClass.scheduledAt);
  if (Number.isNaN(start.getTime())) return 'Not available';
  const end = new Date(start.getTime() + Number(liveClass.durationMinutes || 0) * 60_000);
  return formatClassTime(end);
}

export function getLiveClassEmailWorkKey(liveClassId, notificationType, userId) {
  return `live-class:${notificationType}:${Number(liveClassId)}:${String(userId)}`;
}

export function buildLiveClassEmail(liveClass, courseTitle, action = 'scheduled', options = {}) {
  const isCancelled = action === 'cancelled';
  const isUpdated = action === 'rescheduled';
  const studentName = String(options.studentName || 'Learner').trim() || 'Learner';
  const supportEmail = String(options.supportEmail || process.env.SUPPORT_EMAIL || 'support@scstrainingacademy.com').trim();
  const supportPhone = String(options.supportPhone || process.env.SUPPORT_PHONE || '').trim();
  const subject = isCancelled
    ? `Live class cancelled: ${liveClass.title}`
    : isUpdated
      ? `Live class rescheduled: ${liveClass.title}`
      : `Your live class has been scheduled: ${liveClass.title}`;
  const appUrl = String(process.env.LEARNER_APP_URL || process.env.FRONTEND_ORIGIN || 'https://scstrainingacademy.com').replace(/\/$/, '');
  const meetingLink = String(liveClass.meetingUrl || '').trim();
  const attendanceLink = String(liveClass.attendanceUrl || '').trim();
  const classDate = formatClassDate(liveClass.scheduledAt);
  const startTime = formatClassTime(liveClass.scheduledAt);
  const endTime = getClassEndTime(liveClass);
  const description = String(liveClass.description || 'The instructor will cover key concepts and practical insights, with time for your questions and clarification.').trim();
  const teacherName = String(liveClass.teacher || 'SCS Academy Instructor').trim() || 'SCS Academy Instructor';
  const currentYear = new Date().getUTCFullYear();

  if (isCancelled) {
    const text = [
      'SCS ACADEMY',
      'Learn. Grow. Succeed.',
      '',
      'Live Class Cancellation',
      `Dear ${studentName},`,
      '',
      `"${liveClass.title}" for ${courseTitle} has been cancelled.`,
      `Previously scheduled date and time: ${formatScheduledAt(liveClass.scheduledAt)} IST`,
      '',
      'You can view your other upcoming live classes here:',
      `${appUrl}/live-classes`,
      '',
      `Need assistance? Email: ${supportEmail}${supportPhone ? ` | Contact: ${supportPhone}` : ''}`,
      'Website: https://scstrainingacademy.com',
      '',
      'Warm regards,',
      'Academic Operations Team',
      'SCS Academy',
    ].join('\n');
    const html = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
  <body style="margin:0;padding:24px 28px;background:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#202124;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#ffffff;">
      <tr><td align="left">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:680px;">
          <tr><td style="font-size:15px;line-height:1.6;">
            <p style="margin:0 0 18px;"><img src="${LOGO_URL}" alt="SCS Academy" width="250" style="display:block;width:250px;max-width:100%;height:auto;border:0;"></p>
            <h1 style="margin:0 0 18px;font-size:24px;line-height:1.3;">Live Class Cancellation</h1>
            <p style="margin:0 0 18px;">Dear <strong>${escapeHtml(studentName)}</strong>,</p>
            <p style="margin:0 0 18px;">The live class <strong>${escapeHtml(liveClass.title)}</strong> for <strong>${escapeHtml(courseTitle)}</strong> has been cancelled.</p>
            <p style="margin:0 0 18px;"><strong>Previously scheduled:</strong> ${escapeHtml(formatScheduledAt(liveClass.scheduledAt))} IST</p>
            <p style="margin:0 0 18px;"><strong>View Live Classes:</strong> <a href="${escapeHtml(`${appUrl}/live-classes`)}" style="color:#1155cc;">${escapeHtml(`${appUrl}/live-classes`)}</a></p>
            ${supportEmail ? `<p style="margin:0 0 18px;"><strong>Need Assistance?</strong><br>Email: <a href="mailto:${escapeHtml(supportEmail)}" style="color:#1155cc;">${escapeHtml(supportEmail)}</a>${supportPhone ? `<br>Contact: ${escapeHtml(supportPhone)}` : ''}</p>` : ''}
            <p style="margin:0;">Warm regards,<br><strong>Academic Operations Team</strong><br><strong>SCS Academy</strong></p>
            <p style="margin:22px 0 0;color:#6b7078;font-size:12px;">This is an automated notification from SCS Academy regarding your enrolled course. Please do not reply directly to this email.<br>© ${currentYear} SCS Academy. All rights reserved.</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
    return { subject, text, html };
  }

  const heading = isUpdated ? 'Your Live Class Schedule Has Been Updated' : 'Your Live Class Has Been Scheduled';
  const intro = isUpdated
    ? 'Please note that the schedule for your live class has been updated. Your revised session details are provided below.'
    : 'We are pleased to inform you that a new live class has been scheduled for your enrolled course.';

  const text = [
    'SCS ACADEMY',
    'Learn. Grow. Succeed.',
    '',
    heading,
    `Dear ${studentName},`,
    '',
    `${intro} ${courseTitle}.`,
    '',
    'Live Class Details',
    `Course Name: ${courseTitle}`,
    `Session Title: ${liveClass.title}`,
    `Instructor: ${teacherName}`,
    `Date: ${classDate}`,
    `Time: ${startTime} – ${endTime}`,
    'Time Zone: Indian Standard Time (IST)',
    `Duration: ${liveClass.durationMinutes || 0} Minutes`,
    'Session Mode: Online – Live Interactive Class',
    '',
    'About This Session',
    description,
    '',
    meetingLink ? `Join Live Class: ${meetingLink}` : 'Join Live Class: Meeting link will be updated',
    attendanceLink ? `Mark Attendance: ${attendanceLink}` : 'Mark Attendance: Attendance link will be updated',
    '',
    'Important Instructions:',
    '- Join the session 5–10 minutes before the scheduled time.',
    '- Ensure you have a stable internet connection.',
    '- Use your registered SCS Academy account to access the session.',
    '- Keep the required software and learning materials ready.',
    "- Follow the instructor's guidelines throughout the session.",
    '- Mark your attendance within the specified time.',
    '- Do not share your meeting or attendance links with unauthorized individuals.',
    '',
    'Need Assistance?',
    `Email: ${supportEmail}`,
    supportPhone ? `Contact: ${supportPhone}` : '',
    'Website: https://scstrainingacademy.com',
    '',
    'Warm regards,',
    'Academic Operations Team',
    'SCS Academy',
  ].filter((line) => line !== '').join('\n');

  const html = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
  <body style="margin:0;padding:24px 28px;background:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#202124;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#ffffff;">
      <tr><td align="left">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:680px;">
          <tr><td style="font-size:15px;line-height:1.6;">
            <p style="margin:0 0 18px;"><img src="${LOGO_URL}" alt="SCS Academy" width="250" style="display:block;width:250px;max-width:100%;height:auto;border:0;"></p>
            <h1 style="margin:0 0 18px;font-size:24px;line-height:1.3;">${escapeHtml(heading)}</h1>
            <p style="margin:0 0 18px;">Dear <strong>${escapeHtml(studentName)}</strong>,</p>
            <p style="margin:0 0 18px;">${escapeHtml(intro)} This session is for your enrolled course, <strong>${escapeHtml(courseTitle)}</strong>.</p>
            <p style="margin:0 0 8px;"><strong>Live Class Details:</strong></p>
            <ul style="margin:0 0 18px;padding-left:22px;">
              <li style="margin:0 0 4px;"><strong>Course Name:</strong> ${escapeHtml(courseTitle)}</li>
              <li style="margin:0 0 4px;"><strong>Session Title:</strong> ${escapeHtml(liveClass.title)}</li>
              <li style="margin:0 0 4px;"><strong>Instructor:</strong> ${escapeHtml(teacherName)}</li>
              <li style="margin:0 0 4px;"><strong>Date:</strong> ${escapeHtml(classDate)}</li>
              <li style="margin:0 0 4px;"><strong>Time:</strong> ${escapeHtml(startTime)} – ${escapeHtml(endTime)}</li>
              <li style="margin:0 0 4px;"><strong>Time Zone:</strong> Indian Standard Time (IST)</li>
              <li style="margin:0 0 4px;"><strong>Duration:</strong> ${escapeHtml(liveClass.durationMinutes || 0)} Minutes</li>
              <li><strong>Session Mode:</strong> Online – Live Interactive Class</li>
            </ul>

            <p style="margin:0 0 6px;"><strong>About This Session:</strong></p>
            <p style="margin:0 0 18px;">${escapeHtml(description)}</p>

            <p style="margin:0 0 6px;"><strong>Join Your Live Class:</strong></p>
            <p style="margin:0 0 18px;">${meetingLink ? `<a href="${escapeHtml(meetingLink)}" style="color:#1155cc;">Join Live Class</a>` : 'The meeting link will be updated before the session.'}<br>Please join at least 5–10 minutes before the scheduled start time.</p>

            <p style="margin:0 0 6px;"><strong>Mark Your Attendance:</strong></p>
            <p style="margin:0 0 18px;">${attendanceLink ? `<a href="${escapeHtml(attendanceLink)}" style="color:#1155cc;">Mark Attendance</a>` : 'The attendance link will be updated before the session.'}<br><span style="color:#6b7078;font-size:13px;">Attendance will be recorded against your registered student account.</span></p>

            <p style="margin:0 0 6px;"><strong>Important Instructions:</strong></p>
            <ul style="margin:0 0 18px;padding-left:22px;">
              <li style="margin:0 0 4px;">Join the session 5–10 minutes before the scheduled time.</li>
              <li style="margin:0 0 4px;">Ensure you have a stable internet connection.</li>
              <li style="margin:0 0 4px;">Use your registered SCS Academy account to access the session.</li>
              <li style="margin:0 0 4px;">Keep the required software and learning materials ready.</li>
              <li style="margin:0 0 4px;">Follow the instructor's guidelines throughout the session.</li>
              <li style="margin:0 0 4px;">Mark your attendance within the specified time.</li>
              <li>Do not share your meeting or attendance links with unauthorized individuals.</li>
            </ul>

            <p style="margin:0 0 18px;"><strong>Need Assistance?</strong><br>Email: <a href="mailto:${escapeHtml(supportEmail)}" style="color:#1155cc;">${escapeHtml(supportEmail)}</a>${supportPhone ? `<br>Contact: ${escapeHtml(supportPhone)}` : ''}<br>Website: <a href="https://scstrainingacademy.com" style="color:#1155cc;">www.scstrainingacademy.com</a></p>
            <p style="margin:0 0 18px;">We look forward to your active participation and wish you a productive learning experience.</p>
            <p style="margin:0;">Warm regards,<br><strong>Academic Operations Team</strong><br><strong>SCS Academy</strong></p>
            <p style="margin:22px 0 0;color:#6b7078;font-size:12px;">This is an automated notification from SCS Academy regarding your enrolled course. Please do not reply directly to this email.<br>© ${currentYear} SCS Academy. All rights reserved.</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

function emailDetailRow(label, value) {
  return `
    <tr>
      <td width="38%" style="padding:11px 14px;background:#f5f8fb;border-bottom:1px solid #dde5ef;font-weight:700;color:#42546b">${escapeHtml(label)}</td>
      <td style="padding:11px 14px;border-bottom:1px solid #dde5ef;color:#24324a">${escapeHtml(value)}</td>
    </tr>`;
}

function buildEmailFooter(_supportEmail, _supportPhone, currentYear) {
  return `
    <tr><td style="padding:18px 38px;background:#f5f8fb;border-top:1px solid #dde5ef;text-align:center;font-size:12px;color:#697586;line-height:1.6">
      This is an automated notification from SCS Academy regarding your enrolled course. Please do not reply directly to this email.<br>
      © ${currentYear} SCS Academy. All rights reserved.
    </td></tr>`;
}

export async function queueLiveClassEmailNotifications(database, liveClass, courseTitle, action = 'scheduled') {
  const courseId = Number(liveClass.courseId);
  const enrollments = await database.collection('enrollments')
    .find({ courseId }, { projection: { userId: 1 } })
    .toArray();
  const uniqueUserIds = [...new Map(
    enrollments
      .filter((enrollment) => enrollment.userId && typeof enrollment.userId === 'object')
      .map((enrollment) => [String(enrollment.userId), enrollment.userId]),
  ).values()];
  if (!uniqueUserIds.length) return { queued: 0, recipients: 0 };

  const users = await database.collection('users')
    .find({
      _id: { $in: uniqueUserIds },
      status: { $ne: 'suspended' },
    }, { projection: { identifier: 1, type: 1, name: 1 } })
    .toArray();

  const recipients = users.filter((user) => {
    const identifier = String(user.identifier || '').trim();
    return (user.type === 'email' || EMAIL_PATTERN.test(identifier)) && EMAIL_PATTERN.test(identifier);
  });

  if (!recipients.length) return { queued: 0, recipients: 0 };

  const platformSettings = await database.collection('platform_settings').findOne(
    { _id: 'main' },
    { projection: { 'values.supportEmail': 1 } },
  );
  const supportEmail = String(
    platformSettings?.values?.supportEmail
      || process.env.SUPPORT_EMAIL
      || 'support@scstrainingacademy.com',
  ).trim();
  const supportPhone = String(process.env.SUPPORT_PHONE || '').trim();
  const now = new Date();
  await database.collection('live_class_email_jobs').bulkWrite(recipients.map((user) => {
    const email = buildLiveClassEmail(liveClass, courseTitle, action, {
      studentName: user.name,
      supportEmail,
      supportPhone,
    });
    return {
      updateOne: {
        filter: {
          workKey: getLiveClassEmailWorkKey(liveClass.id, action, user._id),
        },
        update: {
          $setOnInsert: {
            workKey: getLiveClassEmailWorkKey(liveClass.id, action, user._id),
            liveClassId: Number(liveClass.id),
            courseId,
            userId: user._id,
            recipient: String(user.identifier).trim().toLowerCase(),
            notificationType: action,
            subject: email.subject,
            text: email.text,
            html: email.html,
            status: 'queued',
            attempts: 0,
            maxAttempts: MAX_ATTEMPTS,
            dueAt: now,
            createdAt: now,
            updatedAt: now,
          },
        },
        upsert: true,
      },
    };
  }), { ordered: false });

  await createNotificationForUsers({
    userIds: recipients.map((user) => user._id),
    type: 'live-class',
    title: action === 'cancelled'
      ? 'Live class cancelled'
      : action === 'rescheduled'
        ? 'Live class schedule updated'
        : 'New live class scheduled',
    body: action === 'cancelled'
      ? `"${liveClass.title}" for ${courseTitle} has been cancelled.`
      : `"${liveClass.title}" for ${courseTitle} is scheduled for ${formatScheduledAt(liveClass.scheduledAt)} IST.`,
    link: '/live-classes',
    eventKey: `live-class:${action}:${liveClass.id}`,
  });

  return { queued: recipients.length, recipients: recipients.length };
}

function retryDelayMs(attempt) {
  return [60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000][Math.min(attempt - 1, 3)];
}

export async function processLiveClassEmailQueue(database, limit = 20) {
  const now = new Date();
  let processed = 0;
  let sent = 0;
  let failed = 0;

  for (let index = 0; index < limit; index += 1) {
    const jobs = database.collection('live_class_email_jobs');
    const job = await jobs.findOneAndUpdate(
      {
        status: { $in: ['queued', 'retry-scheduled'] },
        dueAt: { $lte: now },
      },
      {
        $set: { status: 'sending', startedAt: new Date(), updatedAt: new Date() },
        $inc: { attempts: 1 },
      },
      { sort: { dueAt: 1, createdAt: 1 }, returnDocument: 'after' },
    );
    if (!job) break;

    processed += 1;
    try {
      await sendEmail({
        to: job.recipient,
        subject: job.subject,
        text: job.text,
        html: job.html,
        fromName: 'SCS Academy',
      });
      await jobs.updateOne(
        { _id: job._id },
        { $set: { status: 'sent', sentAt: new Date(), lastError: '', updatedAt: new Date() } },
      );
      sent += 1;
    } catch (error) {
      const attempts = Number(job.attempts || 1);
      const exhausted = attempts >= Number(job.maxAttempts || MAX_ATTEMPTS);
      const delay = retryDelayMs(attempts);
      await jobs.updateOne(
        { _id: job._id },
        {
          $set: exhausted
            ? {
              status: 'exhausted',
              exhaustedAt: new Date(),
              lastError: String(error.message || 'Email delivery failed').slice(0, 500),
              updatedAt: new Date(),
            }
            : {
              status: 'retry-scheduled',
              dueAt: new Date(Date.now() + delay),
              lastError: String(error.message || 'Email delivery failed').slice(0, 500),
              updatedAt: new Date(),
            },
        },
      );
      failed += 1;
    }
  }

  return { processed, sent, failed };
}
