import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { getBbbConfiguration, verifyBbbHs256Jwt } from './bbb-provider.js';

test('BBB configuration stays disabled by default', () => {
  const config = getBbbConfiguration({ BBB_ENABLED: 'false' });
  assert.equal(config.enabled, false);
});

test('BBB configuration rejects invalid booleans', () => {
  assert.throws(
    () => getBbbConfiguration({ BBB_ENABLED: 'yes' }),
    /true or false/,
  );
});

test('BBB configuration requires HTTPS URL and secret when enabled', () => {
  assert.throws(
    () => getBbbConfiguration({ BBB_ENABLED: 'true', BBB_API_URL: 'http://example.com', BBB_SECRET: 'secret' }),
    /HTTPS/,
  );
  assert.throws(
    () => getBbbConfiguration({ BBB_ENABLED: 'true', BBB_API_URL: 'https://example.com' }),
    /BBB_SECRET/,
  );
});

test('verifies an HS256 JWT and rejects a forged signature', () => {
  const secret = 'test-secret';
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const header = encode({ alg: 'HS256', typ: 'JWT' });
  const payload = encode({ meeting_id: 'meeting-1', exp: Math.floor(Date.now() / 1000) + 300 });
  const signingInput = `${header}.${payload}`;
  const signature = crypto.createHmac('sha256', secret).update(signingInput).digest('base64url');
  assert.equal(verifyBbbHs256Jwt(`${signingInput}.${signature}`, secret)?.meeting_id, 'meeting-1');
  assert.equal(verifyBbbHs256Jwt(`${signingInput}.forged`, secret), null);
});
