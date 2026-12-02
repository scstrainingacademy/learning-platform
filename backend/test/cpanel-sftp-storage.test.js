import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { getCpanelSftpConfig } from '../src/utils/cpanel-sftp-storage.js';

function validEnvironment(overrides = {}) {
  return {
    CPANEL_SFTP_HOST: 'files.example.test',
    CPANEL_SFTP_PORT: '22',
    CPANEL_SFTP_USERNAME: 'learner-files',
    CPANEL_SFTP_PRIVATE_KEY: 'test-private-key',
    CPANEL_SFTP_HOST_KEY_SHA256: crypto.createHash('sha256').update('host-key').digest('hex'),
    CPANEL_SFTP_REMOTE_DIR: '/home/learner-files/private_uploads',
    ...overrides,
  };
}

test('requires complete SFTP configuration and a private directory', () => {
  assert.throws(
    () => getCpanelSftpConfig({}),
    { message: /CPANEL_SFTP_HOST/ },
  );
  assert.throws(
    () => getCpanelSftpConfig(validEnvironment({
      CPANEL_SFTP_REMOTE_DIR: '/home/learner-files/public_html/uploads',
    })),
    { message: /outside public_html/ },
  );
});

test('verifies the configured SHA-256 host-key fingerprint', () => {
  const fingerprint = crypto.createHash('sha256').update('host-key').digest();
  const config = getCpanelSftpConfig(validEnvironment({
    CPANEL_SFTP_HOST_KEY_SHA256: `SHA256:${fingerprint.toString('base64').replace(/=+$/, '')}`,
  }));

  assert.equal(config.port, 22);
  assert.equal(config.remoteDirectory, '/home/learner-files/private_uploads');
  assert.equal(config.hostVerifier(fingerprint.toString('hex')), true);
  assert.equal(config.hostVerifier('0'.repeat(64)), false);
});
