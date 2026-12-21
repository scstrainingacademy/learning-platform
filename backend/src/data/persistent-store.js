import { getDatabase } from '../modules/auth/service.js';

let initialization;

export async function initializeCatalog() {
  if (!initialization) {
    initialization = (async () => {
      const database = await getDatabase();
      const courses = database.collection('courses');
      const enrollments = database.collection('enrollments');
      const mockInterviews = database.collection('mock_interviews');
      const liveClasses = database.collection('live_classes');
      await Promise.all([
        courses.createIndex({ id: 1 }, { unique: true }),
        mockInterviews.createIndex({ id: 1 }, { unique: true }),
        liveClasses.createIndex({ id: 1 }, { unique: true }),
        liveClasses.createIndex({ scheduledAt: 1, status: 1 }),
        enrollments.createIndex({ courseId: 1, userId: 1 }, { unique: true }),
        database.collection('orders').createIndex({ razorpayOrderId: 1 }, { unique: true, sparse: true }),
        database.collection('orders').createIndex(
          { userId: 1, installmentCourseId: 1 },
          { unique: true, partialFilterExpression: { installmentPlan: true, installmentSettlementPending: true } },
        ),
        database.collection('coupons').createIndex({ code: 1 }, { unique: true }),
        database.collection('admin_users').createIndex({ email: 1 }, { unique: true }),
        database.collection('support_tickets').createIndex({ status: 1, updatedAt: -1 }),
        database.collection('course_reviews').createIndex({ courseId: 1, status: 1, createdAt: -1 }),
        database.collection('course_reviews').createIndex({ courseId: 1, userId: 1 }, { unique: true }),
        database.collection('admin_audit_logs').createIndex({ createdAt: -1 }),
        database.collection('notifications').createIndex({ userId: 1, createdAt: -1 }),
        database.collection('notifications').createIndex({ userId: 1, eventKey: 1 }, { unique: true, sparse: true }),
        database.collection('billing_documents').createIndex(
          { orderId: 1, scope: 1 },
          { unique: true, partialFilterExpression: { status: 'issued' } },
        ),
        database.collection('billing_documents').createIndex({ userId: 1, issueDate: -1 }),
        database.collection('billing_counters').createIndex({ fiscalYear: 1, prefix: 1 }),
        database.collection('billing_jobs').createIndex({ workKey: 1 }, { unique: true }),
        database.collection('billing_jobs').createIndex({ status: 1, dueAt: 1 }),
        database.collection('billing_deliveries').createIndex({ workKey: 1, documentId: 1 }),
        database.collection('billing_events').createIndex(
          { environment: 1, provider: 1, eventId: 1 },
          { unique: true, sparse: true },
        ),
        database.collection('live_class_email_jobs').createIndex({ workKey: 1 }, { unique: true }),
        database.collection('live_class_email_jobs').createIndex({ status: 1, dueAt: 1 }),
        database.collection('live_class_email_jobs').createIndex({ liveClassId: 1, userId: 1, notificationType: 1 }),
      ]);

      const demoCourseFilter = {
        $or: [
          { demoKey: { $regex: 'demo', $options: 'i' } },
          { title: { $regex: '^DEMO\\s*:', $options: 'i' } },
          { title: 'DEMO: Complete Product Design Lab' },
        ],
      };
      const demoCourses = await courses.find(demoCourseFilter, { projection: { id: 1 } }).toArray();
      const demoCourseIds = demoCourses.map((course) => course.id);
      if (demoCourseIds.length) {
        await Promise.all([
          courses.deleteMany(demoCourseFilter),
          enrollments.deleteMany({ courseId: { $in: demoCourseIds } }),
          liveClasses.deleteMany({ courseId: { $in: demoCourseIds } }),
          database.collection('course_reviews').deleteMany({ courseId: { $in: demoCourseIds } }),
          database.collection('promotions').updateMany(
            { courseId: { $in: demoCourseIds } },
            { $pull: { courseId: { $in: demoCourseIds } } },
          ),
          database.collection('coupons').updateMany(
            { courseIds: { $in: demoCourseIds } },
            { $pull: { courseIds: { $in: demoCourseIds } } },
          ),
          database.collection('platform_settings').updateOne(
            { _id: 'homepage-featured-courses' },
            { $pull: { courseIds: { $in: demoCourseIds } } },
          ),
        ]);
      }

      const latestCourse = await courses.find().sort({ id: -1 }).limit(1).next();
      const latestMockInterview = await mockInterviews.find().sort({ id: -1 }).limit(1).next();
      const latestLiveClass = await liveClasses.find().sort({ id: -1 }).limit(1).next();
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
      await database.collection('sequences').updateOne(
        { _id: 'live-classes' },
        { $max: { value: Number(latestLiveClass?.id || 0) } },
        { upsert: true },
      );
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
