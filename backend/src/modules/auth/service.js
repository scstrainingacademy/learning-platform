import crypto from 'node:crypto';
import twilio from 'twilio';
import { OAuth2Client } from 'google-auth-library';
import { sendEmail } from '../../utils/mail.js';
import { MongoClient } from 'mongodb';
import { deleteCloudinaryImage, uploadImage, validateImageFile } from '../../utils/cloudinary.js';
import { deletePrivateFile, downloadPrivateFile, uploadPrivateFile } from '../../utils/cpanel-ftps-storage.js';

const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

let client;
let database;
const googleOAuthClient = new OAuth2Client();

export function isCpanelFileStorageEnabled() {
  const provider = String(process.env.UPLOAD_FILE_STORAGE || 'legacy').trim().toLowerCase();
  if (!['legacy', 'cpanel-ftps'].includes(provider)) {
    throw new Error('UPLOAD_FILE_STORAGE must be either "legacy" or "cpanel-ftps".');
  }
  return provider === 'cpanel-ftps';
}

export function getDatabase() {
  if (!database) {
    const uri = process.env.MONGODB_URI;
    const databaseName = process.env.MONGODB_DB || 'skillpath';
    if (!uri) throw new Error('MONGODB_URI is not configured.');
    client = new MongoClient(uri);
    database = client.connect().then(async (connection) => {
      const db = connection.db(databaseName);
      await db.collection('users').createIndex({ identifier: 1 }, { unique: true });
      await db.collection('users').createIndex({ phone: 1 }, { unique: true, sparse: true });
      await db.collection('users').createIndex({ googleId: 1 }, { unique: true, sparse: true });
      await db.collection('otp_challenges').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
      await db.collection('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
      await db.collection('password_login_attempts').createIndex({ attemptKey: 1 }, { unique: true });
      await db.collection('password_login_attempts').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
      return db;
    });
  }
  return database;
}

export async function connectDatabase() {
  const db = await getDatabase();
  await db.command({ ping: 1 });
  return db;
}

function normalizeIdentifier(identifier) {
  const value = String(identifier || '').trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return { type: 'email', value: value.toLowerCase() };
  }
  if (/^\+[1-9]\d{7,14}$/.test(value)) {
    return { type: 'phone', value };
  }
  const error = new Error('Enter a valid email address or phone number with country code, such as +919876543210.');
  error.statusCode = 400;
  throw error;
}

function hashOtp(otp) {
  return crypto.createHash('sha256').update(`${otp}:${process.env.OTP_SECRET || 'development-only-change-me'}`).digest('hex');
}

function createOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

async function sendOtp(identifier, otp) {
  if (identifier.type === 'email') {
    await sendEmail({
      to: identifier.value,
      subject: 'Your SCS Academy verification code',
      text: `Your SCS Academy verification code is ${otp}. It expires in 10 minutes.`,
    });
    return;
  }

  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!accountSid || !authToken || !from) throw new Error('Twilio credentials are not configured.');
  await twilio(accountSid, authToken).messages.create({
    body: `Your SCS Academy verification code is ${otp}. It expires in 10 minutes.`,
    from,
    to: identifier.value,
  });
}

