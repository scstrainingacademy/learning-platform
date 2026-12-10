import { Router } from 'express';
import multer from 'multer';
import {
  addAdmin, currentAdmin, currentAdminProfile, currentAdminProfilePhoto, deleteCurrentAdminProfilePhoto, editAdmin, listAdmins, login, logout, removeAdmin,
  requestEmailChange, requestPasswordReset, requireAdmin, requireAdminRoles, resetPassword,
  updateCurrentAdminProfile, verifyEmailChange,
} from './controller.js';

const router = Router();
const profilePhotoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter(_request, file, callback) {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) return callback(null, true);
    const error = new Error('Profile photo must be a JPEG, PNG, or WebP image smaller than 2 MB.');
    error.statusCode = 400;
    return callback(error);
  },
});

router.post('/login', login);
router.post('/password-reset', resetPassword);
router.get('/me', currentAdmin);
router.post('/logout', requireAdmin, logout);
router.get('/account/profile', requireAdmin, currentAdminProfile);
router.get('/account/profile/photo', requireAdmin, currentAdminProfilePhoto);
router.patch('/account/profile', requireAdmin, profilePhotoUpload.single('avatar'), updateCurrentAdminProfile);
router.delete('/account/profile/photo', requireAdmin, deleteCurrentAdminProfilePhoto);
router.post('/account/email/request', requireAdmin, requestEmailChange);
router.post('/account/email/verify', requireAdmin, verifyEmailChange);
router.post('/account/password-reset', requireAdmin, requestPasswordReset);
router.get('/users', requireAdminRoles('owner'), listAdmins);
router.post('/users', requireAdminRoles('owner'), addAdmin);
router.patch('/users/:id', requireAdminRoles('owner'), editAdmin);
router.delete('/users/:id', requireAdminRoles('owner'), removeAdmin);

export default router;
