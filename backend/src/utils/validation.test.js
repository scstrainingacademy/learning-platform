import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCourse } from './validation.js';

const validCourse = {
  title: 'Design Fundamentals',
  category: 'Design',
  level: 'Beginner',
  duration: '8 weeks',
  hours: '20 hours',
  price: 1000,
  oldPrice: 1500,
};

test('allows creating courses without an instructor', () => {
  assert.equal(validateCourse(validCourse), null);
});

test('validates instructor type when provided', () => {
  assert.equal(validateCourse({ ...validCourse, instructor: 123 }), 'instructor must be a string.');
});
