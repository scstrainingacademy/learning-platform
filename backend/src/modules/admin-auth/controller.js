import {
  completeAdminPasswordReset, createAdminUser, deleteAdminProfilePhoto, deleteAdminSession, deleteAdminUser, getAdminProfile, getAdminProfilePhoto,
  getAdminSession, listAdminUsers, loginAdmin, requestAdminEmailChange, requestAdminPasswordReset,
  updateAdminProfile, updateAdminUser, verifyAdminEmailChange,
} from './service.js';

function bearerToken(request) {
  return request.get('authorization')?.replace(/^Bearer\s+/i, '');
}

export async function login(request, response, next) {
  try {
    return response.json(await loginAdmin(request.body || {}));
  } catch (error) {
    return next(error);
  }
}

export async function currentAdmin(request, response, next) {
  try {
    const admin = await getAdminSession(bearerToken(request));
    if (!admin) return response.status(401).json({ error: 'Your admin session has expired. Please sign in again.' });
    const profile = await getAdminProfile(admin);
    return response.json({
      admin: {
        email: admin.email,
        role: admin.role,
        name: String(admin.name || profile.name || '').trim(),
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function logout(request, response, next) {
  try {
    await deleteAdminSession(bearerToken(request));
    return response.status(204).end();
  } catch (error) {
    return next(error);
  }
}

export async function requestEmailChange(request, response, next) {
  try {
    return response.json(await requestAdminEmailChange(request.admin, request.body || {}));
  } catch (error) {
    return next(error);
  }
}

export async function verifyEmailChange(request, response, next) {
  try {
    return response.json(await verifyAdminEmailChange(request.admin, request.body || {}));
  } catch (error) {
    return next(error);
  }
}

export async function requestPasswordReset(request, response, next) {
  try {
    return response.json(await requestAdminPasswordReset(request.admin));
  } catch (error) {
    return next(error);
  }
}

export async function currentAdminProfile(request, response, next) {
  try {
    return response.json(await getAdminProfile(request.admin));
  } catch (error) {
    return next(error);
  }
}

export async function currentAdminProfilePhoto(request, response, next) {
  try {
    const photo = await getAdminProfilePhoto(request.admin);
    response.set('Cache-Control', 'private, no-store');
    response.type(photo.contentType);
    return response.send(photo.data);
  } catch (error) {
    return next(error);
  }
}

export async function updateCurrentAdminProfile(request, response, next) {
  try {
    return response.json(await updateAdminProfile(request.admin, { name: request.body?.name, file: request.file }));
  } catch (error) {
    return next(error);
  }
}

export async function deleteCurrentAdminProfilePhoto(request, response, next) {
  try {
    return response.json(await deleteAdminProfilePhoto(request.admin));
  } catch (error) {
    return next(error);
  }
}

export async function resetPassword(request, response, next) {
  try {
    return response.json(await completeAdminPasswordReset(request.body || {}));
  } catch (error) {
    return next(error);
  }
}

export async function requireAdmin(request, response, next) {
  try {
    const admin = await getAdminSession(bearerToken(request));
    if (!admin) return response.status(401).json({ error: 'Admin authentication required.' });
    request.admin = admin;
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireAdminRoles(...allowedRoles) {
  return async (request, response, next) => {
    try {
      const admin = await getAdminSession(bearerToken(request));
      if (!admin) return response.status(401).json({ error: 'Admin authentication required.' });
      if (!allowedRoles.includes(admin.role)) return response.status(403).json({ error: 'Your admin role does not allow this action.' });
      request.admin = admin;
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

export async function listAdmins(_request, response, next) {
  try {
    response.json({ admins: await listAdminUsers() });
  } catch (error) {
    next(error);
  }
}

export async function addAdmin(request, response, next) {
  try {
    response.status(201).json(await createAdminUser(request.body || {}));
  } catch (error) {
    next(error);
  }
}

export async function editAdmin(request, response, next) {
  try {
    response.json(await updateAdminUser(request.params.id, request.body || {}));
  } catch (error) {
    next(error);
  }
}

export async function removeAdmin(request, response, next) {
  try {
    response.json(await deleteAdminUser(request.params.id));
  } catch (error) {
    next(error);
  }
}
