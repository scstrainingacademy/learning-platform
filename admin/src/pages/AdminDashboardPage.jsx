import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight, BookOpen, Camera, Check, ChevronDown, ChevronFirst, ChevronLeft, ChevronRight, CircleAlert, ListFilter, LogOut,
  GraduationCap, LayoutDashboard, Menu, Pencil, Plus, RefreshCw, Search, Trash2, X,
  Activity, BadgePercent, BookOpenCheck, ClipboardList, Download, Eye, EyeOff, Inbox, LibraryBig, Megaphone, MessageSquare, Shield, Ticket, Users, UsersRound, Video, Wallet,
} from 'lucide-react';
import ReactCrop, { centerCrop, makeAspectCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { apiRequest, downloadAdminFile, getAdminBlob } from '../services/api.js';
import { getAdminToken } from '../auth/adminSession.js';
import { formatCourseTitle } from '../utils/courseTitle.js';
import CourseTitle from '../components/CourseTitle.jsx';

const AdminLiveClassManagement = lazy(() => import('../features/live-classes/AdminLiveClassManagement.jsx'));

 
const emptyCourse = {
  title: '', cardDescription: '', category: 'Design', level: '',
  courseType: 'online', duration: '', hours: '', lessons: 0,
  lectureDuration: '', assignmentDuration: '', projectDuration: '', practiceDuration: '',
  price: '', oldPrice: '',
  detailsPageHeading: '', detailsPageSubheading: '',
  image: '', color: 'lavender', status: '',
};

const emptyMockInterview = {
  type: 'Personal Interview', practiceFor: '', interviewDay: '', duration: '', oldPrice: 0, price: 0, interviewer: '', image: '',
  imagePositionX: 50, imagePositionY: 50, imageZoom: 1, status: 'published',
};

const panels = [
  ['analytics', 'Reports & analytics', Activity],
  ['learning', 'Course content', BookOpen],
  ['course-details', 'Course details', ClipboardList],
  ['learners', 'Learners & Enrollments', Users],
  ['payments', 'Orders & Promotions', Wallet],
  ['content', 'Content & Campaigns', Megaphone],
  ['support', 'Support & reviews', MessageSquare],
  ['settings', 'Settings & admin access', Shield],
];

const LEARNER_PAGE_SIZE = 10;
const SUPPORT_TABLE_PAGE_SIZE = 5;
const PROFILE_PHOTO_MAX_SIZE = 2 * 1024 * 1024;
const COURSE_COVER_ASPECT_RATIO = 16 / 9;

const rolePanels = {
  owner: panels.map(([id]) => id),
  course_manager: ['learning', 'course-details', 'learners', 'payments', 'content', 'support', 'settings'],
  support: ['learners', 'content', 'support', 'settings'],
  finance: ['analytics', 'payments', 'settings'],
  teacher: [],
};

const roleLabels = {
  owner: 'Owner',
  course_manager: 'Course manager',
  support: 'Support',
  finance: 'Finance',
  teacher: 'Teacher',
};

const ADMIN_VIEW_KEY = 'skillpath-admin-view';

async function loadAdminProfilePhoto(photoUrl) {
  if (!photoUrl) return '';
  const blob = await getAdminBlob('/api/admin-auth/account/profile/photo');
  return URL.createObjectURL(blob);
}

function ImageCropDialog({ file, error, uploading, onCancel, onApply, purpose = 'cover', aspect, maxOutputSize = 5 * 1024 * 1024 }) {
  const isProfilePhoto = purpose === 'profile-photo';
  const imageRef = useRef(null);
  const cropStageRef = useRef(null);
  const [imageSource, setImageSource] = useState('');
  const [imageDisplaySize, setImageDisplaySize] = useState({ width: 0, height: 0 });
  const [crop, setCrop] = useState({ unit: '%', x: 8, y: 8, width: 84, height: 84 });
  const [completedCrop, setCompletedCrop] = useState(null);
  const [cropError, setCropError] = useState('');

  useEffect(() => {
    const source = URL.createObjectURL(file);
    setImageSource(source);
    return () => URL.revokeObjectURL(source);
  }, [file]);

  const fitImageToStage = (event) => {
    const stage = cropStageRef.current;
    const image = event.currentTarget;
    if (!stage || !image.naturalWidth || !image.naturalHeight) return;
    const availableWidth = Math.max(1, stage.clientWidth - 32);
    const availableHeight = Math.max(1, stage.clientHeight - 32);
    const scale = Math.min(availableWidth / image.naturalWidth, availableHeight / image.naturalHeight);
    setImageDisplaySize({
      width: image.naturalWidth * scale,
      height: image.naturalHeight * scale,
    });
    if (aspect) {
      setCrop(centerCrop(
        makeAspectCrop({ unit: '%', width: 90 }, aspect, image.naturalWidth, image.naturalHeight),
        image.naturalWidth,
        image.naturalHeight,
      ));
      setCompletedCrop(null);
    }
  };

  const applyCrop = async () => {
    const image = imageRef.current;
    if (!image || !crop.width || !crop.height) return;
    setCropError('');
    try {
      const bounds = image.getBoundingClientRect();
      const scaleX = image.naturalWidth / bounds.width;
      const scaleY = image.naturalHeight / bounds.height;
      const cropPixels = completedCrop?.width && completedCrop?.height
        ? completedCrop
        : crop.unit === '%'
          ? {
              x: crop.x * bounds.width / 100,
              y: crop.y * bounds.height / 100,
              width: crop.width * bounds.width / 100,
              height: crop.height * bounds.height / 100,
            }
          : crop;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(cropPixels.width * scaleX);
      canvas.height = Math.round(cropPixels.height * scaleY);
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Image crop could not be created.');
      context.drawImage(
        image,
        Math.round(cropPixels.x * scaleX),
        Math.round(cropPixels.y * scaleY),
        canvas.width,
        canvas.height,
        0,
        0,
        canvas.width,
        canvas.height,
      );
      const outputType = file.type === 'image/png' ? 'image/png' : file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, outputType, 0.92));
      if (!blob) throw new Error('Cropped image could not be created.');
      if (blob.size > maxOutputSize) throw new Error(`Cropped image must be smaller than ${Math.floor(maxOutputSize / (1024 * 1024))} MB.`);
      const extension = blob.type === 'image/jpeg' ? 'jpg' : blob.type.split('/')[1] || 'png';
      const filePrefix = isProfilePhoto ? 'profile-photo' : purpose === 'teacher' ? 'teacher-photo' : purpose === 'banner' ? 'banner-crop' : 'cover-crop';
      await onApply(new File([blob], `${filePrefix}.${extension}`, { type: blob.type }));
    } catch (cropFailure) {
      setCropError(cropFailure.message);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-slate-950/60 p-4" role="dialog" aria-modal="true" aria-labelledby="image-crop-title">
      <section className="w-full max-w-3xl overflow-hidden rounded-xl bg-white shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
                <h2 className="m-0 text-base font-bold text-slate-900" id="image-crop-title">{isProfilePhoto ? 'Crop and adjust profile photo' : purpose === 'teacher' ? 'Crop and adjust teacher photo' : purpose === 'banner' ? 'Crop and adjust banner image' : 'Crop and adjust cover'}</h2>
            <p className="m-0 mt-1 text-xs text-slate-500">{aspect ? 'Course covers use a fixed 16:9 ratio. Resize or move the crop without changing its ratio.' : 'Drag the selection to reposition it, or resize it freely before applying.'}</p>
          </div>
          <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" disabled={uploading} onClick={onCancel} type="button" aria-label="Cancel image crop"><X size={18} /></button>
        </header>
        <div ref={cropStageRef} className="flex h-[55vh] min-h-[220px] w-full items-center justify-center overflow-auto bg-slate-50 p-4">
          {imageSource && (
            <ReactCrop
              className="max-w-full"
              crop={crop}
              aspect={aspect}
              minWidth={32}
              minHeight={32}
              onChange={(_, percentCrop) => { setCrop(percentCrop); setCropError(''); }}
              onComplete={(pixelCrop) => setCompletedCrop(pixelCrop)}
            >
              <img
                ref={imageRef}
                alt={`Select the area to use as the ${isProfilePhoto ? 'profile photo' : purpose === 'banner' ? 'banner image' : 'cover image'}`}
                className="block max-w-full"
                height={imageDisplaySize.height || undefined}
                onError={() => setCropError('This image could not be opened. Please choose another file.')}
                onLoad={fitImageToStage}
                src={imageSource}
                style={imageDisplaySize.width ? { width: imageDisplaySize.width, height: imageDisplaySize.height } : undefined}
                width={imageDisplaySize.width || undefined}
              />
            </ReactCrop>
          )}
        </div>
        {(cropError || error) && <p className="m-0 px-5 pt-3 text-sm text-red-700" role="alert">{cropError || error}</p>}
        <footer className="flex justify-end gap-3 border-t border-slate-200 px-5 py-4">
          <button className={softButtonClass} disabled={uploading} onClick={onCancel} type="button">Cancel</button>
          <button className={buttonClass} disabled={uploading || !crop.width} onClick={applyCrop} type="button">
            {uploading ? 'Uploading…' : isProfilePhoto ? 'Apply crop' : 'Crop and upload'}
          </button>
        </footer>
      </section>
    </div>
  );
}

function getInitialAdminView() {
  const savedView = window.history.state?.adminView || sessionStorage.getItem(ADMIN_VIEW_KEY);
  const validViews = new Set([
    'overview',
    'courses',
    'homepage-courses',
    'teachers',
    'learners',
    'enrollments',
    'live-classes',
    ...panels.map(([id]) => `tools:${id}`),
  ]);
  return validViews.has(savedView) ? savedView : 'overview';
}

/* ------------------------------------------------------------------ */
/*  Shared style tokens                                                */
/* ------------------------------------------------------------------ */

const labelClass = 'grid gap-1.5 text-xs font-medium text-slate-600';
const inputClass = 'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10 disabled:bg-slate-50 disabled:text-slate-500';
const buttonClass = 'inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-violet-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-500/30 disabled:cursor-not-allowed disabled:opacity-50';
const softButtonClass = 'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-400/20 disabled:cursor-not-allowed disabled:opacity-50';
const dangerButtonClass = 'inline-flex items-center justify-center gap-2 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-sm font-semibold text-rose-600 shadow-sm transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-400/20 disabled:cursor-not-allowed disabled:opacity-50';
const linkClass = 'text-xs font-semibold text-violet-700 transition hover:text-violet-900 hover:underline';
const dangerLinkClass = 'text-xs font-semibold text-rose-600 transition hover:text-rose-800 hover:underline';
const iconButtonClass = 'grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-500/20';

const navbarRingStyle = {
  padding: '6px',
  WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
  WebkitMaskComposite: 'xor',
  mask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
  maskComposite: 'exclude',
  background: 'linear-gradient(90deg, #7A1F2B 0%, #A52A32 22%, #D34B2F 48%, #E97832 68%, #C94C2D 84%, #7A1F2B 100%)',
};

const navbarRingFadeMask = {
  WebkitMaskImage: 'linear-gradient(#000, #000), linear-gradient(to right, #000, transparent), linear-gradient(to left, #000, transparent)',
  maskImage: 'linear-gradient(#000, #000), linear-gradient(to right, #000, transparent), linear-gradient(to left, #000, transparent)',
  WebkitMaskSize: '100% calc(100% - 28px), 90px 30px, 90px 30px',
  maskSize: '100% calc(100% - 28px), 90px 30px, 90px 30px',
  WebkitMaskPosition: 'top left, bottom left, bottom right',
  maskPosition: 'top left, bottom left, bottom right',
  WebkitMaskRepeat: 'no-repeat',
  maskRepeat: 'no-repeat',
};

const badgeTones = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  rose: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  slate: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  violet: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  blue: 'bg-sky-50 text-sky-700 ring-sky-600/20',
};

function statusTone(status) {
  const value = String(status || '').toLowerCase();
  if (['published', 'active', 'paid', 'approved', 'resolved', 'configured'].includes(value)) return 'green';
  if (['draft', 'pending', 'open', 'in_progress', 'partially_refunded', 'normal'].includes(value)) return 'amber';
  if (['suspended', 'disabled', 'failed', 'rejected', 'urgent', 'high'].includes(value)) return 'rose';
  return 'slate';
}

function supportTicketStatusTone(status) {
  const tones = {
    open: 'amber',
    in_progress: 'blue',
    resolved: 'green',
    closed: 'rose',
  };
  return tones[String(status || '').toLowerCase()] || 'slate';
}

function maskSupportIdentifier(identifier) {
  const value = String(identifier || '').trim();
  if (value.includes('@')) {
    const [localPart, domain] = value.split('@');
    return `${localPart.slice(0, 1)}***@${domain}`;
  }
  return `${'*'.repeat(Math.max(0, value.length - 4))}${value.slice(-4)}`;
}

function formatDateInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function dateInputBoundaryToIso(value, isEndOfDay = false) {
  const time = isEndOfDay ? '23:59:59.999' : '00:00:00';
  return new Date(`${value}T${time}`).toISOString();
}

function getAnalyticsPeriodRange(period, now = new Date()) {
  if (period === 'sixMonths') {
    return {
      from: new Date(now.getFullYear(), now.getMonth() - 5, 1),
      to: new Date(now.getFullYear(), now.getMonth() + 1, 0),
    };
  }
  if (period === 'year') {
    return {
      from: new Date(now.getFullYear(), 0, 1),
      to: new Date(now.getFullYear(), 11, 31),
    };
  }
  return {
    from: new Date(now.getFullYear(), now.getMonth(), 1),
    to: new Date(now.getFullYear(), now.getMonth() + 1, 0),
  };
}

function buildTrendSeries(dailyItems, valueKey, period, fromValue, toValue) {
  const from = fromValue ? new Date(`${fromValue}T00:00:00`) : getAnalyticsPeriodRange(period).from;
  const to = toValue ? new Date(`${toValue}T00:00:00`) : getAnalyticsPeriodRange(period).to;
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to) return [];

  const dayCount = Math.round((new Date(to.getFullYear(), to.getMonth(), to.getDate()) - new Date(from.getFullYear(), from.getMonth(), from.getDate())) / 86400000) + 1;
  const groupByMonth = period === 'sixMonths' || period === 'year' || (period === 'custom' && dayCount > 62);
  const totals = new Map();
  dailyItems.forEach((item) => {
    const dateKey = String(item._id || '').slice(0, 10);
    if (!dateKey) return;
    const key = groupByMonth ? dateKey.slice(0, 7) : dateKey;
    totals.set(key, (totals.get(key) || 0) + Number(item[valueKey] || 0));
  });

  const series = [];
  let cursor = new Date(from.getFullYear(), groupByMonth ? from.getMonth() : from.getMonth(), groupByMonth ? 1 : from.getDate());
  const end = new Date(to.getFullYear(), to.getMonth(), groupByMonth ? 1 : to.getDate());
  while (cursor <= end) {
    const key = groupByMonth
      ? `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`
      : formatDateInput(cursor);
    const label = groupByMonth
      ? cursor.toLocaleDateString('en-IN', { month: 'short' })
      : String(cursor.getDate());
    const detail = groupByMonth
      ? cursor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
      : cursor.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    series.push({ key, label, detail, value: totals.get(key) || 0 });
    if (groupByMonth) cursor.setMonth(cursor.getMonth() + 1);
    else cursor.setDate(cursor.getDate() + 1);
  }
  return series;
}

function formatAdminDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '—';
}

function formatAdminCurrency(value, currency = 'INR') {
  const amount = Number(value);
  return value !== null && value !== undefined && Number.isFinite(amount)
    ? new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount)
    : 'Not recorded';
}

function formatSupportIssuePreview(issue) {
  const words = String(issue || '').trim().split(/\s+/).filter(Boolean);
  return words.length > 5 ? `${words.slice(0, 4).join(' ')}...` : words.join(' ');
}

/* ------------------------------------------------------------------ */
/*  Shared UI building blocks                                          */
/* ------------------------------------------------------------------ */

function Badge({ tone = 'slate', children, sharpCorners = false }) {
  return <span className={`inline-flex items-center whitespace-nowrap ${sharpCorners ? 'rounded-none' : 'rounded-full'} px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${badgeTones[tone] || badgeTones.slate}`}>{children}</span>;
}

function Banner({ tone = 'error', children, onDismiss, sharpCorners = false }) {
  const isError = tone === 'error';
  const Icon = isError ? CircleAlert : Check;
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;

  useEffect(() => {
    const timer = window.setTimeout(() => dismissRef.current?.(), 2000);
    return () => window.clearTimeout(timer);
  }, [children]);

  return (
    <div className={`flex items-start gap-3 ${sharpCorners ? 'rounded-none' : 'rounded-xl'} border px-4 py-3 text-sm ${isError ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`} role={isError ? 'alert' : 'status'}>
      <Icon className="mt-0.5 shrink-0" size={18} />
      <span className="flex-1">{children}</span>
      {onDismiss && <button aria-label="Dismiss message" className={`${sharpCorners ? 'rounded-none' : 'rounded'} p-0.5 opacity-70 transition hover:opacity-100`} onClick={onDismiss} type="button"><X size={16} /></button>}
    </div>
  );
}

