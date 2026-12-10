import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen, CalendarDays, CheckCircle2, Clock3, LoaderCircle,
  Radio, UserRound, Video, X,
} from 'lucide-react';
import Navbar from '../../landing/components/Navbar.jsx';
import Footer from '../../landing/components/Footer.jsx';
import { getJson } from '../../../services/api.js';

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

function ClassCard({ item, onDetails }) {
  const start = new Date(item.scheduledAt);
  const live = item.currentStatus === 'live';
  const completed = item.currentStatus === 'completed';
  const cancelled = item.currentStatus === 'cancelled';

  return (
    <article className={`group overflow-hidden rounded-xl border bg-white transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(27,39,58,0.08)] ${live ? 'border-[#7A1F2B] ring-2 ring-[#7A1F2B]/10' : 'border-[#e1e4eb]'}`}>
      <div className="relative aspect-video overflow-hidden bg-slate-100">
        {item.courseImage
          ? <img className="h-full w-full object-contain" src={item.courseImage} alt={item.courseTitle || 'Course'} loading="lazy" />
          : <div className="grid h-full place-items-center"><BookOpen size={36} className="text-slate-400" /></div>}
        {live && (
          <div className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-[#fff1f2] px-3 py-1 text-xs font-bold text-[#7A1F2B]">
            <Radio size={13} className="animate-pulse" /> Live now
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-3.5">
        <p className="m-0 text-[10px] font-bold uppercase tracking-[.12em] text-[#7A1F2B]">{item.courseTitle || 'Course'}</p>
        <h2 className="mt-2 line-clamp-2 font-[Manrope] text-[15px] font-bold leading-[1.3] text-[#112e49]">{item.title}</h2>
        <div className="mt-3 space-y-1.5 border-t border-[#edf0f4] pt-3 text-[11px] font-semibold text-[#687789]">
          <p className="m-0 flex items-center gap-1.5"><UserRound size={13} /> Teacher: {item.teacher}</p>
          <p className="m-0 flex items-center gap-1.5"><CalendarDays size={13} /> {formatDate(start)}</p>
          <p className="m-0 flex items-center gap-1.5"><Clock3 size={13} /> {formatTime(start)} · {item.durationMinutes} min</p>
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <span className={`text-xs font-bold ${completed ? 'text-slate-500' : cancelled ? 'text-rose-600' : live ? 'text-emerald-700' : 'text-[#7A1F2B]'}`}>
            {live ? 'In progress' : completed ? 'Completed' : cancelled ? 'Cancelled' : 'Upcoming'}
          </span>
        {live ? (
          <button type="button" onClick={() => onDetails(item)} className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-[#7A1F2B] px-3 text-xs font-bold text-white hover:bg-[#641a25]">
            <Video size={16} /> Join class
          </button>
        ) : (
          <button type="button" onClick={() => onDetails(item)} className="inline-flex min-h-9 items-center rounded-lg border border-[#7A1F2B] px-3 text-xs font-bold text-[#7A1F2B] hover:bg-[#fff7f8]">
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
    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center">
      <CalendarDays className="mx-auto text-slate-400" size={30} />
      <p className="mt-3 mb-0 text-sm font-medium text-slate-600">{text}</p>
    </div>
  );
}

export default function LiveClassesPage() {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('scs_session_token')));
  const [signedIn, setSignedIn] = useState(Boolean(localStorage.getItem('scs_session_token')));
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [activeFilter, setActiveFilter] = useState('today');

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

  const now = useMemo(() => new Date(), [classes]);
  const todayClasses = useMemo(() => classes
    .filter((item) => sameDay(new Date(item.scheduledAt), now))
    .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)), [classes]);
  const upcomingClasses = useMemo(() => classes
    .filter((item) => {
      const date = new Date(item.scheduledAt);
      return date > now && !sameDay(date, now) && item.currentStatus !== 'cancelled';
    })
    .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)), [classes]);
  const completedClasses = useMemo(() => classes
    .filter((item) => ['completed', 'cancelled'].includes(item.currentStatus))
    .sort((a, b) => new Date(b.scheduledAt) - new Date(a.scheduledAt)), [classes]);
  const allClasses = useMemo(() => [...classes]
    .sort((a, b) => new Date(b.scheduledAt) - new Date(a.scheduledAt)), [classes]);
  const visibleClasses = activeFilter === 'today'
    ? todayClasses
    : activeFilter === 'upcoming'
      ? upcomingClasses
      : activeFilter === 'completed'
        ? completedClasses
        : allClasses;

  const filters = [
    { id: 'today', label: 'Today', count: todayClasses.length },
    { id: 'upcoming', label: 'Upcoming', count: upcomingClasses.length },
    { id: 'completed', label: 'Completed', count: completedClasses.length },
    { id: 'all', label: 'All classes', count: allClasses.length },
  ];

  const requestSignIn = () => window.dispatchEvent(new CustomEvent('scs-auth', { detail: 'login' }));

  return (
    <div className="min-h-screen bg-[#fafafa] font-['DM_Sans',_sans-serif] text-slate-900">
      <Navbar />
      <main className="customer-page-main max-w-[1180px]">
        <header>
          <p className="m-0 text-sm font-bold uppercase tracking-[.16em] text-[#7A1F2B]">Live learning</p>
          <h1 className="customer-page-title mt-2">Live Classes</h1>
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
            <button type="button" className="mt-5 rounded-lg bg-[#7A1F2B] px-5 py-2.5 text-sm font-bold text-white" onClick={requestSignIn}>Sign in</button>
          </section>
        ) : (
          <div className="mt-8">
            <div className="mb-6 overflow-x-auto border-b border-slate-200" role="tablist" aria-label="Live class filters">
              <div className="flex min-w-max items-center gap-1">
                {filters.map((filter) => (
                  <button
                    key={filter.id}
                    type="button"
                    role="tab"
                    aria-selected={activeFilter === filter.id}
                    onClick={() => setActiveFilter(filter.id)}
                    className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-bold transition ${activeFilter === filter.id ? 'border-[#7A1F2B] text-[#7A1F2B]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
                  >
                    {filter.label}
                    <span className={`rounded-full px-2 py-0.5 text-[11px] ${activeFilter === filter.id ? 'bg-[#f6edef] text-[#7A1F2B]' : 'bg-slate-100 text-slate-500'}`}>{filter.count}</span>
                  </button>
                ))}
              </div>
            </div>

            {visibleClasses.length ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {visibleClasses.map((item) => <ClassCard key={item.id} item={item} onDetails={setSelected} />)}
              </div>
            ) : (
              <EmptyState text={
                activeFilter === 'today'
                  ? 'Aaj koi live class nahi hai'
                  : activeFilter === 'upcoming'
                    ? 'Koi upcoming live class scheduled nahi hai'
                    : activeFilter === 'completed'
                      ? 'Abhi koi completed class nahi hai'
                      : 'Abhi koi live class scheduled nahi hai'
              } />
            )}
          </div>
        )}
      </main>
      <Footer />

      {selected && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-labelledby="class-details-title" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
          <section className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="m-0 text-xs font-bold uppercase tracking-[.12em] text-[#7A1F2B]">{selected.courseTitle}</p>
                <h2 id="class-details-title" className="mt-2 font-[Manrope] text-xl font-extrabold">{selected.title}</h2>
              </div>
              <button type="button" className="grid size-9 shrink-0 place-items-center rounded-full border border-slate-200 text-slate-600" onClick={() => setSelected(null)} aria-label="Close details"><X size={18} /></button>
            </div>
            <div className="mt-5 space-y-3 text-sm text-slate-600">
              <p className="m-0 flex items-center gap-2"><UserRound size={16} /> Teacher: <strong className="text-slate-900">{selected.teacher}</strong></p>
              <p className="m-0 flex items-center gap-2"><CalendarDays size={16} /> {formatDate(selected.scheduledAt)}</p>
              <p className="m-0 flex items-center gap-2"><Clock3 size={16} /> {formatTime(selected.scheduledAt)} · {selected.durationMinutes} minutes</p>
            </div>
            {selected.currentStatus === 'live' ? (
              <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                <CheckCircle2 className="mr-2 inline" size={16} /> Live class is ready. Video integration will be available in the next phase.
              </div>
            ) : (
              <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
                <BookOpen className="mr-2 inline" size={16} /> Please join at the scheduled start time.
              </div>
            )}
            <button type="button" className="mt-5 w-full rounded-lg bg-[#7A1F2B] px-4 py-2.5 text-sm font-bold text-white" onClick={() => setSelected(null)}>Close</button>
          </section>
        </div>
      )}
    </div>
  );
}
