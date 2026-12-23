import { initializeCatalog, nextCatalogId, recordAdminAction } from '../../data/persistent-store.js';
import {
  getLiveClassStatus, isCompleteLiveClassRecord, normalizeLiveClassInput, serializeLiveClass,
} from './live-class-utils.js';
import { getAdminProfile } from '../admin-auth/service.js';
import { getAuthenticatedUser } from '../auth/service.js';
import { processLiveClassEmailQueue, queueLiveClassEmailNotifications } from './notification-service.js';
import crypto from 'node:crypto';
import { buildBbbJoinUrl, callBbb, getBbbConfiguration, verifyBbbHs256Jwt } from './bbb-provider.js';

function sendError(response, status, message) {
  return response.status(status).json({ error: message });
}

async function findCourse(database, courseId) {
  const course = await database.collection('courses').findOne({ id: courseId });
  if (!course) return { error: 'The selected course was not found.' };
  if (course.status === 'archived') return { error: 'Archived courses cannot be assigned to a live class.' };
  return { course };
}

export async function getLiveClassOptions(_request, response, next) {
  try {
    const database = await initializeCatalog();
    const courses = await database.collection('courses')
      .find({ status: { $ne: 'archived' } }, { projection: { id: 1, title: 1, instructor: 1, courseType: 1 } })
      .sort({ title: 1 })
      .toArray();
    const teachers = await database.collection('admin_users')
      .find({ role: 'teacher', status: { $ne: 'disabled' } }, { projection: { _id: 1, name: 1, email: 1 } })
      .sort({ name: 1 })
      .toArray();
    const publishedProfiles = await database.collection('teachers')
      .find({ status: 'published' }, { projection: { _id: 1, name: 1, email: 1 } })
      .sort({ name: 1 })
      .toArray();
    const teacherMap = new Map();
    for (const teacher of [...teachers, ...publishedProfiles]) {
      const name = String(teacher.name || teacher.email || '').trim();
      if (!name) continue;
      const key = name.toLocaleLowerCase();
      if (!teacherMap.has(key)) {
        teacherMap.set(key, {
          id: teacher._id ? String(teacher._id) : '',
          name,
          email: String(teacher.email || '').trim(),
        });
      }
    }
    response.json({
      courses: courses
        .map(({ id, title, instructor, courseType }) => ({ id, title, instructor: String(instructor || '').trim(), courseType: courseType || 'online' })),
      teachers: [...teacherMap.values()],
      accountTeachers: teachers.map((teacher) => ({
        id: String(teacher._id),
        name: String(teacher.name || teacher.email || '').trim(),
        email: String(teacher.email || '').trim(),
      })),
    });
  } catch (error) {
    next(error);
  }
}

export async function listLiveClasses(request, response, next) {
  try {
    const allowedStatuses = ['all', 'upcoming', 'live', 'completed', 'cancelled'];
    const status = String(request.query.status || 'all');
    if (!allowedStatuses.includes(status)) return sendError(response, 400, 'status must be all, upcoming, live, completed, or cancelled.');

    const database = await initializeCatalog();
    const [classes, courses] = await Promise.all([
      database.collection('live_classes').find().sort({ scheduledAt: 1, id: -1 }).toArray(),
      database.collection('courses').find({}, { projection: { id: 1, title: 1, courseType: 1 } }).toArray(),
    ]);
    const courseMap = new Map(courses.map((course) => [course.id, course]));
    const now = new Date();
    const completeClasses = classes.filter(isCompleteLiveClassRecord);
    const incompleteCount = classes.length - completeClasses.length;
    if (incompleteCount) console.warn(`Skipped ${incompleteCount} incomplete legacy live-class record(s).`);
    const liveClasses = completeClasses
      .map((item) => {
        const course = courseMap.get(item.courseId);
        return serializeLiveClass({
          ...item,
          courseTitle: course?.title || 'Deleted course',
          courseType: course?.courseType || 'online',
        }, now);
      })
      .filter((item) => status === 'all' || item.currentStatus === status);
    response.json({ liveClasses, incompleteCount });
  } catch (error) {
    next(error);
  }
}

