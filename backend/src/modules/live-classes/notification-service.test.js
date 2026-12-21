import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLiveClassEmail,
  getLiveClassEmailWorkKey,
} from './notification-service.js';

test('builds scheduled live-class email with all learner-facing details', () => {
  const email = buildLiveClassEmail({
    id: 12,
    title: 'React <Workshop>',
    courseId: 7,
    teacher: 'Aarav Mehta',
    scheduledAt: '2027-01-15T10:00:00.000Z',
    durationMinutes: 60,
    description: 'Hooks & state',
    meetingUrl: 'https://meet.example.com/class',
    attendanceUrl: 'https://forms.example.com/attendance',
  }, 'Frontend Engineering', 'scheduled', {
    studentName: 'Riya Sharma',
    supportEmail: 'support@example.com',
    supportPhone: '+91 98765 43210',
  });

  assert.match(email.subject, /Your live class has been scheduled/i);
  assert.match(email.text, /Dear Riya Sharma/);
  assert.match(email.text, /Frontend Engineering/);
  assert.match(email.text, /Aarav Mehta/);
  assert.match(email.text, /60 Minutes/);
  assert.match(email.text, /https:\/\/meet\.example\.com\/class/);
  assert.match(email.html, /<img src="https:\/\/scstrainingacademy\.com\/images\/logo\.png"/);
  assert.doesNotMatch(email.html, /border-radius:12px|background:#12355b|border-radius:6px|border-collapse:collapse/);
  assert.match(email.html, /React &lt;Workshop&gt;/);
  assert.match(email.html, /Riya Sharma/);
  assert.match(email.html, /Join Live Class/);
  assert.match(email.html, /Mark Attendance/);
});

test('builds cancellation email and uses an idempotent work key', () => {
  const liveClass = {
    id: 12,
    title: 'React Workshop',
    courseId: 7,
    scheduledAt: '2027-01-15T10:00:00.000Z',
  };
  const email = buildLiveClassEmail(liveClass, 'Frontend Engineering', 'cancelled');
  assert.match(email.subject, /cancelled/);
  assert.match(email.text, /cancelled/);
  assert.match(email.text, /Previously scheduled/);

  const workKey = getLiveClassEmailWorkKey(12, 'scheduled', '507f1f77bcf86cd799439011');
  assert.equal(workKey, 'live-class:scheduled:12:507f1f77bcf86cd799439011');
});
