import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, LoaderCircle, Pencil, Plus, Search, Trash2, X,
} from 'lucide-react';
import { apiRequest } from '../../services/api.js';
import { formatCourseTitle } from '../../utils/courseTitle.js';
import CourseTitle from '../../components/CourseTitle.jsx';

const EMPTY_FORM = {
  title: '',
  courseId: '',
  teacher: '',
  provider: 'bbb',
  assignedTeacherId: '',
  scheduledAt: '',
  durationMinutes: '',
  description: '',
  recordingEnabled: false,
  meetingUrl: '',
  attendanceUrl: '',
  timeConfirmed: false,
};

const STATUS_FILTERS = [
  ['all', 'All classes'],
  ['upcoming', 'Upcoming'],
  ['live', 'Live now'],
  ['completed', 'Completed'],
  ['cancelled', 'Cancelled'],
];

const fieldClass = 'mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/10 disabled:bg-slate-50';
const labelClass = 'block text-xs font-semibold text-slate-600';
const primaryButtonClass = 'inline-flex items-center justify-center gap-2 rounded-md bg-violet-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-violet-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-500/20 disabled:cursor-not-allowed disabled:opacity-50';
const secondaryButtonClass = 'inline-flex items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50';

function localDateTimeValue(value = '') {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function dateFromLocalDateTime(value) {
  const date = value ? new Date(value) : new Date();
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function localDateTimeString(date) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatSelectedDateTime(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}

function calendarDays(month) {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = new Date(firstDay);
  start.setDate(1 - firstDay.getDay());
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return day;
  });
}

function sameDay(first, second) {
  return first.getFullYear() === second.getFullYear()
    && first.getMonth() === second.getMonth()
    && first.getDate() === second.getDate();
}

function formatClassDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

function formatClassTime(value) {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(value));
}

function statusStyle(status) {
  return {
    live: 'bg-rose-600',
    upcoming: 'bg-sky-600',
    completed: 'bg-emerald-600',
    cancelled: 'bg-slate-400',
  }[status] || 'bg-slate-400';
}

function getCurrentStatus(liveClass, now) {
  if (liveClass.status === 'cancelled') return 'cancelled';
  const start = new Date(liveClass.scheduledAt).getTime();
  const end = start + Number(liveClass.durationMinutes) * 60_000;
  if (now < start) return 'upcoming';
  if (now < end) return 'live';
  return 'completed';
}

function ClassStatus({ status }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-xs font-medium capitalize text-slate-700">
      <span className={`size-2 rounded-full ${statusStyle(status)}`} />
      {status === 'live' ? 'Live now' : status}
    </span>
  );
}

