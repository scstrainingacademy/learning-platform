import assert from 'node:assert/strict';
import test from 'node:test';
import { getCpanelFtpsConfig } from '../src/utils/cpanel-ftps-storage.js';

function validEnvironment(overrides = {}) {
  return {
    CPANEL_FTPS_HOST: 'files.example.test',
    CPANEL_FTPS_PORT: '21',
    CPANEL_FTPS_USERNAME: 'learner-files',
    CPANEL_FTPS_PASSWORD: 'test-password',
    CPANEL_FTPS_REMOTE_DIR: '/home/learner-files/private_uploads',
    ...overrides,
  };
}

test('requires complete FTPS configuration and a private directory', () => {
  assert.throws(
    () => getCpanelFtpsConfig({}),
    { message: /CPANEL_FTPS_HOST/ },
  );
  assert.throws(
    () => getCpanelFtpsConfig(validEnvironment({
      CPANEL_FTPS_REMOTE_DIR: '/home/learner-files/public_html/uploads',
    })),
    { message: /outside public_html/ },
  );
});

test('uses explicit FTPS and verifies the server TLS certificate', () => {
  const config = getCpanelFtpsConfig(validEnvironment());

  assert.equal(config.port, 21);
  assert.equal(config.remoteDirectory, '/home/learner-files/private_uploads');
  assert.equal(config.secure, true);
  assert.equal(config.secureOptions.rejectUnauthorized, true);
  assert.equal(config.secureOptions.servername, 'files.example.test');
});

test('supports an FTP account jailed to its private folder', () => {
  const config = getCpanelFtpsConfig(validEnvironment({ CPANEL_FTPS_REMOTE_DIR: '/' }));

  assert.equal(config.remoteDirectory, '/');
});

test('requires a DNS TLS hostname when connecting to an IP address', () => {
  const ipHostEnvironment = validEnvironment({ CPANEL_FTPS_HOST: '176.9.80.28' });

  assert.throws(
    () => getCpanelFtpsConfig(ipHostEnvironment),
    { message: /CPANEL_FTPS_TLS_SERVERNAME/ },
  );

  const config = getCpanelFtpsConfig({
    ...ipHostEnvironment,
    CPANEL_FTPS_TLS_SERVERNAME: 'ftp.example.test',
  });
  assert.equal(config.host, '176.9.80.28');
  assert.equal(config.secureOptions.servername, 'ftp.example.test');
  assert.equal(config.secureOptions.rejectUnauthorized, true);
});
