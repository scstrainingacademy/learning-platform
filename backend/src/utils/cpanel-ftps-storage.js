import crypto from 'node:crypto';
import { isIP } from 'node:net';
import path from 'node:path';
import { Readable, Writable } from 'node:stream';
import { Client } from 'basic-ftp';

const fileCategoryDirectories = {
  avatars: 'profile_photos',
  'admin-avatars': 'admin_profile',
  resumes: 'resumes',
  'course-covers': 'course_covers',
  'mock-interviews': 'mock_interviews',
  banners: 'banners',
  promotions: 'promotions',
  content: 'content',
  'instructor-profiles': 'instructor_profiles',
  certificates: 'certificates',
  invoices: 'invoices',
};

export const publicImageCategoryDirectories = Object.freeze({
  'course-covers': 'course_covers',
  'mock-interviews': 'mock_interviews',
  banners: 'banners',
  promotions: 'promotions',
  content: 'content',
  'instructor-profiles': 'instructor_profiles',
  certificates: 'certificates',
});

function configurationError(message) {
  const error = new Error(message);
  error.statusCode = 503;
  return error;
}

function normalizeRemoteDirectory(value) {
  const directory = String(value || '').trim();
  if (!directory.startsWith('/') || path.posix.normalize(directory) !== directory) {
    throw configurationError('CPANEL_FTPS_REMOTE_DIR must be a normalized absolute directory path.');
  }
  if (directory.split('/').includes('public_html')) {
    throw configurationError('CPANEL_FTPS_REMOTE_DIR must be outside public_html.');
  }
  return directory;
}

export function getCpanelFtpsConfig(environment = process.env) {
  const host = String(environment.CPANEL_FTPS_HOST || '').trim();
  const configuredTlsServername = String(environment.CPANEL_FTPS_TLS_SERVERNAME || '').trim();
  const username = String(environment.CPANEL_FTPS_USERNAME || '').trim();
  const password = String(environment.CPANEL_FTPS_PASSWORD || '');
  const port = Number(environment.CPANEL_FTPS_PORT || 21);
  const tlsServername = configuredTlsServername || (isIP(host) ? '' : host);

  if (!host || !username || !password) {
    throw configurationError('Set CPANEL_FTPS_HOST, CPANEL_FTPS_USERNAME, and CPANEL_FTPS_PASSWORD to enable cPanel storage.');
  }
  if (!tlsServername || isIP(tlsServername)) {
    throw configurationError('Set CPANEL_FTPS_TLS_SERVERNAME to the DNS hostname on the FTPS certificate when CPANEL_FTPS_HOST is an IP address.');
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw configurationError('CPANEL_FTPS_PORT must be a valid TCP port.');
  }

  return {
    host,
    port,
    user: username,
    password,
    secure: true,
    secureOptions: { rejectUnauthorized: true, servername: tlsServername },
    remoteDirectory: normalizeRemoteDirectory(environment.CPANEL_FTPS_REMOTE_DIR),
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

async function withFtpsClient(operation) {
  const config = getCpanelFtpsConfig();
  const { remoteDirectory, ...connectionConfig } = config;
  const client = new Client(20000);
  try {
    await client.access(connectionConfig);
    return await operation(client, remoteDirectory);
  } finally {
    client.close();
  }
}

export async function uploadPrivateFile(buffer, category, extension) {
  if (!Buffer.isBuffer(buffer)) throw new TypeError('The upload must be a Buffer.');
  const directoryName = fileCategoryDirectories[category];
  if (!directoryName) throw new Error('Unsupported cPanel upload category.');
  if (!/^\.[a-z0-9]{1,10}$/i.test(extension)) throw new Error('Invalid cPanel upload extension.');

  return withFtpsClient(async (client, remoteDirectory) => {
    const categoryDirectory = path.posix.join(remoteDirectory, directoryName);
    const remotePath = path.posix.join(categoryDirectory, `${crypto.randomUUID()}${extension.toLowerCase()}`);
    await client.ensureDir(categoryDirectory);
    const workingDirectory = await client.pwd();
    await client.uploadFrom(Readable.from([buffer]), path.posix.basename(remotePath));
    console.info('[storage] FTPS upload complete', { category, workingDirectory });
    return remotePath;
  });
}

export async function downloadPrivateFile(remotePath) {
  return withFtpsClient(async (client, remoteDirectory) => {
    const managedPath = getManagedRemotePath(remotePath, remoteDirectory);
    const chunks = [];
    const destination = new Writable({
      write(chunk, _encoding, callback) {
        chunks.push(Buffer.from(chunk));
        callback();
      },
    });
    await client.downloadTo(destination, managedPath);
    return Buffer.concat(chunks);
  });
}

export async function deletePrivateFile(remotePath) {
  return withFtpsClient(async (client, remoteDirectory) => {
    const managedPath = getManagedRemotePath(remotePath, remoteDirectory);
    await client.remove(managedPath);
  });
}

export function buildPublicImageUrl(request, category, remotePath) {
  if (!publicImageCategoryDirectories[category]) {
    throw new Error('Unsupported public cPanel image category.');
  }
  const filename = path.posix.basename(remotePath);
  if (!filename) throw new Error('The cPanel image path has no filename.');
  const configuredBase = String(process.env.PUBLIC_API_URL || '').trim().replace(/\/$/, '');
  const baseUrl = configuredBase || `${request.protocol}://${request.get('host')}`;
  return `${baseUrl}/api/images/${encodeURIComponent(category)}/${encodeURIComponent(filename)}`;
}

export function buildPublicImageUrlFromBase(baseUrl, category, remotePath) {
  if (!publicImageCategoryDirectories[category]) {
    throw new Error('Unsupported public cPanel image category.');
  }
  const normalizedBase = String(baseUrl || '').trim().replace(/\/$/, '');
  if (!normalizedBase) throw new Error('PUBLIC_API_URL is required for image migration.');
  const filename = path.posix.basename(remotePath);
  return `${normalizedBase}/api/images/${encodeURIComponent(category)}/${encodeURIComponent(filename)}`;
}

export async function downloadPublicImage(category, filename) {
  const directoryName = publicImageCategoryDirectories[category];
  if (!directoryName) {
    const error = new Error('Unsupported public cPanel image category.');
    error.statusCode = 404;
    throw error;
  }
  if (!/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9]{1,10}$/.test(filename)) {
    const error = new Error('Invalid cPanel image filename.');
    error.statusCode = 400;
    throw error;
  }
  return withFtpsClient(async (client, remoteDirectory) => {
    const remotePath = path.posix.join(remoteDirectory, directoryName, filename);
    const chunks = [];
    const destination = new Writable({
      write(chunk, _encoding, callback) {
        chunks.push(Buffer.from(chunk));
        callback();
      },
    });
    await client.downloadTo(destination, remotePath);
    return Buffer.concat(chunks);
  });
}
