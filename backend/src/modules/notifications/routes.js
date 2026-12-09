import { Router } from 'express';
import { getAuthenticatedUser } from '../auth/service.js';
import { initializeCatalog } from '../../data/persistent-store.js';
import { ObjectId } from 'mongodb';
import { createNotification } from './service.js';

const router = Router();

async function requireLearner(request) {
  return getAuthenticatedUser(request.get('authorization')?.replace(/^Bearer\s+/i, ''));
}

router.get('/', async (request, response, next) => {
  try {
    const user = await requireLearner(request);
    const database = await initializeCatalog();
    const limit = Math.min(50, Math.max(1, Number.parseInt(request.query.limit, 10) || 20));
    const notifications = await database.collection('notifications')
      .find({ userId: user._id })
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();
    const unreadCount = await database.collection('notifications').countDocuments({ userId: user._id, read: false });
    response.json({
      notifications: notifications.map(({ _id, userId, ...item }) => ({ id: String(_id), ...item })),
      unreadCount,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/wishlist-sync', async (request, response, next) => {
  try {
    const user = await requireLearner(request);
    const items = request.body?.items;
    if (!Array.isArray(items) || items.length > 100
      || items.some((item) => typeof item !== 'string' || !/^(catalog|mock-interview)-[1-9]\d*$/.test(item))) {
      return response.status(400).json({ error: 'Wishlist items must contain up to 100 valid catalog IDs.' });
    }

    const itemIds = [...new Set(items)];
    const courseIds = itemIds.filter((item) => item.startsWith('catalog-')).map((item) => Number(item.slice(8)));
    const interviewIds = itemIds.filter((item) => item.startsWith('mock-interview-')).map((item) => Number(item.slice(15)));
    if ([...courseIds, ...interviewIds].some((id) => !Number.isSafeInteger(id))) {
      return response.status(400).json({ error: 'Wishlist contains an invalid catalog ID.' });
    }

    const database = await initializeCatalog();
    const [courses, interviews] = await Promise.all([
      courseIds.length ? database.collection('courses').find({ id: { $in: courseIds } }).toArray() : [],
      interviewIds.length ? database.collection('mock_interviews').find({ id: { $in: interviewIds } }).toArray() : [],
    ]);
    const products = new Map([
      ...courses.map((course) => [`catalog-${course.id}`, {
        productKey: `course:${course.id}`,
        title: course.title,
        price: Number(course.price),
        available: course.status === 'published' || course.status === undefined,
      }]),
      ...interviews.map((interview) => [`mock-interview-${interview.id}`, {
        productKey: `mock-interview:${interview.id}`,
        title: `${interview.type} Mock Interview`,
        price: Number(interview.price),
        available: interview.status === 'published',
      }]),
    ]);
    const tracking = database.collection('wishlist_tracking');
    const productKeys = [];

    for (const itemId of itemIds) {
      const currentProduct = products.get(itemId);
      const productKey = currentProduct?.productKey
        || (itemId.startsWith('catalog-') ? `course:${itemId.slice(8)}` : `mock-interview:${itemId.slice(15)}`);
      const previous = await tracking.findOne({ userId: user._id, productKey });
      const product = currentProduct || {
        productKey,
        title: previous?.title || 'A saved course or interview',
        price: Number(previous?.price) || 0,
        available: false,
      };
      if (!Number.isFinite(product.price) || product.price < 0) continue;
      productKeys.push(product.productKey);

      if (!previous) {
        await tracking.updateOne(
          { userId: user._id, productKey },
          { $setOnInsert: {
            userId: user._id,
            productKey,
            title: product.title,
            price: product.price,
            available: product.available,
            availabilityVersion: 0,
            createdAt: new Date(),
            updatedAt: new Date(),
          } },
          { upsert: true },
        );
        continue;
      }

      if (previous.available !== product.available) {
        const availabilityVersion = (Number(previous.availabilityVersion) || 0) + 1;
        await createNotification({
          userId: user._id,
          type: 'wishlist',
          title: product.available ? 'Saved item is available again' : 'Saved item is no longer available',
          body: product.available
            ? `"${product.title}" is available again.`
            : `"${previous.title || product.title}" is no longer available for purchase.`,
          link: '/courses',
          eventKey: `wishlist-availability:${productKey}:${availabilityVersion}`,
        });
        await tracking.updateOne(
          { _id: previous._id, available: previous.available },
          { $set: { available: product.available, availabilityVersion, updatedAt: new Date() } },
        );
      }
      if (previous.available && product.available && product.price < Number(previous.price)) {
        await createNotification({
          userId: user._id,
          type: 'wishlist',
          title: 'Price dropped on a saved item',
          body: `"${product.title}" is now ₹${product.price.toLocaleString('en-IN')} (was ₹${Number(previous.price).toLocaleString('en-IN')}).`,
          link: '/wishlist',
          eventKey: `wishlist-price-drop:${productKey}:${product.price}`,
        });
      }
      await tracking.updateOne(
        { _id: previous._id },
        { $set: { title: product.title, price: product.price, available: product.available, updatedAt: new Date() } },
      );
    }

    await tracking.deleteMany({
      userId: user._id,
      ...(productKeys.length ? { productKey: { $nin: productKeys } } : {}),
    });
    response.json({ success: true });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id/read', async (request, response, next) => {
  try {
    const user = await requireLearner(request);
    const id = String(request.params.id || '');
    if (!ObjectId.isValid(id)) return response.status(400).json({ error: 'Invalid notification ID.' });
    const database = await initializeCatalog();
    const result = await database.collection('notifications').updateOne(
      { _id: new ObjectId(id), userId: user._id },
      { $set: { read: true, updatedAt: new Date() } },
    );
    if (!result.matchedCount) return response.status(404).json({ error: 'Notification not found.' });
    response.json({ success: true });
  } catch (error) {
    next(error);
  }
});

router.post('/read-all', async (request, response, next) => {
  try {
    const user = await requireLearner(request);
    const database = await initializeCatalog();
    const result = await database.collection('notifications').updateMany(
      { userId: user._id, read: false },
      { $set: { read: true, updatedAt: new Date() } },
    );
    response.json({ success: true, updatedCount: result.modifiedCount });
  } catch (error) {
    next(error);
  }
});

router.post('/clear', async (request, response, next) => {
  try {
    const user = await requireLearner(request);
    const database = await initializeCatalog();
    const result = await database.collection('notifications').deleteMany({ userId: user._id });
    response.json({ success: true, deletedCount: result.deletedCount });
  } catch (error) {
    next(error);
  }
});

export default router;
