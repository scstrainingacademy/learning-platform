import crypto from 'node:crypto';
import path from 'node:path';
import SftpClient from 'ssh2-sftp-client';

const fileCategories = new Set(['avatars', 'resumes']);

function configurationError(message) {
  const error = new Error(message);
  error.statusCode = 503;
  return error;
}

function parseSha256Fingerprint(value) {
  const fingerprint = String(value || '').trim();
  if (/^[\da-f]{64}$/i.test(fingerprint)) {
    return Buffer.from(fingerprint, 'hex');
  }

  const base64Fingerprint = fingerprint.replace(/^SHA256:/i, '').replace(/=+$/, '');
  const decoded = Buffer.from(base64Fingerprint, 'base64');
  if (
    decoded.length === 32
    && decoded.toString('base64').replace(/=+$/, '') === base64Fingerprint
  ) {
    return decoded;
  }

  throw configurationError('CPANEL_SFTP_HOST_KEY_SHA256 must be a SHA-256 host-key fingerprint.');
}

function normalizeRemoteDirectory(value) {
  const directory = String(value || '').trim();
  if (!directory.startsWith('/') || path.posix.normalize(directory) !== directory || directory === '/') {
    throw configurationError('CPANEL_SFTP_REMOTE_DIR must be a normalized absolute directory path.');
  }
  if (directory.split('/').includes('public_html')) {
    throw configurationError('CPANEL_SFTP_REMOTE_DIR must be outside public_html.');
  }
  return directory;
}

export function getCpanelSftpConfig(environment = process.env) {
  const host = String(environment.CPANEL_SFTP_HOST || '').trim();
  const username = String(environment.CPANEL_SFTP_USERNAME || '').trim();
  const privateKey = String(environment.CPANEL_SFTP_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
  const passphrase = String(environment.CPANEL_SFTP_PASSPHRASE || '');
  const port = Number(environment.CPANEL_SFTP_PORT || 22);

  if (!host || !username || !privateKey) {
    throw configurationError('Set CPANEL_SFTP_HOST, CPANEL_SFTP_USERNAME, and CPANEL_SFTP_PRIVATE_KEY to enable cPanel storage.');
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw configurationError('CPANEL_SFTP_PORT must be a valid TCP port.');
  }

  const remoteDirectory = normalizeRemoteDirectory(environment.CPANEL_SFTP_REMOTE_DIR);
  const expectedFingerprint = parseSha256Fingerprint(environment.CPANEL_SFTP_HOST_KEY_SHA256);
  return {
    host,
    port,
    username,
    privateKey,
    ...(passphrase ? { passphrase } : {}),
    remoteDirectory,
    readyTimeout: 20000,
    hostHash: 'sha256',
    hostVerifier: (fingerprint) => {
      if (typeof fingerprint !== 'string' || !/^[\da-f]{64}$/i.test(fingerprint)) return false;
      return crypto.timingSafeEqual(Buffer.from(fingerprint, 'hex'), expectedFingerprint);
    },
  };
}

function getManagedRemotePath(remotePath, remoteDirectory) {
  const normalizedPath = path.posix.normalize(String(remotePath || ''));
  const relativePath = path.posix.relative(remoteDirectory, normalizedPath);
  if (!relativePath || relativePath.startsWith('..') || path.posix.isAbsolute(relativePath)) {
    throw new Error('The requested file path is outside the configured cPanel storage directory.');
  }
  return normalizedPath;
}

async function withSftpClient(operation) {
  const config = getCpanelSftpConfig();
  const client = new SftpClient();
  const { remoteDirectory, ...connectionConfig } = config;
  let connected = false;
  try {
    await client.connect(connectionConfig);
    connected = true;
    return await operation(client, remoteDirectory);
  } finally {
    if (connected) await client.end();
  }
}

export async function uploadPrivateFile(buffer, category, extension) {
  if (!Buffer.isBuffer(buffer)) throw new TypeError('The upload must be a Buffer.');
  if (!fileCategories.has(category)) throw new Error('Unsupported cPanel upload category.');
  if (!/^\.[a-z0-9]{1,10}$/i.test(extension)) throw new Error('Invalid cPanel upload extension.');

  return withSftpClient(async (client, remoteDirectory) => {
    const categoryDirectory = path.posix.join(remoteDirectory, category);
    const remotePath = path.posix.join(categoryDirectory, `${crypto.randomUUID()}${extension.toLowerCase()}`);
    await client.mkdir(categoryDirectory, true);
    await client.chmod(categoryDirectory, 0o700);
    await client.put(buffer, remotePath);
    await client.chmod(remotePath, 0o600);
    return remotePath;
  });
}

export async function downloadPrivateFile(remotePath) {
  return withSftpClient(async (client, remoteDirectory) => {
    const managedPath = getManagedRemotePath(remotePath, remoteDirectory);
    const file = await client.get(managedPath);
    if (!Buffer.isBuffer(file)) throw new Error('The cPanel file download did not return binary data.');
    return file;
  });
}

export async function deletePrivateFile(remotePath) {
  return withSftpClient(async (client, remoteDirectory) => {
    const managedPath = getManagedRemotePath(remotePath, remoteDirectory);
    await client.delete(managedPath);
  });
}
