import React from 'react';
import { getCourseTitleParts } from '../../../utils/courseTitle.js';

export default function CourseTitle({ title, course, className }) {
  const { name, mode } = getCourseTitleParts(title, course);
  return (
    <span className={className}>
      {name} <span className={mode === 'Offline' ? 'text-[#2563eb]' : 'text-[#15803d]'}>({mode})</span>
    </span>
  );
}
