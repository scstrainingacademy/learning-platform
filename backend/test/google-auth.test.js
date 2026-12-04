import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeGoogleProfile } from '../src/modules/auth/service.js';

test('normalizes a verified Google identity for account lookup', () => {
  assert.deepEqual(normalizeGoogleProfile({
    sub: 'google-subject',
    email: 'Learner@Example.com',
    email_verified: true,
    name: 'Learner Name',
  }), {
    googleId: 'google-subject',
    identifier: 'learner@example.com',
    name: 'Learner Name',
  });
});

test('rejects Google identities without a verified email', () => {
  assert.throws(
    () => normalizeGoogleProfile({
      sub: 'google-subject',
      email: 'learner@example.com',
      email_verified: false,
    }),
    { statusCode: 401 },
  );
});

test('rejects Google identities without a subject or valid email', () => {
  assert.throws(
    () => normalizeGoogleProfile({ email: 'learner@example.com', email_verified: true }),
    { statusCode: 401 },
  );
  assert.throws(
    () => normalizeGoogleProfile({ sub: 'google-subject', email: 'not-an-email', email_verified: true }),
    { statusCode: 401 },
  );
});
