import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock3, LoaderCircle,
  Radio, UserRound, Video, X,
} from 'lucide-react';
import Navbar from '../../landing/components/Navbar.jsx';
import Footer from '../../landing/components/Footer.jsx';
import { getJson, postJson } from '../../../services/api.js';
import CourseTitle from '../../landing/components/CourseTitle.jsx';

function sameDay(first, second) {
  return first.getFullYear() === second.getFullYear()
    && first.getMonth() === second.getMonth()
    && first.getDate() === second.getDate();
}

function formatTime(value) {
  return new Date(value).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatDate(value) {
  return new Date(value).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function getCurrentClassStatus(item, now) {
  if (item.status === 'cancelled') return 'cancelled';
  if (item.status === 'completed') return 'completed';
  const start = new Date(item.scheduledAt).getTime();
  const end = start + Number(item.durationMinutes) * 60_000;
  const current = now.getTime();
  if (current < start) return 'upcoming';
  if (current < end) return 'live';
  return 'completed';
}

function SummaryCard({ icon: Icon, title, count, active, onClick, accent = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex min-h-[58px] items-center gap-3 rounded-lg border px-4 text-left transition ${
        active ? 'border-[#7A1F2B]/25 bg-[#fff8f9] shadow-sm' : 'border-[#eeeaf0] bg-white hover:border-[#ddd5dc]'
      }`}
    >
      <span className={`grid size-9 shrink-0 place-items-center rounded-full ${accent ? 'bg-[#fff0df] text-[#b96a16]' : 'bg-[#f3eef8] text-[#6048b7]'}`}>
        <Icon size={17} />
      </span>
      <span className="min-w-0">
        <strong className="block text-sm text-[#24212a]">{title}</strong>
        <span className="mt-0.5 block text-xs font-semibold text-[#77717c]">{count} {count === 1 ? 'class' : 'classes'}</span>
      </span>
    </button>
  );
}

function Calendar({ classes, month, setMonth }) {
  const monthStart = new Date(month.getFullYear(), month.getMonth(), 1);
  const gridStart = new Date(monthStart);
  gridStart.setDate(1 - monthStart.getDay());
  const days = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    return date;
  });
  const today = new Date();
  const datesWithClasses = new Set(classes.map((item) => {
    const date = new Date(item.scheduledAt);
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  }));

  return (
    <section className="rounded-lg border border-[#eeeaf0] bg-white p-3">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="m-0 text-sm font-bold text-[#24212a]">
          {month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
        </h3>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="grid size-7 place-items-center rounded-md text-[#7A1F2B] hover:bg-[#f7eff1]">
            <ChevronLeft size={16} />
          </button>
          <button type="button" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="grid size-7 place-items-center rounded-md text-[#7A1F2B] hover:bg-[#f7eff1]">
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center text-[9px] font-bold uppercase text-[#aaa1a7]">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <span key={day} className="py-1">{day}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-y-1 text-center">
        {days.map((date) => {
          const inMonth = date.getMonth() === month.getMonth();
          const isToday = sameDay(date, today);
          const hasClass = datesWithClasses.has(`${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`);
          return (
            <span key={date.toISOString()} className="relative grid h-7 place-items-center text-[11px]">
              <span className={`grid size-6 place-items-center rounded-full ${isToday ? 'bg-[#7A1F2B] font-bold text-white' : inMonth ? 'text-[#49434b]' : 'text-[#c9c3c7]'}`}>
                {date.getDate()}
              </span>
              {hasClass && <span className="absolute bottom-0 size-1 rounded-full bg-[#6048b7]" />}
            </span>
          );
        })}
      </div>
    </section>
  );
}

function ClassCard({ item, onDetails }) {
  const start = new Date(item.scheduledAt);
  const live = item.currentStatus === 'live';
  const completed = item.currentStatus === 'completed';
  const cancelled = item.currentStatus === 'cancelled';

  return (
    <article className="group grid overflow-hidden rounded-lg border border-[#ece8eb] bg-white transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(27,39,58,0.08)] sm:grid-cols-[clamp(300px,44%,520px)_minmax(0,1fr)]">
      <div className="relative aspect-video w-full overflow-hidden bg-[#f4f2f5] sm:aspect-auto sm:h-full">
        {item.courseImage
          ? (
            <>
              <img className="absolute inset-0 h-full w-full object-cover object-center transition duration-300 group-hover:scale-[1.02]" src={item.courseImage} alt={item.courseTitle || 'Course'} loading="lazy" />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/20 via-transparent to-transparent" />
            </>
          )
          : (
            <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-[#f7eff1] to-[#eeeaf7]">
              <span className="grid size-16 place-items-center rounded-full border border-white/80 bg-white/80 text-[#7A1F2B] shadow-sm">
                <BookOpen size={28} />
              </span>
            </div>
          )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="m-0 text-[13px] font-bold uppercase tracking-[.08em] text-[#7A1F2B]"><CourseTitle title={item.courseTitle || 'Course'} course={item} /></p>
        <div className="mt-1.5 flex items-start justify-between gap-2">
          <h2 className="m-0 line-clamp-2 font-[Manrope] text-[18px] font-bold leading-[1.3] text-[#112e49]">{item.title}</h2>
          {live && (
            <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1.5 text-[12px] font-bold text-emerald-700">
              <Radio size={13} className="animate-pulse" /> Live now
            </div>
          )}
        </div>
        <div className="mt-3 space-y-2 border-t border-[#edf0f4] pt-3 text-[15px] font-semibold text-[#687789]">
          {item.teacher && <p className="m-0 flex items-center gap-2"><UserRound size={15} /> Teacher: {item.teacher}</p>}
          <p className="m-0 flex items-center gap-2"><CalendarDays size={15} /> {formatDate(start)}</p>
          <p className="m-0 flex items-center gap-2"><Clock3 size={15} /> {formatTime(start)} · {item.durationMinutes} min</p>
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <span className={`text-[15px] font-bold ${completed ? 'text-slate-500' : cancelled ? 'text-rose-600' : live ? 'text-emerald-700' : 'text-[#7A1F2B]'}`}>
            {live ? 'In progress' : completed ? 'Completed' : cancelled ? 'Cancelled' : 'Upcoming'}
          </span>
        {live ? (
          <button type="button" onClick={() => onDetails(item)} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#7A1F2B] px-4 text-[14px] font-bold text-white hover:bg-[#641a25]">
            <Video size={17} /> Join class
          </button>
        ) : (
          <button type="button" onClick={() => onDetails(item)} className="inline-flex min-h-10 items-center rounded-lg border border-[#7A1F2B] px-4 text-[14px] font-bold text-[#7A1F2B] hover:bg-[#fff7f8]">
            Details
          </button>
        )}
        </div>
      </div>
    </article>
  );
}

function EmptyState({ text }) {
  return (
    <p className="m-0 py-8 text-center text-sm font-medium text-slate-500">{text}</p>
  );
}

export default function LiveClassesPage() {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('scs_session_token')));
  const [signedIn, setSignedIn] = useState(Boolean(localStorage.getItem('scs_session_token')));
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [activeFilter, setActiveFilter] = useState('live');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const date = new Date();
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });
  const [clock, setClock] = useState(() => new Date());
  const [joinUrl, setJoinUrl] = useState('');
  const [joining, setJoining] = useState(false);
  const [classEnded, setClassEnded] = useState(false);

  const joinClass = async (liveClass) => {
    setJoining(true);
    setError('');
    setClassEnded(false);
    try {
      const result = await postJson(`/api/live-classes/${liveClass.id}/join`);
      if (!result.joinUrl) throw new Error('The classroom join link was not available.');
      setJoinUrl(result.joinUrl);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setJoining(false);
    }
  };

  const closeDetails = () => {
    setSelected(null);
    setJoinUrl('');
    setClassEnded(false);
  };

  const loadClasses = useCallback(async () => {
    if (!localStorage.getItem('scs_session_token')) {
      setSignedIn(false);
      setClasses([]);
      setLoading(false);
      return;
    }
    setSignedIn(true);
    setLoading(true);
    setError('');
    try {
      const result = await getJson('/api/live-classes/learner');
      if (!Array.isArray(result.liveClasses)) throw new Error('Live classes could not be loaded due to an invalid server response.');
      setClasses(result.liveClasses);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClasses();
    const updateAuth = () => loadClasses();
    window.addEventListener('scs-auth-state', updateAuth);
    return () => window.removeEventListener('scs-auth-state', updateAuth);
  }, [loadClasses]);

  useEffect(() => {
    if (!localStorage.getItem('scs_session_token')) {
      window.dispatchEvent(new CustomEvent('scs-auth', { detail: 'signup' }));
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!selected || !joinUrl) return undefined;
    let active = true;
    const pollStatus = async () => {
      try {
        const result = await getJson(`/api/live-classes/${selected.id}/status`);
        if (active && result.state === 'ended') {
          setJoinUrl('');
          setClassEnded(true);
          setClasses((current) => current.map((entry) => entry.id === selected.id
            ? { ...entry, status: 'completed', currentStatus: 'completed' }
            : entry));
          setSelected((current) => current ? { ...current, status: 'completed', currentStatus: 'completed' } : current);
        }
      } catch {
        // Keep the classroom open; a transient status failure is not an end event.
      }
    };
    pollStatus();
    const timer = window.setInterval(pollStatus, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [selected, joinUrl]);

  const now = clock;
  const classesWithStatus = useMemo(() => classes.map((item) => ({
    ...item,
    currentStatus: getCurrentClassStatus(item, now),
  })), [classes, now]);
  const todayClasses = useMemo(() => classesWithStatus
    .filter((item) => sameDay(new Date(item.scheduledAt), now))
    .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)), [classesWithStatus, now]);
  const upcomingClasses = useMemo(() => classesWithStatus
    .filter((item) => item.currentStatus === 'upcoming')
    .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)), [classesWithStatus]);
  const completedClasses = useMemo(() => classesWithStatus
    .filter((item) => ['completed', 'cancelled'].includes(item.currentStatus))
    .sort((a, b) => new Date(b.scheduledAt) - new Date(a.scheduledAt)), [classesWithStatus]);
  const liveClasses = useMemo(() => classesWithStatus
    .filter((item) => item.currentStatus === 'live')
    .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)), [classesWithStatus]);
  const visibleClasses = activeFilter === 'live'
    ? liveClasses
    : activeFilter === 'upcoming'
      ? upcomingClasses
      : completedClasses;

  const filters = [
    { id: 'live', label: 'Live Now', count: liveClasses.length },
    { id: 'upcoming', label: 'Upcoming', count: upcomingClasses.length },
    { id: 'completed', label: 'Completed', count: completedClasses.length },
  ];

  const requestSignIn = () => window.dispatchEvent(new CustomEvent('scs-auth', { detail: 'login' }));
  const requestSignUp = () => window.dispatchEvent(new CustomEvent('scs-auth', { detail: 'signup' }));

  return (
    <div className="min-h-screen bg-[#fafafa] font-['DM_Sans',_sans-serif] text-slate-900">
      <Navbar />
      <main className="customer-page-main max-w-[1180px]">
        <header>
          <p className="m-0 text-sm font-bold uppercase tracking-[.16em] text-[#7A1F2B]">Live learning</p>
          <h1 className="customer-page-title mt-2">Live Classes</h1>
          <p className="mt-1.5 mb-0 text-xs text-[#77717c]">Attend scheduled live sessions, interact with experts, and learn in real time.</p>
        </header>

        {error && <p className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}

        {loading ? (
          <p className="mt-8 flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-12 text-sm text-slate-600" role="status">
            <LoaderCircle className="animate-spin" size={18} /> Loading live classes…
          </p>
        ) : !signedIn ? (
          <section className="mt-8 rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
            <Video className="mx-auto text-[#7A1F2B]" size={34} />
            <h2 className="mt-4 font-[Manrope] text-xl font-bold">Sign in to view live classes</h2>
            <p className="mt-2 text-sm text-slate-600">Live class schedules are available for enrolled courses.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button type="button" className="rounded-lg bg-[#7A1F2B] px-5 py-2.5 text-sm font-bold text-white" onClick={requestSignIn}>Sign in</button>
              <button type="button" className="rounded-lg border border-[#7A1F2B] px-5 py-2.5 text-sm font-bold text-[#7A1F2B]" onClick={requestSignUp}>Sign up</button>
            </div>
          </section>
        ) : (
          <div className="mt-7">
            <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Live class filters">
              {filters.map((filter) => {
                const active = activeFilter === filter.id;
                const isLive = filter.id === 'live';
                const isCompleted = filter.id === 'completed';
                return (
                  <button
                    key={filter.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveFilter(filter.id)}
                    className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                      active
                        ? 'border-[#7A1F2B] bg-[#7A1F2B] text-white shadow-[0_5px_12px_rgba(122,31,43,.16)]'
                        : 'border-[#eadfe4] bg-white text-[#4d4652] hover:border-[#cbb8bf]'
                    }`}
                  >
                    {isLive ? (
                      <span className={`size-2 rounded-full ${active ? 'bg-white' : 'bg-emerald-500'}`} />
                    ) : isCompleted ? (
                      <CheckCircle2 size={17} />
                    ) : filter.id === 'upcoming' ? (
                      <Clock3 size={17} />
                    ) : (
                      <CalendarDays size={17} />
                    )}
                    {filter.label}
                    {filter.id === 'upcoming' && (
                      <span className={active ? 'text-white' : 'text-[#77717c]'}>({filter.count})</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
              <section>
                {visibleClasses.length ? (
                  <div className="grid gap-3">
                    {visibleClasses.map((item) => <ClassCard key={item.id} item={item} onDetails={setSelected} />)}
                  </div>
                ) : (
                  <EmptyState text={
                    activeFilter === 'live'
                      ? 'No live classes are currently in progress'
                      : activeFilter === 'upcoming'
                        ? 'No upcoming live classes have been scheduled'
                        : activeFilter === 'completed'
                          ? 'No completed classes are available'
                          : 'No live classes have been scheduled'
                  } />
                )}
              </section>

              <aside className="space-y-4">
                <Calendar classes={classes} month={calendarMonth} setMonth={setCalendarMonth} />
                <section className="rounded-lg border border-[#eeeaf0] bg-white p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="m-0 text-sm font-bold text-[#302b33]">Upcoming Schedule</h3>
                    <button type="button" onClick={() => setActiveFilter('upcoming')} className="text-[11px] font-bold text-[#7A1F2B]">View all →</button>
                  </div>
                  {upcomingClasses.length ? (
                    <div className="divide-y divide-[#f0edf1]">
                      {upcomingClasses.slice(0, 4).map((item) => {
                        const date = new Date(item.scheduledAt);
                        return (
                          <button type="button" key={item.id} onClick={() => setSelected(item)} className="grid w-full grid-cols-[48px_minmax(0,1fr)] gap-2 py-2 text-left">
                            <span className="rounded-md bg-[#f3eef8] px-1 py-1 text-center">
                              <span className="block text-[9px] font-bold uppercase text-[#6048b7]">{date.toLocaleDateString('en-IN', { month: 'short' })}</span>
                              <strong className="block text-sm text-[#302b33]">{date.getDate()}</strong>
                            </span>
                            <span className="min-w-0">
                              <strong className="block truncate text-[11px] text-[#302b33]">{item.title}</strong>
                              <span className="mt-1 block text-[9px] text-[#77717c]">{item.teacher} · {formatTime(item.scheduledAt)}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="m-0 py-4 text-center text-[11px] text-[#77717c]">No upcoming classes scheduled</p>
                  )}
                </section>
              </aside>
            </div>
          </div>
        )}
      </main>
      <Footer />

      {selected && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-labelledby="class-details-title" onMouseDown={(event) => { if (event.target === event.currentTarget) closeDetails(); }}>
          <section className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="m-0 text-xs font-bold uppercase tracking-[.12em] text-[#7A1F2B]"><CourseTitle title={selected.courseTitle} course={selected} /></p>
                <h2 id="class-details-title" className="mt-2 font-[Manrope] text-xl font-extrabold">{selected.title}</h2>
              </div>
              <button type="button" className="grid size-9 shrink-0 place-items-center rounded-full border border-slate-200 text-slate-600" onClick={closeDetails} aria-label="Close details"><X size={18} /></button>
            </div>
            <div className="mt-5 space-y-3 text-sm text-slate-600">
              <p className="m-0 flex items-center gap-2"><UserRound size={16} /> Teacher: <strong className="text-slate-900">{selected.teacher}</strong></p>
              <p className="m-0 flex items-center gap-2"><CalendarDays size={16} /> {formatDate(selected.scheduledAt)}</p>
              <p className="m-0 flex items-center gap-2"><Clock3 size={16} /> {formatTime(selected.scheduledAt)} · {selected.durationMinutes} minutes</p>
            </div>
            {selected.currentStatus === 'live' ? (
              classEnded ? (
                <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-center text-sm font-bold text-slate-700">
                  <CheckCircle2 className="mx-auto mb-2 block text-slate-500" size={22} />
                  Class ended
                </div>
              ) : joinUrl ? (
                <div className="mt-5 h-[65vh] overflow-hidden rounded-lg border border-slate-200 bg-slate-950">
                  <iframe
                    title={`${selected.title} live classroom`}
                    src={joinUrl}
                    className="h-full w-full border-0"
                    allow="fullscreen; autoplay; clipboard-write; screen-wake-lock"
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  disabled={joining}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#7A1F2B] px-4 py-3 text-sm font-bold text-white disabled:opacity-60"
                  onClick={() => joinClass(selected)}
                >
                  {joining ? <LoaderCircle className="animate-spin" size={17} /> : <Video size={17} />}
                  {joining ? 'Opening classroom...' : 'Join live classroom'}
                </button>
              )
            ) : (
              <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
                <BookOpen className="mr-2 inline" size={16} /> Please join at the scheduled start time.
              </div>
            )}
            <button type="button" className="mt-5 w-full rounded-lg bg-[#7A1F2B] px-4 py-2.5 text-sm font-bold text-white" onClick={closeDetails}>Close</button>
          </section>
        </div>
      )}
    </div>
  );
}