function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="m-0 text-xs font-semibold uppercase tracking-wider text-violet-600">{eyebrow}</p>}
        <h1 className="m-0 mt-1 font-[Manrope,sans-serif] text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">{title}</h1>
        {description && <p className="m-0 mt-1.5 text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

function Card({ title, description, icon: Icon, actions, children, className = '', bodyClassName = 'p-5', sharpCorners = false }) {
  return (
    <section className={`overflow-hidden ${sharpCorners ? 'rounded-none' : 'rounded-2xl'} border border-slate-200 bg-white shadow-sm ${className}`}>
      {title && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            {Icon && <span className={`grid h-9 w-9 shrink-0 place-items-center ${sharpCorners ? 'rounded-none' : 'rounded-lg'} bg-violet-50 text-violet-600`}><Icon size={18} /></span>}
            <div className="min-w-0">
              <h2 className="m-0 font-[Manrope,sans-serif] text-base font-bold text-slate-900">{title}</h2>
              {description && <p className="m-0 mt-0.5 text-xs text-slate-500">{description}</p>}
            </div>
          </div>
          {actions}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

function EmptyState({ icon: Icon = Inbox, title, description }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-slate-100 text-slate-400"><Icon size={22} /></span>
      <p className="m-0 mt-3 text-sm font-semibold text-slate-700">{title}</p>
      {description && <p className="m-0 mt-1 max-w-sm text-xs text-slate-500">{description}</p>}
    </div>
  );
}

function SkeletonTable({ columns, rows = 5, title, sharp = false, avatars = false, minWidth = '640px' }) {
  const widths = ['w-3/4', 'w-2/3', 'w-1/2', 'w-4/5', 'w-3/5'];
  return (
    <div className={`overflow-hidden border border-slate-200 bg-white ${sharp ? '' : 'rounded-xl'}`}>
      {title && <div className="border-b border-slate-100 px-4 py-3"><div className="h-4 w-28 rounded bg-slate-200" /></div>}
      <div className="overflow-x-auto overscroll-x-contain">
        <table className={`w-full border-collapse ${minWidth === '900px' ? 'min-w-[900px]' : minWidth === '760px' ? 'min-w-[760px]' : 'min-w-[640px]'}`}>
          <thead>
            <tr>{Array.from({ length: columns }, (_, index) => <th className="border-b border-slate-200 px-4 py-3" key={index}><div className="h-2.5 w-3/4 rounded bg-slate-200" /></th>)}</tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }, (_, row) => (
              <tr className="border-b border-slate-100" key={row}>
                {Array.from({ length: columns }, (_, column) => (
                  <td className="px-4 py-3" key={column}>
                    <div className="flex items-center gap-2">
                      {avatars && column === 0 && <span className="size-8 shrink-0 rounded-full bg-slate-100" />}
                      <span className={`block h-3 rounded bg-slate-100 ${widths[(row + column) % widths.length]}`} />
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SkeletonPanel({ className = '', lines = 4 }) {
  return (
    <div className={`space-y-4 rounded-xl border border-slate-200 bg-white p-5 ${className}`}>
      <div className="h-5 w-36 rounded bg-slate-200" />
      {Array.from({ length: lines }, (_, index) => <div className={`h-9 rounded bg-slate-100 ${index === 0 ? 'w-full' : ''}`} key={index} />)}
    </div>
  );
}

function AdminSectionSkeleton({ view, showHeader = true }) {
  const isOverview = view === 'overview';
  const headerAction = view === 'courses' || view === 'homepage-courses'
    ? 'h-9 w-28'
    : view === 'enrollments'
      ? 'h-6 w-20'
      : view.startsWith('tools:')
        ? 'h-9 w-24'
        : '';
  const header = showHeader && (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-2">
        <div className="h-7 w-52 rounded bg-slate-200" />
        <div className="h-4 w-72 max-w-full rounded bg-slate-100" />
      </div>
      {headerAction && <div className={`${headerAction} rounded-lg bg-slate-100`} />}
    </div>
  );

  let content;
  if (isOverview) {
    content = (
      <>
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((item) => <div className="h-16 rounded-lg bg-slate-100" key={item} />)}
        </div>
        <div className="grid gap-6 border-t border-slate-200 pt-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(320px,1.1fr)]">
          <div className="min-h-64 space-y-4 lg:border-r lg:border-slate-200 lg:pr-8">
            <div className="h-6 w-44 rounded bg-slate-200" />
            {[0, 1, 2, 3, 4].map((item) => <div className="h-10 border-b border-slate-100 bg-slate-50" key={item} />)}
          </div>
          <div className="min-h-64 space-y-4 lg:pl-8">
            <div className="h-6 w-36 rounded bg-slate-200" />
            {[0, 1, 2, 3].map((item) => <div className="h-12 border-b border-slate-100 bg-slate-50" key={item} />)}
          </div>
        </div>
      </>
    );
  } else if (view === 'courses') {
    content = (
      <>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-300 px-4 py-3">
          <div className="space-y-2"><div className="h-5 w-28 rounded bg-slate-200" /><div className="h-3 w-40 rounded bg-slate-100" /></div>
          <div className="h-10 w-full rounded-lg bg-slate-100 sm:w-72" />
        </div>
        <div className="grid gap-4 p-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((item) => (
            <div className="overflow-hidden border border-slate-200 bg-white" key={item}>
              <div className="h-32 bg-slate-100" />
              <div className="space-y-3 p-3">
                <div className="h-4 w-3/4 rounded bg-slate-200" />
                <div className="h-3 w-1/2 rounded bg-slate-100" />
                <div className="h-3 w-full rounded bg-slate-100" />
                <div className="h-3 w-2/3 rounded bg-slate-100" />
                <div className="h-8 border-t border-slate-100 pt-2"><div className="h-4 w-20 rounded bg-slate-100" /></div>
              </div>
            </div>
          ))}
        </div>
      </>
    );
  } else if (view === 'learners') {
    content = (
      <>
        <div className="h-10 w-full rounded-lg bg-slate-100 sm:w-72" />
        <SkeletonTable columns={6} rows={7} sharp avatars minWidth="900px" />
      </>
    );
  } else if (view === 'enrollments') {
    content = <SkeletonTable columns={2} rows={7} minWidth="640px" />;
  } else if (view === 'tools:analytics') {
    content = (
      <div className="space-y-6">
        <SkeletonPanel className="min-h-32" lines={2} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{[0, 1, 2, 3, 4].map((item) => <div className="h-24 rounded-2xl border border-slate-200 bg-white p-5" key={item}><div className="h-3 w-20 rounded bg-slate-100" /><div className="mt-4 h-6 w-24 rounded bg-slate-200" /></div>)}</div>
        <div className="grid gap-4 lg:grid-cols-2"><SkeletonPanel className="h-64" lines={1} /><SkeletonPanel className="h-64" lines={1} /></div>
        <div className="grid gap-4 xl:grid-cols-2"><SkeletonTable columns={3} rows={4} title=" " /><SkeletonTable columns={3} rows={4} title=" " /></div>
      </div>
    );
  } else if (view === 'tools:learning') {
    content = (
      <div className="grid items-start gap-6 xl:grid-cols-[300px_minmax(0,1fr)]">
        <div className="space-y-4"><SkeletonPanel lines={4} /><SkeletonPanel lines={3} /></div>
        <div className="space-y-6"><SkeletonPanel lines={5} /><SkeletonTable columns={4} rows={4} title=" " /><SkeletonPanel lines={3} /></div>
      </div>
    );
  } else if (view === 'tools:learners') {
    content = (
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <div className="space-y-4"><div className="flex gap-2"><div className="h-10 flex-1 rounded-lg bg-slate-100" /><div className="h-10 w-24 rounded-lg bg-slate-200" /></div><SkeletonTable columns={5} rows={5} title=" " /></div>
          <div className="space-y-4"><div className="h-10 rounded-lg bg-slate-100" /><SkeletonTable columns={5} rows={4} title=" " /></div>
        </div>
        <div className="space-y-4"><SkeletonPanel lines={4} /><SkeletonPanel lines={3} /></div>
      </div>
    );
  } else if (view === 'tools:payments') {
    content = (
      <div className="space-y-6">
        <div className="grid gap-6 xl:grid-cols-2"><SkeletonPanel lines={5} /><SkeletonPanel lines={4} /></div>
        <SkeletonTable columns={5} rows={4} title=" " />
        <SkeletonTable columns={6} rows={6} title=" " />
      </div>
    );
  } else if (view === 'tools:content') {
    content = (
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6"><SkeletonPanel lines={6} /><SkeletonPanel lines={4} /><SkeletonPanel lines={4} /></div>
        <SkeletonPanel lines={6} />
      </div>
    );
  } else if (view === 'tools:support') {
    content = (
      <div className="grid items-start gap-6 xl:grid-cols-2">
        {[0, 1].map((column) => <div className="space-y-4" key={column}><div className="h-6 w-52 rounded bg-slate-200" />{[0, 1, 2].map((item) => <SkeletonPanel className="min-h-40" key={item} lines={3} />)}</div>)}
      </div>
    );
  } else if (view === 'tools:settings') {
    content = (
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <SkeletonPanel lines={7} />
        <SkeletonPanel lines={6} />
      </div>
    );
  } else {
    content = <div className="grid gap-6 md:grid-cols-2"><SkeletonPanel lines={5} /><SkeletonPanel lines={4} /></div>;
  }

  return (
    <div aria-label="Loading admin section" className="animate-pulse space-y-6" role="status">
      {header}
      {content}
    </div>
  );
}

function Avatar({ name }) {
  const letters = String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || '?';
  return <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-violet-100 text-xs font-bold text-violet-700">{letters}</span>;
}

function Field({ label, value, onChange, type = 'text', required = false, className = '', ...props }) {
  const [showPassword, setShowPassword] = useState(false);
  if (type === 'password') {
    return (
      <label className={labelClass}>
        <span>{label}{required && <span className="text-rose-500"> *</span>}</span>
        <div className="relative">
          <input
            className={`${inputClass} !pr-11 ${className}`}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            type={showPassword ? 'text' : 'password'}
            required={required}
            {...props}
          />
          <button
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            onClick={() => setShowPassword((visible) => !visible)}
            type="button"
          >
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>
      </label>
    );
  }

  return (
    <label className={labelClass}>
      <span>{label}{required && <span className="text-rose-500"> *</span>}</span>
      <input className={`${inputClass} ${className}`} value={value} onChange={(event) => onChange(event.target.value)} type={type} required={required} {...props} />
    </label>
  );
}

function ReadOnlyField({ label, value, className = '' }) {
  const displayValue = String(value ?? '').trim();
  return (
    <div className={`${labelClass} ${className}`}>
      <span>{label}</span>
      <p className="m-0 min-h-9 py-2 text-sm font-normal leading-5 text-slate-700 whitespace-pre-wrap">
        {displayValue || <span className="text-slate-400">Not set</span>}
      </p>
    </div>
  );
}

function OperationsForm({ children, onSubmit }) {
  return <form className="grid gap-4 sm:grid-cols-2" onSubmit={onSubmit}>{children}</form>;
}

function DataTable({ title, headers, children, compact = false, className = '' }) {
  return (
    <div className={`min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white ${className}`}>
      {title && <div className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">{title}</div>}
      <div className={compact ? 'w-full' : 'overflow-x-auto overscroll-x-contain'}>
        <table className={`w-full border-collapse text-left ${compact ? 'table-fixed text-xs' : 'min-w-[640px] text-sm'}`}>
          <thead className={`${compact ? 'bg-slate-100 text-slate-600' : 'bg-slate-50 text-slate-500'} font-semibold uppercase tracking-wider ${compact ? 'text-[10px]' : 'text-[11px]'}`}>
            <tr>{headers.map((header) => <th className={`${compact ? 'whitespace-normal px-2 py-2' : 'whitespace-nowrap px-4 py-3'}`} key={header}>{header}</th>)}</tr>
          </thead>
          <tbody className={`divide-y divide-slate-100 ${compact ? '[&_td]:break-words [&_td]:px-2 [&_td]:py-2 [&_td]:text-xs' : ''}`}>{children}</tbody>
        </table>
      </div>
    </div>
  );
}

function Cell({ children, className = '' }) {
  return <td className={`px-4 py-3 align-middle text-slate-700 ${className}`}>{children}</td>;
}

function EmptyRow({ cols, children }) {
  return <tr><td className="px-4 py-10 text-center text-sm text-slate-400" colSpan={cols}>{children}</td></tr>;
}

function NavItem({ icon: Icon, label, count, active, collapsed = false, onClick }) {
  return (
    <button
      aria-current={active ? 'page' : undefined}
      aria-label={collapsed ? label : undefined}
      className={`group flex h-10 w-full items-center rounded-lg text-sm font-medium transition-[background-color,color,padding,gap] duration-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-500/20 ${collapsed ? 'justify-center px-0' : 'gap-3 px-3'} ${active ? 'bg-violet-50 text-violet-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}
      onClick={onClick}
      title={collapsed ? label : undefined}
      type="button"
    >
      <Icon className={`shrink-0 ${active ? 'text-violet-600' : 'text-slate-400 group-hover:text-slate-600'}`} size={18} />
      <span className={`overflow-hidden whitespace-nowrap text-left transition-[max-width,opacity] duration-200 ${collapsed ? 'max-w-0 flex-1 opacity-0' : 'max-w-48 flex-1 opacity-100'}`}>{label}</span>
      {count !== undefined && <span className={`overflow-hidden whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold transition-[max-width,opacity,padding] duration-200 ${collapsed ? 'max-w-0 px-0 opacity-0' : 'max-w-12 opacity-100'} ${active ? 'bg-violet-100 text-violet-700' : 'bg-slate-100 text-slate-500'}`}>{count}</span>}
    </button>
  );
}

function NavGroup({ label, children, collapsed = false }) {
  return (
    <div className="mt-6 first:mt-0">
      <p className={`m-0 mb-2 overflow-hidden whitespace-nowrap px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 transition-[height,opacity] duration-200 ${collapsed ? 'h-0 opacity-0' : 'h-4 opacity-100'}`}>{label}</p>
      <div className="grid gap-0.5">{children}</div>
    </div>
  );
}

function LearnerPhoto({ learner, onError, className = '' }) {
  const [src, setSrc] = useState('');
  const initials = (learner.name || 'U').slice(0, 2).toUpperCase();

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl = '';
    const token = getAdminToken();

    fetch(`/api/admin/learners/${encodeURIComponent(learner.id)}/avatar`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal: controller.signal,
    }).then(async (response) => {
      if (response.status === 404) return null;
      if (response.status === 401) window.dispatchEvent(new Event('admin-session-expired'));
      if (!response.ok) {
        let message = 'Could not load learner profile photo.';
        try {
          const data = await response.json();
          message = data.error || message;
        } catch (error) {
          if (!(error instanceof SyntaxError)) throw error;
        }
        throw new Error(message);
      }
      return response.blob();
    }).then((blob) => {
      if (!blob) return;
      objectUrl = URL.createObjectURL(blob);
      setSrc(objectUrl);
    }).catch((error) => {
      if (error.name !== 'AbortError') onError(error);
    });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [learner.id, onError]);

  return (
    <span className={className || 'grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full bg-slate-100 text-[10px] font-bold text-slate-700'}>
      {src
        ? <img alt="" className="h-full w-full object-cover" src={src} />
        : initials}
    </span>
  );
}

function AdminDashboardPage({ onLogout, pageContent = null, initialView }) {
  const [courses, setCourses] = useState([]);
  const [mockInterviews, setMockInterviews] = useState([]);
  const [homepageCourseIds, setHomepageCourseIds] = useState([]);
  const [homepageCourseSelection, setHomepageCourseSelection] = useState([]);
  const [homepageCourseQuery, setHomepageCourseQuery] = useState('');
  const [homepageCoursePage, setHomepageCoursePage] = useState(1);
  const [savingHomepageCourses, setSavingHomepageCourses] = useState(false);
  const [courseForm, setCourseForm] = useState(emptyCourse);
  const [editingId, setEditingId] = useState(null);
  const [overview, setOverview] = useState({ courses: 0, learners: 0, enrollments: 0, revenue: 0, orders: 0, openSupportTickets: 0, recentActivity: [] });
  const [adminRole, setAdminRole] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminProfileName, setAdminProfileName] = useState('');
  const [adminProfilePhoto, setAdminProfilePhoto] = useState('');
  const [profileEditorOpen, setProfileEditorOpen] = useState(false);
  const [profileNameDraft, setProfileNameDraft] = useState('');
  const [profilePhotoFile, setProfilePhotoFile] = useState(null);
  const [profilePhotoPreview, setProfilePhotoPreview] = useState('');
  const [profileError, setProfileError] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profilePhotoDeleting, setProfilePhotoDeleting] = useState(false);
  const [learners, setLearners] = useState([]);
  const [learnerPage, setLearnerPage] = useState(1);
  const [learnerTotal, setLearnerTotal] = useState(0);
  const [learnerListLoading, setLearnerListLoading] = useState(false);
  const [learnerQuery, setLearnerQuery] = useState('');
  const [enrollments, setEnrollments] = useState([]);
  const [enrollmentQuery, setEnrollmentQuery] = useState('');
  const [selectedEnrollmentLearner, setSelectedEnrollmentLearner] = useState(null);
  const [enrollmentLearnerLoading, setEnrollmentLearnerLoading] = useState(false);
  const [enrollmentCoursePage, setEnrollmentCoursePage] = useState(1);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [view, setView] = useState(initialView || getInitialAdminView);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(() => window.scrollY > 32);
  const [courseDrawerOpen, setCourseDrawerOpen] = useState(false);
  const [mockInterviewDrawerOpen, setMockInterviewDrawerOpen] = useState(false);
  const [mockInterviewForm, setMockInterviewForm] = useState(emptyMockInterview);
  const [imageCropRequest, setImageCropRequest] = useState(null);
  const [imageUploading, setImageUploading] = useState(false);
  const [editingMockInterviewId, setEditingMockInterviewId] = useState(null);
  const [teachers, setTeachers] = useState([]);
  const [teacherDrawerOpen, setTeacherDrawerOpen] = useState(false);
  const [editingTeacherId, setEditingTeacherId] = useState('');
  const [teacherSaving, setTeacherSaving] = useState(false);
  const [teacherError, setTeacherError] = useState('');
  const [teacherPhotoUploading, setTeacherPhotoUploading] = useState(false);
  const [teacherPhotoMenuOpen, setTeacherPhotoMenuOpen] = useState(false);
  const [teacherForm, setTeacherForm] = useState({
    name: '', post: '', experience: '', photo: '', status: 'published', featured: false,
  });
  const [courseSectionTab, setCourseSectionTab] = useState('courses');
  const [editingSections, setEditingSections] = useState([]);
  const [editingSectionId, setEditingSectionId] = useState('');
  const [editingSectionsOpen, setEditingSectionsOpen] = useState(false);
  const [editingSectionsLoading, setEditingSectionsLoading] = useState(false);
  const [removingSectionId, setRemovingSectionId] = useState('');
  const [recentActivityPage, setRecentActivityPage] = useState(1);
  const [coursePage, setCoursePage] = useState(1);
  const [selectedLearnerProfile, setSelectedLearnerProfile] = useState(null);
  const [learnerProfileLoading, setLearnerProfileLoading] = useState(false);
  const learnerSearchInitialized = useRef(false);
  const enrollmentLearnerRequest = useRef(0);
  const handleLearnerPhotoError = useCallback((photoError) => setError(photoError.message), []);
  const adminNameForDisplay = adminProfileName.trim() || adminEmail.split('@')[0] || 'Platform admin';
  const adminInitials = adminNameForDisplay.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'AD';

  useEffect(() => {
    if (!profilePhotoFile) {
      setProfilePhotoPreview('');
      return undefined;
    }
    const previewUrl = URL.createObjectURL(profilePhotoFile);
    setProfilePhotoPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [profilePhotoFile]);

  useEffect(() => () => {
    if (adminProfilePhoto.startsWith('blob:')) URL.revokeObjectURL(adminProfilePhoto);
  }, [adminProfilePhoto]);

  const refresh = async () => {
    setLoading(true);
    setError('');
    try {
      const { admin } = await apiRequest('/api/admin-auth/me');
      setAdminRole(admin.role);
      setAdminEmail(admin.email);
      const profile = await apiRequest('/api/admin-auth/account/profile');
      setAdminProfileName(profile.name || '');
      try {
        setAdminProfilePhoto(await loadAdminProfilePhoto(profile.photoUrl));
      } catch (photoError) {
        setAdminProfilePhoto('');
        setError(photoError.message);
      }
      const canManageCatalog = ['owner', 'course_manager'].includes(admin.role);
      const canManageLearners = ['owner', 'course_manager', 'support'].includes(admin.role);
      const canViewEnrollments = ['owner', 'course_manager', 'support', 'finance'].includes(admin.role);
      const [courseData, mockInterviewData, overviewData, learnerData, enrollmentData, homepageCourses, teacherData] = await Promise.all([
        canManageCatalog ? apiRequest('/api/courses/admin') : Promise.resolve([]),
        canManageCatalog ? apiRequest('/api/mock-interviews/admin') : Promise.resolve([]),
        apiRequest('/api/admin/overview'),
        canManageLearners
          ? apiRequest(`/api/admin/learners?page=1&limit=${LEARNER_PAGE_SIZE}`)
          : Promise.resolve({ learners: [], page: 1, total: 0 }),
        canViewEnrollments ? apiRequest('/api/admin/enrollments') : Promise.resolve({ enrollments: [] }),
        canManageCatalog ? apiRequest('/api/courses/admin/homepage-featured') : Promise.resolve({ courseIds: [] }),
        canManageCatalog ? apiRequest('/api/admin/platform/content/teachers') : Promise.resolve({ items: [] }),
      ]);
      setCourses(courseData);
      setMockInterviews(mockInterviewData);
      setTeachers(teacherData.items || []);
      setHomepageCourseIds(homepageCourses.courseIds);
      setHomepageCourseSelection(homepageCourses.courseIds);
      setOverview(overviewData);
      setLearners(learnerData.learners);
      setLearnerPage(learnerData.page || 1);
      setLearnerTotal(learnerData.total || 0);
      setEnrollments(enrollmentData.enrollments);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  const openProfileEditor = () => {
    setProfileNameDraft(adminProfileName);
    setProfilePhotoFile(null);
    setProfileError('');
    setProfileEditorOpen(true);
    setProfileOpen(false);
  };

  const saveAdminProfile = async (event) => {
    event.preventDefault();
    setProfileSaving(true);
    setProfileError('');
    try {
      const formData = new FormData();
      formData.append('name', profileNameDraft.trim());
      if (profilePhotoFile) formData.append('avatar', profilePhotoFile);
      const profile = await apiRequest('/api/admin-auth/account/profile', { method: 'PATCH', body: formData });
      setAdminProfileName(profile.name || '');
      setAdminProfilePhoto(await loadAdminProfilePhoto(profile.photoUrl));
      setProfilePhotoFile(null);
      setProfileEditorOpen(false);
      setNotice('Profile updated successfully.');
    } catch (requestError) {
      setProfileError(requestError.message);
    } finally {
      setProfileSaving(false);
    }
  };

  const removeAdminProfilePhoto = async () => {
    setProfilePhotoDeleting(true);
    setProfileError('');
    try {
      const profile = await apiRequest('/api/admin-auth/account/profile/photo', { method: 'DELETE' });
      setAdminProfileName(profile.name || '');
      setAdminProfilePhoto(await loadAdminProfilePhoto(profile.photoUrl));
      setProfilePhotoFile(null);
      setNotice('Profile photo deleted.');
    } catch (requestError) {
      setProfileError(requestError.message);
    } finally {
      setProfilePhotoDeleting(false);
    }
  };

  const openEnrollmentLearner = async (enrollment) => {
    if (!enrollment.learnerId) return;
    const requestId = enrollmentLearnerRequest.current + 1;
    enrollmentLearnerRequest.current = requestId;
    setEnrollmentCoursePage(1);
    setError('');
    setEnrollmentLearnerLoading(true);
    setSelectedEnrollmentLearner({
      learner: { id: enrollment.learnerId, name: enrollment.learnerName, identifier: enrollment.learnerIdentifier },
      enrollments: null,
    });
    try {
      const details = await apiRequest(`/api/admin/enrollments/learners/${encodeURIComponent(enrollment.learnerId)}`);
      if (enrollmentLearnerRequest.current === requestId) setSelectedEnrollmentLearner(details);
    } catch (requestError) {
      if (enrollmentLearnerRequest.current === requestId) {
        setSelectedEnrollmentLearner(null);
        setError(requestError.message);
      }
    } finally {
      if (enrollmentLearnerRequest.current === requestId) setEnrollmentLearnerLoading(false);
    }
  };

  const closeEnrollmentLearner = () => {
    enrollmentLearnerRequest.current += 1;
    setSelectedEnrollmentLearner(null);
    setEnrollmentLearnerLoading(false);
  };

  const openTeacherDrawer = (teacher = null) => {
    setEditingTeacherId(teacher?.id || '');
    setTeacherPhotoMenuOpen(false);
    setTeacherForm({
      name: teacher?.name || '',
      post: teacher?.post || '',
      experience: teacher?.experience || '',
      photo: teacher?.photo || '',
      status: teacher?.status || 'published',
      featured: teacher?.featured === true,
    });
    setTeacherError('');
    setTeacherDrawerOpen(true);
  };

  const uploadTeacherPhoto = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setTeacherError('Teacher photo must be a JPEG, PNG, or WebP image smaller than 5 MB.');
      return;
    }
    setTeacherError('');
    setImageCropRequest({ file, target: 'teacher' });
  };

  const saveTeacher = async (event) => {
    event.preventDefault();
    setTeacherSaving(true);
    setTeacherError('');
    try {
      if (teacherForm.featured && !editingTeacherId && teachers.filter((teacher) => teacher.featured).length >= 5) {
        throw new Error('You can show only 5 teachers on the home page.');
      }
      const payload = {
        ...teacherForm,
        featuredOrder: teacherForm.featured
          ? (editingTeacherId
            ? (teachers.find((teacher) => teacher.id === editingTeacherId)?.featuredOrder || 0)
            : teachers.filter((teacher) => teacher.featured).length)
          : 0,
        publishAt: new Date().toISOString(),
      };
      const requestOptions = {
        method: editingTeacherId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      };
      const saved = editingTeacherId
        ? await apiRequest(`/api/admin/platform/content/teachers/${editingTeacherId}`, requestOptions)
        : await apiRequest('/api/admin/platform/content/teachers', requestOptions);
      setTeachers((current) => editingTeacherId
        ? current.map((teacher) => (teacher.id === editingTeacherId ? saved : teacher))
        : [saved, ...current]);
      setTeacherDrawerOpen(false);
      setNotice(editingTeacherId ? 'Teacher updated successfully.' : 'Teacher added successfully.');
    } catch (saveError) {
      setTeacherError(saveError.message);
    } finally {
      setTeacherSaving(false);
    }
  };

  const deleteTeacher = async (teacher) => {
    if (!window.confirm(`Delete ${teacher.name}?`)) return;
    try {
      await apiRequest(`/api/admin/platform/content/teachers/${teacher.id}`, { method: 'DELETE' });
      setTeachers((current) => current.filter((item) => item.id !== teacher.id));
      setNotice('Teacher deleted.');
    } catch (deleteError) {
      setError(deleteError.message);
    }
  };

  const toggleTeacherHomepage = async (teacher) => {
    const featuredTeachers = teachers.filter((item) => item.featured);
    if (!teacher.featured && featuredTeachers.length >= 5) {
      setError('You can show only 5 teachers on the home page.');
      return;
    }
    const nextFeatured = !teacher.featured;
    const nextOrder = nextFeatured
      ? featuredTeachers.length
      : 0;
    try {
      const saved = await apiRequest(`/api/admin/platform/content/teachers/${teacher.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ featured: nextFeatured, featuredOrder: nextOrder }),
      });
      setTeachers((current) => current.map((item) => (item.id === teacher.id ? saved : item)));
      setNotice(nextFeatured ? 'Teacher added to the home page.' : 'Teacher removed from the home page.');
    } catch (saveError) {
      setError(saveError.message);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  useEffect(() => {
    sessionStorage.setItem(ADMIN_VIEW_KEY, view);
  }, [view]);

  useEffect(() => {
    if (pageContent) return undefined;
    const validViews = new Set([
      'overview',
      'courses',
      'homepage-courses',
      'teachers',
      'learners',
      'enrollments',
      ...panels.map(([id]) => `tools:${id}`),
    ]);
    const currentState = window.history.state && typeof window.history.state === 'object'
      ? window.history.state
      : {};
    if (currentState.adminView !== view) {
      window.history.replaceState({ ...currentState, adminView: view }, '', window.location.href);
    }
    const handlePopState = (event) => {
      if (validViews.has(event.state?.adminView)) {
        setView(event.state.adminView);
        setSidebarOpen(false);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const updateScrollState = () => {
      const scrollY = window.scrollY;
      setIsScrolled((scrolled) => {
        if (!scrolled && scrollY > 32) return true;
        if (scrolled && scrollY < 8) return false;
        return scrolled;
      });
    };
    window.addEventListener('scroll', updateScrollState, { passive: true });
    return () => window.removeEventListener('scroll', updateScrollState);
  }, []);

  const updateCourseField = (event) => {
    const { name, value } = event.target;
    setCourseForm((current) => {
      const next = { ...current, [name]: value };
      if (name === 'courseType') {
        if (value === 'online') {
          next.projectDuration = '';
          next.practiceDuration = '';
        } else {
          next.assignmentDuration = '';
        }
      }
      return next;
    });
  };

  const startImageCrop = (event, target) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const reportCropError = target === 'admin-profile' ? setProfileError : setError;
    const imageLabel = target === 'admin-profile' ? 'Profile photo' : 'Cover image';
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      reportCropError(`${imageLabel} must be a JPEG, PNG, or WebP image smaller than 5 MB.`);
      return;
    }

    reportCropError('');
    setImageCropRequest({ file, target });
  };

  const uploadCroppedImage = async (file) => {
    if (!imageCropRequest) return;
    if (imageCropRequest.target === 'admin-profile') {
      setProfilePhotoFile(file);
      setProfileError('');
      setImageCropRequest(null);
      return;
    }
    if (imageCropRequest.target === 'teacher') {
      setTeacherPhotoUploading(true);
      setTeacherError('');
      try {
        const formData = new FormData();
        formData.append('image', file);
        formData.append('category', 'content');
        const { url } = await apiRequest('/api/admin/platform/content-banner-image', { method: 'POST', body: formData });
        setTeacherForm((current) => ({ ...current, photo: url }));
        setImageCropRequest(null);
      } catch (uploadError) {
        setTeacherError(uploadError.message);
      } finally {
        setTeacherPhotoUploading(false);
      }
      return;
    }
    setImageUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('category', imageCropRequest.target === 'mock-interview' ? 'mock-interviews' : 'course-covers');
      const { url } = await apiRequest('/api/courses/image', { method: 'POST', body: formData });
      if (imageCropRequest.target === 'course') {
        setCourseForm((current) => ({ ...current, image: url }));
      } else {
        setMockInterviewForm((current) => ({
          ...current,
          image: url,
          imagePositionX: 50,
          imagePositionY: 50,
          imageZoom: 1,
        }));
      }
      setImageCropRequest(null);
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setImageUploading(false);
    }
  };

  const handleCoverImageUpload = (event) => startImageCrop(event, 'course');
  const handleMockInterviewImageUpload = (event) => startImageCrop(event, 'mock-interview');
  const handleProfilePhotoUpload = (event) => startImageCrop(event, 'admin-profile');

  const uploadUrlImage = async (event, category, applyUrl) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError('Image must be a JPEG, PNG, or WebP file smaller than 5 MB.');
      return;
    }
    setImageUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('category', category);
      const { url } = await apiRequest('/api/courses/image', { method: 'POST', body: formData });
      applyUrl(url);
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setImageUploading(false);
    }
  };

  const openNewMockInterview = () => {
    setEditingMockInterviewId(null);
    setMockInterviewForm(emptyMockInterview);
    setError('');
    setMockInterviewDrawerOpen(true);
  };

  const closeMockInterviewDrawer = () => {
    setMockInterviewDrawerOpen(false);
    setEditingMockInterviewId(null);
    setMockInterviewForm(emptyMockInterview);
  };

  const submitMockInterview = async (event) => {
    event.preventDefault();
    setError('');
    try {
      const savedInterview = await apiRequest(
        editingMockInterviewId
          ? `/api/mock-interviews/${editingMockInterviewId}`
          : '/api/mock-interviews',
        {
          method: editingMockInterviewId ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(mockInterviewForm),
        },
      );
      setMockInterviews((current) => editingMockInterviewId
        ? current.map((item) => item.id === editingMockInterviewId ? savedInterview : item)
        : [...current, savedInterview]);
      setNotice(editingMockInterviewId ? 'Mock interview updated.' : 'Mock interview created.');
      closeMockInterviewDrawer();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const startEditingMockInterview = (interview) => {
    setEditingMockInterviewId(interview.id);
    setMockInterviewForm({
      type: interview.type,
      practiceFor: interview.practiceFor || '',
      interviewDay: interview.interviewDay || '',
      duration: interview.duration || '',
      oldPrice: interview.oldPrice ?? interview.price,
      price: interview.price,
      interviewer: interview.interviewer,
      image: interview.image,
      imagePositionX: Number(interview.imagePositionX ?? 50),
      imagePositionY: Number(interview.imagePositionY ?? 50),
      imageZoom: Number(interview.imageZoom ?? 1),
      status: interview.status,
    });
    setError('');
    setMockInterviewDrawerOpen(true);
  };

  const removeMockInterview = async (interview) => {
    if (!window.confirm(`Delete this ${interview.type.toLowerCase()} mock interview?`)) return;
    setError('');
    try {
      await apiRequest(`/api/mock-interviews/${interview.id}`, { method: 'DELETE' });
      setMockInterviews((current) => current.filter((item) => item.id !== interview.id));
      setNotice('Mock interview deleted.');
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const submitCourse = async (event) => {
    event.preventDefault();
    setError('');
    try {
      const savedCourse = await apiRequest(
        editingId ? `/api/courses/${editingId}` : '/api/courses',
        {
          method: editingId ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.fromEntries(Object.entries(courseForm).filter(([field, value]) => (
            value !== '' || ['detailsPageHeading', 'detailsPageSubheading', 'courseType', 'cardDescription', 'lectureDuration', 'assignmentDuration', 'projectDuration', 'practiceDuration'].includes(field)
          )))),
        },
      );
      setCourses((current) => editingId
        ? current.map((course) => course.id === editingId ? savedCourse : course)
        : [...current, savedCourse]);
      if (savedCourse.status !== 'published') {
        setHomepageCourseIds((current) => current.filter((id) => id !== savedCourse.id));
        setHomepageCourseSelection((current) => current.filter((id) => id !== savedCourse.id));
      }
      setCourseForm(emptyCourse);
      setEditingId(null);
      setNotice(editingId ? 'Course updated.' : 'Course created.');
      setCourseDrawerOpen(false);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const removeEditingSection = async (section) => {
    if (!window.confirm(`Remove "${section.title}" and all of its lessons from this course?`)) return;
    setError('');
    setNotice('');
    setRemovingSectionId(section.id);
    try {
      await apiRequest(`/api/admin/platform/courses/${editingId}/sections/${section.id}`, { method: 'DELETE' });
      const remainingSections = editingSections.filter((item) => item.id !== section.id);
      setEditingSections(remainingSections);
      if (editingSectionId === section.id) setEditingSectionId(remainingSections[0]?.id || '');
      setCourses((current) => current.map((course) => course.id === editingId
        ? { ...course, sections: (course.sections || []).filter((item) => item.id !== section.id) }
        : course));
      setNotice('Course section removed.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setRemovingSectionId('');
    }
  };

  const startEditing = (course) => {
    setEditingId(course.id);
    setCourseForm({
      title: course.title,
      cardDescription: course.cardDescription || '',
      category: course.category,
      level: course.level,
      courseType: course.courseType || 'online',
      duration: course.duration,
      hours: course.hours || '20 hours',
      lessons: course.lessons ?? 0,
      lectureDuration: course.lectureDuration || '',
      assignmentDuration: course.assignmentDuration || '',
      projectDuration: course.projectDuration || '',
      practiceDuration: course.practiceDuration || '',
      price: course.price,
      oldPrice: course.oldPrice,
      detailsPageHeading: course.detailsPageHeading || '',
      detailsPageSubheading: course.detailsPageSubheading || '',
      image: course.image,
      color: course.color,
      status: course.status || 'published',
    });
    setCourseDrawerOpen(true);
  };

  const removeCourse = async (course) => {
    if (!window.confirm(`Delete "${course.title}" and its scheduled classes?`)) return;
    setError('');
    try {
      await apiRequest(`/api/courses/${course.id}`, { method: 'DELETE' });
      setCourses((current) => current.filter((item) => item.id !== course.id));
      setHomepageCourseIds((current) => current.filter((id) => id !== course.id));
      setHomepageCourseSelection((current) => current.filter((id) => id !== course.id));
      setNotice('Course deleted.');
      if (editingId === course.id) {
        setCourseForm(emptyCourse);
        setEditingId(null);
      }
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const searchLearners = async (search, page = 1) => {
    setError('');
    setLearnerListLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(LEARNER_PAGE_SIZE) });
      if (search) params.set('search', search);
      const result = await apiRequest(`/api/admin/learners?${params}`);
      setLearners(result.learners);
      setLearnerPage(result.page);
      setLearnerTotal(result.total);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLearnerListLoading(false);
    }
  };

  const openLearnerProfile = (learner) => {
    const profileTab = window.open(
      `/profile?learnerProfile=${encodeURIComponent(learner.id)}`,
      '_blank',
    );
    if (profileTab) {
      profileTab.opener = null;
    } else {
      setError('Allow pop-ups to open the learner profile in a new tab.');
    }
  };

  useEffect(() => {
    if (!learnerSearchInitialized.current) {
      learnerSearchInitialized.current = true;
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      searchLearners(learnerQuery);
    }, 250);
    return () => window.clearTimeout(timeoutId);
  }, [learnerQuery]);

  const changeLearnerStatus = async (learner) => {
    const status = learner.status === 'suspended' ? 'active' : 'suspended';
    const verb = status === 'suspended' ? 'Suspend' : 'Restore access for';
    if (!window.confirm(`${verb} ${learner.name || learner.identifier}?`)) return;
    setError('');
    try {
      await apiRequest(`/api/admin/learners/${learner.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      setLearners((current) => current.map((item) => item.id === learner.id ? { ...item, status } : item));
      setNotice(status === 'suspended' ? 'Learner access suspended.' : 'Learner access restored.');
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const filteredCourses = courses.filter((course) =>
    `${course.title} ${course.category} ${course.instructor}`.toLowerCase().includes(query.trim().toLowerCase()));
  const publishedCourses = courses.filter((course) => course.status === 'published' || !course.status);
  const filteredHomepageCourses = courses.filter((course) =>
    `${course.title} ${course.category} ${course.instructor} ${course.level}`
      .toLowerCase()
      .includes(homepageCourseQuery.trim().toLowerCase()));
  const homepageCoursesPerPage = 12;
  const homepageCoursePageCount = Math.ceil(filteredHomepageCourses.length / homepageCoursesPerPage);
  const currentHomepageCoursePage = Math.min(homepageCoursePage, Math.max(1, homepageCoursePageCount));
  const visibleHomepageCourses = filteredHomepageCourses.slice(
    (currentHomepageCoursePage - 1) * homepageCoursesPerPage,
    currentHomepageCoursePage * homepageCoursesPerPage,
  );
  const selectedHomepageCourses = homepageCourseSelection
    .map((id) => courses.find((course) => course.id === id))
    .filter(Boolean);
  const hasHomepageCourseSelectionChanged = homepageCourseSelection.length !== homepageCourseIds.length
    || homepageCourseSelection.some((id, index) => id !== homepageCourseIds[index]);
  const coursesPerPage = 12;
  const coursePageCount = Math.ceil(filteredCourses.length / coursesPerPage);
  const currentCoursePage = Math.min(coursePage, Math.max(1, coursePageCount));
  const visibleCourses = filteredCourses.slice(
    (currentCoursePage - 1) * coursesPerPage,
    currentCoursePage * coursesPerPage,
  );
  const learnerCourses = selectedEnrollmentLearner?.enrollments || [];
  const enrollmentCoursesPerPage = 10;
  const enrollmentCoursePageCount = Math.ceil(learnerCourses.length / enrollmentCoursesPerPage);
  const currentEnrollmentCoursePage = Math.min(enrollmentCoursePage, Math.max(1, enrollmentCoursePageCount));
  const visibleEnrollmentCourses = learnerCourses.slice(
    (currentEnrollmentCoursePage - 1) * enrollmentCoursesPerPage,
    currentEnrollmentCoursePage * enrollmentCoursesPerPage,
  );
  const filteredEnrollments = enrollments.filter((enrollment) =>
    `${enrollment.learnerName} ${enrollment.learnerIdentifier} ${enrollment.courseTitle}`
      .toLowerCase()
      .includes(enrollmentQuery.trim().toLowerCase()));

  /* ---------------------------- UI-only helpers --------------------------- */
  const navigateAdminView = (nextView) => {
    if (nextView !== view) {
      const currentState = window.history.state && typeof window.history.state === 'object'
        ? window.history.state
        : {};
      window.history.pushState(
        { ...currentState, adminView: nextView, courseDetailsCourseId: null },
        '',
        window.location.href,
      );
    }
    setView(nextView);
    setSidebarOpen(false);
    window.scrollTo({ top: 0 });
  };

  const closeCourseDrawer = () => {
    setCourseDrawerOpen(false);
    setEditingId(null);
    setCourseForm(emptyCourse);
  };

  const openNewCourse = () => {
    setEditingId(null);
    setCourseForm(emptyCourse);
    navigateAdminView('courses');
    setCourseDrawerOpen(true);
    setSidebarOpen(false);
  };

  const toggleHomepageCourse = (courseId) => {
    setError('');
    setHomepageCourseSelection((current) => current.includes(courseId)
      ? current.filter((id) => id !== courseId)
      : current.length < 3 ? [...current, courseId] : current);
  };

  const openHomepageCourseSelector = () => {
    setHomepageCourseSelection(homepageCourseIds);
    setHomepageCourseQuery('');
    setHomepageCoursePage(1);
    setError('');
    navigateAdminView('homepage-courses');
    window.scrollTo({ top: 0 });
  };

  const closeHomepageCourseSelector = () => {
    setHomepageCourseSelection(homepageCourseIds);
    setError('');
    navigateAdminView('courses');
  };

  const saveHomepageCourses = async () => {
    setError('');
    setSavingHomepageCourses(true);
    try {
      const result = await apiRequest('/api/courses/admin/homepage-featured', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseIds: homepageCourseSelection }),
      });
      setHomepageCourseIds(result.courseIds);
      setHomepageCourseSelection(result.courseIds);
      setNotice('Homepage courses updated.');
      navigateAdminView('courses');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSavingHomepageCourses(false);
    }
  };

  const goTo = (nextView) => {
    enrollmentLearnerRequest.current += 1;
    setSelectedEnrollmentLearner(null);
    setEnrollmentLearnerLoading(false);
    if (pageContent) {
      sessionStorage.setItem(ADMIN_VIEW_KEY, nextView);
      window.location.assign('/');
      return;
    }
    navigateAdminView(nextView);
  };

  useEffect(() => {
    if (!courseDrawerOpen) return undefined;
    const onKeyDown = (event) => { if (event.key === 'Escape') closeCourseDrawer(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [courseDrawerOpen]);

  useEffect(() => {
    if (!mockInterviewDrawerOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeMockInterviewDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mockInterviewDrawerOpen]);

  useEffect(() => {
    if (!courseDrawerOpen || !editingId) {
      setEditingSections([]);
      setEditingSectionId('');
      setEditingSectionsOpen(false);
      setEditingSectionsLoading(false);
      return undefined;
    }
    let active = true;
    setEditingSections([]);
    setEditingSectionsLoading(true);
    apiRequest(`/api/admin/platform/courses/${editingId}/sections`)
      .then(({ sections }) => {
        if (active) {
          setEditingSections(sections);
          setEditingSectionId(sections[0]?.id || '');
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setEditingSectionsLoading(false);
      });
    return () => { active = false; };
  }, [courseDrawerOpen, editingId]);

  const showCatalog = ['owner', 'course_manager'].includes(adminRole);
  const showLiveClasses = showCatalog;
  const showLearners = ['owner', 'course_manager', 'support'].includes(adminRole);
  const showEnrollments = ['owner', 'course_manager', 'support', 'finance'].includes(adminRole);
  const showActivity = ['owner', 'finance'].includes(adminRole);
  const toolPanels = panels.filter(([id]) => (rolePanels[adminRole] || []).includes(id));
  const activeToolPanel = view.startsWith('tools:') ? panels.find(([id]) => id === view.slice(6)) : null;
  useEffect(() => {
    if (!adminRole) return;
    const allowedViews = [
      'overview',
      ...(showCatalog ? ['courses', 'homepage-courses', 'teachers'] : []),
      ...(showLiveClasses ? ['live-classes'] : []),
      ...(showLearners ? ['learners'] : []),
      ...(showEnrollments ? ['enrollments'] : []),
      ...toolPanels.map(([id]) => `tools:${id}`),
    ];
    if (!pageContent && !allowedViews.includes(view)) setView('overview');
  }, [adminRole, pageContent, showCatalog, showLiveClasses, showLearners, showEnrollments, toolPanels, view]);
  const viewTitle = pageContent ? 'Learner profile' : activeToolPanel
    ? activeToolPanel[1]
    : { overview: 'Dashboard', courses: 'Courses', 'homepage-courses': 'Homepage courses', teachers: 'Teachers', learners: 'Learners', enrollments: 'Enrollments', 'live-classes': 'Live classes' }[view];
  const formatCount = (value) => Number(value || 0).toLocaleString('en-IN');
  const recentActivityPageSize = 4;
  const recentActivityPageCount = Math.ceil(overview.recentActivity.length / recentActivityPageSize);
  const currentRecentActivityPage = Math.min(recentActivityPage, Math.max(1, recentActivityPageCount));
  const visibleRecentActivity = overview.recentActivity.slice(
    (currentRecentActivityPage - 1) * recentActivityPageSize,
    currentRecentActivityPage * recentActivityPageSize,
  );

  const statCards = [
    { label: 'Total courses', value: overview.courses, icon: LibraryBig, target: showCatalog ? 'courses' : null, cta: 'Manage courses' },
    { label: 'Learners', value: overview.learners, icon: UsersRound, target: showLearners ? 'learners' : null, cta: 'Manage learners' },
    { label: 'Enrollments', value: overview.enrollments, icon: BookOpenCheck, target: showEnrollments ? 'enrollments' : null, cta: 'View enrollments' },
  ];

  const quickActions = [
    showCatalog && { icon: Plus, title: 'Add a new course', text: 'Create a course for your catalog', onClick: openNewCourse },
    showLiveClasses && { icon: Video, title: 'Manage live classes', text: 'Schedule instructor-led sessions', onClick: () => goTo('live-classes') },
    showLearners && { icon: Users, title: 'Manage learners', text: 'Search accounts and control access', onClick: () => goTo('learners') },
    showEnrollments && { icon: ClipboardList, title: 'Review enrollments', text: 'Track and update learner progress', onClick: () => goTo('enrollments') },
    toolPanels.length > 0 && { icon: Activity, title: toolPanels[0][1], text: 'Open your platform tools', onClick: () => goTo(`tools:${toolPanels[0][0]}`) },
  ].filter(Boolean);

  const MainContainer = pageContent ? 'div' : 'main';

  return (
    <div className="min-h-screen w-full min-w-0 overflow-x-clip bg-white font-['DM_Sans',sans-serif] text-slate-800 antialiased">
      {sidebarOpen && <button aria-label="Close menu" className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={() => setSidebarOpen(false)} type="button" />}

      {/* ------------------------------ Sidebar ------------------------------ */}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-[width,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:bottom-0 lg:left-0 lg:top-0 lg:translate-x-0 ${sidebarCollapsed ? 'lg:w-[76px]' : 'lg:w-64'} ${sidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}`}>
        <div className={`flex h-16 shrink-0 items-center border-b border-slate-100 transition-[padding] duration-300 ${sidebarCollapsed ? 'justify-center gap-1 px-2 lg:justify-between' : 'justify-between px-5'}`}>
          <button aria-label="Go to admin overview" className={`flex min-w-0 items-center justify-start overflow-hidden border-0 bg-transparent p-0 text-left ${sidebarCollapsed ? 'lg:w-7 lg:justify-center' : ''}`} onClick={() => goTo('overview')} type="button">
            <img
              alt="SCS Academy"
              className={`h-9 shrink-0 object-contain object-left transition-[width,height] duration-300 ${sidebarCollapsed ? 'w-[130px] lg:h-7 lg:w-7' : 'w-[130px]'}`}
              src="/logo.png"
            />
          </button>
          <button
            aria-label="Refresh dashboard data"
            className="grid size-8 shrink-0 place-items-center rounded-lg border-0 bg-transparent text-slate-500 transition hover:bg-slate-100 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-500/20 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={loading}
            onClick={refresh}
            title="Refresh data"
            type="button"
          >
            <RefreshCw className={loading ? 'animate-spin' : ''} size={17} />
          </button>
          <button aria-label="Close menu" className="rounded-lg border-0 bg-transparent p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden" onClick={() => setSidebarOpen(false)} type="button"><X size={18} /></button>
        </div>

        <button
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute -right-4 top-5 z-20 hidden size-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-[0_2px_8px_#15162920] transition-[color,background-color,box-shadow,transform] duration-200 hover:scale-105 hover:bg-violet-50 hover:text-violet-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-500/20 lg:flex"
          onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          type="button"
        >
          {sidebarCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>

        <nav aria-label="Admin navigation" className="admin-nav-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-3 py-5">
          <NavGroup collapsed={sidebarCollapsed} label="Workspace">
            <NavItem active={view === 'overview'} collapsed={sidebarCollapsed} icon={LayoutDashboard} label="Dashboard" onClick={() => goTo('overview')} />
            {showCatalog && <NavItem active={view === 'courses' || view === 'homepage-courses'} collapsed={sidebarCollapsed} count={courses.length} icon={BookOpen} label="Courses" onClick={() => goTo('courses')} />}
            {showCatalog && <NavItem active={view === 'teachers'} collapsed={sidebarCollapsed} count={teachers.length} icon={UsersRound} label="Teachers" onClick={() => goTo('teachers')} />}
            {showLiveClasses && <NavItem active={view === 'live-classes'} collapsed={sidebarCollapsed} icon={Video} label="Live classes" onClick={() => goTo('live-classes')} />}
            {showLearners && <NavItem active={view === 'learners'} collapsed={sidebarCollapsed} count={overview.learners} icon={Users} label="Learners" onClick={() => goTo('learners')} />}
            {showEnrollments && <NavItem active={view === 'enrollments'} collapsed={sidebarCollapsed} count={overview.enrollments} icon={ClipboardList} label="Enrollments" onClick={() => goTo('enrollments')} />}
          </NavGroup>
          {toolPanels.length > 0 && (
            <NavGroup collapsed={sidebarCollapsed} label="Platform tools">
              {toolPanels.map(([id, title, Icon]) => <NavItem active={view === `tools:${id}`} collapsed={sidebarCollapsed} icon={Icon} key={id} label={title} onClick={() => goTo(`tools:${id}`)} />)}
            </NavGroup>
          )}
        </nav>

        <div className={`shrink-0 border-t border-slate-100 p-3 ${sidebarCollapsed ? 'lg:px-2' : ''}`}>
          <div className={`flex items-center rounded-xl bg-slate-50 p-2.5 transition-[gap] duration-300 ${sidebarCollapsed ? 'justify-center gap-1 lg:flex-col lg:gap-2 lg:px-1.5' : 'gap-3'}`}>
            <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-violet-100 text-xs font-bold text-violet-700">
              {adminProfilePhoto ? <img alt="" className="h-full w-full object-cover" src={adminProfilePhoto} /> : adminInitials}
            </span>
            <div className={`min-w-0 flex-1 overflow-hidden whitespace-nowrap leading-tight transition-[max-width,opacity] duration-200 ${sidebarCollapsed ? 'max-w-0 opacity-0 lg:hidden' : 'max-w-40 opacity-100'}`}>
              <strong className="block truncate text-sm text-slate-800">{adminNameForDisplay}</strong>
              <small className="block truncate text-xs text-slate-500">{roleLabels[adminRole] || 'Administrator'}</small>
            </div>
            <button aria-label="Sign out" className="rounded-lg border-0 bg-transparent p-2 text-slate-400 transition hover:bg-white hover:text-rose-600" onClick={onLogout} title="Sign out" type="button"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>

      {/* -------------------------------- Main -------------------------------- */}
      <div className={`transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${sidebarCollapsed ? 'lg:pl-24' : 'lg:pl-72'}`}>
        <header className={`fixed right-0 top-0 z-50 h-[96px] px-4 pt-6 transition-[left] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] max-[720px]:h-[78px] max-[720px]:px-2 max-[720px]:pt-4 ${sidebarCollapsed ? 'left-0 lg:left-24' : 'left-0 lg:left-72'}`}>
          <div className={`relative mx-0 flex h-[72px] w-full max-w-none min-w-0 items-center justify-between gap-[clamp(8px,2vw,40px)] border bg-white px-[clamp(10px,2.4vw,36px)] text-[#202330] transition-[translate,border-radius,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none max-[720px]:h-[62px] max-[720px]:px-3 ${isScrolled ? '-translate-y-6 rounded-t-none rounded-b-[28px] border-transparent shadow-[0_8px_24px_#15162918] max-[720px]:-translate-y-4' : 'translate-y-0 rounded-2xl border-[#e7e9ef] shadow-[0_8px_30px_#15162920]'}`}>
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-500 motion-reduce:transition-none ${isScrolled ? 'opacity-100' : 'opacity-0'}`}
              style={navbarRingFadeMask}
            >
              <div className="absolute inset-0 rounded-[inherit]" style={navbarRingStyle} />
            </div>
            <div className="flex min-w-0 items-center gap-3">
              <button aria-label="Open menu" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden" onClick={() => setSidebarOpen(true)} type="button"><Menu size={18} /></button>
              <button aria-label="Go to admin overview" className="inline-flex h-11 w-[112px] shrink-0 items-center border-0 bg-transparent p-0 min-[420px]:w-[126px] sm:w-[145px]" onClick={() => goTo('overview')} type="button">
                <img className="h-full w-full object-contain" src="/logo.png" alt="SCS Academy" />
              </button>
              <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 border-l border-slate-200 pl-3 text-sm sm:flex">
                <button className="rounded border-0 bg-transparent p-1 text-slate-400 transition hover:bg-slate-100 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/30" onClick={() => goTo('overview')} type="button">Admin</button>
                <ChevronRight className="shrink-0 text-slate-300" size={14} />
                <strong className="truncate font-semibold text-slate-800">{viewTitle}</strong>
              </nav>
            </div>
            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              <a className="hidden items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-violet-700 no-underline transition hover:bg-violet-50 xl:inline-flex" href={import.meta.env.VITE_LEARNER_SITE_URL || 'https://scstrainingacademy.com'} rel="noreferrer" target="_blank">Open learner site <ArrowUpRight size={15} /></a>
              <div className="relative ml-1 border-l border-slate-200 pl-2 sm:ml-2 sm:pl-3">
                <button
                  aria-expanded={profileOpen}
                  aria-label="Open admin account menu"
                  className="grid size-10 place-items-center overflow-hidden rounded-full border-2 border-white bg-[#7A1F2B] p-0 text-sm font-bold uppercase text-white shadow-[0_0_0_1px_#e1e5ec] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500"
                  onClick={() => setProfileOpen((open) => !open)}
                  type="button"
                >
                  {adminProfilePhoto ? <img alt="" className="h-full w-full object-cover" src={adminProfilePhoto} /> : adminInitials}
                </button>
                {profileOpen && (
                  <>
                    <button aria-label="Close admin account menu" className="fixed inset-0 z-30 cursor-default border-0 bg-transparent" onClick={() => setProfileOpen(false)} type="button" />
                    <div className="absolute right-0 top-full z-40 mt-3 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white p-2 shadow-[0_16px_40px_#10101b20]">
                      <div className="border-b border-slate-100 px-3 py-2.5">
                        <strong className="block truncate text-sm text-slate-800">{adminNameForDisplay}</strong>
                        <span className="mt-0.5 block truncate text-xs text-slate-500">{adminEmail}</span>
                        <span className="mt-0.5 block text-xs text-slate-500">{roleLabels[adminRole] || 'Administrator'}</span>
                      </div>
                      <button className="mt-1 flex w-full items-center gap-2 rounded-lg border-0 bg-transparent px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50" onClick={openProfileEditor} type="button">
                        <Camera size={16} /> Profile
                      </button>
                      <button className="mt-1 flex w-full items-center gap-2 rounded-lg border-0 bg-transparent px-3 py-2.5 text-left text-sm font-medium text-rose-600 transition hover:bg-rose-50" onClick={onLogout} type="button">
                        <LogOut size={16} /> Sign out
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </header>

        <div aria-hidden="true" className="h-[96px] shrink-0 max-[720px]:h-[78px]" />

        <MainContainer aria-busy={loading && !pageContent} className={`w-full min-w-0 px-3 sm:px-6 lg:px-8 ${view === 'overview' ? 'space-y-4 py-4 lg:py-5' : view === 'courses' ? 'space-y-3 py-3 lg:py-4' : view === 'tools:support' ? 'space-y-6 py-3 lg:py-4' : 'space-y-6 py-6 lg:py-8'}`}>
          {pageContent || (
            <>
          {error && <Banner onDismiss={() => setError('')} tone="error">{error}</Banner>}
          {notice && <Banner onDismiss={() => setNotice('')} tone="success">{notice}</Banner>}

          <div className={loading ? 'hidden' : 'contents'}>
          {/* ------------------------------ Overview ------------------------------ */}
          {view === 'overview' && (
            <>
              <PageHeader description="Manage your learning catalog, learners, and enrollments." title="Admin Dashboard" />

              <section aria-label="Platform statistics" className="grid gap-3 sm:grid-cols-3">
                {statCards.map(({ label, value, icon: Icon, target, cta }) => (
                  <article className="flex min-w-0 items-center gap-3 py-2 sm:px-3 sm:first:pl-0 sm:[&:not(:first-child)]:border-l sm:[&:not(:first-child)]:border-slate-200 sm:[&:not(:first-child)]:pl-5" key={label}>
                    <span className="grid size-8 shrink-0 place-items-center rounded-md bg-slate-800 text-white">
                      <Icon size={17} strokeWidth={1} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="m-0 truncate text-xs font-medium text-slate-500">{label}</p>
                      {loading ? <div className="mt-1.5 h-6 w-10 animate-pulse rounded bg-slate-100" /> : <strong className="mt-0.5 block font-[Manrope,sans-serif] text-xl font-bold leading-tight tracking-tight text-slate-900">{formatCount(value)}</strong>}
                    </div>
                    {target && <button aria-label={cta} className="inline-flex shrink-0 items-center gap-0.5 rounded-md border-0 bg-transparent px-1.5 py-1 text-[11px] font-semibold text-violet-700 transition-colors hover:bg-violet-50 hover:text-violet-900" onClick={() => goTo(target)} type="button"><span className="hidden md:inline">{cta}</span><ChevronRight size={14} /></button>}
                  </article>
                ))}
              </section>

              <div className={`mt-2 grid gap-6 border-t border-slate-200 pt-6 ${showActivity ? 'lg:grid-cols-[minmax(0,1.7fr)_minmax(320px,1.1fr)] lg:gap-0' : ''}`}>
                {showActivity && (
                  <section aria-labelledby="recent-activity-title" className="min-w-0 lg:border-r lg:border-slate-200 lg:pr-8">
                    <header className="mb-3 border-b border-slate-200 pb-3">
                      <div className="flex items-center gap-2">
                        <Activity className="text-[#7A1F2B]" size={20} />
                        <h2 className="m-0 font-[Manrope,sans-serif] text-xl font-extrabold leading-tight tracking-[-.02em] text-[#112e49]" id="recent-activity-title">Recent activity</h2>
                      </div>
                      <p className="m-0 mt-1.5 text-sm text-slate-500">Latest administrative changes across the platform</p>
                    </header>
                    {overview.recentActivity.length > 0 ? (
                      <ul className="m-0 list-none divide-y divide-slate-200/70 p-0">
                        {visibleRecentActivity.map((item, index) => (
                          <li className="flex items-center gap-3 py-2" key={`${item.action}-${item.resourceId}-${index}`}>
                            <span className="grid h-7 w-9 shrink-0 place-items-center text-slate-500"><Activity size={15} /></span>
                            <div className="min-w-0 flex-1">
                              <p className="m-0 truncate text-sm font-semibold capitalize text-slate-800">{item.action.replaceAll('.', ' ')}</p>
                              <p className="m-0 mt-0.5 truncate text-xs text-slate-500">{item.actor} · {item.resource} {item.resourceId}</p>
                            </div>
                            <time className="hidden shrink-0 text-xs text-slate-400 sm:block">{new Date(item.createdAt).toLocaleString()}</time>
                          </li>
                        ))}
                      </ul>
                    ) : <EmptyState description="Changes made by admins will show up here." icon={Activity} title="No administrative changes recorded yet." />}
                    {recentActivityPageCount > 1 && (
                      <nav aria-label="Recent activity pages" className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2">
                        <button
                          aria-label="Previous recent activity page"
                          className={`${softButtonClass} !px-2.5 !py-1.5`}
                          disabled={currentRecentActivityPage === 1}
                          onClick={() => setRecentActivityPage((page) => Math.max(1, page - 1))}
                          type="button"
                        >
                          <ChevronLeft size={15} /> Previous
                        </button>
                        <span className="text-xs font-medium text-slate-500">
                          Page {currentRecentActivityPage} of {recentActivityPageCount}
                        </span>
                        <button
                          aria-label="Next recent activity page"
                          className={`${softButtonClass} !px-2.5 !py-1.5`}
                          disabled={currentRecentActivityPage === recentActivityPageCount}
                          onClick={() => setRecentActivityPage((page) => Math.min(recentActivityPageCount, page + 1))}
                          type="button"
                        >
                          Next <ChevronRight size={15} />
                        </button>
                      </nav>
                    )}
                  </section>
                )}

                <section aria-labelledby="quick-actions-title" className={`min-w-0 ${showActivity ? 'lg:pl-8' : ''}`}>
                  <header className="mb-3 border-b border-slate-200 pb-3">
                    <h2 className="m-0 font-[Manrope,sans-serif] text-xl font-extrabold leading-tight tracking-[-.02em] text-[#112e49]" id="quick-actions-title">Quick actions</h2>
                    <p className="m-0 mt-1.5 text-sm text-slate-500">Jump straight into common tasks</p>
                  </header>
                  {quickActions.length > 0 ? quickActions.map(({ icon: Icon, title, text, onClick }) => (
                    <button className="flex w-full items-center gap-3 border-0 border-b border-slate-200/70 bg-transparent px-1 py-3 text-left transition-colors hover:bg-slate-100/70" key={title} onClick={onClick} type="button">
                      <span className="grid h-8 w-8 shrink-0 place-items-center text-slate-500"><Icon size={16} /></span>
                      <span className="min-w-0 flex-1"><strong className="block truncate text-sm text-slate-800">{title}</strong><span className="block truncate text-xs text-slate-500">{text}</span></span>
                      <ChevronRight className="shrink-0 text-slate-300" size={16} />
                    </button>
                  )) : <EmptyState title="No actions available" />}
                </section>
              </div>
            </>
          )}

          {view === 'live-classes' && showLiveClasses && (
            <Suspense fallback={<div aria-live="polite" className="grid min-h-64 place-items-center text-sm text-slate-500">Loading live class management…</div>}>
              <AdminLiveClassManagement />
            </Suspense>
          )}

          {/* ------------------------------- Courses ------------------------------- */}
          {view === 'courses' && showCatalog && (
            <>
              <PageHeader
                actions={
                  courseSectionTab === 'courses'
                    ? <>
                        <button className={softButtonClass} onClick={openHomepageCourseSelector} type="button"><Plus size={16} /> Add course to home page</button>
                        <button className={buttonClass} onClick={openNewCourse} type="button"><Plus size={16} /> Add course</button>
                      </>
                    : <button className={buttonClass} onClick={openNewMockInterview} type="button"><Plus size={16} /> Add mock interview</button>
                }
                title="Course Management"
              />
              <nav aria-label="Course management sections" className="flex gap-6 border-b border-slate-200">
                {[
                  ['courses', 'Courses'],
                  ['mock-interviews', 'Mock interviews'],
                ].map(([tab, label]) => (
                  <button
                    aria-current={courseSectionTab === tab ? 'page' : undefined}
                    className={`-mb-px border-0 border-b-2 bg-transparent px-1 py-3 text-sm font-semibold transition-colors ${courseSectionTab === tab ? 'border-violet-600 text-violet-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
                    key={tab}
                    onClick={() => setCourseSectionTab(tab)}
                    type="button"
                  >
                    {label}
                  </button>
                ))}
              </nav>
              {courseSectionTab === 'courses' && <div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-300 px-4 py-3">
                  <div>
                    <h2 className="m-0 font-[Manrope,sans-serif] text-base font-bold text-slate-900">All courses</h2>
                    <p className="m-0 mt-0.5 text-xs text-slate-500">{filteredCourses.length === courses.length ? `${courses.length} courses in your catalog` : `Showing ${filteredCourses.length} of ${courses.length} courses`}</p>
                  </div>
                  <label className="relative block w-full sm:w-72">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input aria-label="Search courses" className={`${inputClass} pl-9`} onChange={(event) => { setQuery(event.target.value); setCoursePage(1); }} placeholder="Search by title, category or instructor" value={query} />
                  </label>
                </div>
                <div className="p-3">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {visibleCourses.map((course) => (
                      <article className="flex min-w-0 flex-col overflow-hidden rounded-sm border border-slate-200 bg-white shadow-[0_2px_8px_rgba(15,23,42,0.08)] transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md" key={course.id}>
                        <img alt="" className="block h-auto w-full bg-slate-100" loading="lazy" src={course.image} />
                        <div className="flex flex-1 flex-col p-3">
                          <div className="mb-2 flex items-start justify-between gap-2">
                            <h3 className="m-0 line-clamp-2 min-h-9 font-[Manrope,sans-serif] text-sm font-bold leading-[18px] text-slate-900" title={formatCourseTitle(course.title, course)}><CourseTitle title={course.title} course={course} /></h3>
                            <Badge tone={statusTone(course.status || 'published')}>{course.status || 'published'}</Badge>
                          </div>
                          <dl className="m-0 grid gap-1.5 text-sm">
                            <div className="flex min-w-0 items-start justify-between gap-2">
                              <dt className="text-xs font-medium text-slate-500">Level</dt>
                              <dd className="m-0 text-right text-xs font-semibold text-slate-800">{course.level}</dd>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <dt className="text-xs font-medium text-slate-500">Duration</dt>
                              <dd className="m-0 text-right text-xs font-semibold text-slate-800">{course.duration}</dd>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <dt className="text-xs font-medium text-slate-500">Course hours</dt>
                              <dd className="m-0 text-right text-xs font-semibold text-slate-800">{course.hours || '—'}</dd>
                            </div>
                          </dl>
                          <div className="mt-2 flex items-baseline justify-between gap-2 border-t border-slate-100 pt-2">
                            <span className="text-xs font-medium text-slate-500">Price</span>
                            <div className="flex items-baseline gap-2">
                              <strong className="text-xs font-bold text-slate-900">₹{Number(course.price).toLocaleString('en-IN')}</strong>
                              {Number(course.oldPrice) > Number(course.price) && <span className="text-xs text-slate-400 line-through">₹{Number(course.oldPrice).toLocaleString('en-IN')}</span>}
                            </div>
                          </div>
                          <div className="mt-auto flex justify-end gap-1.5 border-t border-slate-100 pt-2">
                            <button aria-label={`Edit ${course.title}`} className={iconButtonClass} onClick={() => startEditing(course)} title="Edit course" type="button"><Pencil size={15} /></button>
                            <button aria-label={`Delete ${course.title}`} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-white text-rose-500 transition hover:border-rose-200 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-400/20" onClick={() => removeCourse(course)} title="Delete course" type="button"><Trash2 size={15} /></button>
                          </div>
                        </div>
                      </article>
                    ))}
                    {loading && courses.length === 0 && [0, 1, 2, 3].map((item) => (
                      <div aria-hidden="true" className="h-64 animate-pulse rounded-xl bg-slate-100" key={`skeleton-${item}`} />
                    ))}
                  </div>
                </div>
                {!loading && filteredCourses.length === 0 && (
                  <EmptyState
                    description={courses.length ? 'Try a different search term.' : 'Add your first course to start building the catalog.'}
                    icon={BookOpen}
                    title={courses.length ? 'No matching courses' : 'No courses available yet'}
                  />
                )}
                {coursePageCount > 1 && (
                  <nav aria-label="Course pages" className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 sm:px-5">
                    <button
                      className={`${softButtonClass} !px-2.5 !py-1.5`}
                      disabled={currentCoursePage === 1}
                      onClick={() => setCoursePage((page) => Math.max(1, page - 1))}
                      type="button"
                    >
                      <ChevronLeft size={15} /> Previous
                    </button>
                    <span className="text-xs font-medium text-slate-500">
                      Showing {(currentCoursePage - 1) * coursesPerPage + 1}–{Math.min(currentCoursePage * coursesPerPage, filteredCourses.length)} of {filteredCourses.length} courses · Page {currentCoursePage} of {coursePageCount}
                    </span>
                    <button
                      className={`${softButtonClass} !px-2.5 !py-1.5`}
                      disabled={currentCoursePage === coursePageCount}
                      onClick={() => setCoursePage((page) => Math.min(coursePageCount, page + 1))}
                      type="button"
                    >
                      Next <ChevronRight size={15} />
                    </button>
                  </nav>
                )}
              </div>}
              {courseSectionTab === 'mock-interviews' && (
                <section aria-label="Mock interviews">
                  <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-slate-300 px-1 py-3">
                    <div>
                      <h2 className="m-0 font-[Manrope,sans-serif] text-base font-bold text-slate-900">Mock interviews</h2>
                      <p className="m-0 mt-0.5 text-xs text-slate-500">{mockInterviews.length} interviews</p>
                    </div>
                  </div>
                  {mockInterviews.length ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {mockInterviews.map((interview) => (
                        <article className="flex min-w-0 flex-col overflow-hidden rounded-sm border border-slate-200 bg-white shadow-[0_2px_8px_rgba(15,23,42,0.08)]" key={interview.id}>
                          <img alt="" className="h-32 w-full bg-slate-100 object-cover" loading="lazy" src={interview.image} />
                          <div className="flex flex-1 flex-col p-3">
                            <div className="mb-2 flex items-center justify-between gap-2">
                              <h3 className="m-0 font-[Manrope,sans-serif] text-sm font-bold text-slate-900">{interview.type}</h3>
                              <Badge tone={statusTone(interview.status)}>{interview.status}</Badge>
                            </div>
                            <dl className="m-0 grid gap-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <dt className="text-xs font-medium text-slate-500">{interview.type === 'Tool Test' ? 'Tool practice for' : 'Practice for'}</dt>
                                <dd className="m-0 truncate text-right text-xs font-semibold text-slate-800" title={interview.practiceFor || ''}>{interview.practiceFor || 'Not specified'}</dd>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <dt className="text-xs font-medium text-slate-500">{interview.type === 'Tool Test' ? 'Test day' : 'Interview day'}</dt>
                                <dd className="m-0 truncate text-right text-xs font-semibold text-slate-800" title={interview.interviewDay || ''}>{interview.interviewDay || 'Not specified'}</dd>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <dt className="text-xs font-medium text-slate-500">Duration</dt>
                                <dd className="m-0 truncate text-right text-xs font-semibold text-slate-800" title={interview.duration || ''}>{interview.duration || 'Not specified'}</dd>
                              </div>
                              {interview.type === 'Personal Interview' && (
                                <div className="flex items-center justify-between gap-2">
                                  <dt className="text-xs font-medium text-slate-500">Interviewer</dt>
                                  <dd className="m-0 truncate text-right text-xs font-semibold text-slate-800" title={interview.interviewer}>{interview.interviewer}</dd>
                                </div>
                              )}
                              <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                                <dt className="text-xs font-medium text-slate-500">Price</dt>
                                <dd className="m-0 flex items-center gap-2 text-right text-xs">
                                  {Number(interview.oldPrice) > Number(interview.price) && <span className="text-slate-400 line-through">₹{Number(interview.oldPrice).toLocaleString('en-IN')}</span>}
                                  <strong className="font-bold text-slate-900">₹{Number(interview.price).toLocaleString('en-IN')}</strong>
                                </dd>
                              </div>
                            </dl>
                            <div className="mt-auto flex justify-end gap-1.5 border-t border-slate-100 pt-2">
                              <button aria-label={`Edit ${interview.type}`} className={iconButtonClass} onClick={() => startEditingMockInterview(interview)} title="Edit mock interview" type="button"><Pencil size={15} /></button>
                              <button aria-label={`Delete ${interview.type}`} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-white text-rose-500 transition hover:border-rose-200 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-400/20" onClick={() => removeMockInterview(interview)} title="Delete mock interview" type="button"><Trash2 size={15} /></button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <EmptyState description="Add Personal Interview or Tool Test mock interview offers for learners." icon={Users} title="No mock interviews yet" />
                  )}
                </section>
              )}
            </>
          )}

          {view === 'homepage-courses' && showCatalog && (
            <div className="space-y-5">
              <header className="flex items-center justify-between gap-4 border-b border-slate-200 pb-6">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    aria-label="Back to course management"
                    className="grid size-10 shrink-0 place-items-center border-0 bg-transparent p-0 text-slate-600 transition hover:text-violet-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-500/20"
                    onClick={closeHomepageCourseSelector}
                    title="Back to course management"
                    type="button"
                  >
                    <ChevronFirst aria-hidden="true" size={28} strokeWidth={1} />
                  </button>
                  <div className="min-w-0">
                    <h1 className="m-0 font-[Manrope,sans-serif] text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">Add courses to home page</h1>
                  </div>
                </div>
                <button
                  className={buttonClass}
                  disabled={savingHomepageCourses || !hasHomepageCourseSelectionChanged || !homepageCourseSelection.every((id) => publishedCourses.some((course) => course.id === id))}
                  onClick={saveHomepageCourses}
                  type="button"
                >
                  {savingHomepageCourses ? 'Saving…' : 'Save homepage courses'}
                </button>
              </header>

              <label className="relative ml-auto block w-full sm:max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  aria-label="Search courses to add to home page"
                  className={`${inputClass} !rounded-none pl-9`}
                  onChange={(event) => {
                    setHomepageCourseQuery(event.target.value);
                    setHomepageCoursePage(1);
                  }}
                  placeholder="Search title, category or instructor"
                  type="search"
                  value={homepageCourseQuery}
                />
              </label>

              <section aria-label="Course catalog for homepage selection" className="overflow-hidden rounded-none border border-slate-200 bg-white shadow-sm">
                {visibleHomepageCourses.length ? (
                  <div className="overflow-x-auto overscroll-x-contain">
                    <table className="w-full min-w-[1050px] border-collapse text-left text-sm">
                      <thead className="bg-slate-100 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-600">
                        <tr>
                          <th className="border-b border-r border-slate-200 px-3 py-3 text-center">Select</th>
                          <th className="border-b border-r border-slate-200 px-3 py-3">Course</th>
                          <th className="border-b border-r border-slate-200 px-3 py-3">Category</th>
                          <th className="border-b border-r border-slate-200 px-3 py-3">Level</th>
                          <th className="border-b border-r border-slate-200 px-3 py-3">Instructor</th>
                          <th className="border-b border-r border-slate-200 px-3 py-3">Duration</th>
                          <th className="border-b border-r border-slate-200 px-3 py-3 text-right">Lessons</th>
                          <th className="border-b border-r border-slate-200 px-3 py-3 text-right">Price</th>
                          <th className="border-b border-slate-200 px-3 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleHomepageCourses.map((course) => {
                          const selected = homepageCourseSelection.includes(course.id);
                          const isPublished = course.status === 'published' || !course.status;
                          const canSelect = selected || (isPublished && homepageCourseSelection.length < 3);
                          return (
                            <tr className="bg-white transition-colors hover:bg-slate-50" key={course.id}>
                              <td className="border-b border-r border-slate-200 px-3 py-2.5 text-center">
                                <input
                                  aria-label={`${selected ? 'Remove' : 'Add'} ${course.title} ${selected ? 'from' : 'to'} homepage`}
                                  checked={selected}
                                  className="size-4 cursor-pointer align-middle accent-violet-600 disabled:cursor-not-allowed"
                                  disabled={!canSelect}
                                  onChange={() => toggleHomepageCourse(course.id)}
                                  type="checkbox"
                                />
                              </td>
                              <td className="max-w-[280px] border-b border-r border-slate-200 px-3 py-2.5">
                                <div className="flex min-w-0 items-center gap-3">
                                  <img alt="" className="size-10 shrink-0 bg-slate-100 object-cover" loading="lazy" src={course.image} />
                                  <span className="min-w-0">
                                    <span className="block truncate font-semibold text-slate-900" title={formatCourseTitle(course.title, course)}><CourseTitle title={course.title} course={course} /></span>
                                    <span className="block truncate text-xs text-slate-500">ID: {course.id}</span>
                                  </span>
                                </div>
                              </td>
                              <td className="border-b border-r border-slate-200 px-3 py-2.5 text-slate-700">{course.category || '—'}</td>
                              <td className="border-b border-r border-slate-200 px-3 py-2.5 text-slate-700">{course.level || '—'}</td>
                              <td className="max-w-48 truncate border-b border-r border-slate-200 px-3 py-2.5 text-slate-700" title={course.instructor}>{course.instructor || '—'}</td>
                              <td className="whitespace-nowrap border-b border-r border-slate-200 px-3 py-2.5 text-slate-700">{course.duration || '—'}</td>
                              <td className="border-b border-r border-slate-200 px-3 py-2.5 text-right tabular-nums text-slate-700">{course.lessons ?? '—'}</td>
                              <td className="whitespace-nowrap border-b border-r border-slate-200 px-3 py-2.5 text-right tabular-nums text-slate-700">₹{Number(course.price).toLocaleString('en-IN')}</td>
                              <td className="border-b border-slate-200 px-3 py-2.5">
                                <Badge tone={statusTone(course.status || 'published')}>{course.status || 'published'}</Badge>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState
                    description={courses.length ? 'Try another search term.' : 'Add courses to your catalog before selecting homepage courses.'}
                    icon={BookOpen}
                    title={courses.length ? 'No matching courses' : 'No courses available'}
                  />
                )}

                {homepageCoursePageCount > 1 && (
                  <nav aria-label="Homepage course pages" className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
                    <button
                      className={`${softButtonClass} !px-2.5 !py-1.5`}
                      disabled={currentHomepageCoursePage === 1}
                      onClick={() => setHomepageCoursePage((page) => Math.max(1, page - 1))}
                      type="button"
                    >
                      <ChevronLeft size={15} /> Previous
                    </button>
                    <span className="text-center text-xs font-medium text-slate-500">
                      Showing {(currentHomepageCoursePage - 1) * homepageCoursesPerPage + 1}–{Math.min(currentHomepageCoursePage * homepageCoursesPerPage, filteredHomepageCourses.length)} of {filteredHomepageCourses.length} courses · Page {currentHomepageCoursePage} of {homepageCoursePageCount}
                    </span>
                    <button
                      className={`${softButtonClass} !px-2.5 !py-1.5`}
                      disabled={currentHomepageCoursePage === homepageCoursePageCount}
                      onClick={() => setHomepageCoursePage((page) => Math.min(homepageCoursePageCount, page + 1))}
                      type="button"
                    >
                      Next <ChevronRight size={15} />
                    </button>
                  </nav>
                )}
              </section>
            </div>
          )}

          {view === 'teachers' && showCatalog && (
            <div className="space-y-6">
              <PageHeader
                actions={<button className={buttonClass} onClick={() => openTeacherDrawer()} type="button"><Plus size={16} /> Add teacher</button>}
                description="Add mentor profiles and choose up to five teachers for the home page."
                title="Teachers"
              />

              <section className="overflow-hidden border border-slate-200 bg-white shadow-sm">
                {teachers.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                      <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-4 py-3">Teacher</th>
                          <th className="px-4 py-3">Post</th>
                          <th className="px-4 py-3">Experience</th>
                          <th className="px-4 py-3 text-center">Home page</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {teachers.map((teacher) => (
                          <tr className="bg-white transition-colors hover:bg-slate-50" key={teacher.id}>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <img alt="" className="h-14 w-14 rounded border border-slate-200 object-cover" src={teacher.photo} />
                                <div>
                                  <strong className="block text-slate-900">{teacher.name}</strong>
                                  <Badge tone={statusTone(teacher.status || 'published')}>{teacher.status || 'published'}</Badge>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-slate-700">{teacher.post || '—'}</td>
                            <td className="px-4 py-3 text-slate-700">{teacher.experience || '—'}</td>
                            <td className="px-4 py-3 text-center">
                              <input
                                aria-label={`${teacher.featured ? 'Remove' : 'Add'} ${teacher.name} ${teacher.featured ? 'from' : 'to'} home page`}
                                checked={teacher.featured === true}
                                className="size-4 cursor-pointer accent-[#7A1F2B]"
                                onChange={() => toggleTeacherHomepage(teacher)}
                                type="checkbox"
                              />
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex justify-end gap-1.5">
                                <button aria-label={`Edit ${teacher.name}`} className={iconButtonClass} onClick={() => openTeacherDrawer(teacher)} title="Edit teacher" type="button"><Pencil size={15} /></button>
                                <button aria-label={`Delete ${teacher.name}`} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-white text-rose-500 transition hover:border-rose-200 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-400/20" onClick={() => deleteTeacher(teacher)} title="Delete teacher" type="button"><Trash2 size={15} /></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState description="Add your first professor or mentor profile." icon={UsersRound} title="No teachers yet" />
                )}
              </section>

              {teacherDrawerOpen && (
                <div className="fixed inset-0 z-[80] flex justify-end bg-slate-950/45" role="dialog" aria-modal="true" aria-labelledby="teacher-drawer-title">
                  <form className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl" onSubmit={saveTeacher}>
                    <header className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
                      <div>
                        <h2 className="m-0 text-lg font-bold text-slate-900" id="teacher-drawer-title">{editingTeacherId ? 'Edit teacher' : 'Add teacher'}</h2>
                        <p className="mt-1 text-xs text-slate-500">This profile appears in the Expert Mentors section.</p>
                      </div>
                      <button aria-label="Close" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" onClick={() => setTeacherDrawerOpen(false)} type="button"><X size={18} /></button>
                    </header>
                    <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                      <section className="grid gap-3">
                        <span className="text-xs font-medium text-slate-600">Teacher photo</span>
                        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                          {teacherForm.photo ? (
                            <>
                              <img alt="Selected teacher preview" className="h-52 w-full object-cover object-top" src={teacherForm.photo} />
                              <div className="absolute right-3 top-3">
                                <button
                                  aria-expanded={teacherPhotoMenuOpen}
                                  aria-label="Edit teacher photo"
                                  className="grid size-10 place-items-center rounded-full border border-white/80 bg-white text-slate-700 shadow-lg transition hover:bg-slate-50 hover:text-violet-700"
                                  onClick={() => setTeacherPhotoMenuOpen((open) => !open)}
                                  type="button"
                                >
                                  <Pencil size={17} />
                                </button>
                                {teacherPhotoMenuOpen && (
                                  <div className="absolute right-0 mt-2 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                                    <label className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-violet-50 hover:text-violet-700">
                                      <Camera size={15} />
                                      Update photo
                                      <input accept="image/jpeg,image/png,image/webp" className="hidden" disabled={teacherPhotoUploading} onChange={(event) => {
                                        setTeacherPhotoMenuOpen(false);
                                        uploadTeacherPhoto(event);
                                      }} type="file" />
                                    </label>
                                    <button
                                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                                      onClick={() => {
                                        setTeacherForm((current) => ({ ...current, photo: '' }));
                                        setTeacherPhotoMenuOpen(false);
                                      }}
                                      type="button"
                                    >
                                      <Trash2 size={15} />
                                      Delete photo
                                    </button>
                                  </div>
                                )}
                              </div>
                            </>
                          ) : (
                            <label className="flex h-52 cursor-pointer flex-col items-center justify-center gap-3 border-2 border-dashed border-slate-300 text-slate-500 transition hover:border-violet-400 hover:bg-violet-50/40 hover:text-violet-700">
                              <span className="grid size-12 place-items-center rounded-full bg-white shadow-sm"><Camera size={22} /></span>
                              <span className="text-sm font-bold">Choose teacher photo</span>
                              <span className="text-xs">JPEG, PNG or WebP · Max 5 MB</span>
                              <input accept="image/jpeg,image/png,image/webp" className="hidden" disabled={teacherPhotoUploading} onChange={uploadTeacherPhoto} type="file" />
                            </label>
                          )}
                        </div>
                      </section>
                      <label className={labelClass}><span>Teacher name</span><input className={inputClass} maxLength={120} onChange={(event) => setTeacherForm((current) => ({ ...current, name: event.target.value }))} placeholder="e.g. Murali Manoj" required value={teacherForm.name} /></label>
                      <label className={labelClass}><span>Post / role</span><input className={inputClass} maxLength={180} onChange={(event) => setTeacherForm((current) => ({ ...current, post: event.target.value }))} placeholder="e.g. Senior Computational Engineer" required value={teacherForm.post} /></label>
                      <label className={labelClass}><span>Experience</span><input className={inputClass} maxLength={120} onChange={(event) => setTeacherForm((current) => ({ ...current, experience: event.target.value }))} placeholder="e.g. 12+ years in BIM" required value={teacherForm.experience} /></label>
                      <label className={labelClass}><span>Status</span><select className={inputClass} onChange={(event) => setTeacherForm((current) => ({ ...current, status: event.target.value }))} value={teacherForm.status}><option value="published">Published</option><option value="draft">Draft</option><option value="archived">Archived</option></select></label>
                      <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input checked={teacherForm.featured} className="size-4 accent-violet-600" onChange={(event) => setTeacherForm((current) => ({ ...current, featured: event.target.checked }))} type="checkbox" /> Show on home page</label>
                      {teacherError && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700" role="alert">{teacherError}</p>}
                    </div>
                    <footer className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4">
                      <button className={softButtonClass} onClick={() => setTeacherDrawerOpen(false)} type="button">Cancel</button>
                      <button className={buttonClass} disabled={teacherSaving || teacherPhotoUploading} type="submit">{teacherSaving ? 'Saving…' : 'Save teacher'}</button>
                    </footer>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* ------------------------------- Learners ------------------------------- */}
          {view === 'learners' && showLearners && (
            <div className="space-y-4">
              <PageHeader
                actions={
                  <label className="relative block w-full sm:w-72">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                    <input aria-label="Search learners" className={`${inputClass} pl-9`} onChange={(event) => setLearnerQuery(event.target.value)} placeholder="Search name or email" value={learnerQuery} />
                  </label>
                }
                title="Learners"
              />

              <div className="min-w-0 overflow-hidden border border-slate-200 bg-white">
                <div aria-busy={loading} className="divide-y divide-slate-200 md:hidden">
                  {loading ? Array.from({ length: 5 }, (_, index) => (
                    <div aria-hidden="true" className="animate-pulse space-y-3 p-4" key={`learner-card-skeleton-${index}`}>
                      <div className="h-4 w-2/3 rounded bg-slate-200" />
                      <div className="h-3 w-4/5 rounded bg-slate-100" />
                      <div className="grid grid-cols-2 gap-3">
                        <div className="h-3 w-3/4 rounded bg-slate-100" />
                        <div className="h-3 w-3/4 rounded bg-slate-100" />
                      </div>
                    </div>
                  )) : learners.map((learner) => (
                    <article className="space-y-3 p-4" key={learner.id}>
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={learner.name || learner.identifier} />
                        <button
                          className="min-w-0 flex-1 truncate border-0 bg-transparent p-0 text-left text-sm font-semibold text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                          onClick={() => openLearnerProfile(learner)}
                          type="button"
                        >
                          {learner.name || 'Unnamed learner'}
                        </button>
                        <Badge tone={statusTone(learner.status)}>{learner.status}</Badge>
                      </div>
                      {learner.type === 'email' || learner.identifier?.includes('@')
                        ? <a className="block truncate text-sm text-blue-600 hover:underline" href={`mailto:${learner.identifier}`}>{learner.identifier}</a>
                        : <p className="m-0 truncate text-sm text-slate-600">{learner.identifier || 'Email not available'}</p>}
                      <dl className="grid grid-cols-2 gap-3 text-xs">
                        <div className="min-w-0">
                          <dt className="text-slate-500">Phone</dt>
                          <dd className="mt-1 truncate text-slate-700">{learner.phone || 'Not available'}</dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Joined</dt>
                          <dd className="mt-1 text-slate-700">{learner.createdAt ? new Date(learner.createdAt).toLocaleDateString() : '—'}</dd>
                        </div>
                      </dl>
                      <div className="flex justify-end border-t border-slate-100 pt-2">
                        <button
                          className={`border-0 bg-transparent p-1 text-xs font-semibold ${learner.status === 'suspended' ? 'text-slate-600 hover:text-slate-900' : 'text-rose-600 hover:text-rose-800'}`}
                          onClick={() => changeLearnerStatus(learner)}
                          type="button"
                        >
                          {learner.status === 'suspended' ? 'Restore learner' : 'Suspend learner'}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
                <div className="hidden overflow-x-auto overscroll-x-contain md:block">
                  <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                    <thead className="bg-white text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                      <tr>
                        <th className="border-b border-r border-slate-200 px-4 py-3">Learner</th>
                        <th className="border-b border-r border-slate-200 px-4 py-3">Email</th>
                        <th className="border-b border-r border-slate-200 px-4 py-3">Phone number</th>
                        <th className="border-b border-r border-slate-200 px-4 py-3">Joined</th>
                        <th className="border-b border-r border-slate-200 px-4 py-3">Status</th>
                        <th className="border-b border-slate-200 px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody aria-busy={loading} className="bg-white">
                      {loading ? Array.from({ length: 5 }, (_, index) => (
                        <tr aria-hidden="true" className="animate-pulse" key={`learner-skeleton-${index}`}>
                          <td className="border-b border-r border-slate-200 px-4 py-3">
                            <div className="flex items-center gap-3">
                              <span className="size-8 shrink-0 rounded-full bg-slate-200" />
                              <span className="h-3 w-28 rounded bg-slate-200" />
                            </div>
                          </td>
                          <td className="border-b border-r border-slate-200 px-4 py-3"><span className="block h-3 w-36 rounded bg-slate-200" /></td>
                          <td className="border-b border-r border-slate-200 px-4 py-3"><span className="block h-3 w-24 rounded bg-slate-200" /></td>
                          <td className="border-b border-r border-slate-200 px-4 py-3"><span className="block h-3 w-20 rounded bg-slate-200" /></td>
                          <td className="border-b border-r border-slate-200 px-4 py-3"><span className="block h-5 w-16 rounded-full bg-slate-200" /></td>
                          <td className="border-b border-slate-200 px-4 py-3"><span className="ml-auto block h-3 w-12 rounded bg-slate-200" /></td>
                        </tr>
                      )) : learners.map((learner) => (
                        <tr className="align-middle transition hover:bg-slate-50" key={learner.id}>
                          <td className="border-b border-r border-slate-200 px-4 py-3">
                            <div className="flex items-center gap-3">
                              <LearnerPhoto learner={learner} onError={handleLearnerPhotoError} />
                              <button
                                className="border-0 bg-transparent p-0 text-left font-medium text-blue-600 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                                onClick={() => openLearnerProfile(learner)}
                                type="button"
                              >
                                {learner.name || 'Unnamed learner'}
                              </button>
                            </div>
                          </td>
                          <td className="border-b border-r border-slate-200 px-4 py-3 whitespace-nowrap text-slate-600">
                            {learner.type === 'email' || learner.identifier?.includes('@')
                              ? <a className="text-blue-600 hover:text-blue-700 hover:underline" href={`mailto:${learner.identifier}`}>{learner.identifier}</a>
                              : 'Not available'}
                          </td>
                          <td className="border-b border-r border-slate-200 px-4 py-3 whitespace-nowrap text-slate-600">{learner.phone || 'Not available'}</td>
                          <td className="border-b border-r border-slate-200 px-4 py-3 whitespace-nowrap text-slate-600">{learner.createdAt ? new Date(learner.createdAt).toLocaleDateString() : '—'}</td>
                          <td className="border-b border-r border-slate-200 px-4 py-3">
                            <Badge tone={statusTone(learner.status)}>{learner.status}</Badge>
                          </td>
                          <td className="border-b border-slate-200 px-4 py-3 text-right">
                            <button
                              className={`border-0 bg-transparent p-0 text-[11px] font-semibold shadow-none transition focus-visible:outline-2 focus-visible:outline-offset-2 ${learner.status === 'suspended' ? 'text-slate-600 hover:text-slate-900 focus-visible:outline-slate-500' : 'text-rose-600 hover:text-rose-800 focus-visible:outline-rose-500'}`}
                              onClick={() => changeLearnerStatus(learner)}
                              type="button"
                            >
                              {learner.status === 'suspended' ? 'Restore' : 'Suspend'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {!loading && !learners.length && <div className="px-4 py-10"><EmptyState description="Try a different name or email." icon={Users} title="No learner accounts found." /></div>}
              </div>
              {learnerTotal > LEARNER_PAGE_SIZE && (
                <nav aria-label="Learner pages" className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
                  <button
                    className={`${softButtonClass} !rounded-none !px-2.5 !py-1.5`}
                    disabled={learnerPage <= 1 || loading || learnerListLoading}
                    onClick={() => searchLearners(learnerQuery, learnerPage - 1)}
                    type="button"
                  >
                    <ChevronLeft size={15} /> Previous
                  </button>
                  <span className="order-first w-full text-center text-xs font-medium text-slate-500 sm:order-none sm:w-auto">
                    Showing {((learnerPage - 1) * LEARNER_PAGE_SIZE) + 1}–{Math.min(learnerPage * LEARNER_PAGE_SIZE, learnerTotal)} of {learnerTotal} learners · Page {learnerPage} of {Math.ceil(learnerTotal / LEARNER_PAGE_SIZE)}
                  </span>
                  <button
                    className={`${softButtonClass} !rounded-none !px-2.5 !py-1.5`}
                    disabled={learnerPage >= Math.ceil(learnerTotal / LEARNER_PAGE_SIZE) || loading || learnerListLoading}
                    onClick={() => searchLearners(learnerQuery, learnerPage + 1)}
                    type="button"
                  >
                    Next <ChevronRight size={15} />
                  </button>
                </nav>
              )}
            </div>
          )}

          {/* ------------------------------ Enrollments ------------------------------ */}
          {view === 'enrollments' && showEnrollments && (
            <>
              {selectedEnrollmentLearner ? (
                <section className="min-w-0 space-y-7">
                  <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4 sm:gap-4 sm:pb-6">
                    <div className="flex min-w-0 items-center gap-3">
                      <button
                        aria-label="Back to enrollments"
                        className="grid size-10 shrink-0 place-items-center border-0 bg-transparent p-0 text-slate-600 transition hover:text-violet-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-500/20"
                        onClick={closeEnrollmentLearner}
                        title="Back to enrollments"
                        type="button"
                      >
                        <ChevronFirst aria-hidden="true" size={28} strokeWidth={1} />
                      </button>
                      <p className="m-0 min-w-0 truncate text-sm text-blue-600">{selectedEnrollmentLearner.learner?.identifier || 'Learner details'}</p>
                    </div>
                    <div className="w-full text-right sm:w-auto">
                      <span className="text-xs text-slate-500 sm:text-sm">
                        {enrollmentLearnerLoading
                          ? 'Loading course records…'
                          : `${selectedEnrollmentLearner.enrollments?.length ?? 0} course${selectedEnrollmentLearner.enrollments?.length === 1 ? '' : 's'} enrolled`}
                      </span>
                    </div>
                  </header>

                  {enrollmentLearnerLoading ? (
                    <p className="m-0 py-12 text-center text-sm text-slate-500">Loading course enrollments…</p>
                  ) : selectedEnrollmentLearner.enrollments?.length ? (
                    <>
                      <div className="divide-y divide-slate-200 md:hidden">
                        {visibleEnrollmentCourses.map((item) => {
                          const progress = Math.min(100, Math.max(0, Number(item.progress) || 0));
                          return (
                            <article className="space-y-3 py-4" key={item.courseId}>
                              <h3 className="m-0 text-sm font-semibold leading-5 text-slate-900">{item.courseTitle}</h3>
                              <dl className="grid grid-cols-2 gap-x-3 gap-y-3 text-xs">
                                <div className="min-w-0">
                                  <dt className="text-slate-500">Instructor</dt>
                                  <dd className="mt-1 truncate text-slate-700">{item.instructorName || 'Not specified'}</dd>
                                </div>
                                <div>
                                  <dt className="text-slate-500">Date enrolled</dt>
                                  <dd className="mt-1 text-slate-700">{formatAdminDate(item.purchasedAt || item.createdAt)}</dd>
                                </div>
                                <div>
                                  <dt className="text-slate-500">Amount paid</dt>
                                  <dd className="mt-1 font-medium text-emerald-700">{formatAdminCurrency(item.purchasePrice, item.currency)}</dd>
                                </div>
                                <div>
                                  <dt className="text-slate-500">Course progress</dt>
                                  <dd className="mt-1 flex items-center gap-2">
                                    <span aria-label={`${progress}% complete`} className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100" role="img">
                                      <span className="block h-full rounded-full bg-violet-500" style={{ width: `${progress}%` }} />
                                    </span>
                                    <span className="tabular-nums text-slate-600">{progress}%</span>
                                  </dd>
                                </div>
                              </dl>
                            </article>
                          );
                        })}
                      </div>
                      <div className="hidden overflow-x-auto overscroll-x-contain md:block">
                        <table className="w-full min-w-[820px] table-fixed border-collapse text-left text-sm">
                          <colgroup>
                            <col className="w-[27%]" />
                            <col className="w-[23%]" />
                            <col className="w-[18%]" />
                            <col className="w-[16%]" />
                            <col className="w-[16%]" />
                          </colgroup>
                          <thead className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            <tr>
                              <th className="px-4 py-2 pl-0">Course</th>
                              <th className="px-4 py-2">Instructor</th>
                              <th className="px-4 py-2">Date enrolled</th>
                              <th className="px-4 py-2">Amount paid</th>
                              <th className="px-4 py-2 pr-0">Course progress</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {visibleEnrollmentCourses.map((item) => {
                              const progress = Math.min(100, Math.max(0, Number(item.progress) || 0));
                              return (
                                <tr className="transition hover:bg-slate-50/70" key={item.courseId}>
                                  <td className="px-4 py-4 pl-0 font-semibold text-slate-900">{item.courseTitle}</td>
                                  <td className="px-4 py-4 text-slate-600">{item.instructorName || 'Not specified'}</td>
                                  <td className="px-4 py-4 text-slate-600">{formatAdminDate(item.purchasedAt || item.createdAt)}</td>
                                  <td className="px-4 py-4 font-medium text-emerald-700">{formatAdminCurrency(item.purchasePrice, item.currency)}</td>
                                  <td className="px-4 py-4 pr-0">
                                    <div className="flex items-center gap-2.5">
                                      <div aria-label={`${progress}% complete`} className="h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-slate-100" role="img">
                                        <div className="h-full rounded-full bg-violet-500" style={{ width: `${progress}%` }} />
                                      </div>
                                      <span className="text-xs tabular-nums text-slate-600">{progress}%</span>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                      {enrollmentCoursePageCount > 1 && (
                        <nav aria-label="Learner course pages" className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
                          <button
                            aria-label="Previous course page"
                            className={`${softButtonClass} !px-2.5 !py-1.5`}
                            disabled={currentEnrollmentCoursePage === 1}
                            onClick={() => setEnrollmentCoursePage((page) => Math.max(1, page - 1))}
                            type="button"
                          >
                            <ChevronLeft size={15} /> Previous
                          </button>
                          <span className="order-first w-full text-center text-xs font-medium text-slate-500 sm:order-none sm:w-auto">
                            Showing {(currentEnrollmentCoursePage - 1) * enrollmentCoursesPerPage + 1}–{Math.min(currentEnrollmentCoursePage * enrollmentCoursesPerPage, learnerCourses.length)} of {learnerCourses.length} courses · Page {currentEnrollmentCoursePage} of {enrollmentCoursePageCount}
                          </span>
                          <button
                            aria-label="Next course page"
                            className={`${softButtonClass} !px-2.5 !py-1.5`}
                            disabled={currentEnrollmentCoursePage === enrollmentCoursePageCount}
                            onClick={() => setEnrollmentCoursePage((page) => Math.min(enrollmentCoursePageCount, page + 1))}
                            type="button"
                          >
                            Next <ChevronRight size={15} />
                          </button>
                        </nav>
                      )}
                    </>
                  ) : (
                    <EmptyState description="This learner has no course enrollment records." icon={ClipboardList} title="No courses found." />
                  )}
                </section>
              ) : (
                <div className="space-y-4">
                  <PageHeader
                    actions={
                      <label className="relative block w-full sm:w-72">
                        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                        <input
                          aria-label="Search enrollments"
                          className={`${inputClass} pl-9`}
                          onChange={(event) => setEnrollmentQuery(event.target.value)}
                          placeholder="Search learner or course"
                          value={enrollmentQuery}
                        />
                      </label>
                    }
                    title="Enrollments"
                  />
                  <div className="min-w-0 overflow-hidden border border-slate-200 bg-white">
                    <div className="divide-y divide-slate-200 md:hidden">
                      {filteredEnrollments.map((enrollment) => (
                        <article className="space-y-3 p-4" key={enrollment.id}>
                          <div className="flex min-w-0 items-center gap-3">
                            <Avatar name={enrollment.learnerName} />
                            {enrollment.learnerId ? (
                              <button className="min-w-0 flex-1 truncate border-0 bg-transparent p-0 text-left text-sm font-semibold text-blue-700 hover:underline" onClick={() => openEnrollmentLearner(enrollment)} type="button">
                                {enrollment.learnerName}
                              </button>
                            ) : <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">{enrollment.learnerName}</span>}
                          </div>
                          {enrollment.learnerIdentifier?.includes('@')
                            ? <a className="block truncate text-sm text-blue-600 hover:underline" href={`mailto:${enrollment.learnerIdentifier}`}>{enrollment.learnerIdentifier}</a>
                            : <p className="m-0 text-sm text-slate-600">{enrollment.learnerIdentifier || 'Email not available'}</p>}
                          <div className="border-t border-slate-100 pt-2">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Course</span>
                            <p className="m-0 mt-1 text-sm font-medium leading-5 text-slate-800">{enrollment.courseTitle}</p>
                          </div>
                        </article>
                      ))}
                    </div>
                    <div className="hidden overflow-x-auto overscroll-x-contain md:block">
                      <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                        <thead className="bg-white text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                          <tr>
                            <th className="border-b border-r border-slate-200 px-4 py-3">Learner</th>
                            <th className="border-b border-r border-slate-200 px-4 py-3">Email</th>
                            <th className="border-b border-slate-200 px-4 py-3">Course</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white">
                          {filteredEnrollments.map((enrollment) => (
                            <tr className="align-middle transition hover:bg-slate-50" key={enrollment.id}>
                              <td className="border-b border-r border-slate-200 px-4 py-2">
                                <div className="flex items-center gap-2.5">
                                  {showLearners && enrollment.learnerId
                                    ? <LearnerPhoto className="grid size-7 shrink-0 place-items-center overflow-hidden rounded-full bg-slate-100 text-[10px] font-bold text-slate-700" learner={{ id: enrollment.learnerId, name: enrollment.learnerName }} onError={handleLearnerPhotoError} />
                                    : <Avatar name={enrollment.learnerName} />}
                                  {enrollment.learnerId ? (
                                    <button className="border-0 bg-transparent p-0 text-left font-medium text-blue-600 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600" onClick={() => openEnrollmentLearner(enrollment)} type="button">
                                      {enrollment.learnerName}
                                    </button>
                                  ) : <span className="font-medium text-slate-800">{enrollment.learnerName}</span>}
                                </div>
                              </td>
                              <td className="border-b border-r border-slate-200 px-4 py-2 whitespace-nowrap text-blue-600">
                                {enrollment.learnerIdentifier?.includes('@')
                                  ? <a className="hover:text-blue-700 hover:underline" href={`mailto:${enrollment.learnerIdentifier}`}>{enrollment.learnerIdentifier}</a>
                                  : 'Not available'}
                              </td>
                              <td className="border-b border-slate-200 px-4 py-2 font-medium text-slate-800">
                                {enrollment.courseTitle}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {!filteredEnrollments.length && (
                      <div className="px-4 py-10">
                        <EmptyState
                          description={enrollments.length ? 'Try another learner name, email or course.' : 'Enrollments will appear here once learners join a course.'}
                          icon={ClipboardList}
                          title={enrollments.length ? 'No matching enrollments.' : 'No enrollment records yet.'}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {/* ----------------------------- Platform tools ----------------------------- */}
          {activeToolPanel && (
            <AdminOperationsPage
              courses={courses}
              learners={learners}
              onPanelChange={(id) => setView(id ? `tools:${id}` : 'overview')}
              onRefresh={refresh}
              panel={view.slice(6)}
            />
          )}
          </div>
          {loading && <AdminSectionSkeleton view={view} />}
            </>
          )}

        </MainContainer>
      </div>

      {/* ------------------------- Course create / edit drawer ------------------------- */}
      {courseDrawerOpen && (
        <div aria-labelledby="course-drawer-title" aria-modal="true" className="fixed inset-0 z-50 flex justify-end" role="dialog">
          <button aria-label="Close panel" className="absolute inset-0 cursor-default bg-slate-900/40" onClick={closeCourseDrawer} type="button" />
          <form className="relative flex h-full w-full max-w-xl flex-col bg-white shadow-2xl" id="course-form" onSubmit={submitCourse}>
            <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:gap-4 sm:px-6 sm:py-5">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 text-violet-600">{editingId ? <Pencil size={18} /> : <Plus size={18} />}</span>
                <div>
                  <h2 className="m-0 font-[Manrope,sans-serif] text-lg font-bold text-slate-900" id="course-drawer-title">{editingId ? 'Edit course' : 'Add a course'}</h2>
                  <p className="m-0 mt-0.5 text-xs text-slate-500">{editingId ? 'Update the details below and save your changes.' : 'Fill in the details to add a course to your catalog.'}</p>
                </div>
              </div>
              <button aria-label="Close panel" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700" onClick={closeCourseDrawer} type="button"><X size={18} /></button>
            </header>

            <div className="flex-1 space-y-7 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
              <section>
                <h3 className="m-0 mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">Basic details</h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className={`${labelClass} sm:col-span-2`}>Course type<select className={inputClass} name="courseType" onChange={updateCourseField} required value={courseForm.courseType}><option value="online">Online</option><option value="offline">Offline</option></select></label>
                  <label className={`${labelClass} sm:col-span-2`}>Course title<input className={inputClass} name="title" onChange={updateCourseField} placeholder="e.g. Product Design Fundamentals" required value={courseForm.title} /></label>
                  <label className={`${labelClass} sm:col-span-2`}>Course card description<textarea className={inputClass} maxLength="500" name="cardDescription" onChange={updateCourseField} placeholder="Short description shown on course cards" rows="2" value={courseForm.cardDescription} /></label>
                  <label className={labelClass}>Level<select className={inputClass} name="level" onChange={updateCourseField} required value={courseForm.level}><option disabled value="">Select a level</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>
                  <label className={`${labelClass} sm:col-span-2`}>Publishing<select className={inputClass} name="status" onChange={updateCourseField} required value={courseForm.status}><option disabled value="">Select publishing status</option><option value="published">Published</option><option value="draft">Draft</option></select></label>
                </div>
              </section>

              {editingId && (
                <section>
                  <h3 className="m-0 mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">Course sections</h3>
                  <div className="relative">
                    <button
                      aria-controls="course-sections-menu"
                      aria-expanded={editingSectionsOpen}
                      className={`${inputClass} flex items-center justify-between gap-2 text-left`}
                      disabled={editingSectionsLoading || !editingSections.length}
                      onClick={() => setEditingSectionsOpen((open) => !open)}
                      type="button"
                    >
                      <span className="truncate">
                        {editingSectionsLoading
                          ? 'Loading sections…'
                          : editingSections.find((section) => section.id === editingSectionId)?.title || 'Choose a section'}
                      </span>
                      <ChevronDown className="shrink-0 text-slate-500" size={16} />
                    </button>
                    {editingSectionsOpen && (
                      <div
                        className="absolute left-0 right-0 z-20 mt-1 max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg"
                        id="course-sections-menu"
                        role="group"
                        aria-label="Course sections"
                      >
                        {editingSections.map((section) => (
                          <div className={`flex items-center gap-2 rounded-md px-2 py-1.5 ${editingSectionId === section.id ? 'bg-violet-50' : 'hover:bg-slate-50'}`} key={section.id}>
                            <button
                              className="min-w-0 flex-1 truncate border-0 bg-transparent p-0 text-left text-sm font-medium text-slate-700"
                              onClick={() => {
                                setEditingSectionId(section.id);
                                setEditingSectionsOpen(false);
                              }}
                              type="button"
                            >
                              {section.title}
                            </button>
                            <button
                              className={dangerLinkClass}
                              disabled={Boolean(removingSectionId)}
                              onClick={() => removeEditingSection(section)}
                              type="button"
                            >
                              {removingSectionId === section.id ? 'Removing…' : 'Remove'}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    {!editingSectionsLoading && !editingSections.length && (
                      <p className="m-0 mt-2 text-sm text-slate-500">No sections in this course yet.</p>
                    )}
                  </div>
                </section>
              )}

              <section>
                <h3 className="m-0 mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">Course content</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className={labelClass}>Duration<input className={inputClass} name="duration" onChange={updateCourseField} placeholder="e.g. 8 weeks" required value={courseForm.duration} /></label>
                  <label className={labelClass}>Total Hours<input className={inputClass} name="hours" onChange={updateCourseField} placeholder="e.g. 20 hours" required value={courseForm.hours} /></label>
                  <label className={labelClass}>Lecture duration<input className={inputClass} name="lectureDuration" onChange={updateCourseField} placeholder="e.g. 10 hours" value={courseForm.lectureDuration} /></label>
                  {courseForm.courseType === 'online' ? (
                    <label className={labelClass}>Assignment duration<input className={inputClass} name="assignmentDuration" onChange={updateCourseField} placeholder="e.g. 4 hours" value={courseForm.assignmentDuration} /></label>
                  ) : (
                    <>
                      <label className={labelClass}>Project duration<input className={inputClass} name="projectDuration" onChange={updateCourseField} placeholder="e.g. 6 hours" value={courseForm.projectDuration} /></label>
                      <label className={labelClass}>Practice duration<input className={inputClass} name="practiceDuration" onChange={updateCourseField} placeholder="e.g. 8 hours" value={courseForm.practiceDuration} /></label>
                    </>
                  )}
                </div>
              </section>

              <section>
                <h3 className="m-0 mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">Pricing</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className={labelClass}>Price (INR)<input className={inputClass} min="0" name="price" onChange={updateCourseField} required type="number" value={courseForm.price} /></label>
                  <label className={labelClass}>Original price (INR)<input className={inputClass} min="0" name="oldPrice" onChange={updateCourseField} required type="number" value={courseForm.oldPrice} /></label>
                </div>
              </section>

              <section>
                <h3 className="m-0 mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">Cover image</h3>
                <div className="grid gap-4">
                  <div className={labelClass}>
                    <span>Course image URL</span>
                    <div className="flex flex-wrap gap-2">
                      <input className={`${inputClass} min-w-0 flex-1`} name="image" onChange={updateCourseField} placeholder="Paste image URL" required type="url" value={courseForm.image} />
                      <label className={`${softButtonClass} shrink-0 cursor-pointer !px-3`}>
                        Upload &amp; crop
                        <input accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleCoverImageUpload} type="file" />
                      </label>
                    </div>
                  </div>
                  {courseForm.image && <img alt="Course cover preview" className="aspect-video w-full rounded-xl border border-slate-200 bg-slate-100 object-contain" key={courseForm.image} onError={(event) => { event.currentTarget.style.display = 'none'; }} src={courseForm.image} />}
                </div>
              </section>
            </div>

            <footer className="flex flex-wrap items-center justify-start gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-4 sm:px-6">
              <button className={softButtonClass} onClick={closeCourseDrawer} type="button">Cancel</button>
              <button className={buttonClass} type="submit">{editingId ? <Pencil size={15} /> : <Plus size={16} />}{editingId ? 'Save changes' : 'Create course'}</button>
            </footer>
          </form>
        </div>
      )}

      {mockInterviewDrawerOpen && (
        <div aria-labelledby="mock-interview-drawer-title" aria-modal="true" className="fixed inset-0 z-50 flex justify-end" role="dialog">
          <button aria-label="Close mock interview form" className="absolute inset-0 cursor-default bg-slate-900/40" onClick={closeMockInterviewDrawer} type="button" />
          <form className="relative flex h-full w-full max-w-xl flex-col bg-white shadow-2xl" onSubmit={submitMockInterview}>
            <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:gap-4 sm:px-6 sm:py-5">
              <div>
                <h2 className="m-0 font-[Manrope,sans-serif] text-lg font-bold text-slate-900" id="mock-interview-drawer-title">
                  {editingMockInterviewId ? 'Edit mock interview' : 'Add mock interview'}
                </h2>
                <p className="m-0 mt-1 text-xs text-slate-500">Set up a mock interview offer for learners.</p>
              </div>
              <button aria-label="Close mock interview form" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700" onClick={closeMockInterviewDrawer} type="button"><X size={18} /></button>
            </header>

            <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
              <label className={labelClass}>
                <span>Type</span>
                <select
                  className={inputClass}
                  onChange={(event) => setMockInterviewForm((current) => ({ ...current, type: event.target.value }))}
                  value={mockInterviewForm.type}
                >
                  <option>Personal Interview</option>
                  <option>Tool Test</option>
                </select>
              </label>
              <label className={labelClass}>
                <span>{mockInterviewForm.type === 'Tool Test' ? 'Tool practice for' : 'Interview practice for'}</span>
                <input
                  className={inputClass}
                  onChange={(event) => setMockInterviewForm((current) => ({ ...current, practiceFor: event.target.value }))}
                  placeholder={mockInterviewForm.type === 'Tool Test' ? 'e.g. Excel, Salesforce, Figma' : 'e.g. Frontend Developer, Product Designer'}
                  required
                  value={mockInterviewForm.practiceFor}
                />
              </label>
              <label className={labelClass}>
                <span>{mockInterviewForm.type === 'Tool Test' ? 'Test day' : 'Interview day'}</span>
                <input
                  className={inputClass}
                  onChange={(event) => setMockInterviewForm((current) => ({ ...current, interviewDay: event.target.value }))}
                  placeholder="e.g. Monday or 15 December"
                  required
                  value={mockInterviewForm.interviewDay}
                />
              </label>
              <label className={labelClass}>
                <span>Duration</span>
                <input
                  className={inputClass}
                  onChange={(event) => setMockInterviewForm((current) => ({ ...current, duration: event.target.value }))}
                  placeholder="e.g. 45 minutes"
                  required
                  value={mockInterviewForm.duration}
                />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={labelClass}>
                  <span>Original price (INR)</span>
                  <input
                    className={inputClass}
                    min="0"
                    onChange={(event) => setMockInterviewForm((current) => ({ ...current, oldPrice: event.target.value }))}
                    required
                    type="number"
                    value={mockInterviewForm.oldPrice}
                  />
                </label>
                <label className={labelClass}>
                  <span>Price (INR)</span>
                  <input
                    className={inputClass}
                    min="0"
                    onChange={(event) => setMockInterviewForm((current) => ({ ...current, price: event.target.value }))}
                    required
                    type="number"
                    value={mockInterviewForm.price}
                  />
                </label>
              </div>
              {mockInterviewForm.type === 'Personal Interview' && (
                <label className={labelClass}>
                  <span>Interviewer</span>
                  <input
                    className={inputClass}
                    onChange={(event) => setMockInterviewForm((current) => ({ ...current, interviewer: event.target.value }))}
                    placeholder="Interviewer name"
                    required
                    value={mockInterviewForm.interviewer}
                  />
                </label>
              )}
              <label className={labelClass}>
                <span>Publishing</span>
                <select
                  className={inputClass}
                  onChange={(event) => setMockInterviewForm((current) => ({ ...current, status: event.target.value }))}
                  value={mockInterviewForm.status}
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </label>
              <div className={labelClass}>
                <span>Cover image</span>
                <div className="flex flex-wrap gap-2">
                  <input
                    className={`${inputClass} flex-1`}
                    onChange={(event) => setMockInterviewForm((current) => ({ ...current, image: event.target.value }))}
                    placeholder="Paste image URL"
                    required
                    type="url"
                    value={mockInterviewForm.image}
                  />
                  <label className={`${softButtonClass} shrink-0 cursor-pointer !px-3`}>
                  Upload &amp; crop
                    <input accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleMockInterviewImageUpload} type="file" />
                  </label>
                </div>
                {mockInterviewForm.image && (
                  <>
                    <div className="mt-3 aspect-video w-full max-w-[320px] overflow-hidden border border-slate-200 bg-slate-100">
                      <img
                        alt="Mock interview cover preview"
                        className="h-full w-full object-cover"
                        key={mockInterviewForm.image}
                        onError={(event) => { event.currentTarget.style.display = 'none'; }}
                        src={mockInterviewForm.image}
                        style={{
                          objectPosition: `${mockInterviewForm.imagePositionX}% ${mockInterviewForm.imagePositionY}%`,
                          transform: `scale(${mockInterviewForm.imageZoom})`,
                        }}
                      />
                    </div>
                  </>
                )}
              </div>
            </div>

            <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-4 sm:px-6">
              <button className={softButtonClass} onClick={closeMockInterviewDrawer} type="button">Cancel</button>
              <button className={buttonClass} type="submit">
                {editingMockInterviewId ? <Pencil size={15} /> : <Plus size={16} />}
                {editingMockInterviewId ? 'Save changes' : 'Create mock interview'}
              </button>
            </footer>
          </form>
        </div>
      )}

      {imageCropRequest && (
        <ImageCropDialog
          file={imageCropRequest.file}
          error={imageCropRequest.target === 'admin-profile'
            ? profileError
            : imageCropRequest.target === 'teacher'
              ? teacherError
              : error}
          uploading={imageCropRequest.target === 'admin-profile'
            ? profileSaving
            : imageCropRequest.target === 'teacher'
              ? teacherPhotoUploading
              : imageUploading}
          purpose={imageCropRequest.target === 'admin-profile'
            ? 'profile-photo'
            : imageCropRequest.target === 'teacher'
              ? 'teacher'
              : 'cover'}
          aspect={imageCropRequest.target === 'course' ? COURSE_COVER_ASPECT_RATIO : undefined}
          maxOutputSize={imageCropRequest.target === 'admin-profile' ? PROFILE_PHOTO_MAX_SIZE : undefined}
          onCancel={() => {
            setImageCropRequest(null);
            if (imageCropRequest.target === 'admin-profile') setProfileError('');
            else if (imageCropRequest.target === 'teacher') setTeacherError('');
            else setError('');
          }}
          onApply={uploadCroppedImage}
        />
      )}

      {selectedLearnerProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 sm:p-6">
          <button
            aria-label="Close learner profile"
            className="absolute inset-0 cursor-default"
            onClick={() => setSelectedLearnerProfile(null)}
            type="button"
          />
          <section aria-labelledby="learner-profile-title" aria-modal="true" className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden border border-slate-200 bg-white shadow-2xl" role="dialog">
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 bg-[#7A1F2B] px-5 py-4 text-white sm:px-7">
              <div>
                <p className="m-0 text-[10px] font-bold uppercase tracking-[0.2em] text-white/65">Learner account</p>
                <h2 className="m-0 mt-1 text-xl font-bold" id="learner-profile-title">MY SCS Profile</h2>
              </div>
              <button
                aria-label="Close learner profile"
                className="grid size-9 place-items-center border border-white/30 text-white hover:bg-white/10"
                onClick={() => setSelectedLearnerProfile(null)}
                type="button"
              >
                <X size={18} />
              </button>
            </header>

            <div className="overflow-y-auto p-4 sm:p-7">
              {learnerProfileLoading ? (
                <p className="m-0 py-12 text-center text-sm text-slate-500">Loading learner profile…</p>
              ) : (() => {
                const learner = selectedLearnerProfile.learner;
                const profile = learner.profile || {};
                const skills = profile.skills && typeof profile.skills === 'object' ? profile.skills : {};
                const workExperience = Array.isArray(profile.workExperience) ? profile.workExperience : [];
                const education = Array.isArray(profile.education) ? profile.education : [];
                const certifications = Array.isArray(profile.certifications) ? profile.certifications : [];
                const languages = Array.isArray(profile.languages) ? profile.languages : [];
                const interests = Array.isArray(profile.interests) ? profile.interests : [];

                return (
                  <div className="space-y-5">
                    <section className="flex flex-wrap items-center gap-4 border border-slate-200 p-4 sm:p-5">
                      <LearnerPhoto className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-[20px] bg-[#641a25] text-xl font-bold text-[#E97832]" learner={learner} onError={handleLearnerPhotoError} />
                      <div className="min-w-0 flex-1">
                        <h3 className="m-0 text-xl font-bold text-slate-900">{learner.name || 'Learner'}</h3>
                        <p className="m-0 mt-1 text-sm text-slate-600">{profile.headline || profile.jobTitle || 'MY SCS learner profile'}</p>
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                          <span>{learner.identifier || 'Email not available'}</span>
                          <span>{learner.phone || 'Phone not available'}</span>
                          {profile.location && <span>{profile.location}</span>}
                        </div>
                      </div>
                    </section>

                    <section className="border border-slate-200 p-4 sm:p-5">
                      <h3 className="m-0 text-sm font-bold text-slate-900">About Me</h3>
                      <p className="m-0 mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">{profile.about || 'No introduction added yet.'}</p>
                      {(profile.companyName || profile.experienceYears || profile.specialization) && (
                        <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-3">
                          {profile.companyName && <p className="m-0"><span className="block text-xs text-slate-400">Company</span><span className="font-medium text-slate-700">{profile.companyName}</span></p>}
                          {profile.experienceYears && <p className="m-0"><span className="block text-xs text-slate-400">Experience</span><span className="font-medium text-slate-700">{profile.experienceYears}</span></p>}
                          {profile.specialization && <p className="m-0"><span className="block text-xs text-slate-400">Specialization</span><span className="font-medium text-slate-700">{profile.specialization}</span></p>}
                        </div>
                      )}
                      <p className="m-0 mt-3 text-xs text-slate-500"><strong className="text-slate-700">Languages:</strong> {languages.length ? languages.join(', ') : 'None added'}</p>
                    </section>

                    <section className="border border-slate-200 p-4 sm:p-5">
                      <h3 className="m-0 text-sm font-bold text-slate-900">Skills</h3>
                      <div className="mt-3 space-y-3">
                        {Object.entries(skills).map(([level, entries]) => Array.isArray(entries) && entries.length > 0 && (
                          <div key={level}>
                            <p className="m-0 mb-2 text-xs font-semibold text-slate-500">{level}</p>
                            <div className="flex flex-wrap gap-2">{entries.map((skill) => <span className="border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700" key={skill}>{skill}</span>)}</div>
                          </div>
                        ))}
                        {!Object.values(skills).some((entries) => Array.isArray(entries) && entries.length > 0) && <p className="m-0 text-sm text-slate-500">No skills added yet.</p>}
                      </div>
                    </section>

                    {[
                      ['Work Experience', workExperience, (item) => item.title || 'Position', (item) => [item.company, item.type, item.dates].filter(Boolean).join(' · ')],
                      ['Education', education, (item) => item.institution || 'Education', (item) => [item.degree, item.field, item.dates].filter(Boolean).join(' · ')],
                      ['Certifications', certifications, (item) => item.title || 'Certification', (item) => [item.issuer, item.date].filter(Boolean).join(' · ')],
                    ].map(([title, entries, getTitle, getSubtitle]) => (
                      <section className="border border-slate-200 p-4 sm:p-5" key={title}>
                        <h3 className="m-0 text-sm font-bold text-slate-900">{title}</h3>
                        {entries.length ? (
                          <div className="mt-3 space-y-3">
                            {entries.map((item, index) => (
                              <article className={index ? 'border-t border-slate-100 pt-3' : ''} key={`${title}-${index}`}>
                                <h4 className="m-0 text-sm font-semibold text-slate-800">{getTitle(item)}</h4>
                                {getSubtitle(item) && <p className="m-0 mt-1 text-xs text-slate-500">{getSubtitle(item)}</p>}
                                {item.location && <p className="m-0 mt-1 text-xs text-slate-500">{item.location}</p>}
                                {Array.isArray(item.skills) && item.skills.length > 0 && <p className="m-0 mt-1 text-xs text-slate-600">Skills: {item.skills.join(', ')}</p>}
                                {Array.isArray(item.points) && item.points.length > 0 && <ul className="mb-0 mt-2 list-disc space-y-1 pl-5 text-xs text-slate-600">{item.points.map((point) => <li key={point}>{point}</li>)}</ul>}
                                {item.credential && <p className="m-0 mt-1 break-all text-xs text-slate-500">{item.credential}</p>}
                              </article>
                            ))}
                          </div>
                        ) : <p className="m-0 mt-3 text-sm text-slate-500">None added yet.</p>}
                      </section>
                    ))}

                    <section className="border border-slate-200 p-4 sm:p-5">
                      <h3 className="m-0 text-sm font-bold text-slate-900">Interests</h3>
                      <p className="m-0 mt-3 text-sm text-slate-600">{interests.length ? interests.join(' · ') : 'No interests added yet.'}</p>
                    </section>
                  </div>
                );
              })()}
            </div>
          </section>
        </div>
      )}
      {profileEditorOpen && (
        <div className="fixed inset-0 z-[80] grid place-items-center p-4">
          <button aria-label="Close profile editor" className="absolute inset-0 cursor-default border-0 bg-slate-950/45" disabled={profileSaving || profilePhotoDeleting} onClick={() => setProfileEditorOpen(false)} type="button" />
          <section aria-labelledby="admin-profile-title" aria-modal="true" className="relative z-10 w-full max-w-lg rounded-2xl bg-white p-5 shadow-[0_24px_70px_#10101b40] sm:p-7" role="dialog">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2 className="m-0 text-xl font-bold text-slate-900" id="admin-profile-title">Admin profile</h2>
                <p className="m-0 mt-1 text-sm text-slate-500">Update the name and photo shown in the admin dashboard.</p>
              </div>
              <button aria-label="Close profile editor" className="rounded-lg border-0 bg-transparent p-2 text-slate-500 hover:bg-slate-100" disabled={profileSaving || profilePhotoDeleting} onClick={() => setProfileEditorOpen(false)} type="button"><X size={18} /></button>
            </div>
            <form className="grid gap-5" onSubmit={saveAdminProfile}>
              <div className="flex flex-wrap items-center gap-4">
                <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-violet-100 text-lg font-bold text-violet-700">
                  {profilePhotoPreview || adminProfilePhoto
                    ? <img alt="Profile preview" className="h-full w-full object-cover" src={profilePhotoPreview || adminProfilePhoto} />
                    : adminInitials}
                </span>
                <div className="grid justify-items-start gap-1.5">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
                    <Camera size={15} /> Choose photo
                    <input
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      disabled={profileSaving || profilePhotoDeleting}
                      onChange={handleProfilePhotoUpload}
                      type="file"
                    />
                  </label>
                  <span className="text-xs text-slate-500">JPEG, PNG or WebP; source up to 5 MB, cropped image under 2 MB.</span>
                </div>
                {profilePhotoFile ? (
                  <button className="text-sm font-semibold text-slate-500 underline decoration-slate-300 underline-offset-2" onClick={() => setProfilePhotoFile(null)} type="button">Clear selection</button>
                ) : adminProfilePhoto ? (
                  <button className="text-sm font-semibold text-rose-600 underline decoration-rose-200 underline-offset-2 disabled:opacity-50" disabled={profileSaving || profilePhotoDeleting} onClick={removeAdminProfilePhoto} type="button">
                    {profilePhotoDeleting ? 'Deleting…' : 'Delete photo'}
                  </button>
                ) : null}
              </div>
              <label className={labelClass}>
                <span>Name<span className="text-rose-500"> *</span></span>
                <input autoComplete="name" className={inputClass} maxLength={80} onChange={(event) => setProfileNameDraft(event.target.value)} required value={profileNameDraft} />
              </label>
              {profileError && <p className="m-0 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{profileError}</p>}
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50" disabled={profileSaving || profilePhotoDeleting} onClick={() => setProfileEditorOpen(false)} type="button">Cancel</button>
                <button className="rounded-lg border-0 bg-violet-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-violet-800 disabled:opacity-50" disabled={profileSaving || profilePhotoDeleting} type="submit">
                  {profileSaving ? 'Saving…' : 'Save profile'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

export default AdminDashboardPage;

function detailsFormFor(course) {
  const liveBatches = Array.isArray(course.liveBatches)
    ? course.liveBatches
    : Array.isArray(course.liveSchedule)
      ? course.liveSchedule
      : course.batchStartDate
        ? [{ startDate: course.batchStartDate, time: course.batchTime, days: course.batchDays, timezone: course.batchTimezone }]
        : [];
  const legacyIncludes = [
    course.duration && `${course.duration} course duration`,
    Number(course.lessons) > 0 && `${course.lessons} listed lessons`,
    course.brochureUrl && 'Downloadable course brochure',
    (course.isLive === true || liveBatches.length > 0 || ['live', 'live online', 'instructor-led', 'hybrid'].includes(String(course.learningMode || '').toLowerCase())) && 'Live class schedule',
    course.recordingAccess === true && 'Class recording access',
  ].filter(Boolean);
  return {
    detailsPageHeading: course.detailsPageHeading || '',
    detailsPageSubheading: course.detailsPageSubheading || '',
    previewVideoUrl: course.previewVideoUrl || '',
    brochureUrl: course.brochureUrl || '',
    language: Array.isArray(course.language) ? course.language.join(', ') : course.language || '',
    learningOutcomes: Array.isArray(course.learningOutcomes) ? [...course.learningOutcomes] : [],
    courseIncludes: Array.isArray(course.courseIncludes)
      ? course.courseIncludes.map((item) => typeof item === 'string'
        ? { heading: '', items: [item] }
        : item && typeof item === 'object'
          ? { heading: String(item.heading || ''), items: Array.isArray(item.items) ? item.items.map((value) => String(value || '')) : [] }
          : null).filter(Boolean)
      : legacyIncludes.length ? [{ heading: '', items: legacyIncludes }] : [],
    liveBatches: liveBatches.map((batch) => ({ ...batch })),
    instructorProfile: {
      name: course.instructorProfile?.name || course.instructor || '',
      title: course.instructorProfile?.title || '',
      experience: course.instructorProfile?.experience || '',
      bio: course.instructorProfile?.bio || '',
      imageUrl: course.instructorProfile?.imageUrl || '',
    },
    requirements: Array.isArray(course.requirements) ? [...course.requirements] : [],
    descriptionAudience: Array.isArray(course.descriptionAudience) ? [...course.descriptionAudience] : [],
    certificateIncluded: course.certificateIncluded === true || course.certificate?.included === true,
    certificate: {
      description: course.certificate?.description || '',
      imageUrl: course.certificate?.imageUrl || '',
    },
    recordingAccess: course.recordingAccess === true,
    isLive: course.isLive === true,
  };
}

function CourseDetailsManager({ courses, onRefresh }) {
  const [selectedCourseId, setSelectedCourseId] = useState(() => {
    const state = window.history.state;
    return state?.adminView === 'tools:course-details' && state.courseDetailsCourseId
      ? String(state.courseDetailsCourseId)
      : '';
  });
  const [courseQuery, setCourseQuery] = useState('');
  const [form, setForm] = useState(null);
  const [savedFormSignature, setSavedFormSignature] = useState('');
  const [editableSections, setEditableSections] = useState({});
  const [editableCurriculum, setEditableCurriculum] = useState({});
  const [sections, setSections] = useState([]);
  const [savedSections, setSavedSections] = useState([]);
  const [sectionTitles, setSectionTitles] = useState({});
  const [lessonDrafts, setLessonDrafts] = useState({});
  const [busy, setBusy] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [sectionsLoading, setSectionsLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const handlePopState = (event) => {
      const state = event.state;
      setSelectedCourseId(state?.adminView === 'tools:course-details' && state.courseDetailsCourseId
        ? String(state.courseDetailsCourseId)
        : '');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const selectedCourse = courses.find((course) => String(course.id) === selectedCourseId);
  const visibleCourses = useMemo(() => {
    const search = courseQuery.trim().toLowerCase();
    return courses.filter((course) => !search || [course.title, course.category, course.instructor, course.status]
      .some((value) => String(value || '').toLowerCase().includes(search)));
  }, [courses, courseQuery]);

  useEffect(() => {
    if (!selectedCourse) {
      setForm(null);
      setSavedFormSignature('');
      setSections([]);
      return undefined;
    }
    const detailsForm = detailsFormFor(selectedCourse);
    setForm(detailsForm);
    setSavedFormSignature(JSON.stringify(detailsForm));
    setEditableSections({});
    setEditableCurriculum({});
    setSections(selectedCourse.sections || []);
    setSavedSections(selectedCourse.sections || []);
    setSectionTitles(Object.fromEntries((selectedCourse.sections || []).map((section) => [section.id, section.title])));
    setLessonDrafts(Object.fromEntries((selectedCourse.sections || []).flatMap((section) => (section.lessons || []).map((lesson) => [
      `${section.id}:${lesson.id}`,
      { title: lesson.title || '', description: lesson.description || '', videoUrl: lesson.videoUrl || '', durationMinutes: lesson.durationMinutes || 0, preview: lesson.preview === true },
    ]))));
    let active = true;
    setSectionsLoading(true);
    apiRequest(`/api/admin/platform/courses/${selectedCourse.id}/sections`)
      .then(({ sections: currentSections }) => {
        if (!active) return;
        setSections(currentSections);
        setSavedSections(currentSections);
        setSectionTitles(Object.fromEntries(currentSections.map((section) => [section.id, section.title])));
        setLessonDrafts(Object.fromEntries(currentSections.flatMap((section) => (section.lessons || []).map((lesson) => [
          `${section.id}:${lesson.id}`,
          { title: lesson.title || '', description: lesson.description || '', videoUrl: lesson.videoUrl || '', durationMinutes: lesson.durationMinutes || 0, preview: lesson.preview === true },
        ]))));
        setError('');
      })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setSectionsLoading(false); });
    return () => { active = false; };
  }, [selectedCourse]);

  function updateForm(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function isSectionEditable(key) {
    return editableSections[key] === true;
  }

  function sectionActionButton(key, hasContent) {
    const editing = isSectionEditable(key);
    if (editing) return null;
    return (
      <button
        className={linkClass}
        disabled={busy}
        onClick={() => setEditableSections((current) => ({ ...current, [key]: true }))}
        type="button"
      >
        <Plus size={14} className="mr-1 inline" />{hasContent ? 'Update' : 'Add'}
      </button>
    );
  }

  function isCurriculumEditable(key) {
    return editableCurriculum[key] === true;
  }

  function sectionField(key, label, value, onChange, props = {}) {
    return isSectionEditable(key)
      ? <Field label={label} onChange={onChange} value={value} {...props} />
      : <ReadOnlyField label={label} value={value} />;
  }

  function updateList(field, index, value) {
    setForm((current) => ({ ...current, [field]: current[field].map((item, itemIndex) => itemIndex === index ? value : item) }));
  }

  function addListItem(field) {
    setForm((current) => ({ ...current, [field]: [...current[field], ''] }));
  }

  function removeListItem(field, index) {
    setForm((current) => ({ ...current, [field]: current[field].filter((_, itemIndex) => itemIndex !== index) }));
  }

  async function uploadUrlImage(event, category, applyUrl) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError('Image must be a JPEG, PNG, or WebP file smaller than 5 MB.');
      return;
    }
    setImageUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('category', category);
      const { url } = await apiRequest('/api/courses/image', { method: 'POST', body: formData });
      applyUrl(url);
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setImageUploading(false);
    }
  }

  async function perform(action, message) {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const result = await action();
      setNotice(message);
      return result === null ? true : result;
    } catch (requestError) {
      setError(requestError.message);
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function saveCourseDetails(event) {
    event.preventDefault();
    if (!selectedCourse || !form) return;
    const payload = {
      ...form,
      learningOutcomes: form.learningOutcomes.map((item) => item.trim()).filter(Boolean),
      courseIncludes: form.courseIncludes.map((group) => ({
        heading: typeof group?.heading === 'string' ? group.heading.trim() : '',
        items: Array.isArray(group?.items)
          ? group.items.map((item) => String(item).trim()).filter(Boolean)
          : [],
      })).filter((group) => group.heading || group.items.length),
      requirements: form.requirements.map((item) => item.trim()).filter(Boolean),
      descriptionAudience: form.descriptionAudience.map((item) => item.trim()).filter(Boolean),
      language: form.language.split(',').map((item) => item.trim()).filter(Boolean).join(', '),
      previewVideoUrl: form.previewVideoUrl.trim(),
      brochureUrl: form.brochureUrl.trim(),
      liveBatches: form.liveBatches.filter((batch) => [batch.title, batch.startDate, batch.time, batch.days].some((value) => String(value || '').trim())),
    };
    const editedSections = sections.map((section) => ({
      ...section,
      title: String(sectionTitles[section.id] ?? section.title ?? '').trim(),
      lessons: (section.lessons || []).map((lesson) => lessonDrafts[`${section.id}:${lesson.id}`] || lesson),
    }));
    if (editedSections.some((section) => !section.title)) {
      setError('Every course section needs a title before saving.');
      return;
    }
    if (editedSections.some((section) => section.lessons.some((lesson) => !String(lesson.title || '').trim()))) {
      setError('Every lesson needs a title before saving.');
      return;
    }
    const saved = await perform(async () => {
      if (Object.values(editableSections).some(Boolean)) {
        await apiRequest(`/api/courses/${selectedCourse.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }

      let baseline = [...savedSections];
      let currentSections = editedSections;

      for (const oldSection of [...baseline]) {
        if (currentSections.some((section) => section.id === oldSection.id)) continue;
        await apiRequest(`/api/admin/platform/courses/${selectedCourse.id}/sections/${oldSection.id}`, { method: 'DELETE' });
        baseline = baseline.filter((section) => section.id !== oldSection.id);
        setSavedSections(baseline);
      }

      for (let sectionIndex = 0; sectionIndex < currentSections.length; sectionIndex += 1) {
        let section = currentSections[sectionIndex];
        const draftSection = String(section.id).startsWith('draft-section-');
        let oldSection = baseline.find((item) => item.id === section.id);
        if (draftSection) {
          const created = await apiRequest(`/api/admin/platform/courses/${selectedCourse.id}/sections`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: section.title }),
          });
          section = { ...section, id: created.id, title: created.title };
          currentSections[sectionIndex] = section;
          baseline = [...baseline, { ...section, lessons: [] }];
          setSections(currentSections);
          setSectionTitles((current) => ({ ...current, [created.id]: created.title }));
          setSavedSections(baseline);
          oldSection = baseline[baseline.length - 1];
        } else if (oldSection && section.title !== oldSection.title) {
          const updated = await apiRequest(`/api/admin/platform/courses/${selectedCourse.id}/sections/${section.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: section.title }),
          });
          section = { ...section, title: updated.title };
          currentSections[sectionIndex] = section;
          baseline = baseline.map((item) => item.id === section.id ? { ...item, title: updated.title } : item);
          setSections(currentSections);
          setSavedSections(baseline);
        }

        const oldLessons = oldSection?.lessons || [];
        for (const oldLesson of oldLessons) {
          if (section.lessons.some((lesson) => lesson.id === oldLesson.id)) continue;
          await apiRequest(`/api/admin/platform/courses/${selectedCourse.id}/sections/${section.id}/lessons/${oldLesson.id}`, { method: 'DELETE' });
          baseline = baseline.map((item) => item.id === section.id
            ? { ...item, lessons: item.lessons.filter((lesson) => lesson.id !== oldLesson.id) }
            : item);
          setSavedSections(baseline);
        }

        for (let lessonIndex = 0; lessonIndex < section.lessons.length; lessonIndex += 1) {
          let lesson = section.lessons[lessonIndex];
          const draftLesson = String(lesson.id).startsWith('draft-lesson-');
          const existingLesson = (baseline.find((item) => item.id === section.id)?.lessons || []).find((item) => item.id === lesson.id);
          const lessonPayload = {
            title: String(lesson.title || '').trim(),
            description: lesson.description || '',
            videoUrl: lesson.videoUrl || '',
            durationMinutes: Number(lesson.durationMinutes) || 0,
            preview: lesson.preview === true,
          };
          if (draftLesson) {
            const created = await apiRequest(`/api/admin/platform/courses/${selectedCourse.id}/sections/${section.id}/lessons`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(lessonPayload),
            });
            lesson = created;
            section = { ...section, lessons: section.lessons.map((item, index) => index === lessonIndex ? created : item) };
            currentSections[sectionIndex] = section;
            baseline = baseline.map((item) => item.id === section.id ? { ...item, lessons: [...item.lessons, created] } : item);
            setSections(currentSections);
            setSavedSections(baseline);
          } else if (existingLesson && JSON.stringify(lessonPayload) !== JSON.stringify({
            title: existingLesson.title || '',
            description: existingLesson.description || '',
            videoUrl: existingLesson.videoUrl || '',
            durationMinutes: Number(existingLesson.durationMinutes) || 0,
            preview: existingLesson.preview === true,
          })) {
            const updated = await apiRequest(`/api/admin/platform/courses/${selectedCourse.id}/sections/${section.id}/lessons/${lesson.id}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(lessonPayload),
            });
            section = { ...section, lessons: section.lessons.map((item) => item.id === lesson.id ? updated : item) };
            currentSections[sectionIndex] = section;
            baseline = baseline.map((item) => item.id === section.id
              ? { ...item, lessons: item.lessons.map((entry) => entry.id === lesson.id ? updated : entry) }
              : item);
            setSections(currentSections);
            setSavedSections(baseline);
          }
        }
      }

      await onRefresh();
    }, 'Course details and content saved.');
    if (saved !== null) {
      setEditableSections({});
      setEditableCurriculum({});
    }
  }

  function returnToCourseList() {
    const hasPendingCurriculumChanges = JSON.stringify(sections) !== JSON.stringify(savedSections)
      || Object.values(editableCurriculum).some(Boolean);
    if (((form && JSON.stringify(form) !== savedFormSignature) || hasPendingCurriculumChanges)
      && !window.confirm('You have unsaved course details. Leave without saving?')) return;
    if (window.history.state?.courseDetailsCourseId) {
      window.history.back();
      return;
    }
    const currentState = window.history.state && typeof window.history.state === 'object'
      ? window.history.state
      : {};
    window.history.replaceState(
      { ...currentState, adminView: 'tools:course-details', courseDetailsCourseId: null },
      '',
      window.location.href,
    );
    setSelectedCourseId('');
  }

  function openCourseDetails(courseId) {
    const currentState = window.history.state && typeof window.history.state === 'object'
      ? window.history.state
      : {};
    window.history.pushState(
      { ...currentState, adminView: 'tools:course-details', courseDetailsCourseId: String(courseId) },
      '',
      window.location.href,
    );
    setError('');
    setNotice('');
    setSelectedCourseId(String(courseId));
  }

  function createSection() {
    if (!selectedCourse) return;
    const id = `draft-section-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setSections((current) => [...current, { id, title: '', lessons: [] }]);
    setSectionTitles((current) => ({ ...current, [id]: '' }));
    setEditableCurriculum((current) => ({ ...current, [`section:${id}`]: true }));
  }

  async function saveSection(section) {
    const title = sectionTitles[section.id]?.trim();
    if (!title) {
      setError('Section title is required.');
      return;
    }
    setSections((current) => current.map((item) => item.id === section.id ? { ...item, title } : item));
    setEditableCurriculum((current) => ({ ...current, [`section:${section.id}`]: false }));
  }

  async function removeSection(section) {
    if (!window.confirm(`Remove "${section.title}" and all of its lessons? Changes will apply when you save.`)) return;
    setSections((current) => current.filter((item) => item.id !== section.id));
    setSectionTitles((current) => Object.fromEntries(Object.entries(current).filter(([id]) => id !== section.id)));
    setLessonDrafts((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !key.startsWith(`${section.id}:`))));
    setEditableCurriculum((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !key.includes(section.id))));
  }

  function addLesson(section) {
    const created = { id: `draft-lesson-${Date.now()}-${Math.random().toString(36).slice(2)}`, title: '', description: '', videoUrl: '', durationMinutes: 0, preview: false };
    setSections((current) => current.map((item) => item.id === section.id ? { ...item, lessons: [...(item.lessons || []), created] } : item));
    setLessonDrafts((current) => ({ ...current, [`${section.id}:${created.id}`]: { ...created } }));
    setEditableCurriculum((current) => ({ ...current, [`lesson:${section.id}:${created.id}`]: true }));
  }

  async function saveLesson(section, lesson) {
    const lessonKey = `${section.id}:${lesson.id}`;
    const draft = lessonDrafts[lessonKey] || lesson;
    setSections((current) => current.map((item) => item.id === section.id
      ? { ...item, lessons: (item.lessons || []).map((entry) => entry.id === lesson.id ? { ...draft, durationMinutes: Number(draft.durationMinutes) || 0 } : entry) }
      : item));
    setEditableCurriculum((current) => ({ ...current, [`lesson:${section.id}:${lesson.id}`]: false }));
  }

  async function removeLesson(section, lesson) {
    if (!window.confirm(`Remove "${lesson.title}"? Changes will apply when you save.`)) return;
    setSections((current) => current.map((item) => item.id === section.id
      ? { ...item, lessons: (item.lessons || []).filter((entry) => entry.id !== lesson.id) }
      : item));
    setLessonDrafts((current) => {
      const next = { ...current };
      delete next[`${section.id}:${lesson.id}`];
      return next;
    });
  }

  function renderTextList(field, title, placeholder) {
    const editable = isSectionEditable(field);
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h3 className="m-0 text-sm font-semibold text-slate-800">{title}</h3>
          <div className="flex items-center gap-3">
            {sectionActionButton(field, form[field].some((item) => String(item).trim()))}
            {editable && <button className={linkClass} onClick={() => addListItem(field)} type="button"><Plus size={14} className="mr-1 inline" />Add item</button>}
          </div>
        </div>
        {form[field].map((item, index) => (
          <div className="flex items-center gap-2" key={`${field}-${index}`}>
            {editable
              ? <input aria-label={`${title} item ${index + 1}`} className={inputClass} onChange={(event) => updateList(field, index, event.target.value)} placeholder={placeholder} value={item} />
              : <p className="m-0 flex-1 py-2 text-sm leading-5 text-slate-700">{item || <span className="text-slate-400">Empty item</span>}</p>}
            {editable && <button aria-label={`Remove ${title} item ${index + 1}`} className={iconButtonClass} onClick={() => removeListItem(field, index)} type="button"><Trash2 size={15} /></button>}
          </div>
        ))}
        {!form[field].length && <p className="m-0 text-xs text-slate-500">{editable ? 'Add items to show this section on the course page.' : 'No items added. This section will stay hidden on the course page.'}</p>}
      </div>
    );
  }

  function renderCourseIncludes() {
    const editable = isSectionEditable('courseIncludes');
    const updateGroupHeading = (groupIndex, value) => {
      setForm((current) => ({
        ...current,
        courseIncludes: current.courseIncludes.map((group, index) => index === groupIndex ? { ...group, heading: value } : group),
      }));
    };
    const updateGroupItem = (groupIndex, itemIndex, value) => {
      setForm((current) => ({
        ...current,
        courseIncludes: current.courseIncludes.map((group, index) => index === groupIndex
          ? { ...group, items: group.items.map((item, currentItemIndex) => currentItemIndex === itemIndex ? value : item) }
          : group),
      }));
    };
    const addGroupItem = (groupIndex) => {
      setForm((current) => ({
        ...current,
        courseIncludes: current.courseIncludes.map((group, index) => index === groupIndex
          ? { ...group, items: [...group.items, ''] }
          : group),
      }));
    };
    const removeGroupItem = (groupIndex, itemIndex) => {
      setForm((current) => ({
        ...current,
        courseIncludes: current.courseIncludes.map((group, index) => index === groupIndex
          ? { ...group, items: group.items.filter((_, currentItemIndex) => currentItemIndex !== itemIndex) }
          : group),
      }));
    };
    const addGroup = () => {
      setForm((current) => ({
        ...current,
        courseIncludes: [...current.courseIncludes, { heading: '', items: [''] }],
      }));
    };
    const removeGroup = (groupIndex) => {
      setForm((current) => ({
        ...current,
        courseIncludes: current.courseIncludes.filter((_, index) => index !== groupIndex),
      }));
    };

    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="m-0 text-sm font-semibold text-slate-800">This course includes</h3>
            <p className="m-0 mt-1 text-xs text-slate-500">Add a bold heading and its bullet content.</p>
          </div>
          <div className="flex items-center gap-3">
            {sectionActionButton('courseIncludes', form.courseIncludes.some((group) => group.heading.trim() || group.items.some((item) => item.trim())))}
            {editable && <button className={linkClass} onClick={addGroup} type="button"><Plus size={14} className="mr-1 inline" />Add heading</button>}
          </div>
        </div>
        <div className="space-y-3">
          {form.courseIncludes.map((group, groupIndex) => (
            <div className={editable ? 'rounded-lg border border-slate-200 bg-slate-50/40 p-3' : 'space-y-2 py-2'} key={`course-include-${groupIndex}`}>
              <div className="flex items-center gap-2">
                {editable
                  ? <input aria-label={`Course includes heading ${groupIndex + 1}`} className={`${inputClass} font-semibold`} onChange={(event) => updateGroupHeading(groupIndex, event.target.value)} placeholder="Bold heading" value={group.heading || ''} />
                  : <p className="m-0 flex-1 py-2 text-sm font-bold text-slate-800">{group.heading || <span className="text-slate-400">Untitled heading</span>}</p>}
                {editable && <button aria-label={`Remove course includes heading ${groupIndex + 1}`} className={iconButtonClass} onClick={() => removeGroup(groupIndex)} type="button"><Trash2 size={15} /></button>}
              </div>
              <div className="mt-2 space-y-2">
                {group.items.map((item, itemIndex) => (
                  <div className="flex items-center gap-2" key={`course-include-item-${groupIndex}-${itemIndex}`}>
                    <span className="size-1.5 shrink-0 rounded-full bg-slate-400" aria-hidden="true" />
                    {editable
                      ? <input aria-label={`Course includes item ${itemIndex + 1}`} className={inputClass} onChange={(event) => updateGroupItem(groupIndex, itemIndex, event.target.value)} placeholder="Bullet content" value={item} />
                      : <span className="flex-1 py-2 text-sm leading-5 text-slate-700">{item || <span className="text-slate-400">Empty bullet</span>}</span>}
                    {editable && <button aria-label={`Remove course includes item ${itemIndex + 1}`} className={iconButtonClass} onClick={() => removeGroupItem(groupIndex, itemIndex)} type="button"><Trash2 size={15} /></button>}
                  </div>
                ))}
              </div>
              {editable && <button className={`${linkClass} mt-2`} onClick={() => addGroupItem(groupIndex)} type="button"><Plus size={14} className="mr-1 inline" />Add content</button>}
            </div>
          ))}
        </div>
        {!form.courseIncludes.length && <p className="m-0 text-xs text-slate-500">No groups added. This section will stay hidden on the course page.</p>}
      </div>
    );
  }

  if (!courses.length) {
    return (
      <div className="space-y-4">
        {error && <Banner onDismiss={() => setError('')} tone="error">{error}</Banner>}
        <EmptyState description="Add a course first, then manage all of its public details here." icon={BookOpen} title="No courses available" />
      </div>
    );
  }
  if (!selectedCourseId || !selectedCourse) {
    return (
      <div className="space-y-5">
        {error && <Banner onDismiss={() => setError('')} tone="error">{error}</Banner>}
        {notice && <Banner onDismiss={() => setNotice('')} tone="success">{notice}</Banner>}
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="m-0 font-[Manrope,sans-serif] text-2xl font-bold tracking-tight text-slate-900">Course details</h2>
            <p className="m-0 mt-1.5 text-sm text-slate-500">Choose a course to add, edit, or remove its public page content.</p>
          </div>
          <span className="text-sm text-slate-500">{visibleCourses.length} of {courses.length} courses</span>
        </header>
        <label className="relative block w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input aria-label="Search courses to manage details" className={`${inputClass} pl-9`} onChange={(event) => setCourseQuery(event.target.value)} placeholder="Search title, category, or instructor" type="search" value={courseQuery} />
        </label>
        {visibleCourses.length ? (
          <DataTable headers={['Course', 'Instructor', 'Duration', 'Status', '']} className="!rounded-none">
            {visibleCourses.map((course) => (
              <tr className="border-t border-slate-100 transition hover:bg-slate-50" key={course.id}>
                <Cell>
                  <button
                    className="text-left font-semibold text-slate-900 hover:text-violet-700 focus-visible:outline-none focus-visible:underline"
                    onClick={() => openCourseDetails(course.id)}
                    type="button"
                  >
                    <CourseTitle title={course.title} course={course} />
                  </button>
                  <div className="mt-0.5 text-xs text-slate-500">{[course.category, course.level].filter(Boolean).join(' · ') || 'Course'}</div>
                </Cell>
                <Cell>{course.instructor || 'Not assigned'}</Cell>
                <Cell>{[course.duration, course.hours].filter(Boolean).join(' · ') || 'Not specified'}</Cell>
                <Cell><Badge tone={statusTone(course.status || 'published')}>{course.status || 'published'}</Badge></Cell>
                <Cell className="text-right">
                  <button
                    className={`${linkClass} inline-flex items-center gap-1`}
                    onClick={() => openCourseDetails(course.id)}
                    type="button"
                  >
                    Manage details <ArrowUpRight size={14} />
                  </button>
                </Cell>
              </tr>
            ))}
          </DataTable>
        ) : (
          <EmptyState description="Try another course title, category, or instructor." icon={Search} title="No matching courses" />
        )}
      </div>
    );
  }
  if (!form) return <SkeletonPanel />;

  return (
    <div className="space-y-5">
      {error && <Banner onDismiss={() => setError('')} tone="error">{error}</Banner>}
      {notice && <Banner onDismiss={() => setNotice('')} tone="success">{notice}</Banner>}
      <header className="flex flex-wrap items-center gap-3">
        <button className={softButtonClass} onClick={returnToCourseList} type="button"><ChevronLeft size={16} />All courses</button>
        <div className="min-w-0 flex-1">
          <h2 className="m-0 truncate font-[Manrope,sans-serif] text-xl font-bold text-slate-900"><CourseTitle title={selectedCourse.title} course={selectedCourse} /></h2>
          <p className="m-0 mt-0.5 text-xs text-slate-500">Use Add or Update to edit a section, then save all changes with the button below.</p>
        </div>
        <Badge tone={statusTone(selectedCourse.status || 'published')}>{selectedCourse.status || 'published'}</Badge>
      </header>

      <form className="space-y-5" id="course-details-form" onSubmit={saveCourseDetails}>
        <Card description="Manage the video preview, overview, live classes, instructor profile, requirements, and certificate." title="Course page content" sharpCorners>
          <div className="space-y-7">
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2">
                <h3 className="m-0 text-sm font-semibold text-slate-800">Page heading and introduction</h3>
                {sectionActionButton('page', Boolean(form.detailsPageHeading.trim() || form.detailsPageSubheading.trim() || form.language.trim()))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {isSectionEditable('page')
                  ? <Field label="Page heading" onChange={(value) => updateForm('detailsPageHeading', value)} value={form.detailsPageHeading} />
                  : <ReadOnlyField label="Page heading" value={form.detailsPageHeading} />}
                {isSectionEditable('page')
                  ? <Field label="Languages (comma-separated)" onChange={(value) => updateForm('language', value)} value={form.language} />
                  : <ReadOnlyField label="Languages (comma-separated)" value={form.language} />}
                {isSectionEditable('page')
                  ? <label className={`${labelClass} sm:col-span-2`}>Page subheading<textarea className={inputClass} maxLength="500" onChange={(event) => updateForm('detailsPageSubheading', event.target.value)} rows="2" value={form.detailsPageSubheading} /></label>
                  : <ReadOnlyField className="sm:col-span-2" label="Page subheading" value={form.detailsPageSubheading} />}
              </div>
            </section>

            <section className="space-y-3 border-t border-slate-100 pt-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="m-0 text-sm font-semibold text-slate-800">Video panel &amp; resources</h3>
                {sectionActionButton('resources', Boolean(form.previewVideoUrl.trim() || form.brochureUrl.trim()))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {isSectionEditable('resources')
                  ? <Field label="Preview video URL" onChange={(value) => updateForm('previewVideoUrl', value)} placeholder="https://... or /videos/preview.mp4" value={form.previewVideoUrl} />
                  : <ReadOnlyField label="Preview video URL" value={form.previewVideoUrl} />}
                {isSectionEditable('resources')
                  ? <Field label="Course brochure URL" onChange={(value) => updateForm('brochureUrl', value)} placeholder="https://" value={form.brochureUrl} />
                  : <ReadOnlyField label="Course brochure URL" value={form.brochureUrl} />}
              </div>
              {form.previewVideoUrl && <div className="aspect-video max-w-lg overflow-hidden border border-slate-200 bg-slate-950">
                {/\.(mp4|webm|ogg|ogv|mov|m4v)(?:[?#].*)?$/i.test(form.previewVideoUrl)
                  ? <video className="h-full w-full" controls preload="metadata" src={form.previewVideoUrl}>Your browser cannot preview this video.</video>
                  : <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-sm text-white"><BookOpen size={22} /><span>Video link saved. YouTube and Vimeo previews play on the course page.</span></div>}
              </div>}
            </section>

            <section className="grid grid-cols-1 gap-6 border-t border-slate-100 pt-5">
              {renderTextList('learningOutcomes', 'What you’ll learn', 'Learning outcome')}
              {renderCourseIncludes()}
              {renderTextList('requirements', 'Requirements', 'Requirement')}
              {renderTextList('descriptionAudience', 'Who this course is for', 'Audience description')}
            </section>

            <section className="space-y-4 border-t border-slate-100 pt-5">
              <div className="flex items-center justify-between gap-3">
                <div><h3 className="m-0 text-sm font-semibold text-slate-800">Live classes</h3><p className="m-0 mt-1 text-xs text-slate-500">Add, edit, or remove course batch dates and times.</p></div>
                <div className="flex items-center gap-3">
                  {sectionActionButton('liveClasses', Boolean(form.liveBatches.length || form.isLive || form.recordingAccess))}
                  {isSectionEditable('liveClasses') && <button className={linkClass} onClick={() => updateForm('liveBatches', [...form.liveBatches, { title: '', startDate: '', time: '', days: '', timezone: 'IST', status: 'upcoming' }])} type="button"><Plus size={14} className="mr-1 inline" />Add class</button>}
                </div>
              </div>
              {isSectionEditable('liveClasses')
                ? <label className="flex items-center gap-2 text-sm text-slate-700"><input checked={form.isLive} className="size-4 accent-violet-600" onChange={(event) => updateForm('isLive', event.target.checked)} type="checkbox" />Show this course as live training</label>
                : <ReadOnlyField label="Live training" value={form.isLive ? 'Enabled' : 'Not enabled'} />}
              {form.liveBatches.map((batch, index) => (
                <div className="grid items-end gap-3 border border-slate-200 p-3 sm:grid-cols-2 lg:grid-cols-3" key={`batch-${index}`}>
                  {sectionField('liveClasses', 'Class title', batch.title || '', (value) => updateForm('liveBatches', form.liveBatches.map((item, itemIndex) => itemIndex === index ? { ...item, title: value } : item)))}
                  {sectionField('liveClasses', 'Start date', batch.startDate || '', (value) => updateForm('liveBatches', form.liveBatches.map((item, itemIndex) => itemIndex === index ? { ...item, startDate: value } : item)), { type: 'date' })}
                  {sectionField('liveClasses', 'Time', batch.time || '', (value) => updateForm('liveBatches', form.liveBatches.map((item, itemIndex) => itemIndex === index ? { ...item, time: value } : item)), { placeholder: '10:00 AM' })}
                  {sectionField('liveClasses', 'Days', batch.days || '', (value) => updateForm('liveBatches', form.liveBatches.map((item, itemIndex) => itemIndex === index ? { ...item, days: value } : item)), { placeholder: 'Saturday and Sunday' })}
                  {sectionField('liveClasses', 'Timezone', batch.timezone || '', (value) => updateForm('liveBatches', form.liveBatches.map((item, itemIndex) => itemIndex === index ? { ...item, timezone: value } : item)), { placeholder: 'IST' })}
                  <div className="flex items-center justify-between gap-3">
                    {sectionField('liveClasses', 'Status', batch.status || '', (value) => updateForm('liveBatches', form.liveBatches.map((item, itemIndex) => itemIndex === index ? { ...item, status: value } : item)), { placeholder: 'upcoming' })}
                    {isSectionEditable('liveClasses') && <button aria-label={`Remove live class ${index + 1}`} className={`${dangerButtonClass} mt-5 !px-3`} onClick={() => updateForm('liveBatches', form.liveBatches.filter((_, itemIndex) => itemIndex !== index))} type="button"><Trash2 size={15} /></button>}
                  </div>
                </div>
              ))}
              {isSectionEditable('liveClasses')
                ? <label className="flex items-center gap-2 text-sm text-slate-700"><input checked={form.recordingAccess} className="size-4 accent-violet-600" onChange={(event) => updateForm('recordingAccess', event.target.checked)} type="checkbox" />Include class recording access</label>
                : <ReadOnlyField label="Class recording access" value={form.recordingAccess ? 'Included' : 'Not included'} />}
            </section>

            <section className="grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2">
              <div className="flex items-center justify-between gap-3 sm:col-span-2">
                <h3 className="m-0 text-sm font-semibold text-slate-800">Instructor</h3>
                {sectionActionButton('instructor', Boolean(Object.values(form.instructorProfile).some((value) => String(value || '').trim())))}
              </div>
              {['name', 'title', 'experience'].map((field) => sectionField(
                'instructor',
                { name: 'Instructor name', title: 'Role / title', experience: 'Experience' }[field],
                form.instructorProfile[field],
                (value) => setForm((current) => ({ ...current, instructorProfile: { ...current.instructorProfile, [field]: value } })),
              ))}
              <label className={labelClass}>
                <span>Instructor photo</span>
                {isSectionEditable('instructor')
                  ? <input accept="image/jpeg,image/png,image/webp" className={inputClass} disabled={imageUploading} onChange={(event) => uploadUrlImage(event, 'instructor-profiles', (url) => setForm((current) => ({ ...current, instructorProfile: { ...current.instructorProfile, imageUrl: url } })))} type="file" />
                  : form.instructorProfile.imageUrl
                    ? <img alt="Instructor preview" className="mt-1 h-24 w-24 rounded-full object-cover" src={form.instructorProfile.imageUrl} />
                    : <p className="m-0 py-2 text-sm text-slate-400">Not set</p>}
                {isSectionEditable('instructor') && form.instructorProfile.imageUrl && <img alt="Instructor preview" className="mt-2 h-24 w-24 rounded-full object-cover" src={form.instructorProfile.imageUrl} />}
              </label>
              {isSectionEditable('instructor')
                ? <label className={`${labelClass} sm:col-span-2`}>Instructor biography<textarea className={inputClass} maxLength="10000" onChange={(event) => setForm((current) => ({ ...current, instructorProfile: { ...current.instructorProfile, bio: event.target.value } }))} rows="4" value={form.instructorProfile.bio} /></label>
                : <ReadOnlyField className="sm:col-span-2" label="Instructor biography" value={form.instructorProfile.bio} />}
            </section>

            <section className="space-y-4 border-t border-slate-100 pt-5">
              <div className="flex items-center justify-between gap-3">
                <div><h3 className="m-0 text-sm font-semibold text-slate-800">Course certificate</h3><p className="m-0 mt-1 text-xs text-slate-500">Control whether the certificate block appears and edit its details.</p></div>
                <div className="flex items-center gap-3">
                  {sectionActionButton('certificate', Boolean(form.certificateIncluded || form.certificate.description.trim() || form.certificate.imageUrl.trim()))}
                  {isSectionEditable('certificate')
                    ? <label className="flex items-center gap-2 text-sm text-slate-700"><input checked={form.certificateIncluded} className="size-4 accent-violet-600" onChange={(event) => updateForm('certificateIncluded', event.target.checked)} type="checkbox" />Included</label>
                    : <ReadOnlyField label="Certificate" value={form.certificateIncluded ? 'Included' : 'Not included'} />}
                </div>
              </div>
              {isSectionEditable('certificate')
                ? <label className={labelClass}>Certificate description<textarea className={inputClass} maxLength="2000" onChange={(event) => setForm((current) => ({ ...current, certificate: { ...current.certificate, description: event.target.value } }))} rows="2" value={form.certificate.description} /></label>
                : <ReadOnlyField label="Certificate description" value={form.certificate.description} />}
              <label className={labelClass}>
                <span>Certificate image</span>
                {isSectionEditable('certificate')
                  ? <input accept="image/jpeg,image/png,image/webp" className={inputClass} disabled={imageUploading} onChange={(event) => uploadUrlImage(event, 'certificates', (url) => setForm((current) => ({ ...current, certificate: { ...current.certificate, imageUrl: url } })))} type="file" />
                  : form.certificate.imageUrl
                    ? <img alt="Certificate preview" className="mt-1 max-h-40 max-w-full object-contain" src={form.certificate.imageUrl} />
                    : <p className="m-0 py-2 text-sm text-slate-400">Not set</p>}
                {isSectionEditable('certificate') && form.certificate.imageUrl && <img alt="Certificate preview" className="mt-2 max-h-40 max-w-full object-contain" src={form.certificate.imageUrl} />}
              </label>
            </section>
          </div>
        </Card>
      </form>

      <Card description="Add, edit, and remove sections or lessons shown in Course content." title="Course content" sharpCorners>
        <button className={`${linkClass} mb-5`} disabled={busy} onClick={createSection} type="button"><Plus size={14} className="mr-1 inline" />Add section</button>
        {sectionsLoading ? <SkeletonPanel lines={3} /> : sections.length ? <div className="space-y-4">
          {sections.map((section) => (
            <section className="border border-slate-200" key={section.id}>
              <div className="flex flex-wrap items-end gap-2 border-b border-slate-100 p-3">
                <label className={`${labelClass} min-w-[220px] flex-1`}>
                  <span>Section title</span>
                  {isCurriculumEditable(`section:${section.id}`)
                    ? <input className={inputClass} maxLength="160" onChange={(event) => setSectionTitles((current) => ({ ...current, [section.id]: event.target.value }))} value={sectionTitles[section.id] || ''} />
                    : <p className="m-0 min-h-9 py-2 text-sm leading-5 text-slate-700">{sectionTitles[section.id] || section.title || <span className="text-slate-400">Not set</span>}</p>}
                </label>
                {isCurriculumEditable(`section:${section.id}`)
                  ? <button className={softButtonClass} disabled={busy} onClick={() => saveSection(section)} type="button"><Check size={14} />Done editing</button>
                  : <button className={linkClass} disabled={busy} onClick={() => setEditableCurriculum((current) => ({ ...current, [`section:${section.id}`]: true }))} type="button"><Pencil size={14} className="mr-1 inline" />Update section</button>}
                {isCurriculumEditable(`section:${section.id}`) && <button className={dangerButtonClass} disabled={busy} onClick={() => removeSection(section)} type="button"><Trash2 size={14} />Remove section</button>}
              </div>
              <div className="space-y-3 p-3">
                {(section.lessons || []).map((lesson) => {
                  const key = `${section.id}:${lesson.id}`;
                  const draft = lessonDrafts[key] || lesson;
                  return <div className="grid items-end gap-3 border border-slate-100 p-3 sm:grid-cols-2" key={lesson.id}>
                    {isCurriculumEditable(`lesson:${key}`)
                      ? <Field label="Lesson title" onChange={(value) => setLessonDrafts((current) => ({ ...current, [key]: { ...draft, title: value } }))} value={draft.title || ''} />
                      : <ReadOnlyField label="Lesson title" value={draft.title} />}
                    {isCurriculumEditable(`lesson:${key}`)
                      ? <Field label="Video URL" onChange={(value) => setLessonDrafts((current) => ({ ...current, [key]: { ...draft, videoUrl: value } }))} value={draft.videoUrl || ''} />
                      : <ReadOnlyField label="Video URL" value={draft.videoUrl} />}
                    {isCurriculumEditable(`lesson:${key}`)
                      ? <Field label="Duration (minutes)" min="0" onChange={(value) => setLessonDrafts((current) => ({ ...current, [key]: { ...draft, durationMinutes: value } }))} type="number" value={draft.durationMinutes || 0} />
                      : <ReadOnlyField label="Duration (minutes)" value={draft.durationMinutes || 0} />}
                    {isCurriculumEditable(`lesson:${key}`)
                      ? <label className="flex items-center gap-2 pb-2 text-xs text-slate-600"><input checked={draft.preview === true} className="size-4 accent-violet-600" onChange={(event) => setLessonDrafts((current) => ({ ...current, [key]: { ...draft, preview: event.target.checked } }))} type="checkbox" />Public preview</label>
                      : <ReadOnlyField label="Public preview" value={draft.preview ? 'Enabled' : 'Disabled'} />}
                    {isCurriculumEditable(`lesson:${key}`)
                      ? <label className={`${labelClass} sm:col-span-2`}>Lesson description<textarea className={inputClass} onChange={(event) => setLessonDrafts((current) => ({ ...current, [key]: { ...draft, description: event.target.value } }))} rows="2" value={draft.description || ''} /></label>
                      : <ReadOnlyField className="sm:col-span-2" label="Lesson description" value={draft.description} />}
                    <div className="flex flex-wrap gap-2 sm:col-span-2">
                      {isCurriculumEditable(`lesson:${key}`)
                        ? <button className={softButtonClass} disabled={busy} onClick={() => saveLesson(section, lesson)} type="button"><Check size={14} />Done editing</button>
                        : <button className={linkClass} disabled={busy} onClick={() => setEditableCurriculum((current) => ({ ...current, [`lesson:${key}`]: true }))} type="button"><Pencil size={14} className="mr-1 inline" />Update lesson</button>}
                      {isCurriculumEditable(`lesson:${key}`) && <button className={dangerButtonClass} disabled={busy} onClick={() => removeLesson(section, lesson)} type="button"><Trash2 size={14} />Remove lesson</button>}
                    </div>
                  </div>;
                })}
                {!section.lessons?.length && <p className="m-0 text-xs text-slate-500">No lessons in this section yet.</p>}
                <button className={linkClass} disabled={busy} onClick={() => addLesson(section)} type="button"><Plus size={14} className="mr-1 inline" />Add lesson</button>
              </div>
            </section>
          ))}
        </div> : <EmptyState description="Add your first course section above." icon={BookOpen} title="No course sections yet" />}
      </Card>
      <div className="flex justify-end border-t border-slate-200 py-4">
        <button className={buttonClass} disabled={busy || imageUploading || sectionsLoading || !selectedCourse || (
          !Object.values(editableSections).some(Boolean)
          && !Object.values(editableCurriculum).some(Boolean)
          && JSON.stringify(sections) === JSON.stringify(savedSections)
        )} form="course-details-form" type="submit">{busy ? 'Saving…' : 'Save changes'}</button>
      </div>
    </div>
  );
}

function AdminOperationsPage({ courses, learners, onRefresh, panel, onPanelChange }) {
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [panelLoading, setPanelLoading] = useState(true);
  const [role, setRole] = useState('');
  const [analytics, setAnalytics] = useState(null);
  const [trendPeriod, setTrendPeriod] = useState('month');
  const [filters, setFilters] = useState(() => {
    const range = getAnalyticsPeriodRange('month');
    return { from: formatDateInput(range.from), to: formatDateInput(range.to), courseId: '', category: '' };
  });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [sections, setSections] = useState([]);
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [lessons, setLessons] = useState([]);
  const [lessonForm, setLessonForm] = useState({ title: '', description: '', videoUrl: '', durationMinutes: 0, preview: false, attachments: '[]' });
  const [sectionTitle, setSectionTitle] = useState('');
  const [importJson, setImportJson] = useState('');
  const [learnerSearch, setLearnerSearch] = useState('');
  const [learnerResults, setLearnerResults] = useState(learners);
  const [learnerPage, setLearnerPage] = useState(1);
  const [learnerTotal, setLearnerTotal] = useState(learners.length);
  const [learnerLoading, setLearnerLoading] = useState(false);
  const [learnerProfile, setLearnerProfile] = useState(null);
  const [learnerForm, setLearnerForm] = useState({ learnerId: '', courseId: '' });
  const [enrollmentSearch, setEnrollmentSearch] = useState('');
  const [enrollments, setEnrollments] = useState([]);
  const [enrollmentToTransfer, setEnrollmentToTransfer] = useState(null);
  const [transferCourseId, setTransferCourseId] = useState('');
  const [transferCourseMenuOpen, setTransferCourseMenuOpen] = useState(false);
  const [orders, setOrders] = useState([]);
  const [orderSearch, setOrderSearch] = useState('');
  const [couponForm, setCouponForm] = useState({ code: '', discountType: 'percent', value: 10, startsAt: '', endsAt: '' });
  const [coupons, setCoupons] = useState([]);
  const [promotionForm, setPromotionForm] = useState({ title: '', courseId: '', startsAt: '', endsAt: '', bannerText: '', image: '' });
  const [promotions, setPromotions] = useState([]);
  const [contentType, setContentType] = useState('announcements');
  const [content, setContent] = useState([]);
  const [contentForm, setContentForm] = useState({ title: '', body: '', image: '', status: 'draft', publishAt: '', kind: 'faq' });
  const [bannerImageUploading, setBannerImageUploading] = useState(false);
  const [bannerImageCropRequest, setBannerImageCropRequest] = useState(null);
  const [campaign, setCampaign] = useState({ subject: '', body: '' });
  const [tickets, setTickets] = useState([]);
  const [reviewedTicketPage, setReviewedTicketPage] = useState(1);
  const [reviews, setReviews] = useState([]);
  const [reviewPage, setReviewPage] = useState(1);
  const [settings, setSettings] = useState({ supportEmail: '', integrations: {} });
  const [editingSupportEmail, setEditingSupportEmail] = useState(false);
  const [settingsCategory, setSettingsCategory] = useState('');
  const [billingEnvironment, setBillingEnvironment] = useState('test');
  const [billingReadiness, setBillingReadiness] = useState(null);
  const [billingTaxForm, setBillingTaxForm] = useState({
    registrationStatus: '',
    ratePercent: '',
    priceBasis: 'exclusive',
  });
  const [admins, setAdmins] = useState([]);
  const [adminForm, setAdminForm] = useState({ email: '', password: '', name: '', role: 'course_manager' });
  const [accountEmail, setAccountEmail] = useState('');
  const [newAccountEmail, setNewAccountEmail] = useState('');
  const [emailOtpDigits, setEmailOtpDigits] = useState(() => Array(6).fill(''));
  const emailOtpInputRefs = useRef([]);
  const [emailOtpRequested, setEmailOtpRequested] = useState(false);

  const visibleLearners = useMemo(() => learnerResults || learners, [learnerResults, learners]);
  const reviewedTickets = tickets.filter((ticket) => ticket.reviewedAt);
  const pendingSupportTickets = tickets.filter((ticket) => !ticket.reviewedAt && ticket.requestType !== 'account_recovery');
  const accountRecoveryTickets = tickets.filter((ticket) => !ticket.reviewedAt && ticket.requestType === 'account_recovery');
  const reviewedTicketPageCount = Math.ceil(reviewedTickets.length / SUPPORT_TABLE_PAGE_SIZE);
  const currentReviewedTicketPage = Math.min(reviewedTicketPage, Math.max(1, reviewedTicketPageCount));
  const visibleReviewedTickets = reviewedTickets.slice(
    (currentReviewedTicketPage - 1) * SUPPORT_TABLE_PAGE_SIZE,
    currentReviewedTicketPage * SUPPORT_TABLE_PAGE_SIZE,
  );
  const reviewPageCount = Math.ceil(reviews.length / SUPPORT_TABLE_PAGE_SIZE);
  const currentReviewPage = Math.min(reviewPage, Math.max(1, reviewPageCount));
  const visibleReviews = reviews.slice(
    (currentReviewPage - 1) * SUPPORT_TABLE_PAGE_SIZE,
    currentReviewPage * SUPPORT_TABLE_PAGE_SIZE,
  );
  const visiblePanels = rolePanels[role] || [];
  useEffect(() => {
    apiRequest('/api/admin-auth/me')
      .then(({ admin }) => {
        setRole(admin.role);
        setAccountEmail(admin.email);
        setNewAccountEmail(admin.email);
        const allowed = rolePanels[admin.role] || [];
        if (!allowed.includes(panel)) onPanelChange(allowed[0] || '');
      })
      .catch((requestError) => {
        setError(requestError.message);
        setPanelLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!role) return undefined;
    if (!visiblePanels.includes(panel)) {
      setPanelLoading(false);
      return undefined;
    }

    let active = true;
    const requests = [];
    setPanelLoading(true);
    if (panel === 'analytics') requests.push(loadAnalytics());
    if (panel === 'learning' && selectedCourseId) requests.push(loadSections(selectedCourseId));
    if (panel === 'learners') {
      requests.push(loadLearners(learnerSearch, 1));
      requests.push(loadEnrollments());
    }
    if (panel === 'payments') {
      if (['owner', 'finance'].includes(role)) requests.push(loadOrders());
      if (['owner', 'course_manager', 'finance'].includes(role)) requests.push(loadCoupons());
      if (['owner', 'course_manager'].includes(role)) requests.push(loadPromotions());
      if (role === 'owner') requests.push(loadSettings());
    }
    if (panel === 'content') requests.push(loadContent());
    if (panel === 'support') {
      if (['owner', 'support'].includes(role)) requests.push(loadTickets());
      requests.push(loadReviews());
    }
    if (panel === 'settings') {
      if (role === 'owner') {
        requests.push(loadSettings(), loadAdmins());
      }
    }

    Promise.all(requests).finally(() => {
      if (active) setPanelLoading(false);
    });
    return () => { active = false; };
  }, [panel, role]);

  useEffect(() => {
    if (panel === 'learning' && selectedCourseId) loadSections(selectedCourseId);
  }, [selectedCourseId]);

  useEffect(() => {
    if (selectedSectionId) {
      const section = sections.find((item) => item.id === selectedSectionId);
      setLessons(section?.lessons || []);
    } else {
      setLessons([]);
    }
  }, [sections, selectedSectionId]);

  async function perform(action, message, reload) {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const result = await action();
      if (reload) await reload();
      if (message !== '') setNotice(message || 'Saved.');
      return result;
    } catch (requestError) {
      setError(requestError.message);
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function loadAnalytics(nextFilters = filters) {
    const query = new URLSearchParams(Object.fromEntries(Object.entries(nextFilters).filter(([, value]) => value)));
    try { setAnalytics(await apiRequest(`/api/admin/platform/analytics?${query}`)); } catch (requestError) { setError(requestError.message); }
  }
  function changeTrendPeriod(period) {
    setTrendPeriod(period);
    if (period === 'custom') return;
    const range = getAnalyticsPeriodRange(period);
    const nextFilters = { ...filters, from: formatDateInput(range.from), to: formatDateInput(range.to) };
    setFilters(nextFilters);
    loadAnalytics(nextFilters);
  }
  function exportReport(type) {
    const query = new URLSearchParams({ type, ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)) });
    return perform(() => downloadAdminFile(`/api/admin/platform/reports/export?${query}`, `${type}.csv`), `${type} report downloaded.`);
  }
  async function loadSections(courseId = selectedCourseId) {
    if (!courseId) return;
    try {
      const data = await apiRequest(`/api/admin/platform/courses/${courseId}/sections`);
      setSections(data.sections);
      if (!data.sections.some((section) => section.id === selectedSectionId)) setSelectedSectionId(data.sections[0]?.id || '');
    } catch (requestError) { setError(requestError.message); }
  }
  async function loadLearners(search = learnerSearch, page = learnerPage) {
    setLearnerLoading(true);
    try {
      const query = new URLSearchParams({ page: String(page), limit: String(LEARNER_PAGE_SIZE) });
      if (search) query.set('search', search);
      const data = await apiRequest(`/api/admin/platform/learners?${query}`);
      setLearnerResults(data.learners);
      setLearnerPage(data.page);
      setLearnerTotal(data.total);
      return data;
    } catch (requestError) {
      setError(requestError.message);
      return null;
    } finally {
      setLearnerLoading(false);
    }
  }
  async function loadEnrollments(search = enrollmentSearch) {
    try {
      const query = new URLSearchParams({ ...(search ? { search } : {}) });
      const data = await apiRequest(`/api/admin/platform/enrollments?${query}`);
      setEnrollments(data.enrollments);
    } catch (requestError) { setError(requestError.message); }
  }
  async function loadOrders(search = orderSearch) {
    try {
      const query = new URLSearchParams({ ...(search ? { search } : {}) });
      const data = await apiRequest(`/api/payments/orders?${query}`);
      setOrders(data.orders);
    } catch (requestError) { setError(requestError.message); }
  }
  async function loadCoupons() {
    try { setCoupons((await apiRequest('/api/admin/platform/coupons')).coupons); } catch (requestError) { setError(requestError.message); }
  }
  async function loadPromotions() {
    try { setPromotions((await apiRequest('/api/admin/platform/promotions')).promotions); } catch (requestError) { setError(requestError.message); }
  }
  async function loadContent() {
    try { setContent((await apiRequest(`/api/admin/platform/content/${contentType}`)).items); } catch (requestError) { setError(requestError.message); }
  }
  async function loadTickets() {
    try { setTickets((await apiRequest('/api/admin/platform/support/tickets')).tickets); } catch (requestError) { setError(requestError.message); }
  }
  async function loadReviews() {
    try { setReviews((await apiRequest('/api/admin/platform/reviews')).reviews); } catch (requestError) { setError(requestError.message); }
  }
  async function loadSettings() {
    try {
      const data = await apiRequest('/api/admin/platform/settings');
      const supportEmail = data.settings?.supportEmail || '';
      const tax = data.billing?.tax || {};
      const rateBasisPoints = Number(tax.rateBasisPoints);
      setSettings({ supportEmail, integrations: data.integrations || {} });
      setBillingEnvironment(data.billing?.environment || 'test');
      setBillingReadiness(data.billingReadiness || null);
      setBillingTaxForm({
        registrationStatus: tax.registrationStatus || '',
        ratePercent: Number.isSafeInteger(rateBasisPoints) ? String(rateBasisPoints / 100) : '',
        priceBasis: tax.priceBasis || 'exclusive',
      });
      setEditingSupportEmail(!supportEmail);
    } catch (requestError) { if (requestError.status !== 403) setError(requestError.message); }
  }
  async function loadAdmins() {
    try { setAdmins((await apiRequest('/api/admin-auth/users')).admins); } catch (requestError) { setError(requestError.message); }
  }

  async function createSection(event) {
    event.preventDefault();
    if (!selectedCourseId) return;
    await perform(async () => {
      await apiRequest(`/api/admin/platform/courses/${selectedCourseId}/sections`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: sectionTitle }) });
      setSectionTitle('');
    }, 'Course section created.', () => loadSections());
  }

  async function addLesson(event) {
    event.preventDefault();
    if (!selectedCourseId || !selectedSectionId) return;
    await perform(async () => {
      let attachments;
      try { attachments = JSON.parse(lessonForm.attachments || '[]'); } catch { throw new Error('Attachments must be a valid JSON array.'); }
      if (!Array.isArray(attachments)) throw new Error('Attachments must be a JSON array.');
      await apiRequest(`/api/admin/platform/courses/${selectedCourseId}/sections/${selectedSectionId}/lessons`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...lessonForm, durationMinutes: Number(lessonForm.durationMinutes), attachments }),
      });
      setLessonForm({ title: '', description: '', videoUrl: '', durationMinutes: 0, preview: false, attachments: '[]' });
    }, 'Lesson added.', () => loadSections());
  }

  async function removeLesson(lessonId) {
    await perform(
      () => apiRequest(`/api/admin/platform/courses/${selectedCourseId}/sections/${selectedSectionId}/lessons/${lessonId}`, { method: 'DELETE' }),
      'Lesson removed.',
      () => loadSections(),
    );
  }

  async function importCourses(event) {
    event.preventDefault();
    await perform(async () => {
      let parsed;
      try { parsed = JSON.parse(importJson); } catch { throw new Error('Paste a valid JSON array of courses.'); }
      const result = await apiRequest('/api/admin/platform/courses/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ courses: parsed }) });
      setImportJson('');
      await onRefresh();
      return result;
    }, 'Course import completed.');
  }

  async function searchLearners(event) {
    event.preventDefault();
    await loadLearners(learnerSearch, 1);
  }

  async function showLearner(learner) {
    setLearnerForm((current) => ({ ...current, learnerId: learner.id }));
    await perform(async () => {
      setLearnerProfile(await apiRequest(`/api/admin/learners/${learner.id}/profile`));
    }, '');
  }

  async function saveProfile(event) {
    event.preventDefault();
    if (!learnerProfile) return;
    await perform(async () => {
      await apiRequest(`/api/admin/learners/${learnerProfile.learner.id}/profile`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: learnerProfile.learner.name, profile: learnerProfile.learner.profile || {} }),
      });
      await showLearner({ id: learnerProfile.learner.id });
    }, 'Learner profile saved.');
  }

  async function manualEnroll(event) {
    event.preventDefault();
    await perform(async () => {
      await apiRequest('/api/admin/platform/enrollments', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ learnerId: learnerForm.learnerId, courseId: Number(learnerForm.courseId) }),
      });
      await loadEnrollments();
    }, 'Course access granted.');
  }

  async function transferEnrollment(event) {
    event.preventDefault();
    if (!enrollmentToTransfer || !transferCourseId) return;
    const result = await perform(async () => {
      const transferResult = await apiRequest(`/api/admin/platform/enrollments/${enrollmentToTransfer.id}/transfer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseId: Number(transferCourseId) }),
      });
      await loadEnrollments();
      return transferResult;
    }, 'Enrollment transferred.');
    if (result) {
      setEnrollmentToTransfer(null);
      setTransferCourseId('');
      setTransferCourseMenuOpen(false);
    }
  }

  async function createCoupon(event) {
    event.preventDefault();
    await perform(async () => {
      await apiRequest('/api/admin/platform/coupons', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...couponForm,
          value: Number(couponForm.value),
          maxUses: 1,
          startsAt: dateInputBoundaryToIso(couponForm.startsAt),
          endsAt: dateInputBoundaryToIso(couponForm.endsAt, true),
        }),
      });
      setCouponForm({ code: '', discountType: 'percent', value: 10, startsAt: '', endsAt: '' });
    }, 'Coupon created.', loadCoupons);
  }

  async function schedulePromotion(event) {
    event.preventDefault();
    await perform(async () => {
      await apiRequest('/api/admin/platform/promotions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...promotionForm,
          courseId: Number(promotionForm.courseId),
          startsAt: dateInputBoundaryToIso(promotionForm.startsAt),
          endsAt: dateInputBoundaryToIso(promotionForm.endsAt, true),
        }),
      });
      setPromotionForm({ title: '', courseId: '', startsAt: '', endsAt: '', bannerText: '', image: '' });
    }, 'Promotion scheduled.', loadPromotions);
  }

  async function createContent(event) {
    event.preventDefault();
    await perform(async () => {
      await apiRequest(`/api/admin/platform/content/${contentType}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(contentForm),
      });
      setContentForm({ title: '', body: '', image: '', status: 'draft', publishAt: '', kind: 'faq' });
    }, 'Content item created.', loadContent);
  }

  function startBannerImageCrop(event, target) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError('Banner image must be a JPEG, PNG, or WebP image smaller than 5 MB.');
      return;
    }

    setError('');
    setBannerImageCropRequest({ file, target });
  }

  async function uploadBannerImage(file) {
    if (!bannerImageCropRequest) return;
    setBannerImageUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('category', bannerImageCropRequest.target === 'promotion'
        ? 'promotions'
        : bannerImageCropRequest.target === 'content'
          ? 'content'
          : 'banners');
      const { url } = await apiRequest('/api/admin/platform/content-banner-image', { method: 'POST', body: formData });
      if (bannerImageCropRequest.target === 'promotion') {
        setPromotionForm((current) => ({ ...current, image: url }));
      } else {
        setContentForm((current) => ({ ...current, image: url }));
      }
      setBannerImageCropRequest(null);
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setBannerImageUploading(false);
    }
  }

  async function sendCampaign(event) {
    event.preventDefault();
    const result = await perform(() => apiRequest('/api/admin/platform/campaigns/send', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(campaign),
    }), 'Campaign processed.');
    if (result) setCampaign({ subject: '', body: '' });
  }

  async function saveSettings(event) {
    event.preventDefault();
    const result = await perform(() => apiRequest('/api/admin/platform/settings', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ settings: { supportEmail: settings.supportEmail } }),
    }), 'Platform settings saved.', loadSettings);
    if (result) setEditingSupportEmail(false);
  }

  async function saveBillingTaxSettings(event) {
    event.preventDefault();
    const rateBasisPoints = billingTaxForm.registrationStatus === 'registered'
      ? Math.round(Number(billingTaxForm.ratePercent) * 100)
      : 0;
    await perform(() => apiRequest('/api/admin/platform/settings/billing-tax', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tax: {
          registrationStatus: billingTaxForm.registrationStatus,
          rateBasisPoints,
          priceBasis: billingTaxForm.priceBasis,
        },
      }),
    }), 'Checkout tax settings saved.', loadSettings);
  }

  async function requestEmailOtp(event) {
    event.preventDefault();
    const result = await perform(() => apiRequest('/api/admin-auth/account/email/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: newAccountEmail }),
    }), 'Verification code sent.');
    if (result) {
      setEmailOtpRequested(true);
      setEmailOtpDigits(Array(6).fill(''));
    }
  }

  function updateEmailOtpDigit(index, value) {
    const digits = String(value).replace(/\D/g, '').slice(0, 6 - index);
    if (!digits) {
      setEmailOtpDigits((current) => current.map((digit, position) => (position === index ? '' : digit)));
      return;
    }

    setEmailOtpDigits((current) => {
      const next = [...current];
      digits.split('').forEach((digit, offset) => {
        next[index + offset] = digit;
      });
      return next;
    });
    emailOtpInputRefs.current[Math.min(index + digits.length, 5)]?.focus();
  }

  async function verifyEmailOtp(event) {
    event.preventDefault();
    const result = await perform(() => apiRequest('/api/admin-auth/account/email/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: newAccountEmail, otp: emailOtpDigits.join('') }),
    }), 'Admin email updated.');
    if (result) {
      setAccountEmail(result.email);
      setNewAccountEmail(result.email);
      setEmailOtpDigits(Array(6).fill(''));
      setEmailOtpRequested(false);
      await onRefresh();
    }
  }

  async function sendPasswordResetLink() {
    await perform(() => apiRequest('/api/admin-auth/account/password-reset', { method: 'POST' }), 'Password reset link sent.');
  }

  async function createAdmin(event) {
    event.preventDefault();
    const accountLabel = roleLabels[adminForm.role] || 'Admin';
    await perform(async () => {
      await apiRequest('/api/admin-auth/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(adminForm) });
      setAdminForm({ email: '', password: '', name: '', role: 'course_manager' });
    }, `${accountLabel} account created.`, loadAdmins);
  }

  async function deleteAdmin(admin) {
    if (!window.confirm(`Delete ${admin.email}? This will permanently remove the account and revoke its sessions.`)) return;
    await perform(
      () => apiRequest(`/api/admin-auth/users/${admin.id}`, { method: 'DELETE' }),
      'Admin account deleted.',
      loadAdmins,
    );
  }

  async function changeAdminRole(admin, role) {
    let name;
    if (role === 'teacher') {
      name = window.prompt(`Enter the teacher name for ${admin.email}:`, admin.name || '');
      if (name === null) return;
      name = name.trim();
      if (!name) {
        setError('Teacher name is required.');
        return;
      }
    }
    await action(
      `/api/admin-auth/users/${admin.id}`,
      role === 'teacher' ? { role, name } : { role },
      'Admin role updated.',
      loadAdmins,
    );
  }

  async function action(url, body, message, reload) {
    await perform(() => apiRequest(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }), message, reload);
  }

  async function updateSupportTicket(ticketId, body) {
    const result = await perform(() => apiRequest(`/api/admin/platform/support/tickets/${ticketId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }), 'Ticket updated.', loadTickets);
    if (result) setReviewedTicketPage(1);
  }

  async function deleteSupportTicket(ticket) {
    const requester = ticket.userName || ticket.userEmail || 'this user';
    if (!window.confirm(`Permanently delete the support ticket from ${requester}?`)) return;
    const result = await perform(
      () => apiRequest(`/api/admin/platform/support/tickets/${ticket.id}`, { method: 'DELETE' }),
      'Support ticket deleted.',
      loadTickets,
    );
    if (result) setReviewedTicketPage(1);
  }

  async function verifySupportTicketIdentity(ticket) {
    const requester = ticket.userName || ticket.userEmail || 'the requester';
    if (!window.confirm(`Have you independently verified ${requester}'s identity? Only continue after checking details that are not public or supplied in this ticket.`)) return;
    await perform(
      () => apiRequest(`/api/admin/platform/support/tickets/${ticket.id}/verify-identity`, { method: 'POST' }),
      'Requester identity marked as verified.',
      loadTickets,
    );
  }

  async function sendSupportLoginCode(ticket) {
    if (!ticket.identityVerifiedAt) {
      setError('Verify the requester’s identity before sending a login code.');
      return;
    }
    let identifier = ticket.accountIdentifier || ticket.recoveryIdentifier;
    if (!identifier) {
      identifier = window.prompt('Enter the registered account email or phone number (include the country code for a phone).');
      if (identifier === null) return;
    }
    identifier = identifier.trim();
    if (!identifier) {
      setError('A registered account email or phone number is required.');
      return;
    }
    if (!window.confirm(`Send a one-time login code to ${maskSupportIdentifier(identifier)}? The code will be delivered directly to that registered account contact.`)) return;
    await perform(
      () => apiRequest(`/api/admin/platform/support/tickets/${ticket.id}/login-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier }),
      }),
      'One-time login code sent to the registered account contact.',
      loadTickets,
    );
  }

  const selectedCourse = courses.find((course) => String(course.id) === String(selectedCourseId));
  const categories = [...new Set(courses.map((course) => course.category).filter(Boolean))];

  const activePanel = panels.find(([id]) => id === panel);

  const enrollmentTrend = buildTrendSeries(analytics?.enrollmentTrend || [], 'enrollments', trendPeriod, filters.from, filters.to);
  const revenueTrend = buildTrendSeries(analytics?.revenueTrend || [], 'amount', trendPeriod, filters.from, filters.to);
  const maxEnrollmentCount = Math.max(1, ...enrollmentTrend.map((point) => point.value));
  const maxRevenueAmount = Math.max(1, ...revenueTrend.map((point) => point.value));
  function renderTrendChart(items, maxValue, colorClass, formatValue, metricLabel) {
    const total = items.reduce((sum, item) => sum + item.value, 0);
    const average = items.length ? total / items.length : 0;
    const formatAverage = metricLabel === 'revenue'
      ? formatValue(Math.round(average))
      : average.toLocaleString('en-IN', { maximumFractionDigits: 2 });
    const peak = items.reduce((highest, item) => item.value > highest.value ? item : highest, { value: 0, label: '—', detail: 'No activity' });
    const dailySeries = trendPeriod === 'month' || (trendPeriod === 'custom' && items.length <= 62);
    const slotClass = dailySeries ? 'w-5 shrink-0' : 'min-w-[34px] flex-1';
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-px overflow-hidden border border-slate-200 bg-slate-200">
          <div className="bg-white px-2.5 py-1.5">
            <span className="block text-[11px] leading-4 text-slate-500">Total</span>
            <strong className="block font-[Manrope,sans-serif] text-base font-bold leading-5 text-slate-900">{formatValue(total)}</strong>
          </div>
          <div className="bg-white px-2.5 py-1.5">
            <span className="block text-[11px] leading-4 text-slate-500">Average per {dailySeries ? 'day' : 'month'}</span>
            <strong className="block font-[Manrope,sans-serif] text-base font-bold leading-5 text-slate-900">{formatAverage}</strong>
          </div>
          <div className="bg-white px-2.5 py-1.5">
            <div className="flex items-start justify-between gap-2">
              <span className="block text-[11px] leading-4 text-slate-500">Peak</span>
              <span className="truncate text-right text-[10px] leading-4 text-slate-500" title={peak.detail}>{peak.detail}</span>
            </div>
            <strong className="block font-[Manrope,sans-serif] text-base font-bold leading-5 text-slate-900">{formatValue(peak.value)}</strong>
          </div>
        </div>
        <div className="min-w-0 overflow-x-auto">
          <div aria-label={`${metricLabel} trend chart`} className="flex h-40 min-w-full items-end gap-1 border-b border-slate-200 px-1">
            {items.map((item) => {
              const title = `${item.detail}: ${formatValue(item.value)} ${metricLabel}`;
              return (
                <div aria-label={title} className={`flex h-full flex-col items-center justify-end ${slotClass}`} key={item.key} title={title}>
                  <div className="flex h-28 w-full items-end justify-center border-b border-slate-100">
                    <div className={`w-3/5 min-w-[5px] ${colorClass}`} style={{ height: `${item.value > 0 ? Math.max(4, (item.value / maxValue) * 100) : 0}%` }} />
                  </div>
                  <span className="mt-1 h-6 text-center text-[10px] leading-4 text-slate-500" title={item.detail}>{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-6" id="platform-tools">
      <PageHeader
        title={activePanel ? activePanel[1] : 'Platform operations'}
      />
      {error && <Banner onDismiss={() => setError('')} sharpCorners={['learners', 'payments'].includes(panel)} tone="error">{error}</Banner>}
      {notice && <Banner onDismiss={() => setNotice('')} sharpCorners={['learners', 'payments'].includes(panel)} tone="success">{notice}</Banner>}

      {enrollmentToTransfer && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/50 p-4" role="presentation">
          <section aria-labelledby="transfer-enrollment-title" aria-modal="true" className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-none bg-white p-6 shadow-2xl" role="dialog">
            <h2 className="m-0 text-lg font-semibold text-slate-900" id="transfer-enrollment-title">Transfer enrollment</h2>
            <p className="mb-5 mt-2 text-sm leading-6 text-slate-600">
              Move {enrollmentToTransfer.learnerName}&apos;s enrollment from <strong>{enrollmentToTransfer.courseTitle}</strong> to another published course. Progress will reset to 0%.
            </p>
            <form className="space-y-5" onSubmit={transferEnrollment}>
              <div className={labelClass}>
                <span>Target course</span>
                <div className="relative">
                  <button
                    aria-controls="transfer-course-options"
                    aria-expanded={transferCourseMenuOpen}
                    aria-haspopup="listbox"
                    className={`${inputClass} !rounded-none flex items-center justify-between gap-3 text-left`}
                    onClick={() => setTransferCourseMenuOpen((open) => !open)}
                    type="button"
                  >
                    <span className={transferCourseId ? 'truncate text-slate-900' : 'truncate text-slate-500'}>
                      {courses.find((course) => String(course.id) === transferCourseId)?.title || 'Select a published course'}
                    </span>
                    <ChevronDown aria-hidden="true" className={`shrink-0 transition-transform ${transferCourseMenuOpen ? 'rotate-180' : ''}`} size={16} />
                  </button>
                  <div
                    aria-hidden={!transferCourseMenuOpen}
                    className={`grid transition-[grid-template-rows,opacity,margin] duration-200 ease-out ${transferCourseMenuOpen ? 'mt-2 grid-rows-[1fr] opacity-100' : 'pointer-events-none mt-0 grid-rows-[0fr] opacity-0'}`}
                  >
                    <div className="min-h-0 overflow-hidden border border-slate-200 bg-white shadow-lg">
                      <div aria-label="Published courses" className="max-h-48 overflow-y-auto p-1" id="transfer-course-options" role="listbox">
                        {courses.filter((course) => course.status === 'published' && Number(course.id) !== Number(enrollmentToTransfer.courseId)).map((course) => (
                          <button
                            aria-selected={String(course.id) === transferCourseId}
                            className={`flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition ${String(course.id) === transferCourseId ? 'bg-violet-50 font-semibold text-violet-800' : 'text-slate-700 hover:bg-slate-50'}`}
                            key={course.id}
                            onClick={() => { setTransferCourseId(String(course.id)); setTransferCourseMenuOpen(false); }}
                            role="option"
                            tabIndex={transferCourseMenuOpen ? 0 : -1}
                            type="button"
                          >
                            <span className="truncate"><CourseTitle title={course.title} course={course} /></span>
                            {String(course.id) === transferCourseId && <Check aria-hidden="true" className="shrink-0" size={16} />}
                          </button>
                        ))}
                        {!courses.some((course) => course.status === 'published' && Number(course.id) !== Number(enrollmentToTransfer.courseId)) && (
                          <p className="m-0 px-3 py-2.5 text-sm text-slate-500">No other published courses available.</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <button
                  className={`${softButtonClass} !rounded-none`}
                  disabled={busy}
                  onClick={() => { setEnrollmentToTransfer(null); setTransferCourseId(''); setTransferCourseMenuOpen(false); }}
                  type="button"
                >
                  Cancel
                </button>
                <button className={`${buttonClass} !rounded-none`} disabled={busy || !transferCourseId} type="submit">
                  {busy ? 'Transferring…' : 'Transfer enrollment'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {panelLoading ? <AdminSectionSkeleton showHeader={false} view={`tools:${panel}`} /> : (
        <>
      {/* ----------------------------- Reports & analytics ----------------------------- */}
      {panel === 'analytics' && (
        <div className="space-y-6">
          <section aria-label="Report filters">
            <button
              aria-controls="analytics-filters"
              aria-expanded={filtersOpen}
              className={`${softButtonClass} !rounded-none`}
              onClick={() => setFiltersOpen((open) => !open)}
              type="button"
            >
              <ListFilter size={15} />
              Filter
              <ChevronRight className={`transition-transform duration-300 ${filtersOpen ? 'rotate-90' : ''}`} size={14} />
            </button>
            <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${filtersOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`} id="analytics-filters">
              <div className="min-h-0 overflow-hidden">
                <form className="mt-4 space-y-3" onSubmit={(event) => { event.preventDefault(); setTrendPeriod('custom'); loadAnalytics(); }}>
                  <div className="grid grid-cols-1 gap-px overflow-hidden border border-slate-300 bg-slate-200 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
                    <label className="flex min-w-0 items-center justify-between gap-2 bg-white px-2.5 py-2 text-xs font-medium text-slate-600">
                      <span className="shrink-0">From</span>
                      <input className="min-w-0 border-0 bg-transparent p-0 text-right text-xs text-slate-900 outline-none focus:ring-0" onChange={(event) => setFilters({ ...filters, from: event.target.value })} type="date" value={filters.from} />
                    </label>
                    <label className="flex min-w-0 items-center justify-between gap-2 bg-white px-2.5 py-2 text-xs font-medium text-slate-600">
                      <span className="shrink-0">To</span>
                      <input className="min-w-0 border-0 bg-transparent p-0 text-right text-xs text-slate-900 outline-none focus:ring-0" onChange={(event) => setFilters({ ...filters, to: event.target.value })} type="date" value={filters.to} />
                    </label>
                    <label className="flex min-w-0 items-center justify-between gap-2 bg-white px-2.5 py-2 text-xs font-medium text-slate-600">
                      <span className="shrink-0">Course</span>
                      <select className="min-w-0 flex-1 border-0 bg-transparent p-0 text-left text-xs text-slate-900 outline-none focus:ring-0" onChange={(event) => setFilters({ ...filters, courseId: event.target.value })} value={filters.courseId}>
                        <option value="">All courses</option>{courses.map((course) => <option key={course.id} value={course.id}>{formatCourseTitle(course.title, course)}</option>)}
                      </select>
                    </label>
                    <label className="flex min-w-0 items-center justify-between gap-2 bg-white px-2.5 py-2 text-xs font-medium text-slate-600">
                      <span className="shrink-0">Category</span>
                      <select className="min-w-0 flex-1 border-0 bg-transparent p-0 text-left text-xs text-slate-900 outline-none focus:ring-0" onChange={(event) => setFilters({ ...filters, category: event.target.value })} value={filters.category}>
                        <option value="">All categories</option>{categories.map((category) => <option key={category}>{category}</option>)}
                      </select>
                    </label>
                  </div>
                  <div className="flex justify-end">
                    <button className={`${buttonClass} !rounded-none`} type="submit">Apply filters</button>
                  </div>
                </form>
              </div>
            </div>
          </section>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {[['Learners', analytics?.learners], ['Courses', analytics?.courses], ['Enrollments', analytics?.enrollments], ['Orders', analytics?.orders], ['Revenue', `₹${Number(analytics?.revenue || 0).toLocaleString('en-IN')}`]].map(([label, value]) => (
              <article className="rounded-none border border-slate-200 bg-white px-4 py-3 shadow-sm" key={label}>
                <span className="text-xs font-medium text-slate-500">{label}</span>
                <strong className={`mt-1 block font-[Manrope,sans-serif] text-xl font-bold tracking-tight ${label === 'Revenue' ? 'text-emerald-600' : 'text-slate-900'}`}>{value ?? '—'}</strong>
              </article>
            ))}
          </div>

          <div aria-label="Reporting period" className="grid w-full max-w-md grid-cols-3 divide-x divide-slate-200 border border-slate-300 bg-white sm:w-fit">
            {[
              ['month', 'This month'],
              ['sixMonths', 'Last 6 months'],
              ['year', 'This year'],
            ].map(([period, label]) => (
              <button
                aria-pressed={trendPeriod === period}
                className={`min-h-8 px-2.5 py-1 text-[11px] font-semibold transition-colors focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500 ${trendPeriod === period ? 'bg-violet-700 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                key={period}
                onClick={() => changeTrendPeriod(period)}
                type="button"
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card bodyClassName="p-3" className="!rounded-none" description={trendPeriod === 'month' ? 'Daily enrollments for this month' : trendPeriod === 'year' ? 'Monthly enrollments from January to December' : 'Monthly enrollments for the selected period'} title="Enrollment trend">
              {renderTrendChart(enrollmentTrend, maxEnrollmentCount, 'bg-violet-500', (value) => value.toLocaleString('en-IN'), 'enrollments')}
            </Card>
            <Card bodyClassName="p-3" className="!rounded-none" description={trendPeriod === 'month' ? 'Daily revenue for this month' : trendPeriod === 'year' ? 'Monthly revenue from January to December' : 'Monthly revenue for the selected period'} title="Revenue trend">
              {renderTrendChart(revenueTrend, maxRevenueAmount, 'bg-emerald-500', (value) => `₹${value.toLocaleString('en-IN')}`, 'revenue')}
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <DataTable className="!rounded-none" compact headers={['Course', 'Category', 'Enrollments']} title="Popular courses">
              {(analytics?.popularCourses || []).map((item) => <tr key={item.courseId}><Cell className="font-semibold text-slate-900"><CourseTitle title={item.title} course={item} /></Cell><Cell>{item.category}</Cell><Cell>{item.enrollments}</Cell></tr>)}
              {!analytics?.popularCourses?.length && <EmptyRow cols={3}>No popular courses in the selected range.</EmptyRow>}
            </DataTable>
            <DataTable className="!rounded-none" compact headers={['Learner', 'Email or phone', 'Joined']} title="Recent sign-ups">
              {(analytics?.recentSignups || []).map((item) => <tr key={item.id}><Cell className="font-semibold text-slate-900">{item.name || 'Learner'}</Cell><Cell className="!text-blue-700">{item.identifier}</Cell><Cell>{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—'}</Cell></tr>)}
              {!analytics?.recentSignups?.length && <EmptyRow cols={3}>No recent sign-ups.</EmptyRow>}
            </DataTable>
          </div>

          <section aria-labelledby="export-reports-title" className="space-y-2">
            <div>
              <h2 className="m-0 font-[Manrope,sans-serif] text-base font-bold text-slate-900" id="export-reports-title">Export reports</h2>
              <p className="m-0 mt-0.5 text-xs text-slate-500">Download the data as CSV</p>
            </div>
            <div className="flex flex-wrap gap-2">{['courses', 'learners', 'enrollments', 'orders'].map((type) => <button className={`${softButtonClass} !rounded-none capitalize`} key={type} onClick={() => exportReport(type)} type="button"><Download size={14} />Export {type}</button>)}</div>
          </section>
        </div>
      )}

      {/* --------------------------------- Course content --------------------------------- */}
      {panel === 'course-details' && <CourseDetailsManager courses={courses} onRefresh={onRefresh} />}
      {panel === 'learning' && (
        <div className="grid items-start gap-6 xl:grid-cols-[300px_minmax(0,1fr)]">
          <div className="space-y-4">
            <Card title="Course structure">
              <div className="space-y-4">
                <label className={labelClass}>Course<select className={inputClass} onChange={(event) => setSelectedCourseId(event.target.value)} value={selectedCourseId}><option value="">Choose a course</option>{courses.map((course) => <option key={course.id} value={course.id}>{formatCourseTitle(course.title, course)}</option>)}</select></label>
                {selectedCourse && <p className="m-0 flex items-center gap-2 rounded-lg bg-violet-50 px-3 py-2 text-xs leading-5 text-violet-800">Status: <Badge tone={statusTone(selectedCourse.status || 'published')}>{selectedCourse.status || 'published'}</Badge></p>}
                {selectedCourse && <p className="m-0 text-xs leading-5 text-slate-500">Use the Courses page to publish, draft, or archive a course.</p>}
                <form className="space-y-3 border-t border-slate-100 pt-4" onSubmit={createSection}>
                  <label className={labelClass}>Add a section<input className={inputClass} onChange={(event) => setSectionTitle(event.target.value)} placeholder="e.g. Getting started" required value={sectionTitle} /></label>
                  <button className={`${buttonClass} w-full`} disabled={!selectedCourseId || busy}><BookOpen size={14} />Add section</button>
                </form>
              </div>
            </Card>
            <Card bodyClassName="p-3" title="Sections">
              <div className="space-y-3 p-2">
                <label className={labelClass}>Section<select className={inputClass} onChange={(event) => setSelectedSectionId(event.target.value)} value={selectedSectionId}><option value="">Choose a section</option>{sections.map((section) => <option key={section.id} value={section.id}>{section.title}</option>)}</select></label>
              </div>
            </Card>
          </div>

          <div className="space-y-6">
            <Card description={selectedSectionId ? 'Add a lesson to the selected section' : 'Choose a section to add lessons'} title="New lesson">
              <OperationsForm onSubmit={addLesson}>
                <Field label="Lesson title" onChange={(title) => setLessonForm({ ...lessonForm, title })} required value={lessonForm.title} />
                <Field label="Video / preview URL" onChange={(videoUrl) => setLessonForm({ ...lessonForm, videoUrl })} placeholder="https://" value={lessonForm.videoUrl} />
                <Field label="Duration in minutes" min="0" onChange={(durationMinutes) => setLessonForm({ ...lessonForm, durationMinutes })} type="number" value={lessonForm.durationMinutes} />
                <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium text-slate-600"><input checked={lessonForm.preview} className="h-4 w-4 rounded border-slate-300 accent-violet-600" onChange={(event) => setLessonForm({ ...lessonForm, preview: event.target.checked })} type="checkbox" />Allow as public preview</label>
                <label className={`${labelClass} sm:col-span-2`}>Description<textarea className={inputClass} onChange={(event) => setLessonForm({ ...lessonForm, description: event.target.value })} rows="2" value={lessonForm.description} /></label>
                <label className={`${labelClass} sm:col-span-2`}>Attachments JSON array<textarea className={`${inputClass} font-mono text-xs`} onChange={(event) => setLessonForm({ ...lessonForm, attachments: event.target.value })} placeholder='[{"name":"Slides","url":"https://..."}]' rows="2" value={lessonForm.attachments} /></label>
                <div className="sm:col-span-2"><button className={buttonClass} disabled={!selectedSectionId || busy}><Plus size={15} />Add lesson</button></div>
              </OperationsForm>
            </Card>

            <DataTable headers={['Lesson', 'Duration', 'Visibility', 'Action']} title="Lessons in this section">
              {lessons.map((lesson) => <tr key={lesson.id}><Cell>{lesson.title}<div className="text-xs text-slate-400">{lesson.description}</div></Cell><Cell>{lesson.durationMinutes || 0} min</Cell><Cell><Badge tone={lesson.preview ? 'blue' : 'slate'}>{lesson.preview ? 'Public preview' : 'Enrolled learners'}</Badge></Cell><Cell><button className={dangerLinkClass} onClick={() => removeLesson(lesson.id)} type="button">Delete</button></Cell></tr>)}
              {!lessons.length && <EmptyRow cols={4}>No lessons in this section.</EmptyRow>}
            </DataTable>

            <Card description="Paste a JSON array of courses (max 500) or export the current catalog" title="Bulk import &amp; export">
              <form className="grid gap-4" onSubmit={importCourses}>
                <label className={labelClass}>Courses JSON<textarea className={`${inputClass} font-mono text-xs`} onChange={(event) => setImportJson(event.target.value)} placeholder='[{"title":"Course","category":"Design","level":"Beginner","instructor":"Name","duration":"8 weeks","price":1000,"lessons":12}]' rows="4" value={importJson} /></label>
                <div className="flex flex-wrap gap-2">
                  <button className={buttonClass} disabled={busy}>Import catalog</button>
                  <button className={softButtonClass} onClick={() => perform(() => downloadAdminFile('/api/admin/platform/reports/export?type=courses', 'courses.csv'), 'Course catalog exported.')} type="button"><Download size={14} />Export catalog CSV</button>
                </div>
              </form>
            </Card>
          </div>
        </div>
      )}

      {/* ------------------------------ Learners & enrollments ------------------------------ */}
      {panel === 'learners' && (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-6">
            <div className="space-y-4">
              <form className="flex flex-wrap gap-2" onSubmit={searchLearners}>
                <label className="relative block min-w-[220px] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input aria-label="Search learners" className={`${inputClass} !rounded-none pl-9`} onChange={(event) => setLearnerSearch(event.target.value)} placeholder="Search learner name, email or phone" value={learnerSearch} />
                </label>
                <button className={`${buttonClass} !rounded-none`} disabled={learnerLoading}>{learnerLoading ? 'Searching…' : 'Search'}</button>
              </form>
              <section className="space-y-3 md:hidden">
                <h2 className="m-0 text-sm font-semibold text-slate-900">Learners</h2>
                {visibleLearners.map((learner) => (
                  <article className="space-y-3 border border-slate-200 bg-white p-4" key={learner.id}>
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={learner.name || learner.identifier} />
                      <button className="min-w-0 flex-1 truncate border-0 bg-transparent p-0 text-left text-sm font-semibold text-violet-700 hover:underline" onClick={() => showLearner(learner)} type="button">
                        {learner.name || 'Unnamed learner'}
                      </button>
                      <Badge tone={statusTone(learner.status)}>{learner.status}</Badge>
                    </div>
                    <p className="m-0 break-all text-xs text-slate-500">{learner.identifier}</p>
                    <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-2 text-xs">
                      <span className="text-slate-500">Joined {learner.createdAt ? new Date(learner.createdAt).toLocaleDateString() : '—'}</span>
                      <button className={linkClass} onClick={() => showLearner(learner)} type="button">View</button>
                    </div>
                  </article>
                ))}
                {!visibleLearners.length && <EmptyState description="Try searching another learner." icon={Users} title="No learners found." />}
              </section>
              <DataTable className="!rounded-none hidden md:block" headers={['Learner', 'Email / phone', 'Status', 'Joined', 'Actions']} title="Learners">
                {visibleLearners.map((learner) => (
                  <tr key={learner.id}>
                    <Cell><button className="border-0 bg-transparent p-0 text-left font-semibold text-violet-700 hover:underline" onClick={() => showLearner(learner)} type="button">{learner.name || 'Unnamed learner'}</button><div className="text-[10px] text-slate-400">{learner.id}</div></Cell>
                    <Cell>{learner.identifier}</Cell>
                    <Cell><Badge tone={statusTone(learner.status)}>{learner.status}</Badge></Cell>
                    <Cell>{learner.createdAt ? new Date(learner.createdAt).toLocaleDateString() : '—'}</Cell>
                    <Cell><button className={linkClass} onClick={() => showLearner(learner)} type="button">View</button></Cell>
                  </tr>
                ))}
                {!visibleLearners.length && <EmptyRow cols={5}>No learners found.</EmptyRow>}
              </DataTable>
              {learnerTotal > LEARNER_PAGE_SIZE && (
                <nav aria-label="Learner pages" className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
                  <button
                    className={`${softButtonClass} !rounded-none !px-2.5 !py-1.5`}
                    disabled={learnerPage <= 1 || learnerLoading}
                    onClick={() => loadLearners(learnerSearch, learnerPage - 1)}
                    type="button"
                  >
                    <ChevronLeft size={15} /> Previous
                  </button>
                  <span className="order-first w-full text-center text-xs font-medium text-slate-500 sm:order-none sm:w-auto">
                    Showing {((learnerPage - 1) * LEARNER_PAGE_SIZE) + 1}–{Math.min(learnerPage * LEARNER_PAGE_SIZE, learnerTotal)} of {learnerTotal} learners · Page {learnerPage} of {Math.ceil(learnerTotal / LEARNER_PAGE_SIZE)}
                  </span>
                  <button
                    className={`${softButtonClass} !rounded-none !px-2.5 !py-1.5`}
                    disabled={learnerPage >= Math.ceil(learnerTotal / LEARNER_PAGE_SIZE) || learnerLoading}
                    onClick={() => loadLearners(learnerSearch, learnerPage + 1)}
                    type="button"
                  >
                    Next <ChevronRight size={15} />
                  </button>
                </nav>
              )}
            </div>

            <div className="space-y-4">
              <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); loadEnrollments(); }}>
                <input aria-label="Filter enrollments" className={`${inputClass} !rounded-none min-w-0 flex-1`} onChange={(event) => setEnrollmentSearch(event.target.value)} placeholder="Filter enrollments by learner or course" value={enrollmentSearch} />
                <button className={`${softButtonClass} !rounded-none`}>Filter</button>
              </form>
              <section className="space-y-3 md:hidden">
                <h2 className="m-0 text-sm font-semibold text-slate-900">Enrollments</h2>
                {enrollments.map((item) => {
                  const progress = Math.min(100, Math.max(0, Number(item.progress) || 0));
                  return (
                    <article className="space-y-3 border border-slate-200 bg-white p-4" key={item.id}>
                      <div>
                        <p className="m-0 text-sm font-semibold text-slate-900">{item.learnerName}</p>
                        <p className="m-0 mt-1 break-all text-xs text-slate-500">{item.learnerIdentifier}</p>
                      </div>
                      <div className="border-t border-slate-100 pt-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Course</span>
                        <p className="m-0 mt-1 text-sm leading-5 text-slate-800">{item.courseTitle}</p>
                      </div>
                      <dl className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <dt className="text-slate-500">Progress</dt>
                          <dd className="mt-1 flex items-center gap-2">
                            <span aria-label={`${progress}% complete`} className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-100" role="img">
                              <span className="block h-full rounded-full bg-violet-500" style={{ width: `${progress}%` }} />
                            </span>
                            <span className="text-slate-600">{progress}%</span>
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">Enrolled</dt>
                          <dd className="mt-1 text-slate-700">{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—'}</dd>
                        </div>
                      </dl>
                      <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-2">
                        <button className={dangerLinkClass} onClick={() => perform(() => apiRequest(`/api/admin/platform/enrollments/${item.id}`, { method: 'DELETE' }), 'Enrollment revoked.', loadEnrollments)} type="button">Revoke</button>
                        {['owner', 'course_manager'].includes(role) && <button className={linkClass} onClick={() => { setError(''); setNotice(''); setTransferCourseId(''); setTransferCourseMenuOpen(false); setEnrollmentToTransfer(item); }} type="button">Transfer</button>}
                      </div>
                    </article>
                  );
                })}
                {!enrollments.length && <EmptyState description="Enrollments will appear here once learners join a course." icon={ClipboardList} title="No enrollments found." />}
              </section>
              <DataTable className="!rounded-none hidden md:block" headers={['Learner', 'Course', 'Progress', 'Enrolled', 'Access']} title="Enrollments">
                {enrollments.map((item) => (
                  <tr key={item.id}>
                    <Cell>{item.learnerName}<div className="text-xs text-slate-400">{item.learnerIdentifier}</div></Cell>
                    <Cell>{item.courseTitle}</Cell>
                    <Cell><div className="flex items-center gap-2"><div aria-hidden="true" className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-violet-500" style={{ width: `${Math.min(100, Math.max(0, Number(item.progress) || 0))}%` }} /></div><span className="text-xs text-slate-600">{item.progress}%</span></div></Cell>
                    <Cell>{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—'}</Cell>
                    <Cell><div className="flex items-center gap-3"><button className={dangerLinkClass} onClick={() => perform(() => apiRequest(`/api/admin/platform/enrollments/${item.id}`, { method: 'DELETE' }), 'Enrollment revoked.', loadEnrollments)} type="button">Revoke</button>{['owner', 'course_manager'].includes(role) && <button className={linkClass} onClick={() => { setError(''); setNotice(''); setTransferCourseId(''); setTransferCourseMenuOpen(false); setEnrollmentToTransfer(item); }} type="button">Transfer</button>}</div></Cell>
                  </tr>
                ))}
                {!enrollments.length && <EmptyRow cols={5}>No enrollments found.</EmptyRow>}
              </DataTable>
            </div>
          </div>

          <div className="space-y-6">
            <Card className="!rounded-none" description="Select a learner from the list first" title="Grant course access">
              <form className="space-y-4" onSubmit={manualEnroll}>
                <Field className="!rounded-none" label="Learner ID (select a learner)" onChange={(learnerId) => setLearnerForm({ ...learnerForm, learnerId })} required value={learnerForm.learnerId} />
                <label className={labelClass}>Published course<select className={`${inputClass} !rounded-none`} onChange={(event) => setLearnerForm({ ...learnerForm, courseId: event.target.value })} required value={learnerForm.courseId}><option value="">Select a course</option>{courses.filter((course) => course.status === 'published' || !course.status).map((course) => <option key={course.id} value={course.id}>{formatCourseTitle(course.title, course)}</option>)}</select></label>
                <button className={`${buttonClass} !rounded-none w-full`}>Enroll learner</button>
              </form>
            </Card>
            {learnerProfile && (
              <Card className="!rounded-none" title="Learner account">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <Avatar name={learnerProfile.learner.name} />
                    <p className="m-0 text-xs leading-5 text-slate-600">{learnerProfile.learner.identifier}<br />Joined {learnerProfile.learner.createdAt ? new Date(learnerProfile.learner.createdAt).toLocaleDateString() : '—'} · {learnerProfile.enrollments.length} courses</p>
                  </div>
                  <Field className="!rounded-none" label="Name" onChange={(name) => setLearnerProfile({ ...learnerProfile, learner: { ...learnerProfile.learner, name } })} value={learnerProfile.learner.name || ''} />
                  {['owner', 'support'].includes(role) && <button className={`${buttonClass} !rounded-none w-full`} onClick={saveProfile} type="button">Save profile</button>}
                  <div className="space-y-2">{learnerProfile.enrollments.map((item) => <p className="m-0 flex items-center justify-between bg-slate-50 px-3 py-2 text-xs text-slate-700" key={item.courseId}><span className="truncate">{item.courseTitle}</span><strong>{item.progress}%</strong></p>)}</div>
                </div>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* ------------------------------- Orders & promotions ------------------------------- */}
      {panel === 'payments' && (
        <div className="space-y-6">
          <div className="grid gap-6 xl:grid-cols-2">
            {role === 'owner' && (
              <Card description={`Controls checkout tax for the ${billingEnvironment} environment`} icon={Wallet} sharpCorners title="Checkout tax configuration">
                <form className="space-y-4" onSubmit={saveBillingTaxSettings}>
                  <label className={labelClass}>
                    Tax registration status
                    <select
                      className={`${inputClass} !rounded-none`}
                      onChange={(event) => setBillingTaxForm((current) => ({
                        ...current,
                        registrationStatus: event.target.value,
                        ratePercent: event.target.value === 'not_registered' ? '0' : current.ratePercent,
                      }))}
                      required
                      value={billingTaxForm.registrationStatus}
                    >
                      <option value="">Select registration status</option>
                      <option value="registered">Registered</option>
                      <option value="not_registered">Not registered</option>
                    </select>
                  </label>
                  <Field
                    disabled={billingTaxForm.registrationStatus !== 'registered'}
                    label="Tax rate (%)"
                    max="100"
                    min="0"
                    onChange={(ratePercent) => setBillingTaxForm({ ...billingTaxForm, ratePercent })}
                    required={billingTaxForm.registrationStatus === 'registered'}
                    step="0.01"
                    type="number"
                    value={billingTaxForm.ratePercent}
                  />
                  <label className={labelClass}>
                    Course price basis
                    <select
                      className={`${inputClass} !rounded-none`}
                      onChange={(event) => setBillingTaxForm({ ...billingTaxForm, priceBasis: event.target.value })}
                      required
                      value={billingTaxForm.priceBasis}
                    >
                      <option value="exclusive">Tax added to course price</option>
                      <option value="inclusive">Tax included in course price</option>
                    </select>
                  </label>
                  <p className="m-0 text-xs leading-5 text-slate-500">
                    For full-payment checkouts, the configured rate is included in totals and the Razorpay charge after a learner selects a state. Confirm your applicable tax rate before saving.
                  </p>
                  {billingReadiness && !billingReadiness.ready && (
                    <p className="m-0 text-xs leading-5 text-amber-700">
                      Checkout tax is saved separately; invoice readiness also requires tax category, seller, and document settings.
                    </p>
                  )}
                  <button className={`${buttonClass} !rounded-none`} disabled={busy || !billingTaxForm.registrationStatus}>
                    {busy ? 'Saving…' : 'Save tax settings'}
                  </button>
                </form>
              </Card>
            )}
            <Card description="Offer a percentage or fixed discount" icon={BadgePercent} sharpCorners title="Create discount coupon">
              <OperationsForm onSubmit={createCoupon}>
                <Field className="!rounded-none" label="Coupon code" onChange={(code) => setCouponForm({ ...couponForm, code: code.toUpperCase() })} required value={couponForm.code} />
                <label className={labelClass}>Discount type<select className={`${inputClass} !rounded-none`} onChange={(event) => setCouponForm({ ...couponForm, discountType: event.target.value })} value={couponForm.discountType}><option value="percent">Percent</option><option value="fixed">Fixed INR</option></select></label>
                <Field className="!rounded-none" label="Value" min="1" onChange={(value) => setCouponForm({ ...couponForm, value })} required type="number" value={couponForm.value} />
                <label className={labelClass}>Maximum uses per coupon<input className={`${inputClass} !rounded-none`} readOnly value="1" /></label>
                <Field className="!rounded-none" label="Starts at" onChange={(startsAt) => setCouponForm({ ...couponForm, startsAt })} required type="date" value={couponForm.startsAt} />
                <Field className="!rounded-none" label="Ends at" onChange={(endsAt) => setCouponForm({ ...couponForm, endsAt })} required type="date" value={couponForm.endsAt} />
                <div className="sm:col-span-2"><button className={`${buttonClass} !rounded-none w-full sm:w-auto`} disabled={busy}>Create coupon</button></div>
              </OperationsForm>
            </Card>
            <Card description="Show a banner for a course during a time window" icon={Megaphone} sharpCorners title="Schedule promotion">
              <OperationsForm onSubmit={schedulePromotion}>
                <Field className="!rounded-none" label="Promotion title" onChange={(title) => setPromotionForm({ ...promotionForm, title })} required value={promotionForm.title} />
                <label className={labelClass}>Course<select className={`${inputClass} !rounded-none`} onChange={(event) => setPromotionForm({ ...promotionForm, courseId: event.target.value })} required value={promotionForm.courseId}><option value="">Select course</option>{courses.map((course) => <option key={course.id} value={course.id}>{formatCourseTitle(course.title, course)}</option>)}</select></label>
                <Field className="!rounded-none" label="Starts" onChange={(startsAt) => setPromotionForm({ ...promotionForm, startsAt })} required type="date" value={promotionForm.startsAt} />
                <Field className="!rounded-none" label="Ends" onChange={(endsAt) => setPromotionForm({ ...promotionForm, endsAt })} required type="date" value={promotionForm.endsAt} />
                <div className="sm:col-span-2">
                  <label className={labelClass}>
                    Banner image (optional)
                    <input accept="image/jpeg,image/png,image/webp" className={inputClass} disabled={bannerImageUploading || Boolean(bannerImageCropRequest)} onChange={(event) => startBannerImageCrop(event, 'promotion')} type="file" />
                    <span className="text-xs font-normal text-slate-500">JPEG, PNG, or WebP · max 5 MB · crop before uploading</span>
                  </label>
                  {promotionForm.image && (
                    <div className="mt-3 flex flex-wrap items-start gap-3">
                      <img alt="Promotion banner preview" className="h-28 w-full max-w-sm border border-slate-200 bg-slate-100 object-cover" src={promotionForm.image} />
                      <button className={linkClass} onClick={() => setPromotionForm((current) => ({ ...current, image: '' }))} type="button">Remove image</button>
                    </div>
                  )}
                </div>
                <div className="sm:col-span-2"><Field className="!rounded-none" label="Banner text" onChange={(bannerText) => setPromotionForm({ ...promotionForm, bannerText })} value={promotionForm.bannerText} /></div>
                <div className="sm:col-span-2"><button className={`${buttonClass} !rounded-none w-full sm:w-auto`} disabled={busy || bannerImageUploading || Boolean(bannerImageCropRequest)}>Schedule promotion</button></div>
              </OperationsForm>
            </Card>
          </div>

          <DataTable className="!rounded-none" headers={['Code', 'Discount', 'Uses', 'Window', 'Status', 'Action']} title="Coupons">
            {coupons.map((coupon) => <tr key={coupon.id}><Cell><strong className="font-mono text-slate-900">{coupon.code}</strong></Cell><Cell>{coupon.discountType === 'percent' ? `${coupon.value}%` : `₹${coupon.value}`}</Cell><Cell>{coupon.usedCount}{coupon.maxUses ? ` / ${coupon.maxUses}` : ' / ∞'}</Cell><Cell>{coupon.endsAt ? new Date(coupon.endsAt).toLocaleDateString() : 'No expiry'}</Cell><Cell><Badge tone={statusTone(coupon.status)}>{coupon.status}</Badge></Cell><Cell><button className={linkClass} onClick={() => action(`/api/admin/platform/coupons/${coupon.id}`, { status: coupon.status === 'active' ? 'inactive' : 'active' }, 'Coupon status updated.', loadCoupons)} type="button">{coupon.status === 'active' ? 'Disable' : 'Enable'}</button></Cell></tr>)}
            {!coupons.length && <EmptyRow cols={6}>No coupons created yet.</EmptyRow>}
          </DataTable>

          {['owner', 'course_manager'].includes(role) && (
            <DataTable className="!rounded-none" headers={['Promotion', 'Course', 'Starts', 'Ends', 'Action']} title="Scheduled promotions">
              {promotions.map((promo) => <tr key={promo.id}><Cell>{promo.image && <img alt="" className="mb-2 h-12 w-20 object-cover" src={promo.image} />}<strong>{promo.title}</strong><div className="text-xs text-slate-400">{promo.bannerText}</div></Cell><Cell>{promo.courseTitle}</Cell><Cell>{new Date(promo.startsAt).toLocaleString()}</Cell><Cell>{new Date(promo.endsAt).toLocaleString()}</Cell><Cell><button className={dangerLinkClass} onClick={() => perform(() => apiRequest(`/api/admin/platform/promotions/${promo.id}`, { method: 'DELETE' }), 'Promotion removed.', loadPromotions)} type="button">Remove</button></Cell></tr>)}
              {!promotions.length && <EmptyRow cols={5}>No promotions scheduled.</EmptyRow>}
            </DataTable>
          )}

          {['owner', 'finance'].includes(role) && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <label className="relative block min-w-[220px] max-w-md flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input aria-label="Search orders" className={`${inputClass} !rounded-none pl-9`} onChange={(event) => setOrderSearch(event.target.value)} placeholder="Search order, name or email" value={orderSearch} />
                </label>
                <button className={`${buttonClass} !rounded-none`} onClick={() => loadOrders()} type="button">Search orders</button>
                <button className={`${softButtonClass} !rounded-none`} onClick={() => perform(() => downloadAdminFile('/api/admin/platform/reports/export?type=orders', 'orders.csv'), 'Orders exported.')} type="button"><Download size={14} />Export</button>
              </div>
              <DataTable className="!rounded-none" headers={['Order / learner', 'Courses', 'Amount', 'Status', 'Payment / refunds', 'Action']} title="Orders">
                {orders.map((order) => (
                  <tr key={order.id}>
                    <Cell><strong className="text-slate-900">{order.razorpayOrderId || order.id}</strong><div className="text-xs text-slate-400">{order.userName} · {order.userEmail}</div></Cell>
                    <Cell>{(order.itemTitles || order.courseTitles || []).join(', ') || '—'}</Cell>
                    <Cell>₹{Number(order.amount).toLocaleString('en-IN')}</Cell>
                    <Cell><Badge tone={statusTone(order.status)}>{String(order.status).replaceAll('_', ' ')}</Badge>{order.failureReason && <div className="mt-1 text-xs text-rose-500">{order.failureReason}</div>}</Cell>
                    <Cell>{order.razorpayPaymentId || 'No captured payment'}{order.refunds?.map((refund) => <div className="text-xs text-slate-500" key={refund.id}>₹{refund.amount} · {refund.status}</div>)}</Cell>
                    <Cell>{['paid', 'partially_refunded'].includes(order.status) && <button className={dangerLinkClass} onClick={() => { const amount = prompt(`Refund amount (INR, max ₹${order.amount - (order.refundedAmount || 0)})`, String(order.amount - (order.refundedAmount || 0))); if (amount !== null) perform(() => apiRequest(`/api/payments/orders/${order.razorpayOrderId}/refund`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ amount: Number(amount) }) }), 'Refund request completed.', loadOrders); }} type="button">Refund</button>}</Cell>
                  </tr>
                ))}
                {!orders.length && <EmptyRow cols={6}>No orders found.</EmptyRow>}
              </DataTable>
            </div>
          )}
        </div>
      )}

      {/* ------------------------------ Content & campaigns ------------------------------ */}
      {panel === 'content' && (
        <div className="admin-content-campaigns grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-6">
            <Card description="Pick a content type, then add or manage items" title="Content library" sharpCorners>
              <div className="space-y-5">
                <div className="flex flex-wrap items-end gap-2">
                  <label className={`${labelClass} min-w-48`}>Manage<select className={inputClass} onChange={(event) => setContentType(event.target.value)} value={contentType}><option value="announcements">Announcements</option><option value="banners">Homepage banners</option><option value="help">FAQs &amp; policies</option></select></label>
                  <button className={softButtonClass} onClick={loadContent} type="button"><RefreshCw size={14} />Reload</button>
                </div>
                <OperationsForm onSubmit={createContent}>
                  <Field label="Title" onChange={(title) => setContentForm({ ...contentForm, title })} required value={contentForm.title} />
                  {contentType === 'help' && <label className={labelClass}>Content type<select className={inputClass} onChange={(event) => setContentForm({ ...contentForm, kind: event.target.value })} value={contentForm.kind}><option value="faq">FAQ</option><option value="policy">Policy / help article</option></select></label>}
                  <label className={`${labelClass} sm:col-span-2`}>Message / content<textarea className={inputClass} onChange={(event) => setContentForm({ ...contentForm, body: event.target.value })} required rows="3" value={contentForm.body} /></label>
                  {contentType === 'banners' && <div className="sm:col-span-2">
                    <label className={labelClass}>
                      Banner image (optional)
                      <input accept="image/jpeg,image/png,image/webp" className={inputClass} disabled={bannerImageUploading || Boolean(bannerImageCropRequest)} onChange={(event) => startBannerImageCrop(event, 'content')} type="file" />
                      <span className="text-xs font-normal text-slate-500">JPEG, PNG, or WebP · max 5 MB · crop before uploading</span>
                    </label>
                    {bannerImageUploading && <p className="mt-2 text-xs text-slate-500">Uploading image…</p>}
                    {contentForm.image && <img alt="Banner preview" className="mt-3 h-36 w-full rounded-lg border border-slate-200 bg-slate-100 object-cover" src={contentForm.image} />}
                  </div>}
                  <label className={labelClass}>Status<select className={inputClass} onChange={(event) => setContentForm({ ...contentForm, status: event.target.value })} value={contentForm.status}><option value="draft">Draft</option><option value="published">Published</option></select></label>
                  <Field label="Schedule publish" onChange={(publishAt) => setContentForm({ ...contentForm, publishAt })} required type="datetime-local" value={contentForm.publishAt} />
                  <div className="sm:col-span-2"><button className={buttonClass} disabled={bannerImageUploading || Boolean(bannerImageCropRequest)}>Save content</button></div>
                </OperationsForm>
              </div>
            </Card>

            <div className="space-y-3">
              {content.map((item) => (
                <article className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm" key={item.id}>
                  <div className="min-w-0 flex-1">
                    {contentType === 'banners' && item.image && <img alt="" className="mb-3 h-28 w-full max-w-sm rounded-lg border border-slate-200 bg-slate-100 object-cover" loading="lazy" src={item.image} />}
                    <div className="flex flex-wrap items-center gap-2"><strong className="text-sm text-slate-900">{item.title}</strong><Badge tone={statusTone(item.status)}>{item.status}</Badge><span className="text-[11px] uppercase tracking-wide text-slate-400">{item.type}</span></div>
                    <p className="m-0 mt-1.5 max-w-2xl text-xs leading-5 text-slate-500">{item.body}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button className={linkClass} onClick={() => action(`/api/admin/platform/content/${contentType}/${item.id}`, { status: item.status === 'published' ? 'draft' : 'published' }, 'Content status updated.', loadContent)} type="button">{item.status === 'published' ? 'Unpublish' : 'Publish'}</button>
                    <button className={dangerLinkClass} onClick={() => perform(() => apiRequest(`/api/admin/platform/content/${contentType}/${item.id}`, { method: 'DELETE' }), 'Content removed.', loadContent)} type="button">Delete</button>
                  </div>
                </article>
              ))}
              {!content.length && <div className="rounded-xl border border-dashed border-slate-300 bg-white"><EmptyState icon={Megaphone} title="No content has been added." /></div>}
            </div>
          </div>

          {['owner', 'support'].includes(role) && (
            <Card description="Send an email to opted-in learners" icon={Megaphone} title="Email campaign" sharpCorners>
              <OperationsForm onSubmit={sendCampaign}>
                <div className="sm:col-span-2"><Field label="Subject" onChange={(subject) => setCampaign({ ...campaign, subject })} required value={campaign.subject} /></div>
                <label className={`${labelClass} sm:col-span-2`}>Plain text email<textarea className={inputClass} onChange={(event) => setCampaign({ ...campaign, body: event.target.value })} required rows="6" value={campaign.body} /></label>
                <div className="sm:col-span-2"><button className={`${buttonClass} w-full`} disabled={busy}>Send campaign</button></div>
              </OperationsForm>
            </Card>
          )}
        </div>
      )}

      {/* ------------------------------- Support & reviews ------------------------------- */}
      {panel === 'support' && (
        <div className="space-y-8">
          {['owner', 'support'].includes(role) && (
            <section aria-labelledby="support-section-title" className="space-y-8">
              <h2 className="m-0 flex items-center gap-2 font-[Manrope,sans-serif] text-xl font-bold text-slate-900" id="support-section-title"><Ticket size={20} className="text-violet-600" />Support</h2>
              {accountRecoveryTickets.length > 0 && (
                <section aria-labelledby="account-recovery-title" className="space-y-3">
                  <div>
                    <h3 className="m-0 text-base font-bold text-slate-900" id="account-recovery-title">Login &amp; account recovery</h3>
                    <p className="m-0 mt-1 text-xs leading-5 text-slate-500">Verify identity using independent records before sending a code. If the account identifier is forgotten, find the verified account first. Never ask for or record a password or one-time code.</p>
                  </div>
                  <div className="overflow-x-auto border border-slate-200 bg-white shadow-sm">
                    <table className="w-full min-w-[900px] table-fixed border-collapse text-left text-xs sm:text-sm">
                      <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="w-[15%] px-3 py-3">Name</th>
                          <th className="w-[21%] px-3 py-3">Contact</th>
                          <th className="w-[20%] px-3 py-3">Account identifier</th>
                          <th className="w-[16%] px-3 py-3">Issue</th>
                          <th className="w-[12%] px-3 py-3">Verification</th>
                          <th className="w-[16%] px-3 py-3">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {accountRecoveryTickets.map((ticket) => (
                          <tr key={ticket.id}>
                            <td className="break-words px-3 py-3 font-medium text-slate-800">{ticket.userName || 'Not provided'}</td>
                            <td className="break-all px-3 py-3 text-slate-600">
                              <div>{ticket.userEmail || 'No email'}</div>
                              <div className="mt-1">{ticket.phone || 'No phone'}</div>
                            </td>
                            <td className="break-all px-3 py-3 text-slate-600">{ticket.accountIdentifier || ticket.recoveryIdentifier || 'Forgotten / not provided'}</td>
                            <td className="break-words px-3 py-3 text-slate-600" title={ticket.body}>{formatSupportIssuePreview(ticket.body)}</td>
                            <td className="px-3 py-3">
                              <Badge sharpCorners tone={ticket.identityVerifiedAt ? 'green' : 'amber'}>
                                {ticket.identityVerifiedAt ? 'Verified' : 'Required'}
                              </Badge>
                              {ticket.loginCodeSentAt && <p className="m-0 mt-2 text-[10px] leading-4 text-slate-500">Code sent {new Date(ticket.loginCodeSentAt).toLocaleString()}</p>}
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex flex-col items-start gap-2">
                                {!ticket.identityVerifiedAt && (
                                  <button className={`${softButtonClass} !rounded-none !px-2 !py-1 text-[11px]`} disabled={busy} onClick={() => verifySupportTicketIdentity(ticket)} type="button">Verify identity</button>
                                )}
                                <button className={`${buttonClass} !rounded-none !px-2 !py-1 text-[11px]`} disabled={busy || !ticket.identityVerifiedAt} onClick={() => sendSupportLoginCode(ticket)} type="button">Send login code</button>
                                <button className={`${linkClass} !px-0`} disabled={busy} onClick={() => updateSupportTicket(ticket.id, { status: 'resolved' })} type="button">Mark resolved</button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
              {accountRecoveryTickets.length > 0 && pendingSupportTickets.length > 0 && (
                <h3 className="m-0 text-base font-bold text-slate-900">Other support requests</h3>
              )}
              {pendingSupportTickets.map((ticket) => (
                <article className="rounded-none border border-slate-200 bg-white p-5 shadow-sm" key={ticket.id}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="m-0 text-base font-bold text-slate-900">{ticket.subject}</h3>
                    <div className="flex items-center gap-1.5"><Badge sharpCorners tone={statusTone(ticket.status)}>{String(ticket.status).replaceAll('_', ' ')}</Badge><Badge sharpCorners tone={statusTone(ticket.priority)}>{ticket.priority}</Badge></div>
                  </div>
                  <dl className="mt-4 grid gap-3 bg-white p-4 text-sm sm:grid-cols-2">
                    <div className="min-w-0">
                      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Name</dt>
                      <dd className="mt-1 break-words font-medium text-slate-800">{ticket.userName || 'Not provided'}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Email</dt>
                      <dd className="mt-1 break-all font-medium text-slate-800">{ticket.userEmail || 'Not provided'}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Phone</dt>
                      <dd className="mt-1 font-medium text-slate-800">{ticket.phone || 'Not provided'}</dd>
                    </div>
                    {ticket.profile && (
                      <div className="min-w-0">
                        <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Profile</dt>
                        <dd className="mt-1 font-medium text-slate-800">{ticket.profile}</dd>
                      </div>
                    )}
                    {ticket.specialization && (
                      <div className="min-w-0">
                        <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Specialisation</dt>
                        <dd className="mt-1 break-words font-medium text-slate-800">{ticket.specialization}</dd>
                      </div>
                    )}
                    {ticket.consentToContact && (
                      <div className="min-w-0">
                        <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Contact consent</dt>
                        <dd className="mt-1 font-medium text-slate-800">{ticket.consentToContact.accepted ? 'Yes' : 'No'}</dd>
                      </div>
                    )}
                    <div className="min-w-0">
                      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Issue</dt>
                      <dd className="mt-1 break-words font-medium text-slate-800">{formatSupportIssuePreview(ticket.body)}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Submitted</dt>
                      <dd className="mt-1 font-medium text-slate-800">{ticket.createdAt ? new Date(ticket.createdAt).toLocaleString() : 'Not available'}</dd>
                    </div>
                  </dl>
                  <form className="mt-4 grid max-w-xl gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); updateSupportTicket(ticket.id, { status: form.get('status'), priority: form.get('priority'), note: form.get('note') }); }}>
                    <label className={labelClass}>
                      Ticket status
                      <select className={`${inputClass} !rounded-none`} defaultValue={ticket.status} name="status">
                        <option value="open">Open</option>
                        <option value="in_progress">In progress</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                      </select>
                    </label>
                    <label className={labelClass}>
                      Priority
                      <select className={`${inputClass} !rounded-none`} defaultValue={ticket.priority} name="priority">
                        <option value="low">Low</option>
                        <option value="normal">Normal</option>
                        <option value="high">High</option>
                        <option value="urgent">Urgent</option>
                      </select>
                    </label>
                    <label className={`${labelClass} sm:col-span-2`}>
                      Internal note
                      <input className={`${inputClass} !rounded-none`} name="note" placeholder="Add an internal note (optional)" />
                    </label>
                    <div className="sm:col-span-2 sm:flex sm:justify-end">
                      <button className={`${softButtonClass} !rounded-none w-full sm:w-auto`} type="submit">Update request</button>
                    </div>
                  </form>
                  {ticket.notes?.map((note, index) => <p className="mb-0 mt-2 border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900" key={index}><strong>{note.author}:</strong> {note.body}</p>)}
                </article>
              ))}
              {!tickets.some((ticket) => !ticket.reviewedAt) && <div className="rounded-2xl border border-dashed border-slate-300 bg-white"><EmptyState icon={Ticket} title="No new support requests." /></div>}

              <section className="overflow-hidden border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-4 py-3">
                  <h3 className="m-0 text-sm font-bold text-slate-900">Updated support tickets</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full table-fixed border-collapse text-left text-xs sm:text-sm">
                    <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="w-[20%] px-2 py-3 sm:px-4">User name</th>
                        <th className="w-[31%] px-2 py-3 sm:px-4">Email</th>
                        <th className="w-[18%] px-2 py-3 sm:px-4">Phone</th>
                        <th className="w-[19%] px-2 py-3 sm:px-4">Status</th>
                        <th className="w-[12%] px-2 py-3 sm:px-4">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleReviewedTickets.map((ticket) => (
                        <tr key={ticket.id}>
                          <td className="break-words px-2 py-3 font-medium text-slate-800 sm:px-4">{ticket.userName || 'Not provided'}</td>
                          <td className="break-all px-2 py-3 text-slate-600 sm:px-4">{ticket.userEmail || 'Not provided'}</td>
                          <td className="break-words px-2 py-3 text-slate-600 sm:px-4">{ticket.phone || 'Not provided'}</td>
                          <td className="px-2 py-3 sm:px-4"><Badge sharpCorners tone={supportTicketStatusTone(ticket.status)}>{String(ticket.status).replaceAll('_', ' ')}</Badge></td>
                          <td className="px-2 py-3 sm:px-4">
                            <button
                              aria-label={`Delete support ticket from ${ticket.userName || ticket.userEmail || 'this user'}`}
                              className="grid h-8 w-8 place-items-center rounded-lg border border-rose-200 bg-white text-rose-600 transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-400/20 disabled:cursor-not-allowed disabled:opacity-50"
                              disabled={busy}
                              onClick={() => deleteSupportTicket(ticket)}
                              title="Delete support ticket"
                              type="button"
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {!reviewedTickets.length && (
                        <tr><td className="px-4 py-6 text-center text-sm text-slate-500" colSpan="5">Updated support tickets will appear here.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
                {reviewedTicketPageCount > 1 && (
                  <nav aria-label="Updated support ticket pages" className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-3 py-3 sm:px-4">
                    <button
                      className={`${softButtonClass} !px-2.5 !py-1.5`}
                      disabled={currentReviewedTicketPage <= 1}
                      onClick={() => setReviewedTicketPage((page) => Math.max(1, page - 1))}
                      type="button"
                    >
                      <ChevronLeft size={15} /> Previous
                    </button>
                    <button
                      className={`${softButtonClass} !px-2.5 !py-1.5`}
                      disabled={currentReviewedTicketPage >= reviewedTicketPageCount}
                      onClick={() => setReviewedTicketPage((page) => Math.min(reviewedTicketPageCount, page + 1))}
                      type="button"
                    >
                      Next <ChevronRight size={15} />
                    </button>
                  </nav>
                )}
              </section>
            </section>
          )}

          <section aria-labelledby="reviews-section-title" className="space-y-4">
            <h2 className="m-0 flex items-center gap-2 font-[Manrope,sans-serif] text-xl font-bold text-slate-900" id="reviews-section-title"><GraduationCap size={20} className="text-violet-600" />Reviews &amp; feedback</h2>
            <div className="overflow-hidden border border-slate-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full table-fixed border-collapse text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="w-[18%] px-2 py-3 sm:px-4">Name</th>
                      <th className="w-[22%] px-2 py-3 sm:px-4">Email</th>
                      <th className="w-[22%] px-2 py-3 sm:px-4">Course name</th>
                      <th className="w-[28%] px-2 py-3 sm:px-4">Review</th>
                      <th className="w-[10%] px-2 py-3 sm:px-4">Rating</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleReviews.map((review) => (
                      <tr key={review.id}>
                        <td className="break-words px-2 py-3 font-medium text-slate-800 sm:px-4">{review.userName || 'Not provided'}</td>
                        <td className="break-all px-2 py-3 text-slate-600 sm:px-4">{review.userEmail?.includes('@') ? review.userEmail : ''}</td>
                        <td className="break-words px-2 py-3 text-slate-700 sm:px-4">{review.courseName || 'Course no longer available'}</td>
                        <td className="break-words px-2 py-3 text-slate-600 sm:px-4">{review.body || ''}</td>
                        <td className="whitespace-nowrap px-2 py-3 font-medium text-slate-800 sm:px-4">{review.rating ? `${review.rating}/5` : ''}</td>
                      </tr>
                    ))}
                    {!reviews.length && (
                      <tr><td className="px-4 py-6 text-center text-sm text-slate-500" colSpan="5">No reviews reported or submitted.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              {reviewPageCount > 1 && (
                <nav aria-label="Review pages" className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-3 py-3 sm:px-4">
                  <button
                    className={`${softButtonClass} !px-2.5 !py-1.5`}
                    disabled={currentReviewPage <= 1}
                    onClick={() => setReviewPage((page) => Math.max(1, page - 1))}
                    type="button"
                  >
                    <ChevronLeft size={15} /> Previous
                  </button>
                  <span className="order-first w-full text-center text-xs font-medium text-slate-500 sm:order-none sm:w-auto">
                    Showing {((currentReviewPage - 1) * SUPPORT_TABLE_PAGE_SIZE) + 1}–{Math.min(currentReviewPage * SUPPORT_TABLE_PAGE_SIZE, reviews.length)} of {reviews.length} reviews · Page {currentReviewPage} of {reviewPageCount}
                  </span>
                  <button
                    className={`${softButtonClass} !px-2.5 !py-1.5`}
                    disabled={currentReviewPage >= reviewPageCount}
                    onClick={() => setReviewPage((page) => Math.min(reviewPageCount, page + 1))}
                    type="button"
                  >
                    Next <ChevronRight size={15} />
                  </button>
                </nav>
              )}
            </div>
          </section>
        </div>
      )}

      {/* ----------------------------- Settings & admin access ----------------------------- */}
      {panel === 'settings' && (
        <div className="admin-settings-access grid items-stretch gap-4 xl:grid-cols-2">
          {role === 'owner' && (
            <Card description="General configuration and integration status" icon={Shield} title="Platform settings &amp; integrations">
              <div className="space-y-4">
                {editingSupportEmail ? (
                  <form className="space-y-4" onSubmit={saveSettings}>
                    <Field label="Support email" onChange={(supportEmail) => setSettings({ ...settings, supportEmail })} type="email" value={settings.supportEmail || ''} />
                    <button className={buttonClass} disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button>
                  </form>
                ) : (
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="m-0 text-xs font-medium text-slate-600">Support email</p>
                      <p className="m-0 mt-1 break-all text-sm font-semibold text-slate-900">{settings.supportEmail}</p>
                    </div>
                    <button
                      aria-label="Edit support email"
                      className={iconButtonClass}
                      disabled={busy}
                      onClick={() => setEditingSupportEmail(true)}
                      title="Edit support email"
                      type="button"
                    >
                      <Pencil size={15} />
                    </button>
                  </div>
                )}
                <div className="border-t border-slate-100 pt-4">
                  <strong className="text-sm text-slate-900">Integration readiness</strong>
                  <p className="m-0 mb-3 mt-1 text-xs text-slate-500">Credentials are environment-only and never displayed here.</p>
                  <div className="flex flex-wrap gap-2">{Object.entries(settings.integrations || {}).map(([name, enabled]) => <Badge key={name} tone={enabled ? 'green' : 'amber'}>{name}: {enabled ? 'configured' : 'not configured'}</Badge>)}</div>
                </div>
              </div>
            </Card>
          )}

          <Card description="Manage the email and password used to sign in" icon={Shield} title="Admin sign-in &amp; security">
            <div className="grid gap-4 sm:grid-cols-2">
              <section className="space-y-3 border-b border-slate-100 pb-4 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-4">
                <div>
                  <strong className="text-sm text-slate-900">Current email</strong>
                  <p className="m-0 mt-1 break-all text-sm text-slate-600">{accountEmail}</p>
                </div>
                <form className="space-y-3" onSubmit={emailOtpRequested ? verifyEmailOtp : requestEmailOtp}>
                  <Field label="New email" onChange={setNewAccountEmail} required type="email" value={newAccountEmail} />
                  {emailOtpRequested && (
                    <label className={labelClass}>
                      <span>Six-digit verification code <span className="text-rose-500">*</span></span>
                      <span className="flex items-center gap-1.5" role="group" aria-label="Six-digit verification code">
                        {emailOtpDigits.map((digit, index) => (
                          <input
                            key={index}
                            ref={(element) => { emailOtpInputRefs.current[index] = element; }}
                            aria-label={`Verification digit ${index + 1} of 6`}
                            autoComplete={index === 0 ? 'one-time-code' : 'off'}
                            className="admin-otp-digit h-10 w-9 rounded-md border border-slate-300 bg-white text-center text-base font-semibold text-slate-900 shadow-sm outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
                            inputMode="numeric"
                            maxLength="1"
                            onChange={(event) => updateEmailOtpDigit(index, event.target.value)}
                            onKeyDown={(event) => {
                              if (event.key === 'ArrowLeft' && index > 0) emailOtpInputRefs.current[index - 1]?.focus();
                              if (event.key === 'ArrowRight' && index < 5) emailOtpInputRefs.current[index + 1]?.focus();
                              if (event.key === 'Backspace' && !digit && index > 0) emailOtpInputRefs.current[index - 1]?.focus();
                            }}
                            onPaste={(event) => {
                              event.preventDefault();
                              updateEmailOtpDigit(index, event.clipboardData.getData('text'));
                            }}
                            pattern="[0-9]"
                            required
                            type="text"
                            value={digit}
                          />
                        ))}
                      </span>
                    </label>
                  )}
                  <button className={buttonClass} disabled={busy} type="submit">
                    {emailOtpRequested ? 'Verify code and change email' : 'Send verification code'}
                  </button>
                  {emailOtpRequested && <button className={linkClass} disabled={busy} onClick={requestEmailOtp} type="button">Send a new code</button>}
                </form>
              </section>
              <section className="space-y-3">
                <strong className="text-sm text-slate-900">Change password</strong>
                <p className="m-0 text-xs leading-5 text-slate-500">We’ll send a one-time password reset link to your current email. The link expires after 30 minutes.</p>
                <button className={softButtonClass} disabled={busy || !accountEmail} onClick={sendPasswordResetLink} type="button">Email password reset link</button>
              </section>
            </div>
          </Card>

          {role === 'owner' && (
            <Card className="xl:col-span-2" description="Create admins and control what they can access" icon={Users} title="Admin accounts &amp; roles">
              <div className="space-y-4">
                <div className="max-w-3xl">
                  <p className="m-0 mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">New {roleLabels[adminForm.role] || 'admin'} account</p>
                  <OperationsForm onSubmit={createAdmin}>
                    <label className={`${labelClass} ${adminForm.role === 'teacher' ? '' : 'sm:col-span-2'}`}>Role<select className={inputClass} onChange={(event) => setAdminForm({ ...adminForm, role: event.target.value, name: event.target.value === 'teacher' ? adminForm.name : '' })} value={adminForm.role}><option value="course_manager">Course manager</option><option value="support">Support</option><option value="finance">Finance</option><option value="teacher">Teacher</option></select></label>
                    {adminForm.role === 'teacher' && (
                      <Field label="Teacher name" maxLength="120" onChange={(name) => setAdminForm({ ...adminForm, name })} placeholder="Enter teacher's full name" required value={adminForm.name} />
                    )}
                    <Field label={`${roleLabels[adminForm.role] || 'Admin'} email`} onChange={(email) => setAdminForm({ ...adminForm, email })} required type="email" value={adminForm.email} />
                    <Field label={`Initial password for ${roleLabels[adminForm.role] || 'admin'} (12+ characters)`} minLength="12" onChange={(password) => setAdminForm({ ...adminForm, password })} required type="password" value={adminForm.password} />
                    <div className="self-end"><button className={buttonClass}><Plus size={15} />Add {roleLabels[adminForm.role] || 'admin'}</button></div>
                  </OperationsForm>
                </div>
                <DataTable headers={['Email', 'Role', 'Status', 'Actions']}>
                  {admins.map((admin) => (
                    <tr key={admin.id || admin.email}>
                      <Cell>{admin.email}</Cell>
                      <Cell>{roleLabels[admin.role] || admin.role}</Cell>
                      <Cell><Badge tone={statusTone(admin.status || 'active')}>{admin.status || 'active'}</Badge></Cell>
                      <Cell>{admin.source === 'managed' && <div className="flex items-center gap-2"><select aria-label={`Role for ${admin.email}`} className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs" onChange={(event) => changeAdminRole(admin, event.target.value)} value={admin.role}><option value="course_manager">Course manager</option><option value="support">Support</option><option value="finance">Finance</option><option value="teacher">Teacher</option></select><button className={admin.status === 'disabled' ? linkClass : dangerLinkClass} onClick={() => action(`/api/admin-auth/users/${admin.id}`, { status: admin.status === 'disabled' ? 'active' : 'disabled' }, 'Admin access updated.', loadAdmins)} type="button">{admin.status === 'disabled' ? 'Enable' : 'Disable'}</button><button aria-label={`Delete ${admin.email}`} className="inline-flex size-8 items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50" disabled={busy} onClick={() => deleteAdmin(admin)} title={`Delete ${admin.email}`} type="button"><Trash2 size={15} /></button></div>}</Cell>
                    </tr>
                  ))}
                </DataTable>
              </div>
            </Card>
          )}
        </div>
      )}
      {bannerImageCropRequest && (
        <ImageCropDialog
          file={bannerImageCropRequest.file}
          error={error}
          uploading={bannerImageUploading}
          purpose="banner"
          onCancel={() => {
            setBannerImageCropRequest(null);
            setError('');
          }}
          onApply={uploadBannerImage}
        />
      )}
        </>
      )}
    </div>
  );
}