function ClassEditor({ courses, teachers, accountTeachers, initialClass, saving, error, onClose, onSave }) {
  const [form, setForm] = useState(() => initialClass
    ? {
        title: initialClass.title,
        courseId: String(initialClass.courseId),
        teacher: initialClass.teacher,
        provider: 'bbb',
        assignedTeacherId: initialClass.assignedTeacherId || '',
        scheduledAt: localDateTimeValue(initialClass.scheduledAt),
        durationMinutes: String(initialClass.durationMinutes),
        description: initialClass.description || '',
        recordingEnabled: Boolean(initialClass.recordingEnabled),
        meetingUrl: initialClass.meetingUrl || '',
        attendanceUrl: initialClass.attendanceUrl || '',
        timeConfirmed: true,
      }
    : EMPTY_FORM);
  const selectedCourse = courses.find((course) => String(course.id) === form.courseId);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [pickerDate, setPickerDate] = useState(() => dateFromLocalDateTime(form.scheduledAt));
  const [pickerMonth, setPickerMonth] = useState(() => {
    const date = dateFromLocalDateTime(form.scheduledAt);
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });
  const [pickerHour, setPickerHour] = useState(() => {
    const hour = dateFromLocalDateTime(form.scheduledAt).getHours();
    return String(hour % 12 || 12).padStart(2, '0');
  });
  const [pickerMinute, setPickerMinute] = useState(() => String(dateFromLocalDateTime(form.scheduledAt).getMinutes()).padStart(2, '0'));
  const [pickerPeriod, setPickerPeriod] = useState(() => dateFromLocalDateTime(form.scheduledAt).getHours() >= 12 ? 'PM' : 'AM');
  const datesInPickerMonth = useMemo(() => calendarDays(pickerMonth), [pickerMonth]);

  const openDatePicker = () => {
    const selected = dateFromLocalDateTime(form.scheduledAt);
    setPickerDate(selected);
    setPickerMonth(new Date(selected.getFullYear(), selected.getMonth(), 1));
    setPickerHour(String(selected.getHours() % 12 || 12).padStart(2, '0'));
    setPickerMinute(String(selected.getMinutes()).padStart(2, '0'));
    setPickerPeriod(selected.getHours() >= 12 ? 'PM' : 'AM');
    setForm((current) => ({ ...current, timeConfirmed: false }));
    setDatePickerOpen(true);
  };

  const confirmDateTime = () => {
    const hour12 = Number(pickerHour) % 12;
    const hour24 = pickerPeriod === 'PM' ? hour12 + 12 : hour12;
    const selected = new Date(
      pickerDate.getFullYear(),
      pickerDate.getMonth(),
      pickerDate.getDate(),
      hour24,
      Number(pickerMinute),
    );
    setForm((current) => ({
      ...current,
      scheduledAt: localDateTimeString(selected),
      timeConfirmed: true,
    }));
    setDatePickerOpen(false);
  };

  const updateField = (event) => {
    const { name, value, checked, type } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
      ...(name === 'courseId' ? { teacher: '' } : {}),
      ...(name === 'scheduledAt' ? { timeConfirmed: false } : {}),
    }));
  };

  const submit = (event) => {
    event.preventDefault();
    if (!form.timeConfirmed) return;
    const values = { ...form };
    delete values.timeConfirmed;
    onSave({
      ...values,
      courseId: Number(form.courseId),
      durationMinutes: Number(form.durationMinutes),
      scheduledAt: new Date(form.scheduledAt).toISOString(),
    });
  };

  return (
    <div className="live-class-overlay fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section aria-labelledby="live-class-editor-title" aria-modal="true" className="live-class-dialog max-h-[94vh] w-full max-w-xl overflow-y-auto rounded-t-lg border border-slate-200 bg-white shadow-xl sm:rounded-lg" role="dialog">
        <header className="sticky top-0 z-10 flex items-start justify-between border-b border-slate-200 bg-white px-5 py-4 sm:px-7">
          <div>
            <p className="m-0 text-xs font-semibold text-violet-700">{initialClass ? 'Update schedule' : 'Live class management'}</p>
            <h2 className="m-0 mt-1 font-[Manrope,sans-serif] text-xl font-bold tracking-tight text-slate-900" id="live-class-editor-title">
              {initialClass ? 'Edit live class' : 'Schedule a live class'}
            </h2>
          </div>
          <button aria-label="Close dialog" className="rounded-md p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800" onClick={onClose} type="button"><X size={18} /></button>
        </header>

        <form className="space-y-5 px-5 py-5 sm:px-7 sm:py-6" onSubmit={submit}>
          <div className="grid gap-x-4 gap-y-8 sm:grid-cols-2">
            <label className={`${labelClass} sm:col-span-2`}>
              Class title
              <input autoFocus className={fieldClass} maxLength={140} name="title" onChange={updateField} placeholder="e.g. Portfolio review workshop" required value={form.title} />
            </label>
            <label className={labelClass}>
              Course
              <span className="relative block">
                <select className={`${fieldClass} appearance-none pr-10`} name="courseId" onChange={updateField} required value={form.courseId}>
                  <option value="">Choose a course</option>
                  {courses.map((course) => <option key={course.id} value={course.id}>{formatCourseTitle(course.title, course)}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              </span>
            </label>
            <label className={labelClass}>
              Teacher (optional)
              <span className="relative block">
                <select className={`${fieldClass} appearance-none pr-10`} name="teacher" onChange={updateField} value={form.teacher}>
                  <option value="">No teacher assigned</option>
                  {teachers.map((teacher) => <option key={`${teacher.id || teacher.name}-${teacher.email}`} value={teacher.name}>{teacher.name}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              </span>
              <span className="mt-1 block text-[11px] font-normal text-slate-400">You can schedule a class without assigning a teacher.</span>
            </label>
            <label className={labelClass}>
              Meeting provider
              <span className="relative block">
                <input className={`${fieldClass} bg-slate-50`} readOnly value="BiggerBlueButton" />
              </span>
            </label>
            {form.provider === 'bbb' && (
              <label className={labelClass}>
                Assigned BiggerBlueButton teacher
                <span className="relative block">
                  <select
                    className={`${fieldClass} appearance-none pr-10`}
                    name="assignedTeacherId"
                    onChange={(event) => {
                      const teacher = teachers.find((item) => item.id === event.target.value);
                      setForm((current) => ({
                        ...current,
                        assignedTeacherId: event.target.value,
                        teacher: teacher?.name || teacher?.email || '',
                      }));
                    }}
                    required
                    value={form.assignedTeacherId}
                  >
                    <option value="">Choose a teacher account</option>
                    {accountTeachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name || teacher.email}</option>)}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                </span>
              </label>
            )}
            <div className={labelClass}>
              <span>Date and start time</span>
              <span className="relative mt-1.5 block">
                <button
                  aria-expanded={datePickerOpen}
                  aria-haspopup="dialog"
                  className={`${fieldClass} !mt-0 flex items-center justify-between gap-2 text-left`}
                  onClick={openDatePicker}
                  type="button"
                >
                  <span className={form.scheduledAt ? 'truncate text-slate-800' : 'text-slate-400'}>
                    {form.scheduledAt ? formatSelectedDateTime(form.scheduledAt) : 'Select date and time'}
                  </span>
                  <CalendarDays className="shrink-0 text-slate-400" size={16} />
                </button>
                {datePickerOpen && (
                  <div
                    aria-label="Choose class date and time"
                    className="absolute bottom-full left-0 z-[90] mb-1 w-[min(360px,calc(100vw-2rem))] border border-slate-200 bg-white shadow-xl"
                    onMouseDown={(event) => event.stopPropagation()}
                    role="dialog"
                  >
                    <div className="grid grid-cols-[minmax(0,1fr)_112px]">
                      <div className="p-3">
                        <div className="mb-2 flex items-center justify-between">
                          <button
                            aria-label="Previous month"
                            className="grid size-7 place-items-center text-slate-500 hover:bg-slate-100"
                            onClick={() => setPickerMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))}
                            type="button"
                          ><ChevronLeft size={16} /></button>
                          <strong className="text-xs font-semibold text-slate-800">
                            {new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(pickerMonth)}
                          </strong>
                          <button
                            aria-label="Next month"
                            className="grid size-7 place-items-center text-slate-500 hover:bg-slate-100"
                            onClick={() => setPickerMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))}
                            type="button"
                          ><ChevronRight size={16} /></button>
                        </div>
                        <div className="grid grid-cols-7 text-center text-[10px] font-medium text-slate-400">
                          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => <span className="py-1" key={day}>{day}</span>)}
                          {datesInPickerMonth.map((day) => (
                            <button
                              aria-pressed={sameDay(day, pickerDate)}
                              className={`mx-auto grid size-8 place-items-center text-xs transition ${sameDay(day, pickerDate) ? 'bg-violet-600 font-semibold text-white' : day.getMonth() === pickerMonth.getMonth() ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-300 hover:bg-slate-50'}`}
                              key={day.toISOString()}
                              onClick={() => setPickerDate(day)}
                              type="button"
                            >
                              {day.getDate()}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="border-l border-slate-200 p-2.5">
                        <p className="m-0 mb-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Time</p>
                        <div className="grid gap-2">
                          <label className="grid gap-1 text-[10px] text-slate-500">
                            Hour
                            <select className="w-full border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 outline-none focus:border-violet-500" onChange={(event) => setPickerHour(event.target.value)} value={pickerHour}>
                              {Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, '0')).map((hour) => <option key={hour} value={hour}>{hour}</option>)}
                            </select>
                          </label>
                          <label className="grid gap-1 text-[10px] text-slate-500">
                            Minute
                            <select className="w-full border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 outline-none focus:border-violet-500" onChange={(event) => setPickerMinute(event.target.value)} value={pickerMinute}>
                              {Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, '0')).map((minute) => <option key={minute} value={minute}>{minute}</option>)}
                            </select>
                          </label>
                          <select aria-label="AM or PM" className="w-full border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 outline-none focus:border-violet-500" onChange={(event) => setPickerPeriod(event.target.value)} value={pickerPeriod}>
                            <option value="AM">AM</option>
                            <option value="PM">PM</option>
                          </select>
                        </div>
                      </div>
                    </div>
                    <div className="flex justify-end border-t border-slate-200 p-2">
                      <button className="border border-violet-600 bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700" onClick={confirmDateTime} type="button">OK</button>
                    </div>
                  </div>
                )}
              </span>
            </div>
            <label className={labelClass}>
              Duration
              <input className={fieldClass} inputMode="numeric" maxLength={3} name="durationMinutes" onChange={updateField} pattern="[0-9]{1,3}" placeholder="Minutes" required type="text" value={form.durationMinutes} />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              Live meeting link
              <input className={fieldClass} name="meetingUrl" onChange={updateField} placeholder="https://meet.google.com/..." type="url" value={form.meetingUrl} />
            </label>
            <label className={labelClass}>
              Attendance link
              <input className={fieldClass} name="attendanceUrl" onChange={updateField} placeholder="https://..." type="url" value={form.attendanceUrl} />
            </label>
          </div>

          <label className="flex cursor-pointer items-start gap-3 border border-slate-200 bg-slate-50 p-4 transition hover:border-slate-300">
            <input checked={form.recordingEnabled} className="mt-0.5 size-4 accent-[#7a1f2b]" name="recordingEnabled" onChange={updateField} type="checkbox" />
            <span>
              <strong className="block text-sm font-semibold text-slate-800">Enable recording</strong>
              <span className="mt-0.5 block text-xs leading-5 text-slate-500">Save this preference for the future video integration. Recording is not active in this phase.</span>
            </span>
          </label>

          {error && <p className="m-0 border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700" role="alert">{error}</p>}

          <footer className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button className={secondaryButtonClass} disabled={saving} onClick={onClose} type="button">Cancel</button>
            <button className={primaryButtonClass} disabled={saving || !courses.length || !form.timeConfirmed} type="submit">
              {saving ? <LoaderCircle className="animate-spin" size={16} /> : <Check size={16} />}
              {saving ? 'Saving class…' : initialClass ? 'Save changes' : 'Schedule class'}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function LiveClassRow({ liveClass, onEdit, onCancel, onDelete }) {
  return (
    <tr className="group border-b border-slate-100 last:border-0 hover:bg-slate-50/70">
      <td className="min-w-[220px] px-4 py-3.5">
        <div className="min-w-0">
          <strong className="block truncate text-sm font-semibold text-slate-800">{liveClass.title}</strong>
          <span className="mt-1 block max-w-[260px] truncate text-xs text-slate-500"><CourseTitle title={liveClass.courseTitle} course={liveClass} /></span>
        </div>
      </td>
      <td className="whitespace-nowrap px-4 py-3.5">
        <span className="block text-sm text-slate-700">{formatClassDate(liveClass.scheduledAt)}</span>
        <span className="mt-1 block text-xs text-slate-500">{formatClassTime(liveClass.scheduledAt)}</span>
      </td>
      <td className="whitespace-nowrap px-4 py-3.5 text-sm text-slate-700">{liveClass.teacher}</td>
      <td className="whitespace-nowrap px-4 py-3.5 text-sm text-slate-600">{liveClass.durationMinutes} min</td>
      <td className="px-4 py-3.5"><ClassStatus status={liveClass.currentStatus} /></td>
      <td className="whitespace-nowrap px-4 py-3.5 text-sm text-slate-600">{liveClass.recordingEnabled ? 'Enabled' : 'Off'}</td>
      <td className="whitespace-nowrap px-4 py-3.5 text-right">
        <div className="inline-flex items-center gap-2">
          {!['completed', 'cancelled'].includes(liveClass.currentStatus) && (
            <>
              <button aria-label={`Edit ${liveClass.title}`} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-violet-700" onClick={() => onEdit(liveClass)} title="Edit class" type="button"><Pencil size={13} />Edit</button>
              <button aria-label={`Cancel ${liveClass.title}`} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-rose-700" onClick={() => onCancel(liveClass)} title="Cancel class" type="button"><X size={14} />Cancel</button>
            </>
          )}
          <button aria-label={`Delete ${liveClass.title}`} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-rose-700" onClick={() => onDelete(liveClass)} title="Delete class permanently" type="button"><Trash2 size={13} />Delete</button>
        </div>
      </td>
    </tr>
  );
}