export async function requestOtp({ identifier: rawIdentifier, purpose, name }) {
  if (!['login', 'signup'].includes(purpose)) {
    const error = new Error('OTP purpose must be login or signup.');
    error.statusCode = 400;
    throw error;
  }
  const identifier = normalizeIdentifier(rawIdentifier);
  if (purpose === 'signup' && !String(name || '').trim()) {
    const error = new Error('Full name is required for signup.');
    error.statusCode = 400;
    throw error;
  }

  const db = await getDatabase();
  const users = db.collection('users');
  if (purpose === 'signup' && await users.findOne({ identifier: identifier.value })) {
    throw makeError('An account already exists. Please log in instead.', 409);
  }

  const challenges = db.collection('otp_challenges');
  const existing = await challenges.findOne({ identifier: identifier.value, purpose });
  const cooldownRemaining = existing
    ? existing.createdAt.getTime() + RESEND_COOLDOWN_MS - Date.now()
    : 0;
  if (cooldownRemaining > 0) {
    const retryAfterSeconds = Math.ceil(cooldownRemaining / 1000);
    const error = new Error(`Please wait ${retryAfterSeconds} seconds before requesting another OTP.`);
    error.statusCode = 429;
    error.retryAfterSeconds = retryAfterSeconds;
    throw error;
  }

  if (purpose === 'login') {
    const user = await db.collection('users').findOne({ identifier: identifier.value });
    if (!user) {
      const error = new Error('No account exists for this email or phone number. Please sign up first.');
      error.statusCode = 404;
      throw error;
    }
    if (user.status === 'suspended') throw makeError('This account has been suspended. Contact support for assistance.', 403);
    if (user.twoFactorEnabled) {
      const error = new Error('Two-factor authentication is enabled. Sign in with your password to continue.');
      error.statusCode = 403;
      throw error;
    }
  }

  const otp = createOtp();
  await challenges.updateOne(
    { identifier: identifier.value, purpose },
    { $set: { identifier: identifier.value, type: identifier.type, purpose, name: String(name || '').trim(), otpHash: hashOtp(otp), createdAt: new Date(), expiresAt: new Date(Date.now() + OTP_TTL_MS), attempts: 0 } },
    { upsert: true },
  );
  try {
    await sendOtp(identifier, otp);
  } catch (error) {
    await challenges.deleteOne({ identifier: identifier.value, purpose, otpHash: hashOtp(otp) });
    throw error;
  }
  return {
    message: `Verification code sent to your ${identifier.type}.`,
    expiresInSeconds: OTP_TTL_MS / 1000,
  };
}

export async function verifyOtp({ identifier: rawIdentifier, purpose, otp, name }) {
  const identifier = normalizeIdentifier(rawIdentifier);
  const db = await getDatabase();
  const challenges = db.collection('otp_challenges');
  const challenge = await challenges.findOne({ identifier: identifier.value, purpose });
  if (!challenge || challenge.expiresAt < new Date()) {
    const error = new Error('This OTP has expired. Request a new code.');
    error.statusCode = 400;
    throw error;
  }
  if (challenge.attempts >= MAX_ATTEMPTS) {
    const error = new Error('Too many incorrect attempts. Request a new OTP.');
    error.statusCode = 429;
    throw error;
  }
  if (challenge.otpHash !== hashOtp(String(otp || '').trim())) {
    await challenges.updateOne({ _id: challenge._id }, { $inc: { attempts: 1 } });
    const error = new Error('Incorrect OTP.');
    error.statusCode = 400;
    throw error;
  }

  const users = db.collection('users');
  if (purpose === 'signup' && await users.findOne({ identifier: identifier.value })) {
    await challenges.deleteOne({ _id: challenge._id });
    throw makeError('An account with this email or phone number already exists. Please log in instead.', 409);
  }

  await challenges.deleteOne({ _id: challenge._id });
  let user = purpose === 'two-factor-login' && challenge.userId
    ? await users.findOne({ _id: challenge.userId })
    : await users.findOne({ identifier: identifier.value });
  if (!user && purpose === 'signup') {
    user = {
      identifier: identifier.value,
      type: identifier.type,
      name: String(name || challenge.name || '').trim(),
      ...(identifier.type === 'phone' ? { phone: identifier.value, phoneVerified: true } : {}),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    let result;
    try {
      result = await users.insertOne(user);
    } catch (error) {
      if (error.code === 11000) {
        throw makeError('An account with this email or phone number already exists. Please log in instead.', 409);
      }
      throw error;
    }
    user._id = result.insertedId;
  }
  if (!user) {
    const error = new Error('Account not found. Please sign up first.');
    error.statusCode = 404;
    throw error;
  }
  assertActiveUser(user);

  if (purpose === 'login' && user.twoFactorEnabled) {
    throw makeError('Two-factor authentication is enabled. Sign in with your password to continue.', 403);
  }
  if (purpose === 'two-factor-login' && !user.twoFactorEnabled) {
    const error = new Error('Two-factor authentication is no longer enabled for this account.');
    error.statusCode = 400;
    throw error;
  }
  return createSession(user);
}

function createSession(user) {
  const token = crypto.randomBytes(32).toString('hex');
  return getDatabase().then(async (db) => {
    await db.collection('sessions').insertOne({
      tokenHash: hashOtp(token),
      userId: user._id,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });
    return {
      token,
      user: {
        id: String(user._id),
        name: user.name,
        identifier: user.identifier,
        type: user.type,
      },
    };
  });
}

export { normalizeIdentifier };

export async function getAuthenticatedUser(token) {
  if (!token) {
    const error = new Error('Authentication required.');
    error.statusCode = 401;
    throw error;
  }
  const db = await getDatabase();
  const session = await db.collection('sessions').findOne({
    tokenHash: hashOtp(token),
    expiresAt: { $gt: new Date() },
  });
  if (!session) {
    const error = new Error('Your session has expired. Please sign in again.');
    error.statusCode = 401;
    throw error;
  }
  const user = await db.collection('users').findOne({ _id: session.userId });
  if (!user) {
    const error = new Error('Account not found.');
    error.statusCode = 401;
    throw error;
  }
  assertActiveUser(user);
  return user;
}

function makeError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export function normalizeGoogleProfile(payload) {
  const googleId = String(payload?.sub || '').trim();
  const identifier = String(payload?.email || '').trim().toLowerCase();
  if (!googleId || !identifier || payload.email_verified !== true) {
    throw makeError('Google must provide a verified email address to sign in.', 401);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)) {
    throw makeError('Google returned an invalid email address.', 401);
  }
  return {
    googleId,
    identifier,
    name: String(payload.name || '').trim().slice(0, 100) || identifier.split('@')[0],
  };
}