export async function listLearnerLiveClasses(request, response, next) {
  try {
    const user = await getAuthenticatedUser(request.get('authorization')?.replace(/^Bearer\s+/i, ''));
    const database = await initializeCatalog();
    const [enrollments, classes, courses] = await Promise.all([
      database.collection('enrollments').find({ userId: user._id }).toArray(),
      database.collection('live_classes').find().sort({ scheduledAt: 1, id: -1 }).toArray(),
      database.collection('courses').find({}, { projection: { id: 1, title: 1, instructor: 1, image: 1, courseType: 1 } }).toArray(),
    ]);
    const enrolledCourseIds = new Set(enrollments.map((enrollment) => enrollment.courseId));
    const courseMap = new Map(courses.map((course) => [course.id, course]));
    const now = new Date();
    const liveClasses = classes
      .filter(isCompleteLiveClassRecord)
      .filter((item) => enrolledCourseIds.has(item.courseId))
      .map((item) => serializeLiveClass({
        ...item,
        courseTitle: courseMap.get(item.courseId)?.title || 'Deleted course',
        courseImage: courseMap.get(item.courseId)?.image || '',
        courseType: courseMap.get(item.courseId)?.courseType || 'online',
      }, now));
    response.json({ liveClasses });
  } catch (error) {
    next(error);
  }
}

export async function listTeacherLiveClasses(request, response, next) {
  try {
    const database = await initializeCatalog();
    let accountName = '';
    if (request.admin.id) {
      const { ObjectId } = await import('mongodb');
      if (ObjectId.isValid(request.admin.id)) {
        const account = await (await initializeCatalog()).collection('admin_users').findOne(
          { _id: new ObjectId(request.admin.id) },
          { projection: { name: 1 } },
        );
        accountName = String(account?.name || '').trim();
      }
    }
    if (!accountName) {
      const profile = await getAdminProfile(request.admin);
      accountName = String(profile.name || '').trim();
    }
    const emailName = String(request.admin.email || '').split('@')[0].replace(/[._-]+/g, ' ').trim();
    const teacherNames = [accountName, emailName].filter(Boolean);
    const normalizeName = (value) => String(value || '').toLocaleLowerCase().replace(/[^a-z0-9]+/g, '').trim();
    const normalizedNames = new Set(teacherNames.map(normalizeName).filter(Boolean));

    const [classes, courses] = await Promise.all([
      database.collection('live_classes').find().sort({ scheduledAt: 1, id: -1 }).toArray(),
      database.collection('courses').find({}, { projection: { id: 1, title: 1, instructor: 1, image: 1, description: 1, courseType: 1 } }).toArray(),
    ]);
    const courseMap = new Map(courses.map((course) => [course.id, course]));
    const now = new Date();
    const liveClasses = classes
      .filter(isCompleteLiveClassRecord)
      .filter((item) => {
        if (item.assignedTeacherId && request.admin.id) {
          if (String(item.assignedTeacherId) === String(request.admin.id)) return true;
        }
        const course = courseMap.get(item.courseId);
        const assignedNames = [item.teacher, course?.instructor];
        return assignedNames.some((name) => {
          const normalized = normalizeName(name);
          return normalizedNames.has(normalized)
            || [...normalizedNames].some((candidate) => normalized && candidate && (normalized.includes(candidate) || candidate.includes(normalized)));
        });
      })
      .map((item) => serializeLiveClass({
        ...item,
        courseTitle: courseMap.get(item.courseId)?.title || 'Deleted course',
        courseImage: courseMap.get(item.courseId)?.image || '',
        courseDescription: courseMap.get(item.courseId)?.description || '',
        courseType: courseMap.get(item.courseId)?.courseType || 'online',
      }, now));

    response.json({ liveClasses });
  } catch (error) {
    next(error);
  }
}

