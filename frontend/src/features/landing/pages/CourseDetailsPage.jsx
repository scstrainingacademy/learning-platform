import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, BookOpen, Check, Clock3, GraduationCap, ShoppingCart,
  LoaderCircle, LockKeyhole, PlayCircle, Star, Users,
  CalendarDays, ChevronDown, Globe, Share2, Download, Video, Award,
  MonitorPlay, UserRound,
} from 'lucide-react';
import Navbar from '../components/Navbar.jsx';
import Footer from '../components/Footer.jsx';
import { getJson } from '../../../services/api.js';
import { addToCart, getCart } from '../../../services/cart.js';

const BRAND = 'text-[#7A1F2B]';
const PRIMARY = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-none bg-[#7A1F2B] px-4 py-3 text-sm font-bold text-white no-underline transition-colors hover:bg-[#601823] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7A1F2B]';
const SECONDARY = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-[#ded6d9] bg-white px-4 py-2.5 text-sm font-semibold text-[#443840] no-underline transition-colors hover:border-[#7A1F2B] hover:text-[#7A1F2B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7A1F2B]';
const HEADING = 'm-0 font-[Manrope] text-xl font-extrabold tracking-[-.025em] text-[#24212a] sm:text-2xl';
const MUTED = 'text-sm leading-7 text-[#66616c]';
const money = (value) => `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const list = (value) => Array.isArray(value) ? value.filter(Boolean) : [];
const text = (value) => typeof value === 'string' ? value.trim() : '';
const errorText = (error) => error?.message || 'Something went wrong. Please try again.';

// Only allow browser-safe HTTP(S) links, including same-origin relative paths.
function safeUrl(value) {
  if (!text(value)) return '';
  try {
    const url = new URL(value, window.location.origin);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

// Never embed an arbitrary remote HTML page. Support explicit video files and known providers.
function previewSource(value) {
  const source = safeUrl(value);
  if (!source) return null;
  const url = new URL(source);
  const host = url.hostname.toLowerCase();
  let id;
  if (host === 'youtu.be') id = url.pathname.split('/')[1];
  if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'www.youtube-nocookie.com'].includes(host)) {
    id = url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1];
  }
  if (id && /^[\w-]{11}$/.test(id)) return { type: 'embed', url: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1` };
  if (['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'].includes(host)) {
    const vimeoId = url.pathname.match(/^\/(?:video\/)?(\d+)\/?$/)?.[1];
    if (vimeoId) return { type: 'embed', url: `https://player.vimeo.com/video/${vimeoId}?autoplay=1` };
  }
  if (/\.(mp4|webm|ogg|ogv|mov|m4v)$/i.test(url.pathname)) return { type: 'video', url: source };
  return { type: 'link', url: source };
}

function dateLabel(value) {
  if (!value) return '';
  const raw = String(value);
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00:00+05:30` : raw);
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
  }).format(date);
}

function dateParts(value) {
  if (!value) return {};
  const raw = String(value);
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00:00+05:30` : raw);
  if (Number.isNaN(date.getTime())) return {};
  return Object.fromEntries(new Intl.DateTimeFormat('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
  }).formatToParts(date).map(({ type, value: part }) => [type, part]));
}