async function linkGoogleIdentity(users, user, googleId) {
  if (user.googleId && user.googleId !== googleId) {
    throw makeError('This email is already linked to a different Google account.', 409);
  }
  if (user.googleId === googleId) return user;

  try {
    const result = await users.updateOne(
      { _id: user._id, googleId: { $exists: false } },
      { $set: { googleId, emailVerified: true, updatedAt: new Date() } },
    );
    if (result.matchedCount) return { ...user, googleId, emailVerified: true };
  } catch (error) {
    if (error.code !== 11000) throw error;
  }

  const linkedUser = await users.findOne({ googleId });
  if (linkedUser) return linkedUser;
  const refreshedUser = await users.findOne({ _id: user._id });
  if (refreshedUser?.googleId === googleId) return refreshedUser;
  throw makeError('This email is already linked to a different Google account.', 409);
}

export async function googleLogin(credential) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) throw makeError('Google sign-in is not configured on the server.', 503);
  if (typeof credential !== 'string' || !credential.trim() || credential.length > 8192) {
    throw makeError('A valid Google credential is required.', 400);
  }

  let payload;
  try {
    const ticket = await googleOAuthClient.verifyIdToken({
      idToken: credential,
      audience: clientId,
    });
    payload = ticket.getPayload();
  } catch (error) {
    if (error.message?.startsWith('Failed to retrieve verification certificates:')) {
      throw makeError('Google sign-in is temporarily unavailable. Please try again later.', 503);
    }
    throw makeError('Google sign-in could not be verified. Please try again.', 401);
  }
  const profile = normalizeGoogleProfile(payload);
  const db = await getDatabase();
  const users = db.collection('users');
  const [userByGoogleId, userByEmail] = await Promise.all([
    users.findOne({ googleId: profile.googleId }),
    users.findOne({ identifier: profile.identifier }),
  ]);
  if (userByGoogleId && userByEmail && String(userByGoogleId._id) !== String(userByEmail._id)) {
    throw makeError('This Google account conflicts with an existing account. Contact support for assistance.', 409);
  }
  let user = userByGoogleId || userByEmail;

  if (user) {
    assertActiveUser(user);
    user = await linkGoogleIdentity(users, user, profile.googleId);
  } else {
    const newUser = {
      googleId: profile.googleId,
      identifier: profile.identifier,
      type: 'email',
      name: profile.name,
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    try {
      const result = await users.insertOne(newUser);
      user = { ...newUser, _id: result.insertedId };
    } catch (error) {
      if (error.code !== 11000) throw error;
      user = await users.findOne({ googleId: profile.googleId });
      if (!user) {
        user = await users.findOne({ identifier: profile.identifier });
        if (user) user = await linkGoogleIdentity(users, user, profile.googleId);
      }
      if (!user) throw error;
    }
  }

  assertActiveUser(user);
  return createSession(user);
}

function assertActiveUser(user) {
  if (user.status === 'suspended') {
    throw makeError('This account has been suspended. Contact support for assistance.', 403);
  }
}

