import 'dotenv/config';
import { connectDatabase } from '../modules/auth/service.js';

const dryRun = process.argv.includes('--dry-run');

const indexes = [
  ['live_classes', { id: 1 }, { unique: true, name: 'live_classes_id_unique' }],
  ['live_classes', { courseId: 1, scheduledAt: 1 }, { name: 'live_classes_course_schedule' }],
  ['live_class_sessions', { sessionId: 1 }, { unique: true, name: 'live_class_sessions_session_unique' }],
  ['live_class_sessions', { classId: 1, attempt: 1 }, { unique: true, name: 'live_class_sessions_class_attempt_unique' }],
  ['live_class_sessions', { meetingId: 1 }, { unique: true, name: 'live_class_sessions_meeting_unique' }],
  ['live_class_recordings', { provider: 1, recordId: 1 }, { unique: true, name: 'live_class_recordings_provider_record_unique' }],
  ['live_class_attendance', { sessionId: 1, learnerId: 1 }, { unique: true, name: 'live_class_attendance_session_learner_unique' }],
  ['live_class_jobs', { deduplicationKey: 1 }, { unique: true, name: 'live_class_jobs_dedup_unique' }],
  ['live_class_jobs', { state: 1, nextRunAt: 1 }, { name: 'live_class_jobs_retry_queue' }],
  ['live_class_playback_progress', { learnerId: 1, recordingId: 1 }, { unique: true, name: 'live_class_playback_progress_unique' }],
];

const database = await connectDatabase();
for (const [collectionName, spec, options] of indexes) {
  const collection = database.collection(collectionName);
  const existing = await collection.indexes();
  const match = existing.find((item) => item.key && JSON.stringify(item.key) === JSON.stringify(spec));
  if (match) {
    console.log(`[migration] exists ${collectionName}.${options.name}`);
    continue;
  }
  if (dryRun) {
    console.log(`[migration:dry-run] would create ${collectionName}.${options.name}`);
  } else {
    await collection.createIndex(spec, options);
    console.log(`[migration] created ${collectionName}.${options.name}`);
  }
}