export async function createLiveClass(request, response, next) {
  try {
    const normalized = normalizeLiveClassInput(request.body);
    if (normalized.error) return sendError(response, 400, normalized.error);

    const database = await initializeCatalog();
    const { courseId } = normalized.value;
    const assignment = await findCourse(database, courseId);
    if (assignment.error) return sendError(response, 400, assignment.error);

    const now = new Date();
    const liveClass = {
      id: await nextCatalogId('live-classes'),
      ...normalized.value,
      courseTitle: assignment.course.title,
      courseType: assignment.course.courseType || 'online',
      status: 'scheduled',
      createdBy: request.admin.email,
      createdAt: now,
      updatedAt: now,
    };
    await database.collection('live_classes').insertOne(liveClass);
    await recordAdminAction(request, 'live_class.created', 'live_class', liveClass.id, { title: liveClass.title });
    await queueLiveClassEmailNotifications(database, liveClass, assignment.course.title, 'scheduled')
      .then(() => processLiveClassEmailQueue(database, 20))
      .catch((error) => console.error(`Could not queue live-class email notifications: ${error.message}`));
    response.status(201).json({ liveClass: serializeLiveClass(liveClass) });
  } catch (error) {
    next(error);
  }
}

export async function updateLiveClass(request, response, next) {
  try {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return sendError(response, 400, 'A valid live class ID is required.');
    const normalized = normalizeLiveClassInput(request.body);
    if (normalized.error) return sendError(response, 400, normalized.error);

    const database = await initializeCatalog();
    const liveClasses = database.collection('live_classes');
    const existing = await liveClasses.findOne({ id });
    if (!existing) return sendError(response, 404, 'Live class not found.');
    if (existing.status === 'cancelled') return sendError(response, 409, 'Cancelled classes cannot be edited.');
    if (getLiveClassStatus(existing) === 'completed') return sendError(response, 409, 'Completed classes cannot be edited.');

    const { courseId } = normalized.value;
    const assignment = await findCourse(database, courseId);
    if (assignment.error) return sendError(response, 400, assignment.error);
    const updated = {
      ...existing,
      ...normalized.value,
      courseTitle: assignment.course.title,
      courseType: assignment.course.courseType || 'online',
      updatedAt: new Date(),
    };
    await liveClasses.updateOne(
      { id },
      { $set: { ...normalized.value, courseTitle: updated.courseTitle, updatedAt: updated.updatedAt } },
    );
    await recordAdminAction(request, 'live_class.updated', 'live_class', id, { title: updated.title });
    const scheduleChanged = ['title', 'description', 'teacher', 'scheduledAt', 'durationMinutes', 'meetingUrl', 'attendanceUrl']
      .some((field) => String(existing[field] ?? '') !== String(updated[field] ?? ''));
    if (scheduleChanged) {
      await queueLiveClassEmailNotifications(database, updated, assignment.course.title, 'rescheduled')
        .then(() => processLiveClassEmailQueue(database, 20))
        .catch((error) => console.error(`Could not queue rescheduled live-class email notifications: ${error.message}`));
    }
    response.json({ liveClass: serializeLiveClass(updated) });
  } catch (error) {
    next(error);
  }
}

export async function cancelLiveClass(request, response, next) {
  try {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return sendError(response, 400, 'A valid live class ID is required.');
    const database = await initializeCatalog();
    const liveClasses = database.collection('live_classes');
    const liveClass = await liveClasses.findOne({ id });
    if (!liveClass) return sendError(response, 404, 'Live class not found.');
    if (getLiveClassStatus(liveClass) === 'completed') return sendError(response, 409, 'Completed classes cannot be cancelled.');
    if (liveClass.status === 'cancelled') return response.json({ id, status: 'cancelled' });

    await liveClasses.updateOne({ id }, { $set: { status: 'cancelled', updatedAt: new Date() } });
    await recordAdminAction(request, 'live_class.cancelled', 'live_class', id, { title: liveClass.title });
    const course = await database.collection('courses').findOne(
      { id: Number(liveClass.courseId) },
      { projection: { title: 1 } },
    );
    await queueLiveClassEmailNotifications(database, { ...liveClass, status: 'cancelled' }, course?.title || liveClass.courseTitle || 'Course', 'cancelled')
      .then(() => processLiveClassEmailQueue(database, 20))
      .catch((error) => console.error(`Could not queue cancelled live-class email notifications: ${error.message}`));
    response.json({ id, status: 'cancelled' });
  } catch (error) {
    next(error);
  }
}

