import {
  getAuthenticatedUser,
  googleLogin,
  getUserAvatar,
  getUserProfile,
  getUserResume,
  removeUserAvatar,
  removeUserResume,
  passwordLogin,
  requestPhoneVerification,
  requestOtp,
  requestTwoFactorChange,
  saveUserAvatar,
  saveUserResume,
  setEmailMarketingConsent,
  updateUserProfile,
  verifyOtp,
  verifyPhoneNumber,
  verifyTwoFactorChange,
  setUserPassword,
} from './service.js';
import { createNotification } from '../notifications/service.js';

export async function sendOtp(request, response, next) {
  try {
    const result = await requestOtp(request.body);
    return response.status(200).json(result);
  } catch (error) {
    return next(error);
  }
}

export async function verify(request, response, next) {
  try {
    const result = await verifyOtp(request.body);
    return response.status(200).json(result);
  } catch (error) {
    return next(error);
  }
}

export async function loginWithPassword(request, response, next) {
  try {
    return response.json(await passwordLogin({ ...request.body, remoteAddress: request.ip }));
  } catch (error) {
    return next(error);
  }
}

export async function loginWithGoogle(request, response, next) {
  try {
    return response.json(await googleLogin(request.body?.credential));
  } catch (error) {
    return next(error);
  }
}

async function authenticatedUser(request) {
  return getAuthenticatedUser(request.get('authorization')?.replace(/^Bearer\s+/i, ''));
}

export async function getProfile(request, response, next) {
  try {
    const user = await authenticatedUser(request);
    return response.json({ profile: await getUserProfile(user._id) });
  } catch (error) {
    return next(error);
  }
}

export async function saveProfile(request, response, next) {
  try {
    const user = await authenticatedUser(request);
    const profile = await updateUserProfile(user._id, request.body.section, request.body.data);
    await createNotification({
      userId: user._id,
      type: 'account',
      title: 'Profile updated',
      body: 'Your account profile information was updated successfully.',
      link: '/account-settings',
      eventKey: `profile-updated:${request.body.section}:${Date.now()}`,
    });
    return response.json({ profile });
  } catch (error) {
    return next(error);
  }
}

export async function updateEmailMarketingConsent(request, response, next) {
  try {
    const user = await authenticatedUser(request);
    const emailMarketingConsent = await setEmailMarketingConsent(user._id, request.body?.emailMarketingConsent);
    return response.json({ emailMarketingConsent });
  } catch (error) {
    return next(error);
  }
}

export async function uploadResume(request, response, next) {
  try {
    console.info('[storage] resume upload endpoint reached');
    const user = await authenticatedUser(request);
    const resume = await saveUserResume(user._id, request.file);
    return response.json({ resume });
  } catch (error) {
    return next(error);
  }
}

export async function downloadResume(request, response, next) {
  try {
    const user = await authenticatedUser(request);
    const resume = await getUserResume(user._id);
    const filename = resume.filename.replace(/[\r\n"]/g, '_');
    response.set({
      'Cache-Control': 'private, no-store',
      'Content-Disposition': `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(resume.filename)}`,
      'X-Content-Type-Options': 'nosniff',
    });
    response.type(resume.contentType || 'application/octet-stream');
    return response.send(resume.data);
  } catch (error) {
    return next(error);
  }
}

export async function deleteResume(request, response, next) {
  try {
    const user = await authenticatedUser(request);
    await removeUserResume(user._id);
    return response.status(204).end();
  } catch (error) {
    return next(error);
  }
}

export async function uploadAvatar(request, response, next) {
  try {
    const user = await authenticatedUser(request);
    const avatar = await saveUserAvatar(user._id, request.file);
    return response.json({ avatar });
  } catch (error) {
    return next(error);
  }
}

export async function getAvatar(request, response, next) {
  try {
    const user = await authenticatedUser(request);
    const avatar = await getUserAvatar(user._id);
    response.set('Cache-Control', 'private, no-store');
    response.type(avatar.contentType);
    return response.send(avatar.data);
  } catch (error) {
    return next(error);
  }
}

export async function deleteAvatar(request, response, next) {
  try {
    const user = await authenticatedUser(request);
    await removeUserAvatar(user._id);
    return response.status(204).end();
  } catch (error) {
    return next(error);
  }
}

export async function changePassword(request, response, next) {
  try {
    const user = await authenticatedUser(request);
    const result = await setUserPassword(user._id, request.body);
    await createNotification({
      userId: user._id,
      type: 'security',
      title: 'Password changed',
      body: 'Your account password was changed successfully.',
      link: '/account-settings',
      eventKey: `password-changed:${Date.now()}`,
    });
    return response.json(result);
  } catch (error) {
    return next(error);
  }
}

export async function requestPhoneOtp(request, response, next) {
  try {
    const user = await authenticatedUser(request);
    return response.json(await requestPhoneVerification(user._id, request.body.phone));
  } catch (error) {
    return next(error);
  }
}

export async function verifyPhoneOtp(request, response, next) {
  try {
    const user = await authenticatedUser(request);
    const result = await verifyPhoneNumber(user._id, request.body);
    await createNotification({
      userId: user._id,
      type: 'security',
      title: 'Phone number verified',
      body: 'Your phone number was verified successfully.',
      link: '/account-settings',
      eventKey: `phone-verified:${result.phone}`,
    });
    return response.json(result);
  } catch (error) {
    return next(error);
  }
}

export async function requestTwoFactorOtp(request, response, next) {
  try {
    const user = await authenticatedUser(request);
    return response.json(await requestTwoFactorChange(user._id));
  } catch (error) {
    return next(error);
  }
}

export async function verifyTwoFactorOtp(request, response, next) {
  try {
    const user = await authenticatedUser(request);
    const result = await verifyTwoFactorChange(user._id, request.body);
    await createNotification({
      userId: user._id,
      type: 'security',
      title: result.twoFactorEnabled ? 'Two-factor authentication enabled' : 'Two-factor authentication disabled',
      body: result.twoFactorEnabled
        ? 'Two-factor authentication is now enabled for your account.'
        : 'Two-factor authentication was disabled for your account.',
      link: '/account-settings',
      eventKey: `two-factor:${result.twoFactorEnabled ? 'enabled' : 'disabled'}:${Date.now()}`,
    });
    return response.json(result);
  } catch (error) {
    return next(error);
  }
}