async function sendChallenge(identifier, purpose, extra = {}) {
  const db = await getDatabase();
  const challenges = db.collection('otp_challenges');
  const challengeFilter = { identifier: identifier.value, purpose, ...extra };
  const existing = await challenges.findOne(challengeFilter);
  const cooldownRemaining = existing
    ? existing.createdAt.getTime() + RESEND_COOLDOWN_MS - Date.now()
    : 0;
  if (cooldownRemaining > 0) {
    const retryAfterSeconds = Math.ceil(cooldownRemaining / 1000);
    const error = makeError(`Please wait ${retryAfterSeconds} seconds before requesting another OTP.`, 429);
    error.retryAfterSeconds = retryAfterSeconds;
    throw error;
  }

  const otp = createOtp();
  const challenge = {
    identifier: identifier.value,
    type: identifier.type,
    purpose,
    otpHash: hashOtp(otp),
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
    attempts: 0,
    ...extra,
  };
  await challenges.updateOne(
    challengeFilter,
    { $set: challenge },
    { upsert: true },
  );
  try {
    await sendOtp(identifier, otp);
  } catch (error) {
    await challenges.deleteOne({ ...challengeFilter, otpHash: challenge.otpHash });
    throw error;
  }
  return { message: `Verification code sent to your ${identifier.type}.`, expiresInSeconds: OTP_TTL_MS / 1000 };
}

function normalizePassword(password) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw makeError('Password must be between 8 and 128 characters.');
  }
  return password;
}

function derivePassword(password, salt) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
}

async function passwordMatches(user, password) {
  if (typeof password !== 'string' || password.length > 128 || !user.passwordHash || !user.passwordSalt) return false;
  const supplied = await derivePassword(password, Buffer.from(user.passwordSalt, 'base64'));
  const stored = Buffer.from(user.passwordHash, 'base64');
  return stored.length === supplied.length && crypto.timingSafeEqual(stored, supplied);
}

export async function setUserPassword(userId, { password, currentPassword }) {
  const normalizedPassword = normalizePassword(password);
  const db = await getDatabase();
  const users = db.collection('users');
  const user = await users.findOne({ _id: userId });
  if (!user) throw makeError('Account not found.', 404);
  if (user.passwordHash && !(await passwordMatches(user, currentPassword || ''))) {
    throw makeError('Current password is incorrect.', 401);
  }

  const salt = crypto.randomBytes(16);
  const passwordHash = await derivePassword(normalizedPassword, salt);
  await users.updateOne(
    { _id: userId },
    { $set: { passwordSalt: salt.toString('base64'), passwordHash: passwordHash.toString('base64'), updatedAt: new Date() } },
  );
  return { passwordEnabled: true };
}

export async function passwordLogin({ identifier: rawIdentifier, password, remoteAddress = '' }) {
  const identifier = normalizeIdentifier(rawIdentifier);
  const db = await getDatabase();
  const attemptKey = crypto.createHash('sha256')
    .update(`${identifier.value}:${remoteAddress}`)
    .digest('hex');
  const attempts = db.collection('password_login_attempts');
  const existingAttempts = await attempts.findOne({ attemptKey });
  if (existingAttempts?.attempts >= 5 && existingAttempts.expiresAt > new Date()) {
    throw makeError('Too many sign-in attempts. Please wait 15 minutes and try again.', 429);
  }
  const user = await db.collection('users').findOne({
    $or: [{ identifier: identifier.value }, { phone: identifier.value }],
  });
  if (!user?.passwordHash || !(await passwordMatches(user, String(password || '')))) {
    await attempts.updateOne(
      { attemptKey },
      { $inc: { attempts: 1 }, $set: { expiresAt: new Date(Date.now() + 15 * 60 * 1000) } },
      { upsert: true },
    );
    throw makeError('Invalid email/phone number or password.', 401);
  }
  assertActiveUser(user);
  await attempts.deleteOne({ attemptKey });

  if (user.twoFactorEnabled) {
    const verifiedPhone = user.phone || (user.type === 'phone' ? user.identifier : '');
    if (!verifiedPhone || !(user.phoneVerified ?? user.type === 'phone')) {
      throw makeError('Add and verify a phone number before using two-factor sign-in.', 400);
    }
    await sendChallenge({ type: 'phone', value: verifiedPhone }, 'two-factor-login', { userId: user._id });
    return { requiresOtp: true, identifier: verifiedPhone, message: 'A verification code was sent to your verified phone.' };
  }

  return createSession(user);
}

