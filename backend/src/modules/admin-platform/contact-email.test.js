import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContactAcknowledgementEmail,
  buildContactNotificationEmail,
} from './contact-email.js';

const request = {
  name: 'Aarav Mehta',
  email: 'aarav@example.com',
  phone: '9876543210',
  profile: 'Professional',
  specialization: 'Architecture',
  requestType: 'general',
  accountIdentifier: '',
  consentToContact: true,
  source: 'footer_contact_form',
  ticketId: 'ticket-123',
  body: 'Please share course details.',
};

test('builds a branded contact notification with a subject, HTML, and text fallback', () => {
  const message = buildContactNotificationEmail(request);

  assert.equal(message.subject, 'Course guidance enquiry from Aarav Mehta | SCS Training Academy');
  assert.match(message.html, /SCS Training Academy/);
  assert.match(message.html, /https:\/\/scstrainingacademy\.com\/images\/logo\.png/);
  assert.match(message.html, /background:#ffffff/);
  assert.doesNotMatch(message.html, /border-radius:10px|background:#f4f5f7/);
  assert.ok(message.html.indexOf('Warm Regards,') < message.html.indexOf('<img src="https://scstrainingacademy.com/images/logo.png"'));
  assert.match(message.html, /<strong>Ticket ID:<\/strong>/);
  assert.match(message.html, /aarav@example\.com/);
  assert.match(message.text, /Ticket ID: ticket-123/);
  assert.match(message.text, /Please share course details\./);
});

test('escapes user-provided content in HTML while preserving message line breaks', () => {
  const message = buildContactNotificationEmail({
    ...request,
    name: '<img src=x onerror=alert(1)>',
    body: '<script>alert(1)</script>\nSecond line',
  });

  assert.match(message.subject, /<img src=x onerror=alert\(1\)>/);
  assert.doesNotMatch(message.html, /<script>|<img src=x/);
  assert.match(message.html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;<br>Second line/);
});

test('includes recovery-specific details when the request is for account recovery', () => {
  const message = buildContactNotificationEmail({
    ...request,
    requestType: 'account_recovery',
    accountIdentifier: 'learner@example.com',
  });

  assert.match(message.subject, /^Account recovery request from/);
  assert.match(message.html, /Account email or phone/);
  assert.match(message.text, /Account email or phone: learner@example\.com/);
});

test('builds a branded acknowledgement with submitted enquiry details and a text fallback', () => {
  const message = buildContactAcknowledgementEmail({
    name: 'Aarav Mehta',
    email: 'aarav@example.com',
    subject: 'Course and career guidance enquiry',
    body: 'Please share course details.',
  });

  assert.equal(message.subject, 'We received your enquiry | SCS Academy');
  assert.match(message.html, /Dear Aarav Mehta,/);
  assert.match(message.html, /Course and career guidance enquiry/);
  assert.match(message.html, /https:\/\/scstrainingacademy\.com/);
  assert.match(message.html, /background:#ffffff/);
  assert.doesNotMatch(message.html, /border-radius:10px|background:#f4f5f7/);
  assert.ok(message.html.indexOf('Warm Regards,') < message.html.indexOf('<img src="https://scstrainingacademy.com/images/logo.png"'));
  assert.match(message.text, /Name: Aarav Mehta/);
  assert.match(message.text, /Please share course details\./);
  assert.match(message.text, /Please do not reply directly/);
});

test('escapes user-provided acknowledgement details in HTML', () => {
  const message = buildContactAcknowledgementEmail({
    name: '<img src=x onerror=alert(1)>',
    email: 'user@example.com',
    subject: '<script>subject</script>',
    body: '<b>message</b>',
  });

  assert.doesNotMatch(message.html, /<script>|<img src=x|<b>message/);
  assert.match(message.html, /&lt;script&gt;subject&lt;\/script&gt;/);
  assert.match(message.html, /&lt;b&gt;message&lt;\/b&gt;/);
});
