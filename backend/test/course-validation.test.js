import assert from 'node:assert/strict';
import test from 'node:test';
import { validateCourse } from '../src/utils/validation.js';

const validCourse = {
  title: 'Product design',
  category: 'Design',
  level: 'Beginner',
  instructor: 'Aarav Mehta',
  duration: '6 weeks',
  hours: '20 hours',
  lessons: 12,
  price: 1499,
  oldPrice: 2499,
};

test('course validation accepts editable course details content', () => {
  assert.equal(validateCourse({
    ...validCourse,
    description: 'Course overview',
    previewVideoUrl: '/videos/preview.mp4',
    learningOutcomes: ['Build a prototype'],
    courseIncludes: ['Weekly live classes'],
    liveBatches: [{ title: 'January cohort', startDate: '2027-01-16' }],
    instructorProfile: { name: 'Aarav Mehta', bio: 'Product designer' },
    requirements: ['Basic computer skills'],
    descriptionInstructorIntro: 'Welcome to the course.',
    descriptionAudience: ['New designers'],
    certificateIncluded: true,
    certificate: { included: true, description: 'Completion certificate' },
    recordingAccess: true,
  }), null);
});

test('course validation rejects malformed editable content', () => {
  assert.match(validateCourse({ ...validCourse, learningOutcomes: 'Not a list' }), /learningOutcomes/);
  assert.match(validateCourse({ ...validCourse, liveBatches: [{ title: 42 }] }), /liveBatches/);
  assert.match(validateCourse({ ...validCourse, instructorProfile: [] }), /instructorProfile/);
  assert.match(validateCourse({ ...validCourse, certificateIncluded: 'yes' }), /certificateIncluded/);
  assert.match(validateCourse({ ...validCourse, description: 'x'.repeat(20001) }), /description/);
  assert.match(validateCourse({ ...validCourse, previewVideoUrl: 'javascript:alert(1)' }), /previewVideoUrl/);
});
