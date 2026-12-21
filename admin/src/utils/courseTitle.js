export function getCourseMode(courseOrType) {
  const courseType = typeof courseOrType === 'object'
    ? courseOrType?.courseType
    : courseOrType;
  return String(courseType || '').toLowerCase() === 'offline' ? 'Offline' : 'Online';
}

export function formatCourseTitle(title, courseOrType) {
  const { name, mode } = getCourseTitleParts(title, courseOrType);
  if (!name) return '';
  return `${name} (${mode})`;
}

export function getCourseTitleParts(title, courseOrType) {
  const name = String(title || '')
    .trim()
    .replace(/\s*[—–-]?\s*\(?\b(?:online|offline)\b\)?\s*$/i, '')
    .trim();
  return { name, mode: getCourseMode(courseOrType) };
}