export async function requestPhoneVerification(userId, rawPhone) {
  const phone = normalizeIdentifier(rawPhone);
  if (phone.type !== 'phone') throw makeError('Enter a phone number with country code, such as +919876543210.');
  const db = await getDatabase();
  const user = await db.collection('users').findOne({ _id: userId });
  if (!user) throw makeError('Account not found.', 404);
  if (user.phone === phone.value && user.phoneVerified) {
    throw makeError('This phone number is already verified on your account.');
  }
  const existingPhoneUser = await db.collection('users').findOne({
    phone: phone.value,
    _id: { $ne: userId },
  });
  const primaryUser = await db.collection('users').findOne({
    identifier: phone.value,
    _id: { $ne: userId },
  });
  if (existingPhoneUser || primaryUser) throw makeError('This phone number is already associated with another account.', 409);

  await sendChallenge(phone, 'phone-link', { userId });
  return { message: 'Verification code sent to your phone.', expiresInSeconds: OTP_TTL_MS / 1000 };
}

export async function verifyPhoneNumber(userId, { phone: rawPhone, otp }) {
  const phone = normalizeIdentifier(rawPhone);
  if (phone.type !== 'phone') throw makeError('Enter a valid phone number with country code.');
  const db = await getDatabase();
  const challenges = db.collection('otp_challenges');
  const challenge = await challenges.findOne({ identifier: phone.value, purpose: 'phone-link', userId });
  if (!challenge || challenge.expiresAt < new Date()) throw makeError('This OTP has expired. Request a new code.');
  if (challenge.attempts >= MAX_ATTEMPTS) throw makeError('Too many incorrect attempts. Request a new OTP.', 429);
  if (challenge.otpHash !== hashOtp(String(otp || '').trim())) {
    await challenges.updateOne({ _id: challenge._id }, { $inc: { attempts: 1 } });
    throw makeError('Incorrect OTP.');
  }

  await db.collection('users').updateOne(
    { _id: userId },
    { $set: { phone: phone.value, phoneVerified: true, updatedAt: new Date() } },
  );
  await challenges.deleteOne({ _id: challenge._id });
  return { phone: phone.value, phoneVerified: true };
}

export async function requestTwoFactorChange(userId) {
  const db = await getDatabase();
  const user = await db.collection('users').findOne({ _id: userId });
  if (!user) throw makeError('Account not found.', 404);
  if (!user.passwordHash) throw makeError('Create a password before enabling two-factor authentication.');
  const verifiedPhone = user.phone || (user.type === 'phone' ? user.identifier : '');
  if (!verifiedPhone || !(user.phoneVerified ?? user.type === 'phone')) throw makeError('Add and verify a phone number before enabling two-factor authentication.');
  await sendChallenge({ type: 'phone', value: verifiedPhone }, 'two-factor-change', { userId });
  return { message: `Verification code sent to ${verifiedPhone}.`, expiresInSeconds: OTP_TTL_MS / 1000 };
}

export async function verifyTwoFactorChange(userId, { otp, enabled }) {
  if (typeof enabled !== 'boolean') throw makeError('Choose whether to enable or disable two-factor authentication.');
  const db = await getDatabase();
  const challenges = db.collection('otp_challenges');
  const user = await db.collection('users').findOne({ _id: userId });
  if (!user) throw makeError('Account not found.', 404);
  const challenge = await challenges.findOne({
    identifier: user.phone || (user.type === 'phone' ? user.identifier : ''),
    purpose: 'two-factor-change',
    userId,
  });
  if (!challenge || challenge.expiresAt < new Date()) throw makeError('This OTP has expired. Request a new code.');
  if (challenge.attempts >= MAX_ATTEMPTS) throw makeError('Too many incorrect attempts. Request a new OTP.', 429);
  if (challenge.otpHash !== hashOtp(String(otp || '').trim())) {
    await challenges.updateOne({ _id: challenge._id }, { $inc: { attempts: 1 } });
    throw makeError('Incorrect OTP.');
  }
  if (enabled && (!user.passwordHash || !user.phoneVerified)) {
    throw makeError('A password and verified phone are required for two-factor authentication.');
  }

  await db.collection('users').updateOne({ _id: userId }, { $set: { twoFactorEnabled: enabled, updatedAt: new Date() } });
  await challenges.deleteOne({ _id: challenge._id });
  return { twoFactorEnabled: enabled };
}

