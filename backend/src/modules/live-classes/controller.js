import { initializeCatalog, nextCatalogId, recordAdminAction } from '../../data/persistent-store.js';
import {
  getLiveClassStatus, isCompleteLiveClassRecord, normalizeLiveClassInput, serializeLiveClass,
} from './live-class-utils.js';
import { getAdminProfile } from '../admin-auth/service.js';
import { getAuthenticatedUser } from '../auth/service.js';
import { processLiveClassEmailQueue, queueLiveClassEmailNotifications } from './notification-service.js';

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
    response.json({
      courses: courses
        .map(({ id, title, instructor, courseType }) => ({ id, title, instructor: String(instructor || '').trim(), courseType: courseType || 'online' }))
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
      database.collection('courses').find({}, { projection: { id: 1, title: 1, instructor: 1, courseType: 1 } }).toArray(),
    ]);
    const courseMap = new Map(courses.map((course) => [course.id, course]));
    const now = new Date();
    const liveClasses = classes
      .filter(isCompleteLiveClassRecord)
      .filter((item) => {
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
