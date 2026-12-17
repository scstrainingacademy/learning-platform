import { Router } from 'express';
import { getAuthenticatedUser } from '../auth/service.js';
import { initializeCatalog } from '../../data/persistent-store.js';
import { ObjectId } from 'mongodb';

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
      .find({ userId: user._id, type: { $ne: 'wishlist' } })
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();
    const unreadCount = await database.collection('notifications').countDocuments({ userId: user._id, type: { $ne: 'wishlist' }, read: false });
    response.json({
      notifications: notifications.map(({ _id, userId, ...item }) => ({ id: String(_id), ...item })),
      unreadCount,
    });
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
