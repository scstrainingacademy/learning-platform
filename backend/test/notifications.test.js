import test from 'node:test';
import assert from 'node:assert/strict';
import { getNewProgressMilestone } from '../src/modules/notifications/progress.js';

test('reports only the latest newly crossed progress milestone', () => {
  assert.equal(getNewProgressMilestone(0, 24), 0);
  assert.equal(getNewProgressMilestone(0, 25), 25);
  assert.equal(getNewProgressMilestone(25, 49), 0);
  assert.equal(getNewProgressMilestone(25, 76), 75);
  assert.equal(getNewProgressMilestone(76, 100), 100);
});

test('does not re-notify after progress is reduced below a reached milestone', () => {
  assert.equal(getNewProgressMilestone(75, 50), 0);
});