export async function deleteLiveClass(request, response, next) {
  try {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
      return sendError(response, 400, 'A valid live class ID is required.');
    }

    const database = await initializeCatalog();
    const liveClasses = database.collection('live_classes');
    const liveClass = await liveClasses.findOne({ id }, { projection: { title: 1 } });
    if (!liveClass) return sendError(response, 404, 'Live class not found.');

    await liveClasses.deleteOne({ id });
    await recordAdminAction(request, 'live_class.deleted', 'live_class', id, { title: liveClass.title });
    response.status(204).end();
  } catch (error) {
    next(error);
  }
}

function bearerToken(request) {
  return request.get('authorization')?.replace(/^Bearer\s+/i, '');
}

async function getTeacherIdentity(request) {
  const accountName = request.admin?.email || '';
  return {
    id: String(request.admin?.id || ''),
    email: String(request.admin?.email || '').trim(),
    name: accountName,
  };
}

async function verifyTeacherAssignment(database, liveClass, request) {
  const teacher = await getTeacherIdentity(request);
  if (request.admin.role === 'owner') return;
  if (String(liveClass.assignedTeacherId || '') === teacher.id) return;
  if (String(liveClass.assignedTeacherId || '') === teacher.email) return;

  const normalized = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const assignedName = normalized(liveClass.teacher);
  const identities = [teacher.email.split('@')[0], teacher.name];
  if (assignedName && identities.some((identity) => assignedName === normalized(identity))) return;

  const error = new Error('Only the assigned teacher or an authorized owner can control this live class.');
  error.statusCode = 403;
  throw error;
}

async function hasCourseEnrollment(database, userId, courseId) {
  const enrollment = await database.collection('enrollments').findOne({ userId, courseId: Number(courseId) });
  if (!enrollment) return false;
  const total = Number(enrollment.installmentTotalMinor || 0);
  const paid = Number(enrollment.installmentPaidMinor || 0);
  if (enrollment.installmentPlan && total > 0 && paid < total) return false;
  return true;
}

