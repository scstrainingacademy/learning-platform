import { initializeCatalog } from '../../data/persistent-store.js';

function validUserId(userId) {
  return userId && typeof userId === 'object';
}

export async function createNotification({
  userId,
  type,
  title,
  body,
  link = '/dashboard',
  eventKey = '',
}) {
  if (!validUserId(userId) || !type || !title || !body) return null;
  const database = await initializeCatalog();
  const notification = {
    userId,
    type: String(type).slice(0, 50),
    title: String(title).slice(0, 180),
    body: String(body).slice(0, 1000),
    link: String(link || '/dashboard').startsWith('/') ? String(link).slice(0, 500) : '/dashboard',
    read: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  if (eventKey) {
    const key = String(eventKey).slice(0, 200);
    await database.collection('notifications').updateOne(
      { userId, eventKey: key },
      { $setOnInsert: { ...notification, eventKey: key } },
      { upsert: true },
    );
  } else {
    await database.collection('notifications').insertOne(notification);
  }
  return notification;
}

export async function createNotificationForUsers({
  userIds,
  type,
  title,
  body,
  link = '/dashboard',
  eventKey = '',
}) {
  const uniqueIds = [...new Map((userIds || []).filter(validUserId).map((id) => [String(id), id])).values()];
  if (!uniqueIds.length) return 0;
  const database = await initializeCatalog();
  const notifications = database.collection('notifications');
  if (!eventKey) {
    await notifications.insertMany(uniqueIds.map((userId) => ({
      userId,
      type: String(type).slice(0, 50),
      title: String(title).slice(0, 180),
      body: String(body).slice(0, 1000),
      link: String(link || '/dashboard').startsWith('/') ? String(link).slice(0, 500) : '/dashboard',
      read: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    })));
    return uniqueIds.length;
  }

  await notifications.bulkWrite(uniqueIds.map((userId) => ({
    updateOne: {
      filter: { userId, eventKey: String(eventKey).slice(0, 200) },
      update: { $setOnInsert: {
        userId,
        type: String(type).slice(0, 50),
        title: String(title).slice(0, 180),
        body: String(body).slice(0, 1000),
        link: String(link || '/dashboard').startsWith('/') ? String(link).slice(0, 500) : '/dashboard',
        eventKey: String(eventKey).slice(0, 200),
        read: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      } },
      upsert: true,
    },
  })), { ordered: false });
  return uniqueIds.length;
}

export async function createNotificationForEnrolledUsers(database, courseId, { type, title, body, link, eventKey }) {
  const enrollments = await database.collection('enrollments')
    .find({ courseId: Number(courseId) }, { projection: { userId: 1 } })
    .toArray();
  return createNotificationForUsers({
    userIds: enrollments.map((enrollment) => enrollment.userId),
    type,
    title,
    body,
    link,
    eventKey,
  });
}

export async function createAnnouncementNotification(database, { title, body, eventKey, link = '/support' }) {
  const users = await database.collection('users')
    .find({ status: { $ne: 'suspended' } }, { projection: { _id: 1 } })
    .toArray();
  return createNotificationForUsers({
    userIds: users.map((user) => user._id),
    type: 'announcement',
    title,
    body,
    link,
    eventKey,
  });
}

export async function createCourseRecommendationNotifications(database, course) {
  const relatedCourses = await database.collection('courses')
    .find({ category: course.category, status: 'published', id: { $ne: course.id } }, { projection: { id: 1 } })
    .toArray();
  const [enrollments, users] = await Promise.all([
    relatedCourses.length
      ? database.collection('enrollments')
        .find({ courseId: { $in: relatedCourses.map((item) => item.id) } }, { projection: { userId: 1 } })
        .toArray()
      : [],
    database.collection('users')
      .find({ status: { $ne: 'suspended' } }, { projection: { _id: 1 } })
      .toArray(),
  ]);
  const interestedUsers = new Map(enrollments.map((item) => [String(item.userId), item.userId]));
  const generalUsers = users
    .filter((user) => !interestedUsers.has(String(user._id)))
    .map((user) => user._id);
  const [recommendedCount, announcedCount] = await Promise.all([
    createNotificationForUsers({
      userIds: [...interestedUsers.values()],
      type: 'recommendation',
      title: 'A new course you may like',
      body: `"${course.title}" is now available in ${course.category}.`,
      link: '/courses',
      eventKey: `course-recommendation:${course.id}`,
    }),
    createNotificationForUsers({
      userIds: generalUsers,
      type: 'course',
      title: 'New course available',
      body: `"${course.title}" is now available to explore.`,
      link: '/courses',
      eventKey: `course-published:${course.id}`,
    }),
  ]);
  return recommendedCount + announcedCount;
}
