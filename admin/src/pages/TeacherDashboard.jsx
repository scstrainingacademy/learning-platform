import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Clock3, ExternalLink, LogOut, Radio, Video } from 'lucide-react';
import { apiRequest } from '../services/api.js';

const filters = [
  ['all', 'Assigned classes'],
  ['today', 'Today'],
  ['upcoming', 'Upcoming'],
  ['completed', 'Completed'],
];

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value));
}

function formatTime(value) {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(value));
}

function isToday(value) {
  const date = new Date(value);
  const now = new Date();
  return date.getFullYear() === now.getFullYear()
    && date.getMonth() === now.getMonth()
    && date.getDate() === now.getDate();
}

export default function TeacherDashboard({ onLogout }) {
  const [classes, setClasses] = useState([]);
  const [profile, setProfile] = useState({ email: '', name: '' });
  const [filter, setFilter] = useState('today');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const [activeJoinUrl, setActiveJoinUrl] = useState('');
  const [actionLoading, setActionLoading] = useState({});

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest('/api/admin-auth/me'),
      apiRequest('/api/admin-auth/account/profile'),
      apiRequest('/api/live-classes/teacher'),
    ]).then(([session, account, result]) => {
      if (!active) return;
      setProfile({
        email: session.admin.email,
        name: session.admin.name || account.name || '',
      });
      setClasses(result.liveClasses || []);
    }).catch((requestError) => {
      if (active) setError(requestError.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const classesWithStatus = useMemo(() => classes.map((item) => {
    const start = new Date(item.scheduledAt).getTime();
    const end = start + Number(item.durationMinutes) * 60_000;
    const status = item.status === 'completed'
      ? 'completed'
      : item.status === 'cancelled'
        ? 'cancelled'
        : now < start ? 'upcoming' : now < end ? 'live' : 'completed';
    return { ...item, currentStatus: status };
  }), [classes, now]);

  const visible = useMemo(() => classesWithStatus.filter((item) => {
    if (filter === 'today') return isToday(item.scheduledAt);
    if (filter === 'completed') return item.currentStatus === 'completed';
    if (filter === 'upcoming') return item.currentStatus === 'upcoming';
    return true;
  }), [classesWithStatus, filter]);

  const counts = useMemo(() => ({
    today: classesWithStatus.filter((item) => isToday(item.scheduledAt)).length,
    upcoming: classesWithStatus.filter((item) => item.currentStatus === 'upcoming').length,
    completed: classesWithStatus.filter((item) => item.currentStatus === 'completed').length,
  }), [classesWithStatus]);

  const displayName = profile.name || profile.email.split('@')[0] || 'Teacher';
  const startOrRejoin = async (item) => {
    setActionLoading((current) => ({ ...current, [item.id]: 'start' }));
    setError('');
    try {
      await apiRequest(`/api/live-classes/${item.id}/start`, { method: 'POST' });
      const joined = await apiRequest(`/api/live-classes/${item.id}/join`, { method: 'POST' });
      if (!joined.joinUrl) throw new Error('The provider join link was not available.');
      setActiveJoinUrl(joined.joinUrl);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setActionLoading((current) => ({ ...current, [item.id]: '' }));
    }
  };
  const endClass = async (item) => {
    if (!window.confirm(`End "${item.title}" for everyone?`)) return;
    setActionLoading((current) => ({ ...current, [item.id]: 'end' }));
    setError('');
    try {
      await apiRequest(`/api/live-classes/${item.id}/end`, { method: 'POST' });
      setActiveJoinUrl('');
      setClasses((current) => current.map((entry) => entry.id === item.id ? { ...entry, status: 'completed' } : entry));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setActionLoading((current) => ({ ...current, [item.id]: '' }));
    }
  };

  return (
    <main className="min-h-screen bg-[#f5f7fb] px-4 py-6 font-sans text-slate-900 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-6 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
          <div className="flex min-w-0 items-center gap-3">
            <img className="h-12 w-32 shrink-0 object-contain object-left" src="/logo.png" alt="SCS Academy" />
            <div className="min-w-0 border-l border-slate-200 pl-3">
              <p className="m-0 text-xs font-bold uppercase tracking-[1.4px] text-[#762f3b]">Teacher dashboard</p>
              <h1 className="m-0 mt-1 truncate text-xl font-bold">Welcome, {displayName}</h1>
            </div>
          </div>
          <button className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50" onClick={onLogout} type="button">
            <LogOut size={16} />Logout
          </button>
        </header>

        {error && <p className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{error}</p>}

        <section className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Class summary">
          {[
            { label: 'Today', value: counts.today, icon: CalendarDays, color: 'text-violet-700 bg-violet-50' },
            { label: 'Upcoming', value: counts.upcoming, icon: Clock3, color: 'text-sky-700 bg-sky-50' },
            { label: 'Completed', value: counts.completed, icon: CheckCircle2, color: 'text-emerald-700 bg-emerald-50' },
          ].map(({ label, value, icon: Icon, color }) => (
            <article className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm" key={label}>
              <span className={`grid size-10 place-items-center rounded-lg ${color}`}><Icon size={19} /></span>
              <div><strong className="block text-xl">{loading ? '—' : value}</strong><span className="text-xs text-slate-500">{label} classes</span></div>
            </article>
          ))}
        </section>

        <nav className="mb-4 flex overflow-x-auto border-b border-slate-200" aria-label="Filter teacher classes">
          {filters.map(([value, label]) => (
            <button className={`-mb-px shrink-0 border-0 border-b-2 px-4 py-3 text-sm font-semibold ${filter === value ? 'border-[#762f3b] text-[#762f3b]' : 'border-transparent text-slate-500 hover:text-slate-800'}`} key={value} onClick={() => setFilter(value)} type="button">
              {label}
            </button>
          ))}
        </nav>

        {loading ? (
          <div className="grid min-h-52 place-items-center rounded-xl border border-slate-200 bg-white text-sm text-slate-500">Loading assigned classes…</div>
        ) : visible.length ? (
          <div className="grid gap-4">
            {visible.map((item) => (
              <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm" key={item.id}>
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="flex min-w-0 flex-1 gap-4">
                    {item.courseImage ? (
                      <img src={item.courseImage} alt="" className="h-24 w-36 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <div className="grid h-24 w-36 shrink-0 place-items-center rounded-lg bg-violet-50 text-violet-700">
                        <Video size={24} />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${item.currentStatus === 'live' ? 'bg-rose-50 text-rose-700' : item.currentStatus === 'completed' ? 'bg-emerald-50 text-emerald-700' : item.currentStatus === 'cancelled' ? 'bg-slate-100 text-slate-600' : 'bg-sky-50 text-sky-700'}`}>
                        {item.currentStatus === 'live' && <Radio size={12} />}
                        {item.currentStatus === 'live' ? 'Live now' : item.currentStatus[0].toUpperCase() + item.currentStatus.slice(1)}
                      </span>
                      {isToday(item.scheduledAt) && <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-700">Today</span>}
                    </div>
                    <h2 className="m-0 text-lg font-bold">{item.title}</h2>
                    <p className="m-0 mt-1 text-sm text-slate-500">{item.courseTitle}</p>
                    {item.courseDescription && <p className="m-0 mt-2 line-clamp-2 max-w-xl text-sm text-slate-600">{item.courseDescription}</p>}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {item.attendanceUrl ? (
                      <a className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50" href={item.attendanceUrl} rel="noreferrer" target="_blank">
                        <CheckCircle2 size={16} />Attendance
                      </a>
                    ) : (
                      <button className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-400" disabled type="button">Attendance link unavailable</button>
                    )}
                    {item.provider === 'bbb' && !['completed', 'cancelled'].includes(item.currentStatus) ? (
                      <button
                        className="inline-flex items-center gap-2 rounded-lg bg-[#762f3b] px-3 py-2 text-sm font-semibold text-white hover:bg-[#632630] disabled:opacity-60"
                        disabled={Boolean(actionLoading[item.id]) || Date.now() < new Date(item.scheduledAt).getTime()}
                        onClick={() => startOrRejoin(item)}
                        type="button"
                        title={Date.now() < new Date(item.scheduledAt).getTime() ? `Available at ${formatTime(item.scheduledAt)}` : undefined}
                      >
                        <Video size={16} />{actionLoading[item.id] === 'start'
                          ? 'Opening...'
                          : Date.now() < new Date(item.scheduledAt).getTime()
                            ? `Starts at ${formatTime(item.scheduledAt)}`
                            : item.currentStatus === 'live' ? 'Start Class' : 'Start'}
                      </button>
                    ) : item.meetingUrl && !['completed', 'cancelled'].includes(item.currentStatus) ? (
                      <a className="inline-flex items-center gap-2 rounded-lg bg-[#762f3b] px-3 py-2 text-sm font-semibold text-white hover:bg-[#632630]" href={item.meetingUrl} rel="noreferrer" target="_blank">
                        <Video size={16} />Join meeting
                      </a>
                    ) : (
                      <button className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-400" disabled type="button">
                        <Video size={16} />Meeting unavailable
                      </button>
                    )}
                    {item.provider === 'bbb' && item.currentStatus === 'live' && (
                      <button
                        className="inline-flex items-center gap-2 rounded-lg border border-rose-300 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                        disabled={Boolean(actionLoading[item.id])}
                        onClick={() => endClass(item)}
                        type="button"
                      >
                        End for everyone
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-100 pt-4 text-sm text-slate-600">
                  <span className="inline-flex items-center gap-2"><CalendarDays size={15} />{formatDate(item.scheduledAt)}</span>
                  <span className="inline-flex items-center gap-2"><Clock3 size={15} />{formatTime(item.scheduledAt)} · {item.durationMinutes} min</span>
                  {item.meetingUrl && <a className="inline-flex items-center gap-1 text-[#762f3b] hover:underline" href={item.meetingUrl} rel="noreferrer" target="_blank">Meeting link <ExternalLink size={13} /></a>}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="grid min-h-52 place-items-center rounded-xl border border-slate-200 bg-white px-5 text-center">
            <div><CalendarDays className="mx-auto text-slate-300" size={28} /><h2 className="mt-3 text-sm font-bold">No classes in this view</h2><p className="mt-1 text-sm text-slate-500">Assigned classes will appear here automatically.</p></div>
          </div>
        )}
      </div>
      {activeJoinUrl && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/70 p-2 sm:p-4" role="dialog" aria-modal="true" aria-label="Live classroom">
          <section className="relative h-[calc(100vh-16px)] w-full max-w-[1400px] overflow-hidden rounded-xl bg-white shadow-2xl sm:h-[calc(100vh-32px)]">
            <button
              type="button"
              onClick={() => setActiveJoinUrl('')}
              className="absolute right-3 top-3 z-10 rounded-md bg-slate-950/75 px-3 py-2 text-xs font-bold text-white"
            >
              Leave classroom
            </button>
            <iframe
              title="SCS Academy live classroom"
              src={activeJoinUrl}
              className="h-full w-full border-0"
              allow="fullscreen; autoplay; clipboard-write; camera; microphone; display-capture"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </section>
        </div>
      )}
    </main>
  );
}