export async function startLiveClass(request, response, next) {
  try {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return sendError(response, 400, 'A valid live class ID is required.');

    const database = await initializeCatalog();
    const liveClass = await database.collection('live_classes').findOne({ id });
    if (!liveClass) return sendError(response, 404, 'Live class not found.');
    if (liveClass.status === 'cancelled') return sendError(response, 409, 'Cancelled classes cannot be started.');
    if (liveClass.status === 'completed') return sendError(response, 409, 'Completed classes cannot be restarted.');
    await verifyTeacherAssignment(database, liveClass, request);
    const scheduledAt = new Date(liveClass.scheduledAt);
    if (Number.isNaN(scheduledAt.getTime())) return sendError(response, 400, 'The live class schedule is invalid.');
    if (Date.now() < scheduledAt.getTime()) {
      return sendError(
        response,
        409,
        `This live class can start only at its scheduled time: ${scheduledAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} IST.`,
      );
    }

    const configuration = getBbbConfiguration();
    if (!configuration.enabled) return sendError(response, 503, 'BiggerBlueButton is disabled. Use the existing manual meeting link.');

    const sessions = database.collection('live_class_sessions');
    const active = await sessions.findOne({ classId: id, state: { $in: ['starting', 'running', 'waiting'] } });
    if (active) {
      return response.json({
        liveClassId: id,
        sessionId: active.sessionId,
        meetingId: active.meetingId,
        state: active.state,
        action: 'rejoin',
      });
    }

    const previousCount = await sessions.countDocuments({ classId: id });
    const meetingId = `scs-live-${id}-${previousCount + 1}-${crypto.randomUUID()}`;
    const sessionId = crypto.randomUUID();
    const now = new Date();
    const session = {
      sessionId,
      classId: id,
      attempt: previousCount + 1,
      meetingId,
      state: 'starting',
      provider: 'bbb',
      startedAt: now,
      createdAt: now,
      updatedAt: now,
    };
    await sessions.insertOne(session);
    await database.collection('live_classes').updateOne(
      { id },
      { $set: { provider: 'bbb', currentSessionId: sessionId, updatedAt: now } },
    );

    const moderatorPassword = crypto.randomBytes(18).toString('hex');
    const attendeePassword = crypto.randomBytes(18).toString('hex');
    try {
      const createResult = await callBbb('create', {
        meetingID: meetingId,
        name: liveClass.title,
        moderatorPW: moderatorPassword,
        attendeePW: attendeePassword,
        record: liveClass.recordingEnabled ? 'true' : 'false',
        autoStartRecording: liveClass.recordingEnabled ? 'true' : 'false',
        allowStartStopRecording: 'false',
        'meta_bbb-recording-ready-url': configuration.callbackUrl || undefined,
        'meta_scs-class-id': String(id),
        'meta_scs-session-id': sessionId,
        lockSettingsDisableMic: 'true',
        lockSettingsDisableCam: 'true',
        lockSettingsDisablePrivateChat: 'true',
        lockSettingsDisablePublicChat: 'false',
        lockSettingsLockOnJoin: 'true',
      });

      await sessions.updateOne(
        { sessionId },
        { $set: {
          state: 'waiting',
          internalMeetingId: String(createResult.internalMeetingID || createResult.meetingID || ''),
          moderatorPassword,
          attendeePassword,
          updatedAt: new Date(),
        } },
      );
      await recordAdminAction(request, 'live_class.bbb_started', 'live_class', id, { sessionId, meetingId });
      return response.json({ liveClassId: id, sessionId, meetingId, state: 'waiting', action: 'start' });
    } catch (error) {
      await sessions.updateOne(
        { sessionId },
        { $set: { state: 'failed', failure: String(error.message || 'Provider start failed').slice(0, 500), updatedAt: new Date() } },
      );
      throw error;
    }
  } catch (error) {
    next(error);
  }
}

export async function joinLiveClass(request, response, next) {
  try {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return sendError(response, 400, 'A valid live class ID is required.');
    const database = await initializeCatalog();
    const liveClass = await database.collection('live_classes').findOne({ id });
    if (!liveClass) return sendError(response, 404, 'Live class not found.');
    if (liveClass.status === 'cancelled') return sendError(response, 409, 'This live class is cancelled.');

    const session = await database.collection('live_class_sessions').findOne({ classId: id, state: { $in: ['starting', 'waiting', 'running'] } });
    if (!session) return sendError(response, 409, 'The teacher has not started this session yet.');

    let role = 'VIEWER';
    let identity;
    const token = bearerToken(request);
    if (token) {
      try {
        const user = await getAuthenticatedUser(token);
        if (await hasCourseEnrollment(database, user._id, liveClass.courseId)) {
          identity = user;
        } else {
          return sendError(response, 403, 'You are not enrolled in this course.');
        }
      } catch (error) {
        if (error.statusCode === 401) {
          try {
            const { getAdminSession } = await import('../admin-auth/service.js');
            const admin = await getAdminSession(token);
            if (admin) {
              await verifyTeacherAssignment(database, liveClass, { admin });
              role = 'MODERATOR';
              identity = { _id: `admin:${admin.id || admin.email}`, name: admin.email };
            } else {
              throw error;
            }
          } catch {
            throw error;
          }
        } else {
          throw error;
        }
      }
    } else {
      return sendError(response, 401, 'Authentication required.');
    }

    const opaqueId = identity._id ? `scs-${crypto.createHash('sha256').update(String(identity._id)).digest('hex').slice(0, 16)}` : crypto.randomUUID();
    const displayName = role === 'MODERATOR'
      ? String(liveClass.teacher || 'SCS Academy Teacher').slice(0, 120)
      : `Learner ${opaqueId}`;
    const joinUrl = buildBbbJoinUrl({
      meetingID: session.meetingId,
      password: role === 'MODERATOR' ? session.moderatorPassword : session.attendeePassword,
      fullName: displayName,
      userID: opaqueId,
      joinViaHtml5: 'true',
    });
    response.set('Cache-Control', 'private, no-store');
    response.json({ joinUrl, role, state: session.state, waitForModerator: true });
  } catch (error) {
    next(error);
  }
}