export async function getUserProfile(userId) {
  const db = await getDatabase();
  const [user, profile] = await Promise.all([
    db.collection('users').findOne({ _id: userId }, { projection: { name: 1, identifier: 1, type: 1, phone: 1, phoneVerified: 1, passwordHash: 1, twoFactorEnabled: 1, emailMarketingConsent: 1 } }),
    db.collection('profiles').findOne({ userId }, { projection: { _id: 0, userId: 0, 'resume.data': 0, 'resume.storagePath': 0, 'avatar.data': 0, 'avatar.publicId': 0, 'avatar.storagePath': 0 } }),
  ]);
  return {
    name: user?.name || '',
    identifier: user?.identifier || '',
    type: user?.type || '',
    phone: user?.phone || (user?.type === 'phone' ? user.identifier : ''),
    phoneVerified: user?.phoneVerified ?? user?.type === 'phone',
    passwordEnabled: Boolean(user?.passwordHash),
    twoFactorEnabled: Boolean(user?.twoFactorEnabled),
    emailMarketingConsent: user?.emailMarketingConsent === true,
    headline: '',
    jobTitle: '',
    companyName: '',
    experienceYears: '',
    specialization: '',
    location: '',
    about: '',
    languages: [],
    skills: { Expert: [], Intermediate: [], Beginner: [] },
    workExperience: [],
    education: [],
    certifications: [],
    badges: [],
    interests: [],
    applauds: 0,
    avatar: null,
    ...profile,
  };
}

export async function setEmailMarketingConsent(userId, consent) {
  if (typeof consent !== 'boolean') throw makeError('emailMarketingConsent must be true or false.');
  const db = await getDatabase();
  await db.collection('users').updateOne({ _id: userId }, { $set: { emailMarketingConsent: consent, updatedAt: new Date() } });
  return consent;
}

export async function saveUserAvatar(userId, file) {
  validateImageFile(file, 2 * 1024 * 1024, 'Profile photo');
  const useCpanelStorage = isCpanelFileStorageEnabled();
  const db = await getDatabase();
  const profiles = db.collection('profiles');
  const existing = await profiles.findOne(
    { userId },
    { projection: { 'avatar.publicId': 1, 'avatar.storagePath': 1 } },
  );
  const uploaded = useCpanelStorage
    ? { storagePath: await uploadPrivateFile(file.buffer, 'avatars', imageExtension(file.mimetype)) }
    : await uploadImage(file, 'skillpath/profile-avatars');
  try {
    await profiles.updateOne(
      { userId },
      {
        $set: {
          avatar: {
            filename: file.originalname.slice(0, 180),
            contentType: file.mimetype,
            size: file.size,
            ...(useCpanelStorage
              ? { storagePath: uploaded.storagePath }
              : { url: uploaded.url, publicId: uploaded.publicId }),
            updatedAt: new Date(),
          },
          userId,
          updatedAt: new Date(),
        },
        $setOnInsert: { createdAt: new Date() },
      },
      { upsert: true },
    );
  } catch (error) {
    if (uploaded.storagePath) {
      try {
        await deletePrivateFile(uploaded.storagePath);
      } catch (cleanupError) {
        throw new AggregateError([error, cleanupError], 'Could not save the profile photo or clean up its cPanel upload.');
      }
    }
    throw error;
  }
  if (existing?.avatar?.storagePath) await deletePrivateFile(existing.avatar.storagePath);
  if (existing?.avatar?.publicId) await deleteCloudinaryImage(existing.avatar.publicId);
  return { filename: file.originalname, contentType: file.mimetype, size: file.size };
}

