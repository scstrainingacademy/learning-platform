import { Router } from 'express';
import { requireAdminRoles } from '../admin-auth/controller.js';
import {
  cancelLiveClass, createLiveClass, deleteLiveClass, getLiveClassOptions, listLearnerLiveClasses,
  listLiveClasses, updateLiveClass, startLiveClass, joinLiveClass, statusLiveClass, endLiveClass,
  bbbRecordingWebhook, getLiveClassAttendance, saveRecordingProgress,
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
router.delete('/admin/:id', requireAdminRoles('owner', 'course_manager'), deleteLiveClass);
router.post('/:id/start', requireAdminRoles('teacher', 'owner', 'course_manager'), startLiveClass);
router.post('/:id/join', joinLiveClass);
router.get('/:id/status', statusLiveClass);
router.post('/:id/end', requireAdminRoles('teacher', 'owner', 'course_manager'), endLiveClass);
router.post('/webhooks/recording-ready', bbbRecordingWebhook);
router.get('/:id/attendance', getLiveClassAttendance);
router.put('/recordings/:id/progress', saveRecordingProgress);

export default router;
