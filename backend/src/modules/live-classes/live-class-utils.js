export function normalizeLiveClassInput(input = {}) {
  const title = String(input.title || '').trim();
  const description = String(input.description || '').trim();
  const teacher = String(input.teacher || '').trim();
  const courseId = Number(input.courseId);
  const durationMinutes = Number(input.durationMinutes);
  const scheduledAt = new Date(input.scheduledAt);
  const meetingUrl = String(input.meetingUrl || '').trim();
  const attendanceUrl = String(input.attendanceUrl || '').trim();
  const provider = String(input.provider || 'manual').trim().toLowerCase();
  const assignedTeacherId = input.assignedTeacherId === undefined || input.assignedTeacherId === null
    ? ''
    : String(input.assignedTeacherId).trim();

  if (!title || title.length > 140) return { error: 'Class title is required and must be at most 140 characters.' };
  if (!Number.isSafeInteger(courseId) || courseId < 1) return { error: 'Select a valid course.' };
  if (teacher.length > 120) return { error: 'Teacher name must be at most 120 characters.' };
  if (!input.scheduledAt || Number.isNaN(scheduledAt.getTime())) return { error: 'Enter a valid class date and time.' };
  if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 600) {
    return { error: 'Duration must be between 1 and 600 minutes.' };
  }
  if (description.length > 2000) return { error: 'Description must be at most 2000 characters.' };
  if (typeof input.recordingEnabled !== 'boolean') return { error: 'Recording preference must be specified.' };
  if (!['manual', 'bbb'].includes(provider)) return { error: 'Provider must be either manual or bbb.' };
  if (provider === 'bbb' && assignedTeacherId.length === 0) {
    return { error: 'Assign a teacher for a BiggerBlueButton class.' };
  }
  if (meetingUrl && !/^https?:\/\//i.test(meetingUrl)) return { error: 'Meeting link must be a valid HTTP or HTTPS URL.' };
  if (attendanceUrl && !/^https?:\/\//i.test(attendanceUrl)) return { error: 'Attendance link must be a valid HTTP or HTTPS URL.' };
  if (provider === 'manual' && !meetingUrl) {
    // Legacy manual classes may omit a meeting URL. It remains validated by the UI when present.
  }

  return {
    value: {
      title,
      description,
      courseId,
      teacher,
      provider,
      assignedTeacherId: provider === 'bbb' ? assignedTeacherId : '',
      scheduledAt,
      durationMinutes,
      recordingEnabled: input.recordingEnabled,
      meetingUrl,
      attendanceUrl,
    },
  };
}

export function getLiveClassStatus(liveClass, now = new Date()) {
  if (liveClass.status === 'cancelled') return 'cancelled';
  if (liveClass.status === 'completed') return 'completed';
  const start = new Date(liveClass.scheduledAt).getTime();
  const end = start + Number(liveClass.durationMinutes) * 60_000;
  const current = new Date(now).getTime();
  if (current < start) return 'upcoming';
  if (current < end) return 'live';
  return 'completed';
}

export function isCompleteLiveClassRecord(liveClass) {
  const scheduledAt = new Date(liveClass.scheduledAt);
  return Number.isSafeInteger(liveClass.id)
    && liveClass.id > 0
    && typeof liveClass.title === 'string'
    && Boolean(liveClass.title.trim())
    && Number.isSafeInteger(liveClass.courseId)
    && liveClass.courseId > 0
    && typeof liveClass.teacher === 'string'
    && liveClass.teacher.length <= 120
    && !Number.isNaN(scheduledAt.getTime())
    && Number.isInteger(liveClass.durationMinutes)
    && liveClass.durationMinutes >= 1
    && liveClass.durationMinutes <= 600;
}

export function serializeLiveClass(liveClass, now = new Date()) {
  const { _id, ...fields } = liveClass;
  return {
    ...fields,
    provider: fields.provider || 'manual',
    assignedTeacherId: fields.assignedTeacherId || '',
    scheduledAt: new Date(fields.scheduledAt).toISOString(),
    createdAt: fields.createdAt ? new Date(fields.createdAt).toISOString() : undefined,
    updatedAt: fields.updatedAt ? new Date(fields.updatedAt).toISOString() : undefined,
    currentStatus: getLiveClassStatus(fields, now),
  };
}