export async function getUserAvatar(userId) {
  const db = await getDatabase();
  const profile = await db.collection('profiles').findOne(
    { userId, avatar: { $exists: true } },
    { projection: { _id: 0, 'avatar.data': 1, 'avatar.contentType': 1, 'avatar.url': 1, 'avatar.storagePath': 1 } },
  );
  if (!profile?.avatar?.url && !profile?.avatar?.storagePath && !profile?.avatar?.data) {
    const error = new Error('No profile photo has been uploaded.');
    error.statusCode = 404;
    throw error;
  }
  if (profile.avatar.storagePath) {
    return {
      ...profile.avatar,
      data: await downloadPrivateFile(profile.avatar.storagePath),
    };
  }
  if (profile.avatar.url) {
    const imageUrl = new URL(profile.avatar.url);
    if (imageUrl.protocol !== 'https:' || imageUrl.hostname !== 'res.cloudinary.com') {
      const error = new Error('The saved profile photo URL is invalid.');
      error.statusCode = 502;
      throw error;
    }
    const imageResponse = await fetch(imageUrl);
    if (!imageResponse.ok) {
      const error = new Error('The saved profile photo could not be retrieved from Cloudinary.');
      error.statusCode = 502;
      throw error;
    }
    return {
      contentType: profile.avatar.contentType || imageResponse.headers.get('content-type') || 'image/jpeg',
      data: Buffer.from(await imageResponse.arrayBuffer()),
    };
  }
  const data = Buffer.isBuffer(profile.avatar.data)
    ? profile.avatar.data
    : profile.avatar.data.value(true);
  return { ...profile.avatar, data };
}

export async function removeUserAvatar(userId) {
  const db = await getDatabase();
  const existing = await db.collection('profiles').findOne(
    { userId, avatar: { $exists: true } },
    { projection: { 'avatar.publicId': 1, 'avatar.storagePath': 1 } },
  );
  if (!existing) {
    const error = new Error('No profile photo to remove.');
    error.statusCode = 404;
    throw error;
  }
  await db.collection('profiles').updateOne(
    { userId },
    { $unset: { avatar: '' }, $set: { updatedAt: new Date() } },
  );
  if (existing.avatar?.storagePath) await deletePrivateFile(existing.avatar.storagePath);
  if (existing.avatar?.publicId) await deleteCloudinaryImage(existing.avatar.publicId);
}

export async function saveUserResume(userId, file) {
  const useCpanelStorage = isCpanelFileStorageEnabled();
  console.info('[storage] resume upload provider selected', useCpanelStorage ? 'cpanel-ftps' : 'legacy');
  if (!file || file.size > 5 * 1024 * 1024) {
    const error = new Error('Resume must be a file smaller than 5 MB.');
    error.statusCode = 400;
    throw error;
  }
  const extension = file.originalname.split('.').pop()?.toLowerCase();
  if (!['pdf', 'doc', 'docx'].includes(extension)) {
    const error = new Error('Resume must be a PDF, DOC, or DOCX file.');
    error.statusCode = 400;
    throw error;
  }
  if (useCpanelStorage) {
    const db = await getDatabase();
    const profiles = db.collection('profiles');
    const existing = await profiles.findOne({ userId }, { projection: { 'resume.storagePath': 1 } });
    const storagePath = await uploadPrivateFile(file.buffer, 'resumes', `.${extension}`);
    try {
      await profiles.updateOne(
        { userId },
        {
          $set: {
            resume: {
              filename: file.originalname.slice(0, 180),
              contentType: file.mimetype,
              size: file.size,
              storagePath,
              updatedAt: new Date(),
            },
            userId,
            updatedAt: new Date(),
          },
          $setOnInsert: { createdAt: new Date() },
        },
        { upsert: true },
      );
    } catch (error) {
      try {
        await deletePrivateFile(storagePath);
      } catch (cleanupError) {
        throw new AggregateError([error, cleanupError], 'Could not save the resume or clean up its cPanel upload.');
      }
      throw error;
    }
    if (existing?.resume?.storagePath) await deletePrivateFile(existing.resume.storagePath);
    return { filename: file.originalname, size: file.size };
  }
  const db = await getDatabase();
  await db.collection('profiles').updateOne(
    { userId },
    {
      $set: {
        resume: {
          filename: file.originalname.slice(0, 180),
          contentType: file.mimetype,
          size: file.size,
          data: file.buffer,
          updatedAt: new Date(),
        },
        userId,
        updatedAt: new Date(),
      },
      $setOnInsert: { createdAt: new Date() },
    },
    { upsert: true },
  );
  return { filename: file.originalname, size: file.size };
}