function LiveClassCard({ liveClass, onEdit, onCancel, onDelete }) {
  return (
    <article className="border-b border-slate-200 px-4 py-4 last:border-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="m-0 truncate text-sm font-semibold text-slate-800">{liveClass.title}</h3>
          <p className="m-0 mt-1 truncate text-xs text-slate-500"><CourseTitle title={liveClass.courseTitle} course={liveClass} /></p>
        </div>
        <ClassStatus status={liveClass.currentStatus} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <span className="text-slate-600">{formatClassDate(liveClass.scheduledAt)}</span>
        <span className="text-slate-600">{formatClassTime(liveClass.scheduledAt)} · {liveClass.durationMinutes} min</span>
        <span className="truncate text-slate-600">{liveClass.teacher}</span>
        <span className="text-slate-500">Recording: {liveClass.recordingEnabled ? 'On' : 'Off'}</span>
      </div>
      {!['completed', 'cancelled'].includes(liveClass.currentStatus) && (
        <div className="mt-3 flex gap-4">
          <button className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-violet-700" onClick={() => onEdit(liveClass)} type="button"><Pencil size={13} />Edit</button>
          <button className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-rose-700" onClick={() => onCancel(liveClass)} type="button"><X size={14} />Cancel</button>
        </div>
      )}
      <button className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-rose-700" onClick={() => onDelete(liveClass)} type="button"><Trash2 size={13} />Delete</button>
    </article>
  );
}

