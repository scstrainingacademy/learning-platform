import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getLiveClassStatus, isCompleteLiveClassRecord, normalizeLiveClassInput,
} from './live-class-utils.js';

const validInput = {
  title: 'Design workshop',
  courseId: 12,
  teacher: 'Aarav Mehta',
  scheduledAt: '2027-01-15T10:00:00.000Z',
  durationMinutes: 60,
  description: 'Live session',
  recordingEnabled: true,
};

test('normalizes valid live-class fields and rejects invalid duration', () => {
  const result = normalizeLiveClassInput(validInput);
  assert.equal(result.error, undefined);
  assert.equal(result.value.courseId, 12);
  assert.equal(result.value.durationMinutes, 60);
  assert.ok(result.value.scheduledAt instanceof Date);
  assert.match(normalizeLiveClassInput({ ...validInput, durationMinutes: 0 }).error, /Duration/);
});

test('allows scheduling a class without a teacher', () => {
  const result = normalizeLiveClassInput({ ...validInput, teacher: '' });
  assert.equal(result.error, undefined);
  assert.equal(result.value.teacher, '');
  assert.equal(isCompleteLiveClassRecord({
    id: 4,
    title: 'Design workshop',
    courseId: 12,
    teacher: '',
    scheduledAt: new Date('2027-01-15T10:00:00.000Z'),
    durationMinutes: 60,
  }), true);
});

test('derives upcoming, live, completed, and cancelled statuses from the schedule', () => {
  const liveClass = { scheduledAt: '2027-01-15T10:00:00.000Z', durationMinutes: 60, status: 'scheduled' };
  assert.equal(getLiveClassStatus(liveClass, new Date('2027-01-15T09:59:59.000Z')), 'upcoming');
  assert.equal(getLiveClassStatus(liveClass, new Date('2027-01-15T10:30:00.000Z')), 'live');
  assert.equal(getLiveClassStatus(liveClass, new Date('2027-01-15T11:00:00.000Z')), 'completed');
  assert.equal(getLiveClassStatus({ ...liveClass, status: 'cancelled' }, new Date('2027-01-15T10:30:00.000Z')), 'cancelled');
  assert.equal(getLiveClassStatus({ ...liveClass, status: 'completed' }, new Date('2027-01-15T10:30:00.000Z')), 'completed');
});

test('identifies incomplete legacy class records without attempting to serialize them', () => {
  assert.equal(isCompleteLiveClassRecord({ status: 'scheduled' }), false);
  assert.equal(isCompleteLiveClassRecord({
    id: 3,
    title: 'Design workshop',
    courseId: 12,
    teacher: 'Aarav Mehta',
    scheduledAt: new Date('2027-01-15T10:00:00.000Z'),
    durationMinutes: 60,
  }), true);
});

test('requires an assigned teacher for BiggerBlueButton classes', () => {
  const result = normalizeLiveClassInput({
    ...validInput,
    provider: 'bbb',
    assignedTeacherId: '',
  });
  assert.match(result.error, /Assign a teacher/);

  const valid = normalizeLiveClassInput({
    ...validInput,
    provider: 'bbb',
    assignedTeacherId: '507f1f77bcf86cd799439011',
  });
  assert.equal(valid.error, undefined);
  assert.equal(valid.value.provider, 'bbb');
  assert.equal(valid.value.assignedTeacherId, '507f1f77bcf86cd799439011');
});