export async function statusLiveClass(request, response, next) {
  try {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return sendError(response, 400, 'A valid live class ID is required.');
    const database = await initializeCatalog();
    const liveClass = await database.collection('live_classes').findOne({ id });
    if (!liveClass) return sendError(response, 404, 'Live class not found.');
    const token = bearerToken(request);
    if (!token) return sendError(response, 401, 'Authentication required.');
    try {
      const user = await getAuthenticatedUser(token);
      if (!await hasCourseEnrollment(database, user._id, liveClass.courseId)) {
        return sendError(response, 403, 'You are not enrolled in this course.');
      }
    } catch (learnerError) {
      const { getAdminSession } = await import('../admin-auth/service.js');
      const admin = await getAdminSession(token);
      if (!admin) throw learnerError;
      if (admin.role === 'teacher') await verifyTeacherAssignment(database, liveClass, { admin });
      if (!['owner', 'course_manager', 'teacher'].includes(admin.role)) return sendError(response, 403, 'Your role cannot view this live class.');
    }
    const session = await database.collection('live_class_sessions').findOne({ classId: id }, { sort: { attempt: -1 } });
    response.set('Cache-Control', 'private, no-store');
    response.json({
      liveClassId: id,
      state: session?.state || 'scheduled',
      externalEnds: Boolean(session?.endedAt),
      nextAction: session?.state === 'failed' ? 'retry' : session?.state === 'running' ? 'join' : 'wait',
    });
  } catch (error) {
    next(error);
  }
}

export async function endLiveClass(request, response, next) {
  try {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return sendError(response, 400, 'A valid live class ID is required.');
    const database = await initializeCatalog();
    const liveClass = await database.collection('live_classes').findOne({ id });
    if (!liveClass) return sendError(response, 404, 'Live class not found.');
    await verifyTeacherAssignment(database, liveClass, request);
    const session = await database.collection('live_class_sessions').findOne({ classId: id, state: { $in: ['starting', 'waiting', 'running'] } });
    if (!session) return sendError(response, 409, 'There is no active live session.');

    await callBbb('end', { meetingID: session.meetingId, password: session.moderatorPassword });
    const endedAt = new Date();
    await database.collection('live_class_sessions').updateOne(
      { sessionId: session.sessionId },
      { $set: { state: 'ended', endedAt, updatedAt: endedAt } },
    );
    await database.collection('live_classes').updateOne(
      { id },
      { $set: { status: 'completed', updatedAt: endedAt, currentSessionId: '' } },
    );
    await recordAdminAction(request, 'live_class.bbb_ended', 'live_class', id, { sessionId: session.sessionId });
    response.json({ liveClassId: id, sessionId: session.sessionId, state: 'ended' });
  } catch (error) {
    next(error);
  }
}

export async function bbbRecordingWebhook(request, response, next) {
  try {
    const configuration = getBbbConfiguration();
    if (!configuration.enabled) return response.status(503).json({ error: 'Recording callbacks are disabled.' });
    const signedParameters = String(request.body?.signed_parameters || request.query?.signed_parameters || '');
    if (!signedParameters) return response.status(400).json({ error: 'Missing signed recording parameters.' });
    const payload = verifyBbbHs256Jwt(signedParameters, configuration.secret);
    if (!payload) return response.status(401).json({ error: 'Invalid recording callback signature.' });

    const database = await initializeCatalog();
    const meetingId = String(payload.meeting_id || payload.meetingID || payload.meetingId || '').trim();
    if (!meetingId) return response.status(400).json({ error: 'Recording callback has no meeting ID.' });
    const session = await database.collection('live_class_sessions').findOne({ meetingId });
    if (!session) {
      await database.collection('live_class_callback_quarantine').insertOne({
        meetingId,
        payload: payload,
        receivedAt: new Date(),
        reason: 'Unknown meeting ID',
      });
      return response.status(202).json({ accepted: false, quarantined: true });
    }

    const recordId = String(payload.record_id || payload.recordID || payload.recordId || '').trim();
    if (!recordId) return response.status(400).json({ error: 'Recording callback has no record ID.' });
    await database.collection('live_class_jobs').updateOne(
      { deduplicationKey: `recording:${session.sessionId}:${recordId}` },
      { $setOnInsert: {
        deduplicationKey: `recording:${session.sessionId}:${recordId}`,
        type: 'recording-import',
        classId: session.classId,
        sessionId: session.sessionId,
        meetingId,
        recordId,
        state: 'pending',
        attemptCount: 0,
        nextRunAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      } },
      { upsert: true },
    );
    response.status(202).json({ accepted: true });
  } catch (error) {
    next(error);
  }
}

