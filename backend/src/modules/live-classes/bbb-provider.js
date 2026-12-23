import crypto from 'node:crypto';
import { XMLParser } from 'fast-xml-parser';

const HTTP_TIMEOUT_MS = 15_000;

function configurationError(message) {
  const error = new Error(message);
  error.statusCode = 503;
  return error;
}

function parseStrictBoolean(value, defaultValue) {
  if (value === undefined || value === null || String(value).trim() === '') return defaultValue;
  const normalized = String(value).trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  throw configurationError(`${value} is not a valid boolean. Use true or false.`);
}

export function getBbbConfiguration(environment = process.env) {
  const enabled = parseStrictBoolean(environment.BBB_ENABLED, false);
  const apiUrl = String(environment.BBB_API_URL || environment.BBB_URL || '').trim().replace(/\/$/, '');
  const secret = String(environment.BBB_SECRET || '').trim();
  const callbackUrl = String(environment.BBB_RECORDING_CALLBACK_URL || '').trim();

  if (!enabled) return { enabled: false };
  if (!/^https:\/\//i.test(apiUrl)) throw configurationError('BBB_API_URL must be an exact HTTPS URL.');
  if (!secret) throw configurationError('BBB_SECRET is required when BBB_ENABLED=true.');

  if (callbackUrl && !/^https:\/\//i.test(callbackUrl)) {
    throw configurationError('BBB_RECORDING_CALLBACK_URL must use HTTPS.');
  }

  return {
    enabled,
    apiUrl,
    secret,
    callbackUrl,
    autoRecord: parseStrictBoolean(environment.BBB_AUTO_RECORD, true),
    archiveEnabled: parseStrictBoolean(environment.BBB_ARCHIVE_ENABLED, false),
    autoDeleteAfterBackup: parseStrictBoolean(environment.BBB_AUTO_DELETE_AFTER_BACKUP, false),
  };
}

function sortedQuery(parameters) {
  return Object.entries(parameters)
    .filter(([, value]) => value !== undefined && value !== null)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
}

function signRequest(operation, parameters, secret) {
  const query = sortedQuery(parameters);
  return {
    query,
    checksum: crypto.createHash('sha1').update(`${operation}${query}${secret}`).digest('hex'),
  };
}

async function parseXmlResponse(text) {
  const parser = new XMLParser({
    ignoreAttributes: false,
    removeNSPrefix: true,
    parseTagValue: false,
    processEntities: false,
  });
  return parser.parse(text);
}

export async function callBbb(operation, parameters = {}) {
  const configuration = getBbbConfiguration();
  if (!configuration.enabled) throw configurationError('BiggerBlueButton is disabled. Manual meetings remain available.');

  const { query, checksum } = signRequest(operation, parameters, configuration.secret);
  const url = `${configuration.apiUrl}/api/${encodeURIComponent(operation)}${query ? `?${query}` : ''}&checksum=${checksum}`;

  let response;
  try {
    response = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
      headers: { Accept: 'application/xml' },
    });
  } catch (error) {
    const timeout = error?.name === 'TimeoutError';
    throw configurationError(timeout
      ? 'BiggerBlueButton timed out. Retry without starting another meeting.'
      : 'BiggerBlueButton could not be reached. Retry later.');
  }

  if (!response.ok) throw configurationError(`BiggerBlueButton returned HTTP ${response.status}.`);
  const text = await response.text();
  if (text.length > 2_000_000) throw configurationError('BiggerBlueButton returned an oversized response.');

  let payload;
  try {
    payload = await parseXmlResponse(text);
  } catch {
    throw configurationError('BiggerBlueButton returned invalid XML.');
  }

  const result = payload?.response || payload;
  if (!result || String(result.returncode).toUpperCase() !== 'SUCCESS') {
    const providerMessage = String(result?.message || result?.messageKey || 'The provider rejected the request.');
    throw configurationError(`BiggerBlueButton: ${providerMessage}`);
  }
  return result;
}

export function buildBbbJoinUrl(parameters) {
  const configuration = getBbbConfiguration();
  if (!configuration.enabled) throw configurationError('BiggerBlueButton is disabled.');
  const { query, checksum } = signRequest('join', parameters, configuration.secret);
  return `${configuration.apiUrl}/api/join${query ? `?${query}` : ''}&checksum=${checksum}`;
}

export function verifyBbbHs256Jwt(encodedToken, secret) {
  if (typeof encodedToken !== 'string') return null;
  const parts = encodedToken.split('.');
  if (parts.length !== 3) return null;
  const [headerSegment, payloadSegment, signatureSegment] = parts;
  if (!headerSegment || !payloadSegment || !signatureSegment) return null;

  let header;
  let payload;
  try {
    header = JSON.parse(Buffer.from(headerSegment, 'base64url').toString('utf8'));
    payload = JSON.parse(Buffer.from(payloadSegment, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  if (header.alg !== 'HS256') return null;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${headerSegment}.${payloadSegment}`)
    .digest();
  const provided = Buffer.from(signatureSegment, 'base64url');
  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) return null;

  const now = Math.floor(Date.now() / 1000);
  if (payload.exp !== undefined && (!Number.isFinite(payload.exp) || payload.exp < now)) return null;
  if (payload.nbf !== undefined && (!Number.isFinite(payload.nbf) || payload.nbf > now)) return null;
  return payload;
}
