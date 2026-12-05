export function validateCourse(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return 'Request body must be a JSON object.';
  }
  const requiredText = ['title', 'category', 'level', 'instructor', 'duration', 'hours'];
  for (const field of requiredText) {
    if (typeof input[field] !== 'string' || !input[field].trim()) {
      return `${field} is required.`;
    }
  }
  for (const field of ['price', 'oldPrice', 'lessons']) {
    if (!Number.isFinite(Number(input[field])) || Number(input[field]) < 0) {
      return `${field} must be a non-negative number.`;
    }
  }
  for (const [field, maxLength] of [['detailsPageHeading', 120], ['detailsPageSubheading', 500]]) {
    if (input[field] !== undefined && typeof input[field] !== 'string') {
      return `${field} must be a string.`;
    }
    if (input[field]?.length > maxLength) {
      return `${field} must be ${maxLength} characters or fewer.`;
    }
  }
  if (!['Beginner', 'Intermediate', 'Advanced', 'Foundation', 'Career Track'].includes(input.level)) {
    return 'level must be Beginner, Intermediate, Advanced, Foundation, or Career Track.';
  }
  return null;
}