export async function getUserResume(userId) {
  const db = await getDatabase();
  const profile = await db.collection('profiles').findOne(
    { userId, resume: { $exists: true } },
    { projection: { _id: 0, 'resume.data': 1, 'resume.storagePath': 1, 'resume.contentType': 1, 'resume.filename': 1 } },
  );
  if (!profile?.resume?.storagePath && !profile?.resume?.data) {
    const error = new Error('No resume has been uploaded.');
    error.statusCode = 404;
    throw error;
  }
  if (profile.resume.storagePath) {
    return {
      ...profile.resume,
      data: await downloadPrivateFile(profile.resume.storagePath),
    };
  }
  const data = Buffer.isBuffer(profile.resume.data)
    ? profile.resume.data
    : profile.resume.data.value(true);
  return { ...profile.resume, data };
}

export async function removeUserResume(userId) {
  const db = await getDatabase();
  const profiles = db.collection('profiles');
  const existing = await profiles.findOne(
    { userId, resume: { $exists: true } },
    { projection: { 'resume.storagePath': 1 } },
  );
  if (!existing) {
    const error = new Error('No resume to remove.');
    error.statusCode = 404;
    throw error;
  }
  await profiles.updateOne(
    { userId, resume: { $exists: true } },
    { $unset: { resume: '' }, $set: { updatedAt: new Date() } },
  );
  if (existing.resume?.storagePath) await deletePrivateFile(existing.resume.storagePath);
}

function imageExtension(contentType) {
  return {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
  }[contentType];
}

const profileSections = new Set([
  'personal', 'about', 'socialLinks', 'skills', 'workExperience', 'education',
  'certifications', 'badges', 'interests',
]);

export async function updateUserProfile(userId, section, data) {
  if (!profileSections.has(section) || !data || typeof data !== 'object' || Array.isArray(data)) {
    const error = new Error('Invalid profile section.');
    error.statusCode = 400;
    throw error;
  }
  const db = await getDatabase();
  const allowedFields = {
    personal: ['name', 'headline', 'jobTitle', 'companyName', 'experienceYears', 'specialization', 'location'],
    about: ['about', 'languages'],
    socialLinks: ['socialLinks'],
    skills: ['skills'],
    workExperience: ['workExperience'],
    education: ['education'],
    certifications: ['certifications'],
    badges: ['badges'],
    interests: ['interests'],
  }[section];
  const updates = {};
  for (const field of allowedFields) {
    if (Object.hasOwn(data, field)) updates[field] = data[field];
  }
  if (!Object.keys(updates).length) {
    const error = new Error('No editable profile fields provided.');
    error.statusCode = 400;
    throw error;
  }
  for (const [field, value] of Object.entries(updates)) {
    if (typeof value === 'string' && value.length > 5000) {
      const error = new Error(`${field} is too long.`);
      error.statusCode = 400;
      throw error;
    }
    if (updates.socialLinks !== undefined) {
      if (!updates.socialLinks || typeof updates.socialLinks !== 'object' || Array.isArray(updates.socialLinks)) {
        throw makeError('Social links must be an object.');
      }
      const links = {};
      for (const key of ['website', 'linkedin', 'instagram', 'youtube']) {
        const value = String(updates.socialLinks[key] || '').trim();
        if (!value) {
          links[key] = '';
          continue;
        }
        if (value.length > 500) throw makeError(`${key} link is too long.`);
        let parsed;
        try {
          parsed = new URL(value);
        } catch {
          throw makeError(`Enter a valid URL for ${key}.`);
        }
        if (!['http:', 'https:'].includes(parsed.protocol)) throw makeError(`${key} link must use HTTP or HTTPS.`);
        links[key] = parsed.toString();
      }
      updates.socialLinks = links;
    }
    if (Array.isArray(value) && value.length > 50) {
      const error = new Error(`${field} has too many entries.`);
      error.statusCode = 400;
      throw error;
    }
  }
  if (updates.name !== undefined) {
    const name = String(updates.name).trim();
    if (!name || name.length > 100) {
      const error = new Error('Name must be between 1 and 100 characters.');
      error.statusCode = 400;
      throw error;
    }
    await db.collection('users').updateOne({ _id: userId }, { $set: { name, updatedAt: new Date() } });
    delete updates.name;
  }
  if (Object.keys(updates).length) {
    await db.collection('profiles').updateOne(
      { userId },
      { $set: { ...updates, userId, updatedAt: new Date() }, $setOnInsert: { createdAt: new Date() } },
      { upsert: true },
    );
  }
  return getUserProfile(userId);
}
