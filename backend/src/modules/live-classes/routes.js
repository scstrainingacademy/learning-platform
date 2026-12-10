import { Router } from 'express';
import { requireAdminRoles } from '../admin-auth/controller.js';
import {
  cancelLiveClass, createLiveClass, getLiveClassOptions, listLearnerLiveClasses,
  listLiveClasses, updateLiveClass,
} from './controller.js';
import { listTeacherLiveClasses } from './controller.js';

const router = Router();
router.get('/learner', listLearnerLiveClasses);
router.get('/teacher', requireAdminRoles('teacher'), listTeacherLiveClasses);
router.get('/admin/options', requireAdminRoles('owner', 'course_manager'), getLiveClassOptions);
router.get('/admin', requireAdminRoles('owner', 'course_manager'), listLiveClasses);
router.post('/admin', requireAdminRoles('owner', 'course_manager'), createLiveClass);
router.put('/admin/:id', requireAdminRoles('owner', 'course_manager'), updateLiveClass);
router.post('/admin/:id/cancel', requireAdminRoles('owner', 'course_manager'), cancelLiveClass);

export default router;
