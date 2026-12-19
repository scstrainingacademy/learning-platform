function isSafeCourseUrl(value) {
  if (!value) return true;
  try {
    const url = new URL(value, 'https://course-details.invalid');
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function validateCourse(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return 'Request body must be a JSON object.';
  }
  const requiredText = ['title', 'category', 'level', 'duration', 'hours'];
  for (const field of requiredText) {
    if (typeof input[field] !== 'string' || !input[field].trim()) {
      return `${field} is required.`;
    }
  }
  if (input.instructor !== undefined && typeof input.instructor !== 'string') {
    return 'instructor must be a string.';
  }
  for (const field of ['price', 'oldPrice']) {
    if (!Number.isFinite(Number(input[field])) || Number(input[field]) < 0) {
      return `${field} must be a non-negative number.`;
    }
  }
  if (input.lessons !== undefined
    && (!Number.isFinite(Number(input.lessons)) || Number(input.lessons) < 0)) {
    return 'lessons must be a non-negative number.';
  }
  if (input.courseType !== undefined && !['online', 'offline'].includes(input.courseType)) {
    return 'courseType must be online or offline.';
  }
  for (const field of ['lectureDuration', 'assignmentDuration', 'projectDuration', 'practiceDuration']) {
    if (input[field] !== undefined && (typeof input[field] !== 'string' || input[field].length > 200)) {
      return `${field} must be text no longer than 200 characters.`;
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
  for (const [field, maxLength] of [
    ['cardDescription', 500],
    ['description', 20000],
    ['descriptionInstructorIntro', 10000],
    ['previewVideoUrl', 2048],
    ['brochureUrl', 2048],
  ]) {
    if (input[field] !== undefined && typeof input[field] !== 'string') {
      return `${field} must be a string.`;
    }
    if (input[field]?.length > maxLength) {
      return `${field} must be ${maxLength} characters or fewer.`;
    }
  }
  for (const field of ['previewVideoUrl', 'brochureUrl']) {
    if (input[field] && !isSafeCourseUrl(input[field])) {
      return `${field} must be an HTTP or HTTPS URL.`;
    }
  }
  if (input.language !== undefined
    && !(typeof input.language === 'string' && input.language.length <= 200)
    && !(Array.isArray(input.language) && input.language.length <= 10
      && input.language.every((item) => typeof item === 'string' && item.length <= 80))) {
    return 'language must be text or an array of up to 10 text values.';
  }
  for (const field of ['learningOutcomes', 'requirements', 'descriptionAudience']) {
    if (input[field] === undefined) continue;
    if (!Array.isArray(input[field]) || input[field].length > 100
      || input[field].some((item) => typeof item !== 'string' || item.length > 2000)) {
      return `${field} must be an array of up to 100 text items, each at most 2000 characters.`;
    }
  }
  if (input.courseIncludes !== undefined) {
    if (!Array.isArray(input.courseIncludes) || input.courseIncludes.length > 100
      || input.courseIncludes.some((group) => typeof group === 'string'
        ? group.length > 2000
        : !group || typeof group !== 'object'
          || typeof group.heading !== 'string'
          || group.heading.length > 200
          || !Array.isArray(group.items)
          || group.items.length > 100
          || group.items.some((item) => typeof item !== 'string' || item.length > 2000))) {
      return 'courseIncludes must be an array of headings with up to 100 bullet items, or legacy text items.';
    }
  }
  if (input.liveBatches !== undefined) {
    if (!Array.isArray(input.liveBatches) || input.liveBatches.length > 100) {
      return 'liveBatches must be an array of up to 100 live class entries.';
    }
    const batchTextFields = ['id', 'title', 'startDate', 'time', 'days', 'timezone', 'status'];
    for (const batch of input.liveBatches) {
      if (!batch || typeof batch !== 'object' || Array.isArray(batch)
        || batchTextFields.some((field) => batch[field] !== undefined
          && (typeof batch[field] !== 'string' || batch[field].length > 200))) {
        return 'Each liveBatches entry must contain text fields no longer than 200 characters.';
      }
    }
  }
  if (input.instructorProfile !== undefined) {
    const profile = input.instructorProfile;
    if (!profile || typeof profile !== 'object' || Array.isArray(profile)
      || ['name', 'title', 'experience', 'bio', 'imageUrl'].some((field) => profile[field] !== undefined
        && (typeof profile[field] !== 'string' || profile[field].length > (field === 'bio' ? 10000 : 2048)))) {
      return 'instructorProfile must be an object with valid text fields.';
    }
    if (profile.imageUrl && !isSafeCourseUrl(profile.imageUrl)) {
      return 'instructorProfile.imageUrl must be an HTTP or HTTPS URL.';
    }
  }
  if (input.certificate !== undefined) {
    const certificate = input.certificate;
    if (!certificate || typeof certificate !== 'object' || Array.isArray(certificate)
      || (certificate.included !== undefined && typeof certificate.included !== 'boolean')
      || ['description', 'imageUrl'].some((field) => certificate[field] !== undefined
        && (typeof certificate[field] !== 'string' || certificate[field].length > (field === 'description' ? 2000 : 2048)))) {
      return 'certificate must contain a boolean included value and valid text fields.';
    }
    if (certificate.imageUrl && !isSafeCourseUrl(certificate.imageUrl)) {
      return 'certificate.imageUrl must be an HTTP or HTTPS URL.';
    }
  }
  for (const field of ['certificateIncluded', 'recordingAccess', 'isLive']) {
    if (input[field] !== undefined && typeof input[field] !== 'boolean') {
      return `${field} must be a boolean.`;
    }
  }
  if (!['Beginner', 'Intermediate', 'Advanced', 'Foundation', 'Career Track'].includes(input.level)) {
    return 'level must be Beginner, Intermediate, Advanced, Foundation, or Career Track.';
  }
  return null;
}