export async function getLiveClassAttendance(request, response, next) {
  try {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return sendError(response, 400, 'A valid live class ID is required.');
    const database = await initializeCatalog();
    const liveClass = await database.collection('live_classes').findOne({ id });
    if (!liveClass) return sendError(response, 404, 'Live class not found.');

    const authHeader = bearerToken(request);
    if (!authHeader) return sendError(response, 401, 'Authentication required.');
    try {
      const user = await getAuthenticatedUser(authHeader);
      if (!await hasCourseEnrollment(database, user._id, liveClass.courseId)) {
        return sendError(response, 403, 'You are not enrolled in this course.');
      }
      const attendance = await database.collection('live_class_attendance').findOne({ classId: id, learnerId: String(user._id) });
      return response.json({ attendance: attendance ? {
        attendedSeconds: Number(attendance.attendedSeconds || 0),
        percentage: Number(attendance.percentage || 0),
        status: attendance.status || 'pending',
      } : { attendedSeconds: 0, percentage: 0, status: 'pending' } });
    } catch (learnerError) {
      const { getAdminSession } = await import('../admin-auth/service.js');
      const admin = await getAdminSession(authHeader);
      if (!admin) throw learnerError;
      if (!['owner', 'course_manager', 'teacher'].includes(admin.role)) return sendError(response, 403, 'Your role cannot view this roster.');
      if (admin.role === 'teacher') await verifyTeacherAssignment(database, liveClass, { admin });
      const roster = await database.collection('live_class_attendance').find({ classId: id }).toArray();
      return response.json({ attendance: roster.map((item) => ({
        learnerId: item.learnerId,
        attendedSeconds: Number(item.attendedSeconds || 0),
        percentage: Number(item.percentage || 0),
        status: item.status || 'pending',
        reconciliationFlags: item.reconciliationFlags || [],
      })) });
    }
  } catch (error) {
    next(error);
  }
}

export async function saveRecordingProgress(request, response, next) {
  try {
    const recordingId = String(request.params.id || '').trim();
    if (!recordingId) return sendError(response, 400, 'A valid recording ID is required.');
    const position = Number(request.body?.positionSeconds);
    if (!Number.isFinite(position) || position < 0) return sendError(response, 400, 'positionSeconds must be non-negative.');
    const user = await getAuthenticatedUser(bearerToken(request));
    const database = await initializeCatalog();
    const recording = await database.collection('live_class_recordings').findOne({ recordId: recordingId, state: 'published' });
    if (!recording) return sendError(response, 404, 'Recording not found or not ready.');
    if (!await hasCourseEnrollment(database, user._id, recording.courseId)) return sendError(response, 403, 'Your course access expired or was revoked.');
    const boundedPosition = Math.min(position, Number(recording.durationSeconds || position));
    await database.collection('live_class_playback_progress').updateOne(
      { learnerId: String(user._id), recordingId },
      { $set: { positionSeconds: boundedPosition, updatedAt: new Date() } },
      { upsert: true },
    );
    response.set('Cache-Control', 'private, no-store');
    response.json({ recordingId, positionSeconds: boundedPosition });
  } catch (error) {
    next(error);
  }
}
