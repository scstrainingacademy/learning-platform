import { getDatabase } from '../modules/auth/service.js';
import { courseDetailsDemo, courses as courseSeed } from './seed.js';

let initialization;

export async function initializeCatalog() {
  if (!initialization) {
    initialization = (async () => {
      const database = await getDatabase();
      const courses = database.collection('courses');
      const enrollments = database.collection('enrollments');
      const mockInterviews = database.collection('mock_interviews');
      await Promise.all([
        courses.createIndex({ id: 1 }, { unique: true }),
        courses.createIndex({ demoKey: 1 }, { unique: true, sparse: true }),
        mockInterviews.createIndex({ id: 1 }, { unique: true }),
        enrollments.createIndex({ courseId: 1, userId: 1 }, { unique: true }),
        database.collection('orders').createIndex({ razorpayOrderId: 1 }, { unique: true, sparse: true }),
        database.collection('coupons').createIndex({ code: 1 }, { unique: true }),
        database.collection('admin_users').createIndex({ email: 1 }, { unique: true }),
        database.collection('support_tickets').createIndex({ status: 1, updatedAt: -1 }),
        database.collection('course_reviews').createIndex({ courseId: 1, status: 1, createdAt: -1 }),
        database.collection('course_reviews').createIndex({ courseId: 1, userId: 1 }, { unique: true }),
        database.collection('admin_audit_logs').createIndex({ createdAt: -1 }),
        database.collection('notifications').createIndex({ userId: 1, createdAt: -1 }),
        database.collection('notifications').createIndex({ userId: 1, eventKey: 1 }, { unique: true, sparse: true }),
        database.collection('wishlist_tracking').createIndex({ userId: 1, productKey: 1 }, { unique: true }),
      ]);

      const [courseCount, courseSequence] = await Promise.all([
        courses.countDocuments(),
        database.collection('sequences').findOne({ _id: 'courses' }),
      ]);
      // The sequence survives course deletions, so an emptied catalog stays empty after restart.
      const seedInitialCatalog = courseCount === 0 && !Number(courseSequence?.value || 0);
      if (seedInitialCatalog) {
        await courses.insertMany(courseSeed.map((course) => ({
          ...course,
          status: 'published',
          createdAt: new Date(),
          updatedAt: new Date(),
        })));
      }
      const latestCourse = await courses.find().sort({ id: -1 }).limit(1).next();
      const latestMockInterview = await mockInterviews.find().sort({ id: -1 }).limit(1).next();
      await database.collection('sequences').updateOne(
        { _id: 'courses' },
        { $max: { value: Number(latestCourse?.id || 0) } },
        { upsert: true },
      );
      await database.collection('sequences').updateOne(
        { _id: 'mock-interviews' },
        { $max: { value: Number(latestMockInterview?.id || 0) } },
        { upsert: true },
      );

      let demoCourse = await courses.findOne({ demoKey: courseDetailsDemo.demoKey });
      if (!demoCourse && seedInitialCatalog) {
        const sequence = await database.collection('sequences').findOneAndUpdate(
          { _id: 'courses' },
          { $inc: { value: 1 } },
          { returnDocument: 'after' },
        );
        const id = sequence?.value;
        if (!Number.isSafeInteger(id)) throw new Error('Could not allocate an ID for the demo course.');
        const now = new Date();
        try {
          await courses.insertOne({ ...courseDetailsDemo, id, createdAt: now, updatedAt: now });
          demoCourse = { ...courseDetailsDemo, id };
        } catch (error) {
          demoCourse = await courses.findOne({ demoKey: courseDetailsDemo.demoKey });
          if (error.code !== 11000 || !demoCourse) throw error;
        }
      }
      const sampleReviews = [
        { userId: 'demo-course-details-sample-learner-1', userName: 'Demo Learner 1 (Sample)', rating: 5, body: 'Sample review for previewing the reviews section. This is demonstration content.' },
        { userId: 'demo-course-details-sample-learner-2', userName: 'Demo Learner 2 (Sample)', rating: 5, body: 'Sample review showing how learner feedback appears. This is not a real testimonial.' },
        { userId: 'demo-course-details-sample-learner-3', userName: 'Demo Learner 3 (Sample)', rating: 4, body: 'Another sample review for the layout preview only.' },
      ];
      if (demoCourse) {
        await Promise.all(sampleReviews.map((review, index) => database.collection('course_reviews').updateOne(
          { courseId: demoCourse.id, userId: review.userId },
          { $setOnInsert: { ...review, courseId: demoCourse.id, status: 'approved', createdAt: new Date(Date.now() - index * 60000) } },
          { upsert: true },
        )));
      }
      return database;
    })().catch((error) => {
      initialization = undefined;
      throw error;
    });
  }
  return initialization;
}

export async function nextCatalogId(name) {
  const database = await initializeCatalog();
  const sequence = await database.collection('sequences').findOneAndUpdate(
    { _id: name },
    { $inc: { value: 1 } },
    { returnDocument: 'after' },
  );
  if (!sequence) throw new Error(`Could not allocate an ID for ${name}.`);
  return sequence.value;
}

export async function recordAdminAction(request, action, resource, resourceId, details = {}) {
  const database = await initializeCatalog();
  await database.collection('admin_audit_logs').insertOne({
    actor: request.admin?.email || 'admin',
    action,
    resource,
    resourceId: String(resourceId),
    details,
    createdAt: new Date(),
  });
}