function nextBatch(batches) {
  const now = Date.now();
  return batches.filter((batch) => {
    const raw = String(batch.startDate || '');
    const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T23:59:59+05:30` : raw);
    return Number.isFinite(date.getTime()) && date.getTime() >= now && !['cancelled', 'closed', 'completed'].includes(String(batch.status || '').toLowerCase());
  }).sort((a, b) => new Date(a.startDate) - new Date(b.startDate))[0];
}

function SectionHeading({ title, subtitle, divider = true }) {
  return <div className={`mb-5 ${divider ? 'border-t border-[#eee8eb] pt-5' : ''}`}><h2 className={HEADING}>{title}</h2>{subtitle && <p className="mb-0 mt-1 text-xs font-normal leading-6 text-[#66616c] sm:text-sm">{subtitle}</p>}</div>;
}
function Notice({ children, error = false }) {
  return <div role={error ? 'alert' : undefined} className={`rounded-none border p-4 text-sm leading-6 ${error ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-[#e9e4e6] bg-[#faf8f9] text-[#66616c]'}`}>{children}</div>;
}
function Highlight({ icon: Icon, label, value }) {
  return <div className="flex min-w-0 items-center gap-2.5 px-3 py-2 sm:px-3.5 sm:py-2.5"><Icon size={18} className={`shrink-0 ${BRAND}`} aria-hidden="true" /><div className="min-w-0"><p className="m-0 text-xs leading-4 text-[#77717c]">{label}</p><p className="mb-0 mt-0.5 break-words text-sm font-bold leading-5 text-[#302a34]">{value}</p></div></div>;
}
function CoursePreview({ course, onCurriculum, enrolled, onLearn }) {
  const source = previewSource(course.previewVideoUrl);
  const [playing, setPlaying] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [imageError, setImageError] = useState(false);
  const cover = safeUrl(course.image);
  return (
    <section aria-label="Course preview" className="w-full overflow-hidden rounded-none border border-[#e8e2e5] bg-white">
      <div className="relative aspect-video overflow-hidden bg-[#251820]">
        {playing && !videoError && source?.type === 'video' ? (
          <video src={source.url} controls autoPlay playsInline preload="metadata" className="h-full w-full bg-black" onError={() => setVideoError(true)} aria-label="Course introduction video" />
        ) : playing && !videoError && source?.type === 'embed' ? (
          <iframe src={source.url} title="Course introduction video" className="h-full w-full border-0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        ) : (
          <>
            {cover && !imageError ? <img src={cover} onError={() => setImageError(true)} alt={`${course.title} course cover`} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center bg-[#30232a]"><GraduationCap size={76} className="text-white/40" aria-hidden="true" /></div>}
            <div className="absolute inset-0 bg-black/35" aria-hidden="true" />
            {source?.type === 'link' ? (
              <a href={source.url} target="_blank" rel="noopener noreferrer" aria-label="Open course preview" className="absolute inset-0 flex items-center justify-center text-white no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-white"><span className="grid size-14 place-items-center rounded-full bg-white text-[#7A1F2B] shadow-lg transition-transform hover:scale-105"><PlayCircle size={30} /></span></a>
            ) : (
              <button type="button" aria-label={enrolled ? 'Continue learning' : 'Open course curriculum'} onClick={() => { if (source && !videoError) setPlaying(true); else if (enrolled) onLearn(); else onCurriculum(); }} className="absolute inset-0 flex items-center justify-center text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-white">
                <span className="grid size-14 place-items-center rounded-full bg-white text-[#7A1F2B] shadow-lg transition-transform hover:scale-105"><PlayCircle size={30} /></span>
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function Curriculum({ sections, enrolled, error, onLearn }) {
  const [expanded, setExpanded] = useState([]);
  const allOpen = sections.length > 0 && sections.every((_, i) => expanded.includes(i));
  const lessonCount = sections.reduce((total, section) => total + section.lessons.length, 0);
  const lessonMinutes = lessons => lessons.reduce((total, lesson) => {
    const minutes = Number(lesson.durationMinutes);
    return total + (Number.isFinite(minutes) && minutes > 0 ? minutes : 0);
  }, 0);
  const formatDuration = minutes => {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return [hours ? `${hours}h` : '', remainingMinutes ? `${remainingMinutes}m` : ''].filter(Boolean).join(' ') || '0m';
  };
  const totalMinutes = sections.reduce((total, section) => total + lessonMinutes(section.lessons), 0);
  const summary = sections.length
    ? `${sections.length} ${sections.length === 1 ? 'section' : 'sections'} · ${lessonCount} ${lessonCount === 1 ? 'lesson' : 'lessons'}${totalMinutes > 0 ? ` · ${formatDuration(totalMinutes)} total length` : ''}`
    : 'Explore the learning journey';
  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-t border-[#eee8eb] pt-5">
        <div>
          <h2 className={HEADING}>Course content</h2>
          <p className="mb-0 mt-1 text-xs leading-5 text-[#66616c] sm:text-sm">{summary}</p>
        </div>
        {sections.length > 0 && <button type="button" className="text-sm font-bold text-[#7A1F2B] hover:underline" onClick={() => setExpanded(allOpen ? [] : sections.map((_, i) => i))}>{allOpen ? 'Collapse all sections' : 'Expand all sections'}</button>}
      </div>
      {error ? <Notice error>Course structure could not be loaded: {error} <Link to="/support" className="font-semibold underline">Contact support</Link>.</Notice> : sections.length ? (
        <div className="overflow-hidden border border-[#cfd3df]">
          {sections.map((section, index) => {
            const open = expanded.includes(index);
            const sectionMinutes = lessonMinutes(section.lessons);
            return (
              <article key={section.id ?? index} className={index < sections.length - 1 ? 'border-b border-[#cfd3df]' : ''}>
                <button type="button" aria-expanded={open} aria-controls={`course-module-${index}`} onClick={() => setExpanded(old => open ? old.filter(i => i !== index) : [...old, index])} className={`flex w-full items-center gap-3 px-4 py-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#7A1F2B] ${open ? 'bg-white' : 'bg-[#f5f6f8]'}`}>
                  <ChevronDown size={16} className={`shrink-0 text-[#49434f] transition-transform duration-300 ease-in-out motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
                  <span className="min-w-0 flex-1">
                    <strong className="block break-words text-sm text-[#302a34] sm:text-base">{section.title || `Module ${index + 1}`}</strong>
                  </span>
                  <span className="shrink-0 text-right text-xs text-[#66616c]">{section.lessons.length} {section.lessons.length === 1 ? 'lesson' : 'lessons'}{sectionMinutes > 0 ? ` · ${formatDuration(sectionMinutes)}` : ''}</span>
                </button>
                <div id={`course-module-${index}`} aria-hidden={!open} inert={!open ? '' : undefined} className={`grid transition-[grid-template-rows] duration-300 ease-in-out motion-reduce:transition-none ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                  <div className={`min-h-0 overflow-hidden bg-white px-4 pb-2 sm:px-6 ${open ? 'border-t border-[#d9dce6]' : ''}`}>
                    <div className="divide-y divide-[#eceef2]">
                    {section.lessons.map((lesson, li) => {
                      const available = enrolled || lesson.isPreview === true || lesson.isFreePreview === true;
                      const preview = !enrolled && available;
                      const durationMinutes = Number(lesson.durationMinutes);
                      return <div key={lesson.id ?? li} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                          <span className="flex min-w-0 flex-1 items-center gap-2.5 text-[#49434f]">
                            {available ? <PlayCircle size={16} className={`shrink-0 ${BRAND}`} /> : <LockKeyhole size={15} className="shrink-0 text-[#827985]" />}
                            <span className="break-words">{lesson.title || `Lesson ${li + 1}`}</span>
                          </span>
                          {preview ? <button type="button" onClick={onLearn} className="text-xs font-bold text-[#7A1F2B] underline hover:no-underline">Preview</button> : enrolled ? <button type="button" onClick={onLearn} className="text-xs font-bold text-[#7A1F2B] hover:underline">Open lesson</button> : null}
                          {Number.isFinite(durationMinutes) && durationMinutes > 0 && <span className="text-xs text-[#77717c]">{formatDuration(durationMinutes)}</span>}
                        </div>
                    })}
                    {!section.lessons.length && <p className="py-3 text-sm text-[#77717c]">{enrolled ? 'No lessons have been published in this module.' : 'No lessons are listed for this module yet.'}</p>}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : <Notice>The instructor has not published the course curriculum yet.</Notice>}
      {!error && sections.length > 0 && enrolled && <button type="button" onClick={onLearn} className={`mt-4 ${SECONDARY}`}>Open learning dashboard <ArrowRight size={16} /></button>}
    </section>
  );
}

function Overview({ course, lessonTotal, isLive, brochure }) {
  const outcomes = list(course.learningOutcomes).filter(item => text(item));
  const defaultIncludedItems = [
    ...(text(course.duration) ? [`${course.duration} course duration`] : []),
    ...(lessonTotal > 0 ? [`${lessonTotal} listed lessons`] : []),
    ...(brochure ? ['Downloadable course brochure'] : []),
    ...(isLive ? ['Live class schedule'] : []),
    ...(course.recordingAccess === true ? ['Class recording access'] : []),
  ];
  const includedGroups = Array.isArray(course.courseIncludes)
    ? course.courseIncludes.map((item) => typeof item === 'string'
      ? { heading: '', items: [item] }
      : item && typeof item === 'object'
        ? { heading: text(item.heading), items: list(item.items).filter(value => text(value)).map(value => text(value)) }
        : null).filter(group => group && (text(group.heading) || group.items.length))
    : defaultIncludedItems.length ? [{ heading: '', items: defaultIncludedItems }] : [];
  return (
    <div className="space-y-6">
      <h2 className={HEADING}>Overview</h2>
      {outcomes.length > 0 && <section className="border border-[#cfc3c8] bg-white p-5 sm:p-6">
        <h3 className="mb-4 text-xl font-bold text-[#302a34]">What you’ll learn</h3>
        <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
          {outcomes.map((item, i) => <div key={i} className="flex items-start gap-2.5 text-sm leading-6 text-[#49434f]"><Check size={17} className="mt-0.5 shrink-0 text-[#7A1F2B]" />{item}</div>)}
        </div>
      </section>}
      {includedGroups.length > 0 && <section>
        <h3 className="mb-4 text-xl font-bold text-[#302a34] sm:text-2xl">This course includes:</h3>
        <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
          {includedGroups.map((group, groupIndex) => (
            <div key={`${group.heading}-${groupIndex}`} className="text-sm leading-6 text-[#49434f]">
              {text(group.heading) && <h4 className="m-0 mb-2 font-bold text-[#302a34]">{group.heading}</h4>}
              <ul className="mb-0 space-y-2 pl-5">
                {group.items.map((item, itemIndex) => (
                  <li key={`${item}-${itemIndex}`} className="list-disc"><span>{item}</span></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>}
    </div>
  );
}

function LiveClasses({ batches, enrolled, onLearn }) {
  return (
    <div className="space-y-7">
      <section>
        <SectionHeading title="Live classes" />
        {batches.length ? <div className="space-y-3">
          {batches.map((batch, i) => <article key={batch.id ?? i} className="flex items-start justify-between gap-4 py-2">
            <div className="min-w-0">
              <h3 className="m-0 break-words text-base font-semibold text-[#302a34]">{text(batch.title) || 'Live batch'}</h3>
              <p className="mb-0 mt-1 text-xs leading-5 text-[#77717c]">{[text(batch.time), text(batch.days), text(batch.timezone)].filter(Boolean).join(' · ') || 'Schedule to be announced'}</p>
              {text(batch.status) && <p className="mb-0 mt-1 text-xs text-[#77717c]">Status: {batch.status}</p>}
            </div>
            <p className="m-0 flex max-w-[42%] shrink-0 items-start justify-end gap-2 text-right text-sm font-medium leading-5 text-[#66616c]"><CalendarDays size={16} className="mt-0.5 shrink-0 text-[#7A1F2B]" /><span className="break-words">{dateLabel(batch.startDate) || 'Date to be announced'}</span></p>
          </article>)}
        </div> : <Notice>No live batch dates have been published for this course.</Notice>}
      </section>
      {enrolled && <button type="button" onClick={onLearn} className={PRIMARY}>Open learning dashboard <ArrowRight size={17} /></button>}
    </div>
  );
}

function Instructor({ course }) {
  const profile = course.instructorProfile && typeof course.instructorProfile === 'object' ? course.instructorProfile : {};
  const name = text(profile.name) || text(course.instructor) || 'SCS Academy';
  const photo = safeUrl(profile.imageUrl);
  return (
    <section>
      <SectionHeading title="Instructor" />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
        {photo ? <img src={photo} alt={name} loading="lazy" className="size-16 shrink-0 rounded-full object-cover" /> : <span className="grid size-16 shrink-0 place-items-center rounded-full bg-[#f6edef] text-[#7A1F2B]"><UserRound size={28} /></span>}
        <div className="min-w-0">
          <h3 className="m-0 break-words font-[Manrope] text-lg font-bold text-[#29232a]">{name}</h3>
          {text(profile.title) && <p className="mb-0 mt-1 text-sm text-[#66616c]">{profile.title}</p>}
          {text(profile.experience) && <p className="mb-0 mt-1 text-xs text-[#77717c]">{profile.experience}</p>}
          <p className={`mb-0 mt-4 max-w-3xl whitespace-pre-line ${MUTED}`}>{text(profile.bio) || 'A detailed instructor biography has not been published yet.'}</p>
        </div>
      </div>
    </section>
  );
}

function Reviews({ reviews, error, rating, hasRating }) {
  const [showAll, setShowAll] = useState(false);
  const valid = reviews.filter(review => {
    const value = Number(review.rating);
    return Number.isFinite(value) && value >= 0.5 && value <= 5 && Math.abs(value * 2 - Math.round(value * 2)) < 1e-9;
  });
  const average = valid.length ? valid.reduce((sum, review) => sum + Number(review.rating), 0) / valid.length : null;
  return <section><SectionHeading title="Learner reviews" />{error ? <Notice error>Reviews could not be loaded: {error}</Notice> : <>{valid.length > 0 && <div className="mb-5 grid gap-5 rounded-none border border-[#e8e2e5] p-5 sm:grid-cols-[130px_1fr]"><div className="flex flex-col items-start justify-center"><strong className="text-4xl font-extrabold text-[#29242e]">{average.toFixed(1)}</strong><span className="mt-1 flex items-center gap-1 text-amber-600" aria-label={`${average.toFixed(1)} out of 5 stars`}>{Array.from({length:5}, (_, i) => <Star key={i} size={15} fill={i < Math.round(average) ? 'currentColor' : 'none'} />)}</span><span className="mt-2 text-xs text-[#77717c]">{valid.length} loaded ratings</span></div><div className="space-y-2">{[5,4,3,2,1].map(star => { const percentage = Math.round(valid.filter(r => Number(r.rating) === star).length / valid.length * 100); return <div key={star} className="flex items-center gap-2 text-xs text-[#66616c]"><span className="w-8 shrink-0">{star} ★</span><div className="h-2 flex-1 overflow-hidden rounded-full bg-[#f1e9ec]" aria-hidden="true"><div className="h-full rounded-full bg-[#7A1F2B]" style={{ width: `${percentage}%` }} /></div><span className="w-10 text-right">{percentage}%</span></div>; })}</div></div>}{!valid.length && hasRating && <p className="text-sm text-[#66616c]">Catalog rating: {rating.toFixed(1)} / 5</p>}{reviews.length ? <div className="divide-y divide-[#eee8eb]">{(showAll ? reviews : reviews.slice(0,5)).map((review, i) => <article key={review.id ?? i} className="py-4"><div className="flex flex-wrap items-center gap-2 text-sm"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#f6edef] font-bold text-[#7A1F2B]">{(text(review.userName) || 'L').charAt(0).toUpperCase()}</span><strong>{text(review.userName) || 'Learner'}</strong>{Number(review.rating) >= 1 && Number(review.rating) <= 5 && <span className="ml-auto inline-flex items-center gap-1 text-amber-700"><Star size={14} fill="currentColor" />{review.rating}/5</span>}</div><p className={`mb-0 mt-2 whitespace-pre-wrap ${MUTED}`}>{text(review.body)}</p></article>)}{reviews.length > 5 && <button type="button" className={`mt-4 ${SECONDARY}`} onClick={() => setShowAll(!showAll)}>{showAll ? 'Show fewer reviews' : 'Show all loaded reviews'}</button>}</div> : <Notice>There are no approved reviews for this course yet.</Notice>}</>}</section>;
}

function CourseDetailsPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const courseId = Number(slug);
  const [course, setCourse] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [sections, setSections] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [enrolled, setEnrolled] = useState(false);
  const [progress, setProgress] = useState(null);
  const [installment, setInstallment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [curriculumError, setCurriculumError] = useState('');
  const [reviewsError, setReviewsError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const [retry, setRetry] = useState(0);
  const sectionRefs = useRef({});

  useEffect(() => {
    let active = true;
    setLoading(true); setError(''); setCurriculumError(''); setReviewsError('');
    setCourse(null); setCatalog([]); setSections([]); setReviews([]); setEnrolled(false); setProgress(null); setInstallment(null);
    setActionMessage(''); setActionError('');
    if (!Number.isSafeInteger(courseId) || courseId < 1) {
      setError('Course not found.'); setLoading(false);
      return () => { active = false; };
    }
    async function loadCourse() {
      try {
        const data = await getJson('/api/courses');
        if (!Array.isArray(data)) throw new Error('The course catalog response was invalid.');
        const selected = data.find(item => item && Number(item.id) === courseId);
        if (!selected) throw new Error('Course not found.');
        if (selected.price == null || String(selected.price).trim() === '' || !Number.isFinite(Number(selected.price)) || Number(selected.price) < 0) throw new Error('Course pricing information is unavailable.');
        if (!active) return;
        setCourse(selected); setCatalog(data.filter(Boolean));
        const [content, feedback] = await Promise.allSettled([
          getJson(`/api/platform/courses/${courseId}/content`),
          getJson(`/api/platform/courses/${courseId}/reviews`),
        ]);
        if (!active) return;
        if (content.status === 'fulfilled') {
          if (Array.isArray(content.value?.sections)) setSections(content.value.sections.filter(Boolean).map(section => ({ ...section, lessons: list(section.lessons) })));
          else setCurriculumError('The server returned an invalid course curriculum.');
          setEnrolled(content.value?.enrolled === true);
          setInstallment(content.value?.installment || null);
          const value = content.value?.progressPercent;
          if (content.value?.enrolled === true && value != null && String(value).trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 100) setProgress(Math.round(Number(value)));
        } else setCurriculumError(errorText(content.reason));
        if (feedback.status === 'fulfilled') {
          if (Array.isArray(feedback.value?.reviews)) setReviews(feedback.value.reviews.filter(Boolean));
          else setReviewsError('The server returned an invalid reviews response.');
        } else setReviewsError(errorText(feedback.reason));
      } catch (requestError) { if (active) setError(errorText(requestError)); }
      finally { if (active) setLoading(false); }
    }
    loadCourse();
    return () => { active = false; };
  }, [courseId, retry]);

  const cartItem = course && { ...course, cartId: `catalog-${course.id}`, productType: 'course', category: course.category, hours: course.hours || '', description: course.cardDescription || `A ${course.level || 'guided'} course in ${course.category}.` };
  const currentPrice = Number(course?.price);
  const oldPrice = Number(course?.oldPrice);
  const hasDiscount = Number.isFinite(oldPrice) && oldPrice > currentPrice;
  const discountPercent = hasDiscount ? Math.round((oldPrice - currentPrice) / oldPrice * 100) : 0;
  const rating = Number(course?.rating);
  const hasRating = Number.isFinite(rating) && rating > 0 && rating <= 5;
  const learnerCount = String(course?.students || '');
  const hasLearners = learnerCount !== '' && learnerCount !== '0';
  const batches = list(course?.liveBatches).filter(item => item && typeof item === 'object');
  if (!batches.length && course?.batchStartDate) batches.push({ startDate: course.batchStartDate, time: course.batchTime, days: course.batchDays, timezone: course.batchTimezone });
  const upcoming = nextBatch(batches);
  const upcomingDate = upcoming ? dateParts(upcoming.startDate) : {};
  const installmentDueAt = installment?.nextDueAt ? new Date(installment.nextDueAt).getTime() : 0;
  const installmentIsDue = Number(installment?.remaining) > 0
    && (!installmentDueAt || installmentDueAt <= Date.now());
  const nextInstallmentAmount = Math.min(50000, Number(installment?.remaining) || 0);
  const isLive = course?.isLive === true || batches.length > 0 || ['live', 'live online', 'instructor-led', 'hybrid'].includes(text(course?.learningMode).toLowerCase());
  const courseMode = String(course?.courseType || '').toLowerCase() === 'offline'
    ? 'Offline'
    : 'Online';
  const brochure = safeUrl(course?.brochureUrl);
  const related = catalog.filter(item => Number.isSafeInteger(Number(item.id)) && Number(item.id) > 0 && Number(item.id) !== courseId && text(course?.category) && text(item.category).toLowerCase() === text(course.category).toLowerCase()).slice(0, 3);
  const lessonTotal = Number(course?.lessons) > 0 ? Number(course.lessons) : sections.reduce((total, section) => total + section.lessons.length, 0);
  const requirements = list(course?.requirements).filter(item => text(item));
  const descriptionAudience = list(course?.descriptionAudience).filter(item => text(item));
  const certificate = course?.certificate && typeof course.certificate === 'object' ? course.certificate : null;
  const certificateImage = safeUrl(certificate?.imageUrl);
  const certificateIncluded = course?.certificateIncluded === true || certificate?.included === true;
  const switchTab = (tab, scroll = false) => {
    if (scroll) sectionRefs.current[tab]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const openLearning = () => switchTab('Curriculum', true);
  const clearActions = () => { setActionError(''); setActionMessage(''); };
  const addCourseToCart = () => {
    if (enrolled || !cartItem) return;
    clearActions();
    try {
      addToCart(cartItem);
    } catch (err) { setActionError(errorText(err)); }
  };
  const buyNow = () => {
    if (enrolled) { openLearning(); return; }
    if (!cartItem) return;
    clearActions();
    try {
      if (!getCart().some(item => item.id === `catalog-${course.id}`)) addToCart(cartItem);
      navigate('/cart');
    } catch (err) { setActionError(errorText(err)); }
  };
  const payInstallment = () => {
    if (!cartItem || !installmentIsDue) return;
    clearActions();
    try {
      addToCart(cartItem);
      navigate(`/checkout?installmentCourseId=${course.id}`);
    } catch (err) { setActionError(errorText(err)); }
  };
  const shareCourse = async () => {
    clearActions();
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: course.title, url });
      else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(url); setActionMessage('Course link copied.'); }
      else window.prompt('Copy this course link:', url);
    } catch (err) { if (err?.name !== 'AbortError') { window.prompt('Copy this course link:', url); } }
  };

  return (
    <div className="min-h-screen bg-white font-['DM_Sans',_sans-serif] text-[#29283a]">
      <Navbar />
      {loading ? <main aria-busy="true" className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8"><p role="status" className="mb-5 flex items-center gap-2 text-sm text-[#66616c]"><LoaderCircle size={18} className="animate-spin text-[#7A1F2B]" /> Loading course details…</p><div className="animate-pulse space-y-4"><div className="h-4 w-36 rounded-none bg-[#eee8eb]" /><div className="h-10 w-3/4 rounded-none bg-[#eee8eb]" /><div className="h-5 w-2/3 rounded-none bg-[#eee8eb]" /><div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]"><div className="aspect-video rounded-none bg-[#eee8eb]" /><div className="min-h-48 rounded-none bg-[#f3eef0]" /></div></div></main>
      : error || !course || Number(course.id) !== courseId ? <main className="grid min-h-[55vh] place-items-center px-5 py-12 text-center"><div><h1 className={HEADING}>{error === 'Course not found.' ? error : 'Course details could not be loaded'}</h1>{error && error !== 'Course not found.' && <p className="text-sm text-red-700" role="alert">{error}</p>}<div className="mt-5 flex flex-wrap justify-center gap-3"><Link className={SECONDARY} to="/courses"><ArrowLeft size={16} /> Browse courses</Link>{error !== 'Course not found.' && <button type="button" className={PRIMARY} onClick={() => setRetry(value => value + 1)}>Try again</button>}</div></div></main>
      : <>
        <main className="pb-24 lg:pb-14">
          <div className="-mt-[120px] border-b border-[#eee8eb] bg-[#faf7f8] pt-[120px]">
            <header className="mx-auto max-w-[1240px] px-5 pb-6 pt-7 sm:px-8 sm:pb-8 sm:pt-9">
              <div className="max-w-[880px]">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  {isLive && <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[.1em] text-[#7A1F2B]"><span className="size-2 rounded-full bg-[#7A1F2B]" /> Live training</span>}
                </div>
                <h1 className="m-0 flex flex-wrap items-center gap-3 break-words font-[Manrope] text-[clamp(1.75rem,3.5vw,2.75rem)] font-extrabold leading-[1.16] tracking-[-.04em] text-[#24212a]">
                  <span>{course.detailsPageHeading || course.title}</span>
                  <span className={`shrink-0 text-[clamp(1.75rem,3.5vw,2.75rem)] font-extrabold leading-[1.16] tracking-[-.04em] ${courseMode === 'Offline' ? 'text-[#2563eb]' : 'text-[#15803d]'}`}>
                    {courseMode}
                  </span>
                </h1>
                <p className="mb-0 mt-3 max-w-3xl whitespace-pre-line text-sm font-normal leading-6 text-[#66616c] sm:leading-7">{course.detailsPageSubheading || 'Explore the course content and enrollment options.'}</p>
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#66616c]">{hasRating ? <button type="button" onClick={() => switchTab('Reviews', true)} className="inline-flex items-center gap-1.5 font-semibold text-[#8a5900] hover:underline"><Star size={16} fill="currentColor" /> {rating.toFixed(1)} / 5</button> : <span className="text-xs font-semibold text-[#7A1F2B]">New course</span>}{hasLearners && <span className="inline-flex items-center gap-1.5"><Users size={16} /> {learnerCount} learners</span>}{course.language && <span className="inline-flex items-center gap-1.5"><Globe size={16} /> {Array.isArray(course.language) ? course.language.join(', ') : course.language}</span>}{dateLabel(course.updatedAt) && <span>Updated {dateLabel(course.updatedAt)}</span>}</div>
                <p className="mb-0 mt-3 text-sm text-[#66616c]">Created by <button type="button" onClick={() => switchTab('Instructor', true)} className="font-bold text-[#7A1F2B] hover:underline">{course.instructor || 'SCS Academy'}</button></p>
              </div>
            </header>
          </div>
          <div className="mx-auto grid max-w-[1240px] grid-cols-1 items-start gap-x-8 gap-y-6 px-5 pt-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:pt-8 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-1">
              <CoursePreview key={courseId} course={course} enrolled={enrolled} onCurriculum={() => switchTab('Curriculum', true)} onLearn={openLearning} />
              <div className="grid grid-cols-2 divide-x divide-[#eee8eb] rounded-none border border-[#e8e2e5] bg-white sm:grid-cols-4"><Highlight icon={Clock3} label="Duration" value={course.duration || 'Not specified'} /><Highlight icon={BookOpen} label="Lessons" value={lessonTotal || 'Not published'} /><Highlight icon={GraduationCap} label="Skill level" value={course.level || 'Not specified'} /><Highlight icon={Video} label="Learning mode" value={course.learningMode || (isLive ? 'Live online' : 'Online')} /></div>
            </div>
            <aside aria-label="Course enrollment" className="min-w-0 rounded-none border border-[#e4dce0] bg-white px-5 pb-5 pt-2 shadow-[0_10px_35px_#3210190b] sm:px-6 sm:pb-6 sm:pt-3 lg:sticky lg:top-[108px] lg:col-start-2 lg:row-start-1 lg:row-span-2">
              {enrolled ? <><p className="m-0 flex items-center gap-2 text-sm font-bold text-emerald-700"><Check size={17} /> You're enrolled</p><h2 className="mb-0 mt-3 font-[Manrope] text-2xl font-extrabold">Ready to learn?</h2><p className={`mb-0 mt-2 ${MUTED}`}>Access your course from your learning dashboard.</p>{progress !== null && <div className="mt-4"><div className="mb-2 flex justify-between text-xs font-semibold text-[#66616c]"><span>Course progress</span><span>{progress}%</span></div><div role="progressbar" aria-label="Course progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="h-2 overflow-hidden rounded-full bg-[#f1e9ec]"><div className="h-full rounded-full bg-[#7A1F2B]" style={{width: `${progress}%`}} /></div></div>}{installment && installment.remaining > 0 && <section className="mt-4 border-t border-[#e8e2e5] pt-3"><p className="m-0 text-xs font-semibold text-[#77717c]">Installment balance</p><p className="mb-0 mt-1 text-sm font-bold text-[#302a34]">{money(installment.remaining)} remaining</p><p className="mb-0 mt-1 text-xs text-[#77717c]">{installmentIsDue ? `Next payment: ${money(nextInstallmentAmount)}` : `Next payment due ${dateLabel(installment.nextDueAt)}`}</p><button type="button" disabled={!installmentIsDue} onClick={payInstallment} className={`mt-3 w-full ${PRIMARY} disabled:cursor-not-allowed disabled:opacity-50`}>{installmentIsDue ? `Pay installment · ${money(nextInstallmentAmount)}` : 'Installment not due yet'} <ArrowRight size={16} /></button></section>}{isLive && <button type="button" className={`mt-2 w-full ${SECONDARY}`} onClick={() => switchTab('Live Classes', true)}>View live class schedule</button>}{course.studyMaterialsIncluded === true && <button type="button" onClick={openLearning} className={`mt-2 w-full ${SECONDARY}`}><BookOpen size={16} /> Study materials in dashboard</button>}</> : <>{isLive && <section aria-label="Upcoming live batch" className="mt-0 border-b border-[#e8e2e5] pb-4 pt-0"><div className="flex items-center justify-between gap-2"><p className="m-0 text-[11px] font-bold uppercase tracking-[.14em] text-[#77717c]">Next cohort</p><span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#7A1F2B]"><span className="size-1.5 rounded-full bg-[#7A1F2B]" /> Live</span></div><div className="mt-3 flex items-center gap-4"><div className="flex w-[68px] shrink-0 flex-col items-center border-r border-[#e8e2e5] pr-4"><span className="text-[11px] font-bold uppercase tracking-wider text-[#7A1F2B]">{upcomingDate.month || 'TBA'}</span><strong className="font-[Manrope] text-3xl font-extrabold leading-tight text-[#29232a]">{upcomingDate.day || '—'}</strong><span className="text-[11px] text-[#77717c]">{upcomingDate.year || ''}</span></div><div className="min-w-0"><h3 className="m-0 break-words text-sm font-bold leading-5 text-[#302a34]">{text(upcoming?.title) || 'Live training batch'}</h3><div className="mt-2 space-y-1.5 text-xs leading-5 text-[#66616c]">{upcoming?.time && <p className="m-0 flex items-center gap-1.5"><Clock3 size={14} className="shrink-0 text-[#7A1F2B]" />{text(upcoming.time)}</p>}{upcoming?.days && <p className="m-0 flex items-center gap-1.5"><CalendarDays size={14} className="shrink-0 text-[#7A1F2B]" />{text(upcoming.days)}</p>}{upcoming?.timezone && <p className="m-0 flex items-center gap-1.5"><Globe size={14} className="shrink-0 text-[#7A1F2B]" />{text(upcoming.timezone)}</p>}</div></div></div><button type="button" className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#7A1F2B] hover:underline" onClick={() => switchTab('Live Classes', true)}>See all batch dates <ArrowRight size={14} /></button></section>}<p className={`mb-0 ${isLive ? 'mt-5' : 'mt-0'} text-xs font-semibold text-[#77717c]`}>Course fee</p><div className="mt-1 flex flex-wrap items-center gap-2"><strong className="text-[32px] font-extrabold tracking-tight text-[#27222b]">{money(currentPrice)}</strong>{hasDiscount && <del className="text-sm text-[#77717c]">{money(oldPrice)}</del>}{discountPercent > 0 && <span className="rounded-none bg-[#f6edef] px-2 py-1 text-xs font-bold text-[#7A1F2B]">{discountPercent}% off</span>}</div><p className="mb-0 mt-1 text-xs text-[#77717c]">{currentPrice >= 100000 ? 'Pay in ₹50,000 installments, 30 days apart, or pay in full.' : 'Full payment required for this course.'}</p></>}
              <div className={`mt-4 grid gap-2 ${enrolled ? 'grid-cols-[minmax(0,1fr)_3rem]' : 'grid-cols-[minmax(0,1fr)_3rem_3rem]'}`}>
                <button type="button" className={`${PRIMARY} min-w-0 whitespace-nowrap px-2 sm:px-3`} onClick={enrolled ? openLearning : buyNow}>{enrolled ? 'Continue learning' : 'Enroll now'} <ArrowRight size={16} /></button>
                {!enrolled && <button type="button" aria-label="Add course to cart" title="Add to cart" className={`${SECONDARY} !h-12 !min-h-12 !w-12 !p-0`} onClick={addCourseToCart}><ShoppingCart size={18} /></button>}
                <button type="button" aria-label="Share course" title="Share course" className={`${SECONDARY} !h-12 !min-h-12 !w-12 !p-0`} onClick={shareCourse}><Share2 size={18} /></button>
              </div>
              {brochure && <a href={brochure} target="_blank" rel="noopener noreferrer" className={`mt-2.5 w-full ${SECONDARY}`}><Download size={16} /> View / download brochure</a>}
              <div aria-live="polite">{actionMessage && <p role="status" className="mb-0 mt-3 text-sm text-emerald-700">{actionMessage}</p>}{actionError && <p role="alert" className="mb-0 mt-3 text-sm text-red-700">{actionError}</p>}</div>
            </aside>
            <div className="min-w-0 lg:col-start-1 lg:row-start-2">
              <div className="pb-7 sm:pb-9">
                <div className="space-y-8">
                  <Overview course={course} lessonTotal={lessonTotal} isLive={isLive} brochure={brochure} />
                  <div ref={element => { sectionRefs.current['Live Classes'] = element; }} className="scroll-mt-[88px] lg:scroll-mt-[106px]"><LiveClasses batches={batches} enrolled={enrolled} onLearn={openLearning} /></div>
                  <div ref={element => { sectionRefs.current.Curriculum = element; }} className="scroll-mt-[88px] lg:scroll-mt-[106px]"><Curriculum sections={sections} enrolled={enrolled} error={curriculumError} onLearn={openLearning} /></div>
                  <div ref={element => { sectionRefs.current.Instructor = element; }} className="scroll-mt-[88px] lg:scroll-mt-[106px]"><Instructor course={course} /></div>
                  <section>
                    <SectionHeading title="Requirements" />
                    {requirements.length > 0
                      ? <ul className="mb-0 list-disc space-y-3 pl-5 text-sm leading-6 text-[#49434f]">{requirements.map((item, index) => <li key={index}>{item}</li>)}</ul>
                      : <p className={`mb-0 ${MUTED}`}>No specific requirements have been published for this course.</p>}
                  </section>
                  {(descriptionAudience.length > 0 || certificateIncluded) && <section>
                    {descriptionAudience.length > 0 && <div>
                      <h3 className="mb-3 text-lg font-semibold text-[#302a34]">Who this course is for:</h3>
                      <ul className="mb-0 list-disc space-y-3 pl-5 text-sm leading-6 text-[#49434f]">{descriptionAudience.map((item, index) => <li key={index}>{item}</li>)}</ul>
                    </div>}
                    {certificateIncluded && <div className="mt-8 flex items-start gap-3">
                      {certificateImage ? <img src={certificateImage} alt="Sample course completion certificate" loading="lazy" className="max-h-10 w-7 shrink-0 object-contain object-left" /> : <Award size={24} className={`mt-0.5 shrink-0 ${BRAND}`} />}
                      <div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <h3 className="m-0 text-base font-bold text-[#302a34]">Course certificate</h3>
                          <span className="text-xs font-medium text-[#7A1F2B]">Included</span>
                        </div>
                        <p className={`mb-0 mt-1 ${MUTED}`}>{text(certificate?.description) || 'A certificate is included. Check course completion requirements with the academy.'}</p>
                      </div>
                    </div>}
                  </section>}
                  <div ref={element => { sectionRefs.current.Reviews = element; }} className="scroll-mt-[88px] lg:scroll-mt-[106px]">
                    <Reviews reviews={reviews} error={reviewsError} rating={rating} hasRating={hasRating} />
                  </div>
                </div>
              </div>
            </div>
          </div>
          {related.length > 0 && <section className="mx-auto mt-8 max-w-[1240px] border-t border-[#eee8eb] px-5 pt-8 sm:px-8"><div className="flex flex-wrap items-start justify-between gap-3"><SectionHeading title="Related courses" subtitle="Explore more courses in this category." divider={false} /><Link to="/courses" className="mt-1 inline-flex items-center gap-1 text-sm font-bold text-[#7A1F2B] no-underline hover:underline">Browse courses <ArrowRight size={16} /></Link></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{related.map(item => <Link key={item.id} to={`/courses/${item.id}`} onClick={() => window.scrollTo(0, 0)} className="group overflow-hidden rounded-none border border-[#e8e2e5] text-inherit no-underline transition-shadow hover:shadow-md"><div className="aspect-video overflow-hidden bg-[#f6edef]">{safeUrl(item.image) ? <img src={safeUrl(item.image)} alt="" loading="lazy" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-[#7A1F2B]"><GraduationCap size={44} /></div>}</div><div className="p-4"><p className="m-0 text-xs text-[#77717c]">{item.category}</p><h3 className="mb-0 mt-2 font-[Manrope] text-base font-extrabold group-hover:text-[#7A1F2B]">{item.title}</h3>{item.price != null && String(item.price).trim() && Number.isFinite(Number(item.price)) && Number(item.price) >= 0 && <p className="mb-0 mt-3 text-sm font-extrabold text-[#7A1F2B]">{money(item.price)}</p>}</div></Link>)}</div></section>}
        </main>
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#e8e2e5] bg-white px-4 pt-3 shadow-[0_-6px_24px_#32101914] lg:hidden" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}><div className="mx-auto flex max-w-[720px] items-center justify-between gap-4"><div className="min-w-0"><p className="m-0 text-xs text-[#77717c]">{enrolled && installment?.remaining > 0 ? 'Installment balance' : enrolled ? 'Your course' : 'Course fee'}</p><strong className="block text-lg font-extrabold text-[#27222b]">{enrolled && installment?.remaining > 0 ? money(installment.remaining) : enrolled ? 'Enrolled' : money(currentPrice)}</strong></div><button type="button" disabled={enrolled && installment?.remaining > 0 && !installmentIsDue} onClick={enrolled && installmentIsDue ? payInstallment : buyNow} className={`${PRIMARY} flex-1 max-w-[240px] disabled:cursor-not-allowed disabled:opacity-50`}>{enrolled ? installment?.remaining > 0 ? installmentIsDue ? `Pay ${money(nextInstallmentAmount)}` : `Due ${dateLabel(installment.nextDueAt)}` : 'Continue learning' : 'Enroll now'} <ArrowRight size={17} /></button></div>{actionError && <p className="mb-0 mt-1 text-xs text-red-700" role="alert">{actionError}</p>}</div>
      </>}
      <div className={!loading && !error && course ? 'pb-24 lg:pb-0' : ''}><Footer /></div>
    </div>
  );
}

export default CourseDetailsPage;