export default function AdminLiveClassManagement() {
  const [classes, setClasses] = useState([]);
  const [courses, setCourses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [accountTeachers, setAccountTeachers] = useState([]);
  const [incompleteCount, setIncompleteCount] = useState(0);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editorError, setEditorError] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [saving, setSaving] = useState(false);
  const [now, setNow] = useState(Date.now());

  const loadData = async ({ refresh = false } = {}) => {
    if (!refresh) setLoading(true);
    setError('');
    try {
      const [options, result] = await Promise.all([
        apiRequest('/api/live-classes/admin/options'),
        apiRequest('/api/live-classes/admin'),
      ]);
      setCourses(options.courses);
      setTeachers(options.teachers || []);
      setAccountTeachers(options.accountTeachers || []);
      setClasses(result.liveClasses);
      setIncompleteCount(result.incompleteCount || 0);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const classesWithCurrentStatus = useMemo(
    () => classes.map((item) => ({ ...item, currentStatus: getCurrentStatus(item, now) })),
    [classes, now],
  );

  const visibleClasses = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return classesWithCurrentStatus.filter((item) => (filter === 'all' || item.currentStatus === filter)
      && (!query || `${item.title} ${item.courseTitle} ${item.teacher}`.toLocaleLowerCase().includes(query)));
  }, [classesWithCurrentStatus, filter, search]);

  const counts = useMemo(() => classesWithCurrentStatus.reduce((result, item) => {
    result.total += 1;
    result[item.currentStatus] = (result[item.currentStatus] || 0) + 1;
    return result;
  }, { total: 0, upcoming: 0, live: 0, completed: 0, cancelled: 0 }), [classesWithCurrentStatus]);

  const closeEditor = () => {
    if (saving) return;
    setEditorOpen(false);
    setEditingClass(null);
    setEditorError('');
  };

  const openNewClass = () => {
    setEditingClass(null);
    setEditorError('');
    setEditorOpen(true);
  };

  const openEditClass = (liveClass) => {
    setEditingClass(liveClass);
    setEditorError('');
    setEditorOpen(true);
  };

  const saveClass = async (payload) => {
    setSaving(true);
    setEditorError('');
    try {
      const isEditing = Boolean(editingClass);
      const path = isEditing
        ? `/api/live-classes/admin/${editingClass.id}`
        : '/api/live-classes/admin';
      await apiRequest(path, {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      setEditorOpen(false);
      setEditingClass(null);
      await loadData({ refresh: true });
    } catch (requestError) {
      setEditorError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const cancelClass = async (liveClass) => {
    if (!window.confirm(`Cancel "${liveClass.title}"? This will keep it in your records but remove it from upcoming classes.`)) return;
    setError('');
    try {
      await apiRequest(`/api/live-classes/admin/${liveClass.id}/cancel`, { method: 'POST' });
      await loadData({ refresh: true });
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const deleteClass = async (liveClass) => {
    if (!window.confirm(`Permanently delete "${liveClass.title}"? This action cannot be undone.`)) return;
    setError('');
    try {
      await apiRequest(`/api/live-classes/admin/${liveClass.id}`, { method: 'DELETE' });
      await loadData({ refresh: true });
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="m-0 font-[Manrope,sans-serif] text-2xl font-bold tracking-tight text-slate-900">Live classes</h1>
          <p className="m-0 mt-1.5 text-sm text-slate-500">Create and manage scheduled course sessions.</p>
        </div>
        <button className={primaryButtonClass} disabled={!courses.length} onClick={openNewClass} type="button">
          <Plus size={16} /> Schedule a class
        </button>
      </header>

      {error && <div className="flex items-start justify-between gap-3 border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert"><span>{error}</span><button aria-label="Dismiss error" className="p-0.5" onClick={() => setError('')} type="button"><X size={16} /></button></div>}
      {incompleteCount > 0 && (
        <div className="border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">
          {incompleteCount} older live-class {incompleteCount === 1 ? 'record is' : 'records are'} missing schedule details and cannot be displayed. Existing records have been left unchanged.
        </div>
      )}

      <section aria-label="Live class summary" className="grid grid-cols-2 border border-slate-200 py-1.5 sm:grid-cols-4">
        {[
          { label: 'All sessions', value: counts.total },
          { label: 'Upcoming', value: counts.upcoming },
          { label: 'Live now', value: counts.live },
          { label: 'Completed', value: counts.completed },
        ].map(({ label, value }, index) => (
          <article className={`flex items-baseline gap-2 px-2 py-1 sm:px-4 ${index > 0 ? 'sm:border-l sm:border-slate-200' : ''}`} key={label}>
            <strong className="text-xl font-bold tabular-nums text-slate-900">{loading ? '—' : value}</strong>
            <span className="text-xs text-slate-500">{label}</span>
          </article>
        ))}
      </section>

      <div className="mb-3 flex justify-end">
        <label className="relative block w-full sm:w-64">
          <Search aria-hidden="true" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
          <input aria-label="Search live classes" className={`${fieldClass} !mt-0 !py-2 !pl-8`} onChange={(event) => setSearch(event.target.value)} placeholder="Search classes" value={search} />
        </label>
      </div>

      <section className="border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3">
          <nav aria-label="Filter classes by status" className="flex flex-wrap gap-x-4" role="tablist">
            {STATUS_FILTERS.map(([value, label]) => (
              <button aria-selected={filter === value} className={`-mb-px shrink-0 border-0 border-b-2 bg-transparent px-0.5 py-2 text-xs font-semibold transition-colors ${filter === value ? 'border-violet-600 text-violet-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`} key={value} onClick={() => setFilter(value)} role="tab" type="button">
                {label}{value !== 'all' && counts[value] > 0 && <span className="ml-1 text-slate-400">{counts[value]}</span>}
              </button>
            ))}
          </nav>
        </div>

        {loading ? (
          <div className="flex min-h-44 items-center justify-center gap-2 p-8 text-sm text-slate-500" role="status"><LoaderCircle className="animate-spin" size={16} />Loading classes…</div>
        ) : visibleClasses.length ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[920px] text-left">
                <thead className="text-[11px] font-semibold text-slate-500">
                  <tr className="border-b border-slate-200"><th className="px-4 py-3">Class / course</th><th className="px-4 py-3">Date and time</th><th className="px-4 py-3">Teacher</th><th className="px-4 py-3">Duration</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Recording</th><th className="px-4 py-3 text-right">Actions</th></tr>
                </thead>
                <tbody>{visibleClasses.map((item) => <LiveClassRow key={item.id} liveClass={item} onCancel={cancelClass} onDelete={deleteClass} onEdit={openEditClass} />)}</tbody>
              </table>
            </div>
            <div className="md:hidden">{visibleClasses.map((item) => <LiveClassCard key={item.id} liveClass={item} onCancel={cancelClass} onDelete={deleteClass} onEdit={openEditClass} />)}</div>
          </>
        ) : (
          <div className="px-4 py-10 text-center sm:py-12">
            <h3 className="m-0 text-sm font-semibold text-slate-800">{classes.length ? 'No classes match this view' : 'No classes scheduled yet'}</h3>
            <p className="m-0 mt-1 text-sm text-slate-500">{classes.length ? 'Change the status filter or search for another class.' : 'Once you schedule a class, it will appear here.'}</p>
            {!courses.length && <p className="m-0 mt-3 text-xs text-amber-700">Add a course before scheduling a class.</p>}
          </div>
        )}
        {!loading && <footer className="border-t border-slate-200 px-4 py-2.5 text-xs text-slate-500">{visibleClasses.length} {visibleClasses.length === 1 ? 'class' : 'classes'}</footer>}
      </section>

      {editorOpen && <ClassEditor courses={courses} teachers={teachers} accountTeachers={accountTeachers} error={editorError} initialClass={editingClass} onClose={closeEditor} onSave={saveClass} saving={saving} />}
    </div>
  );
}
