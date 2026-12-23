import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, BadgeCheck, Briefcase, Building2, Check, ChevronDown, CircleCheck, CircleX,
  Code2, GraduationCap, Handshake, MessageCircle, Monitor, PhoneCall, Presentation, Rocket, ShoppingCart, Star,
  TrendingUp, TriangleAlert, UserRound, Users, Video, Wallet, X,
} from 'lucide-react';
import Navbar from '../components/Navbar.jsx';
import Footer from '../components/Footer.jsx';
import JoinApplication from '../components/JoinApplication.jsx';
import { formatCourseTitle } from '../../../utils/courseTitle.js';
import CourseTitle from '../components/CourseTitle.jsx';
import { addToCart, getCart, subscribeToCart } from '../../../services/cart.js';
import { getJson } from '../../../services/api.js';

const careerTrackComparisons = [
  {
    id: 'traditional',
    label: 'TRADITIONAL CIVIL SITE PATH',
    title: 'Traditional Low-Scale Site Track',
    icon: TriangleAlert,
    itemIcon: CircleX,
    footerLabel: 'Career Trajectory:',
    footerText: 'Low Starting Scale · Flat Growth',
    items: [
      { lead: 'Stagnant Compensation:', text: ' Limited pay scales despite exhausting outdoor shifts in extreme weather.' },
      { lead: '2D AutoCAD is saturated:', text: ' Thousands of diploma and degree graduates compete for generic, low-growth drafting roles.' },
      { lead: 'Zero Global Mobility:', text: ' Minimal exposure to high-paying international Middle East / GCC, UK, and Australian consulting workflows.' },
      { lead: 'Slow Growth Trajectory:', text: ' Years spent struggling with low-scale increments without parametric digital coordination skills.' },
    ],
  },
  {
    id: 'digital',
    label: 'HIGH-GROWTH DIGITAL TRACK',
    title: 'High-Growth Digital & BIM Track',
    icon: BadgeCheck,
    itemIcon: CircleCheck,
    footerLabel: 'Career Progression:',
    footerText: 'High-Growth Package Scale · 3x Acceleration',
    items: [
      { lead: 'Modern Consulting Work Environment:', text: ' High-impact parametric 3D modeling, clash resolution, and 4D simulation.' },
      { lead: 'Surging Industry Demand:', text: ' Government mandates (Metros, Airports, NHAI Smart Cities) demand certified BIM engineers.' },
      { lead: 'High-Growth Global & Overseas Opportunities:', text: ' Fast-track recruitment across UAE, Qatar, Saudi Arabia, and Tier-1 GCC design hubs.' },
      { lead: 'Accelerated Career Leap:', text: ' Hand recruiters multi-disciplinary Navisworks clash reports and parametric family libraries.' },
    ],
  },
];

const learningPathPhases = [
  {
    number: '01',
    title: 'Phase 1: BIM Foundations & Project Setup',
    duration: 'Focus: BIM workflows, project setup, and model standards',
    modules: [
      'BIM concepts, common workflows, and project team roles',
      'Setting up a BIM project with levels, grids, and coordinates',
      'Model information, element properties, and levels of development',
      'Organizing project views, templates, and model standards',
    ],
    assignment: 'Set up a BIM project with coordinated levels, grids, views, and consistent project standards.',
  },
  {
    number: '02',
    title: 'Phase 2: BIM Modeling & Documentation',
    duration: 'Focus: Model authoring, families, and project documentation',
    modules: [
      'Creating and editing architectural, structural, and MEP model elements',
      'Using parametric families and element properties',
      'Producing views, sheets, annotations, and schedules from a model',
      'Organizing model information for clear project documentation',
    ],
    assignment: 'Develop a building model and prepare coordinated views, sheets, and schedules.',
  },
  {
    number: '03',
    title: 'Phase 3: BIM Coordination & Automation',
    duration: 'Focus: Model review, coordination, quality checks, and automation',
    modules: [
      'Combining discipline models for coordinated review',
      'Finding, grouping, and documenting model clashes',
      'Reviewing model quality and resolving coordination issues',
      'Exploring Dynamo workflows to automate repetitive BIM tasks',
    ],
    assignment: 'Review a coordinated model, document key issues, and create a simple workflow automation.',
  },
  {
    number: '04',
    title: 'Phase 4: Practical BIM Project & Portfolio',
    duration: 'Focus: Applied project work, presentation, and professional practice',
    modules: [
      'Applying modeling and documentation skills to a practical project',
      'Coordinating model information and presenting review outcomes',
      'Preparing clear project deliverables and a BIM portfolio',
      'Communicating project workflows and modeling decisions',
    ],
    assignment: 'Present a practical BIM project with its model, documentation, and coordination outcomes.',
  },
];

const eligibleProfiles = [
  {
    icon: GraduationCap,
    title: 'Diploma in Any Branch',
    description: 'Diploma students and pass-outs from any discipline can build practical digital design and project coordination skills for new career opportunities.',
  },
  {
    icon: UserRound,
    title: 'B.Tech / B.E. in Any Branch',
    description: 'Students and graduates from any engineering branch can develop in-demand BIM and digital project skills to broaden their career options in India and abroad.',
  },
  {
    icon: Building2,
    title: 'Any Working Professional in Engineering & Infrastructure ',
    description: 'Professionals across engineering and infrastructure can strengthen their digital project skills or explore a transition into BIM and multidisciplinary consulting roles.',
  },
];

const flexibleLearningTracks = [
  {
    icon: Monitor,
    label: 'CLASSROOM HUB',
    title: 'Bhubaneswar Offline Workstation Lab',
    tone: 'bg-[#d6e5ff] text-[#12385f]',
    iconTone: 'text-[#a46100]',
    details: [
      'Instructor-led classroom sessions on alternate days',
      'Hands-on assignments on the days between classes',
      'Face-to-face doubt clearing and personalized mentor feedback',
      'Practical BIM training on high-speed dual-monitor workstations',
    ],
  },
  {
    icon: Video,
    label: 'FLEXIBLE ONLINE',
    title: 'Live Interactive Online Classes',
    tone: 'bg-[#67efb7] text-[#07513d]',
    iconTone: 'text-[#006247]',
    details: [
      'Interactive online sessions and model reviews',
      'Explore practical BIM workflows step by step',
      'Mentor guidance and feedback on practical work',
      'Join from anywhere in India or around the world',
    ],
  },
];

const careerSupportSteps = [
  { icon: UserRound, label: 'Personalized 1-on-1 Guidance' },
  { icon: Presentation, label: 'Industry Insights through Guest Lectures' },
  { icon: Users, label: 'Mock Interviews for Real-World Preparation' },
  { icon: Briefcase, label: 'Strategic Job Search & LinkedIn Optimization' },
  { icon: Handshake, label: 'End-to-End Support Until Job Placement' },
];

const careerSupportDash = (direction) => ({
  backgroundImage: `linear-gradient(to ${direction}, rgba(96, 53, 31, 0.45) 60%, transparent 0)`,
  backgroundSize: direction === 'right' ? '14px 2px' : '2px 14px',
  backgroundRepeat: direction === 'right' ? 'repeat-x' : 'repeat-y',
});

function CareerSupportNode({ icon: Icon, label, className = '', labelClassName = '' }) {
  return (
    <div className={className}>
      <span
        className="relative z-10 grid size-[72px] shrink-0 place-items-center rounded-full border border-[#7A1F2B] text-white outline-none shadow-[0_10px_24px_rgba(122,31,43,0.22)]"
        style={{ background: 'linear-gradient(145deg, #7A1F2B 0%, #641a25 100%)' }}
      >
        <Icon size={28} strokeWidth={1.8} aria-hidden="true" />
      </span>
      <span className={`block max-w-[210px] font-[Manrope] text-[15px] font-semibold leading-[1.45] text-[#60351f] ${labelClassName || 'px-3'}`}>{label}</span>
    </div>
  );
}

const careerGraphTabs = [
  { id: 'salary', label: 'Salary Growth', icon: Wallet },
  { id: 'elevation', label: 'Career Elevation', icon: TrendingUp },
];

const salaryGrowthStages = [
  { name: 'Jr. Archi./ Engg.', years: '0 -2 yrs', withBim: 2.1, withoutBim: 2.1, withLabel: '₹3-5 LPA', withoutLabel: '' },
  { name: 'BIM Archi./Engg.', years: '2 - 4 yrs', withBim: 7.3, withoutBim: 3.9, withLabel: '₹5-8 LPA', withoutLabel: '₹4-6 LPA' },
  { name: 'BIM Coordinator', years: '4 - 6 yrs', withBim: 10.8, withoutBim: 6.1, withLabel: '₹8-12 LPA', withoutLabel: '₹5-7 LPA' },
  { name: 'BIM Lead', years: '6 -8 yrs', withBim: 17.3, withoutBim: 8.6, withLabel: '₹12-18 LPA', withoutLabel: '₹6-9 LPA' },
  { name: 'BIM Manager', years: '8+ yrs', withBim: 23.2, withoutBim: 10, withLabel: '₹18-25 LPA+', withoutLabel: '₹7-10 LPA' },
];

const careerElevationYears = ['0 -2 yrs', '2 - 4 yrs', '4 - 6 yrs', '6 -8 yrs', '8+ yrs'];

const careerElevationTracks = [
  {
    id: 'architecture', name: ['Architecture'], color: '#A90B2E', rgb: '169,11,46',
    stages: [['Architect/', 'Jr. Architect'], ['BIM Architect'], ['BIM Coordinator'], ['BIM Lead'], ['BIM Manager']],
  },
  {
    id: 'civil', name: ['Civil', 'Engineering'], color: '#C46B43', rgb: '196,107,67',
    stages: [['Civil Eng. /', 'Jr. BIM Eng.'], ['BIM Engineer'], ['BIM Specialist'], ['BIM Lead'], ['BIM Manager']],
  },
  {
    id: 'mep', name: ['MEP', 'Engineering'], color: '#74513A', rgb: '116,81,58',
    stages: [['MEP Eng. / Jr.', 'BIM MEP Eng.'], ['MEP BIM Engineer'], ['BIM Coordinator'], ['MEP BIM Lead'], ['BIM Manager']],
  },
];

const CG_W = 600;
const CG_H = 352;
const CG_GRID = 'rgba(96,53,31,0.16)';
const CG_FONT = 'Manrope, system-ui, sans-serif';

// Salary Growth geometry
const sgLeft = 84;
const sgStep = 117;
const sgBottom = 300;
const sgPerLpa = 10.4;
const sgX = (i) => sgLeft + i * sgStep;
const sgY = (v) => sgBottom - v * sgPerLpa;
const sgPath = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
const sgArea = (pts) => `${sgPath(pts)} L${pts[pts.length - 1][0]} ${sgBottom} L${pts[0][0]} ${sgBottom} Z`;

// Career Elevation geometry
const ceLeft = 100;
const ceRight = 560;
const ceTop = 48;
const ceRowH = 84;
const ceBase = [132, 216, 300];
const ceCurve = (t) => (Math.exp(2.2 * t) - 1) / (Math.exp(2.2) - 1);
const ceX = (t) => ceLeft + (ceRight - ceLeft) * t;
const ceTAt = (x) => Math.min(1, Math.max(0, (x - ceLeft) / (ceRight - ceLeft)));
const ceY = (row, t) => ceBase[row] - 3 - (ceRowH - 8) * ceCurve(t);
const ceCurvePoints = (row) => Array.from({ length: 49 }, (_, k) => [ceX(k / 48), ceY(row, k / 48)]);

function cePlaceStage(row, index, lines) {
  const lineH = 12;
  const textW = Math.max(...lines.map((line) => line.length)) * 5.8;
  const badgeW = 16;
  const badgeH = 11;
  if (index <= 1) {
    const x = ceX(index / 4) + 3;
    const lastBase = ceY(row, ceTAt(x + textW)) - 6;
    const firstBase = lastBase - lineH * (lines.length - 1);
    return { x, badgeY: firstBase - 9 - 3 - badgeH, bases: lines.map((_, k) => firstBase + k * lineH), badgeW, badgeH };
  }
  const x = (index === 4 ? ceX(1) - 44 : ceX(index / 4)) + 3;
  const curveTop = Math.min(ceY(row, ceTAt(x)), ceY(row, ceTAt(x + badgeW)));
  return { x, badgeY: curveTop - 4 - badgeH, bases: [ceY(row, ceTAt(x)) + 12], badgeW, badgeH };
}

function SalaryGrowthChart({ play, instant }) {
  const duration = instant ? 0 : 1.7;
  const withPts = salaryGrowthStages.map((s, i) => [sgX(i), sgY(s.withBim)]);
  const withoutPts = salaryGrowthStages.map((s, i) => [sgX(i), sgY(s.withoutBim)]);
  const labelFade = (i) => ({
    initial: { opacity: instant ? 1 : 0 },
    animate: { opacity: play ? 1 : 0 },
    transition: { duration: instant ? 0 : 0.4, delay: instant ? 0 : 0.2 + (i / 4) * duration * 0.8 },
  });

  return (
    <svg viewBox={`0 0 ${CG_W} ${CG_H}`} className="block h-auto w-full" role="img" aria-label="Salary growth with BIM compared with without BIM, from 3-5 LPA at 0-2 years to 18-25 LPA plus at 8 plus years, against 7-10 LPA without BIM.">
      <defs>
        <linearGradient id="cg-with-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#A90B2E" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#A90B2E" stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id="cg-without-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C9A88D" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#C9A88D" stopOpacity="0" />
        </linearGradient>
        <clipPath id="cg-salary-clip">
          <motion.rect x="60" y="0" height={CG_H} initial={{ width: instant ? 540 : 0 }} animate={{ width: play ? 540 : 0 }} transition={{ duration, ease: [0.4, 0, 0.2, 1] }} />
        </clipPath>
      </defs>

      {[0, 5, 10, 15, 20, 25].map((v) => (
        <g key={v}>
          <line x1={sgLeft} x2={sgLeft + 4 * sgStep + 28} y1={sgY(v)} y2={sgY(v)} stroke={CG_GRID} strokeDasharray="3 4" />
          <text x="56" y={sgY(v) + 4} textAnchor="end" fill="#74513A" fontSize="11" fontWeight="700" fontFamily={CG_FONT}>{v} LPA</text>
        </g>
      ))}
      <line x1={sgLeft} x2={sgLeft} y1={sgY(25)} y2={sgBottom} stroke={CG_GRID} strokeDasharray="3 4" />
      <line x1={sgLeft + 4 * sgStep + 28} x2={sgLeft + 4 * sgStep + 28} y1={sgY(25)} y2={sgBottom} stroke={CG_GRID} strokeDasharray="3 4" />

      {salaryGrowthStages.map((s, i) => (
        <g key={s.name} fontFamily={CG_FONT} textAnchor="middle">
          <text x={sgX(i)} y="326" fill="#60351f" fontSize="12" fontWeight="700">{s.name}</text>
          <text x={sgX(i)} y="344" fill="#806651" fontSize="11" fontWeight="600">{s.years}</text>
        </g>
      ))}

      <g clipPath="url(#cg-salary-clip)">
        <path d={sgArea(withPts)} fill="url(#cg-with-area)" />
        <path d={sgArea(withoutPts)} fill="url(#cg-without-area)" />
        <path d={sgPath(withPts)} fill="none" stroke="#A90B2E" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" />
        <path d={sgPath(withoutPts)} fill="none" stroke="#C9A88D" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
        {withoutPts.slice(1).map(([x, y], i) => (
          <circle key={`wo-${i}`} cx={x} cy={y} r="7" fill="#C9A88D" stroke="#fffaf5" strokeWidth="2" />
        ))}
        {withPts.map(([x, y], i) => (
          <g key={`w-${i}`}>
            <circle cx={x} cy={y} r="13.5" fill="rgba(169,11,46,0.16)" />
            <circle cx={x} cy={y} r="7" fill="#A90B2E" stroke="#fffaf5" strokeWidth="2" />
          </g>
        ))}
      </g>

      <g fontFamily={CG_FONT} fontSize="11.5" fontWeight="800" textAnchor="middle">
        {salaryGrowthStages.map((s, i) => (
          <motion.text key={`wl-${i}`} x={i === 0 ? sgX(0) + 34 : sgX(i)} y={i === 0 ? sgY(s.withBim) - 32 : sgY(s.withBim) - 25} fill="#A90B2E" {...labelFade(i)}>{s.withLabel}</motion.text>
        ))}
        {salaryGrowthStages.map((s, i) => (s.withoutLabel ? (
          <motion.text key={`wol-${i}`} x={sgX(i)} y={sgY(s.withoutBim) + 28} fill="#74513A" fontWeight="700" {...labelFade(i)}>{s.withoutLabel}</motion.text>
        ) : null))}
      </g>
    </svg>
  );
}

function CareerElevationChart({ play, instant }) {
  const duration = instant ? 0 : 1.5;
  const rowGap = instant ? 0 : 0.28;
  return (
    <svg viewBox={`0 0 ${CG_W} ${CG_H}`} className="block h-auto w-full" role="img" aria-label="Career path for Architecture, Civil Engineering and MEP Engineering professionals, moving from junior roles at 0-2 years to BIM Manager at 8 plus years.">
      <defs>
        {careerElevationTracks.map((track, row) => (
          <g key={track.id}>
            <linearGradient id={`cg-area-${track.id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={track.color} stopOpacity="0.5" />
              <stop offset="100%" stopColor={track.color} stopOpacity="0.02" />
            </linearGradient>
            <clipPath id={`cg-clip-${track.id}`}>
              <motion.rect x={ceLeft - 4} y="0" height={CG_H} initial={{ width: instant ? 480 : 0 }} animate={{ width: play ? 480 : 0 }} transition={{ duration, delay: row * rowGap, ease: [0.4, 0, 0.2, 1] }} />
            </clipPath>
          </g>
        ))}
      </defs>

      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <line x1={ceX(i / 4)} x2={ceX(i / 4)} y1={ceTop} y2={ceBase[2]} stroke={CG_GRID} strokeDasharray="3 4" />
          <text x={ceX(i / 4)} y="326" textAnchor="middle" fill="#806651" fontSize="11.5" fontWeight="700" fontFamily={CG_FONT}>{careerElevationYears[i]}</text>
        </g>
      ))}
      {ceBase.map((y) => (
        <line key={y} x1={ceLeft} x2={ceRight} y1={y} y2={y} stroke={CG_GRID} strokeDasharray="3 4" />
      ))}

      {careerElevationTracks.map((track, row) => {
        const pts = ceCurvePoints(row);
        const line = sgPath(pts);
        const mid = ceBase[row] - ceRowH / 2;
        return (
          <g key={track.id}>
            <text fill="#60351f" fontSize="12" fontWeight="800" fontFamily={CG_FONT}>
              {track.name.map((part, k) => (
                <tspan key={part} x="0" y={track.name.length === 1 ? mid + 4 : mid - 2 + k * 14}>{part}</tspan>
              ))}
            </text>
            <g clipPath={`url(#cg-clip-${track.id})`}>
              <path d={`${line} L${ceRight} ${ceBase[row]} L${ceLeft} ${ceBase[row]} Z`} fill={`url(#cg-area-${track.id})`} />
              <path d={line} fill="none" stroke={track.color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </g>
            {track.stages.map((lines, i) => {
              const place = cePlaceStage(row, i, lines);
              const delay = instant ? 0 : row * rowGap + 0.3 + (i / 4) * duration * 0.8;
              return (
                <motion.g key={lines.join(' ')} initial={{ opacity: instant ? 1 : 0 }} animate={{ opacity: play ? 1 : 0 }} transition={{ duration: instant ? 0 : 0.4, delay }}>
                  <rect x={place.x} y={place.badgeY} width={place.badgeW} height={place.badgeH} rx="3" fill={`rgba(${track.rgb},0.18)`} stroke={`rgba(${track.rgb},0.85)`} strokeWidth="0.8" />
                  <text x={place.x + place.badgeW / 2} y={place.badgeY + 7.9} textAnchor="middle" fill={track.color} fontSize="7.5" fontWeight="800" fontFamily={CG_FONT}>{`0${i + 1}`}</text>
                  <text fill="#60351f" fontSize="10.5" fontWeight="700" fontFamily={CG_FONT}>
                    {lines.map((part, k) => (
                      <tspan key={part} x={place.x} y={place.bases[k]}>{part}</tspan>
                    ))}
                  </text>
                </motion.g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

function CareerGraphCard() {
  const [tab, setTab] = useState('salary');
  const panelRef = useRef(null);
  const inView = useInView(panelRef, { once: true, amount: 0.35 });
  const reduceMotion = useReducedMotion();
  const play = inView || reduceMotion;
  const isSalary = tab === 'salary';
  const HeaderIcon = isSalary ? Wallet : TrendingUp;

  const onTabKeyDown = (event) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const next = tab === 'salary' ? 'elevation' : 'salary';
    setTab(next);
    document.getElementById(`career-graph-tab-${next}`)?.focus();
  };

  return (
    <div className="mx-auto w-full min-w-0 max-w-[720px]" ref={panelRef}>
      <div className="mb-5 flex justify-center">
        <div role="tablist" aria-label="Career graph view" className="inline-flex items-center gap-1 rounded-2xl border border-[#ead8c7] bg-[#fffaf5] p-1.5 shadow-[0_1px_2px_rgba(96,53,31,0.06)]" onKeyDown={onTabKeyDown}>
          {careerGraphTabs.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                id={`career-graph-tab-${id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls="career-graph-panel"
                tabIndex={active ? 0 : -1}
                className={`inline-flex min-h-11 items-center gap-2.5 rounded-xl px-[18px] font-[Manrope] text-[14px] font-semibold transition-colors max-[480px]:px-3 max-[480px]:text-[13px] ${active ? 'bg-[#A90B2E] !text-white shadow-[0_6px_16px_rgba(169,11,46,0.22)]' : 'bg-transparent !text-[#60351f] hover:bg-[#f4e8dd]'}`}
                onClick={() => setTab(id)}
              >
                <Icon size={18} strokeWidth={2} className={active ? '!text-white' : '!text-[#A90B2E]'} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        id="career-graph-panel"
        role="tabpanel"
        aria-labelledby={`career-graph-tab-${tab}`}
        className="rounded-[28px] border border-[#ead8c7] bg-[#fff7ef] p-6 !text-[#60351f] shadow-[0_24px_60px_rgba(96,53,31,0.12)] max-[480px]:rounded-[22px] max-[480px]:p-4"
      >
        <div className="flex min-h-[64px] flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="flex min-w-0 flex-1 basis-[260px] items-start gap-3.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-[#a90b2e]/25 text-[#a90b2e]" style={{ background: 'linear-gradient(145deg, rgba(169,11,46,0.12) 0%, rgba(169,11,46,0.03) 100%)' }}>
              <HeaderIcon size={18} strokeWidth={2} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="m-0 font-[Manrope] text-[18px] font-bold leading-[1.3] !text-[#60351f]">{isSalary ? 'BIM Salary Growth' : 'Your BIM Career Path'}</h3>
              <p className="m-0 mt-1 max-w-[340px] font-[Manrope] text-[11.5px] font-medium leading-[1.5] !text-[#806651]">
                {isSalary ? 'Note: Figures are representative estimates based on market research. Figures may vary.' : 'A unified path for Architecture, Civil and MEP professionals'}
              </p>
            </div>
          </div>
          {isSalary && (
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0 font-[Manrope] text-[11.5px] font-bold !text-[#60351f]">
              <li className="flex items-center gap-2.5"><span className="size-3.5 rounded-full bg-[#A90B2E]" aria-hidden="true" />With BIM</li>
              <li className="flex items-center gap-2.5"><span className="size-3.5 rounded-full bg-[#C9A88D]" aria-hidden="true" />Without BIM</li>
            </ul>
          )}
        </div>

        <div className="mt-3 overflow-x-auto">
          <motion.div
            key={tab}
            className="min-w-[520px]"
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.25 }}
          >
            {isSalary ? <SalaryGrowthChart play={play} instant={!!reduceMotion} /> : <CareerElevationChart play={play} instant={!!reduceMotion} />}
          </motion.div>
        </div>
      </div>
    </div>
  );
}

const courseGuidanceSlides = [
  { src: '/images/course-guidance-1.png', alt: 'Learning advisor guiding a student through course options' },
  { src: '/images/course-guidance-2.png', alt: 'Online course consultation with a learning advisor' },
  { src: '/images/course-guidance-3.png', alt: 'Advisor presenting BIM course choices during a video call' },
];

const industryPartners = [
  { alt: 'Tata', logo: '/images/industry-partners/tata.png' },
  { alt: 'Larsen & Toubro', logo: '/images/industry-partners/larsen-toubro.png' },
  { alt: 'Mini Signs & Displays', logo: '/images/industry-partners/mini-signs.png' },
  { alt: 'Aramco', logo: '/images/industry-partners/aramco.png' },
  { alt: 'GMR', logo: '/images/industry-partners/gmr.png' },
  { alt: 'Estithmar', logo: '/images/industry-partners/estithmar.png' },
  { alt: 'MapmyIndia', logo: '/images/industry-partners/mapmyindia.png' },
  { alt: 'ACC', logo: '/images/industry-partners/ACC.png' },
  { alt: 'OroWare', logo: '/images/industry-partners/oroware.png' },
  { alt: 'Twigs', logo: '/images/industry-partners/twigs.png' },
  { alt: 'Gensler', logo: '/images/industry-partners/gensler.png' },
  { alt: 'JLS', logo: '/images/industry-partners/jls.png' },
  { alt: 'Hexagon', logo: '/images/industry-partners/hexagon.png' },
  { alt: 'M&P', logo: '/images/industry-partners/mp.png' },
  { alt: 'CBD', logo: '/images/industry-partners/cbd.png' },
  { alt: 'Yelp', logo: '/images/industry-partners/yelp.png' },
  { alt: 'Genesis', logo: '/images/industry-partners/genesis.png' },
  { alt: 'AlcoTec', logo: '/images/industry-partners/alcotec.png' },
  { alt: 'BIMlite', logo: '/images/industry-partners/bimlite.png' },
];

const homeTailwindStyles = `
  [&]:[--font-size-caption:0.75rem] [&]:[--font-size-small:0.875rem] [&]:[--font-size-body:1rem] [&]:[--font-size-lead:1.125rem] [&]:[--font-size-title:1.375rem]
  [&]:[--font-size-heading:2rem] [&]:[--font-size-display:clamp(3rem,_6vw,_4.75rem)] [&]:[--line-height-body:1.65] [&]:[--line-height-heading:1.2] [&]:[font-size:var(--font-size-body)]
  [&]:[line-height:var(--line-height-body)] [&]:[min-height:100vh] [&]:[overflow:clip] [&]:[color:#f9f8ff] [&]:[background:#10101b]
  [&]:[font-family:'DM_Sans',_sans-serif] [&_a]:[color:inherit] [&_a]:[text-decoration:none] [&_button]:[font:inherit]
  [&_.hero-primary:hover]:[background:#870824] [&_.hero-primary:hover]:[border-color:#870824] [&_.hero-primary:hover]:[transform:translateY(-2px)] [&_.hero-primary:hover]:[box-shadow:0_8px_24px_#a90b2e33] [&_.hero-secondary:hover]:![color:#870824] [&_.hero-secondary:hover]:[transform:translateY(-2px)] [&_.hero-secondary:hover_>_span]:[background:#a90b2e12] [&_.hero-secondary:hover_>_span]:[border-color:#a90b2e] [&_.closing-cta_>_button:hover]:[background:white] [&_.closing-cta_>_button:hover]:[border-color:white] [&_.landing-hero]:[position:relative]
  [&_.landing-hero]:[box-sizing:border-box] [&_.landing-hero]:[height:auto] [&_.landing-hero]:[min-height:100svh] [&_.landing-hero]:[display:grid] [&_.landing-hero]:[grid-template-columns:minmax(0,_1fr)_minmax(0,_1fr)] [&_.landing-hero]:[align-items:center]
  [&_.landing-hero]:[padding:clamp(120px,_16vh,_148px)_clamp(25px,_6.8vw,_96px)_76px_clamp(25px,_6.8vw,_96px)] [&_.landing-hero]:[overflow:hidden] [&_.landing-hero]:[background:#fff7ef]
  [&_.hero-media]:[position:absolute] [&_.hero-media]:[z-index:0] [&_.hero-media]:[inset:0_0_0_auto] [&_.hero-media]:[width:55%] [&_.hero-media]:[height:100%] [&_.hero-media]:[overflow:hidden]
  [&_.hero-media::before]:[position:absolute] [&_.hero-media::before]:[z-index:1] [&_.hero-media::before]:[inset:0_auto_0_0] [&_.hero-media::before]:[width:24%] [&_.hero-media::before]:[content:''] [&_.hero-media::before]:[pointer-events:none]
  [&_.hero-media::before]:[background:none]
  [&_.hero-media]:[-webkit-mask-image:linear-gradient(90deg,_transparent_6%,_#00000014_24%,_#00000040_30%,_#00000080_36%,_#000000bf_43%,_#000000e6_49%,_#000_55%)] [&_.hero-media]:[mask-image:linear-gradient(110deg,_transparent_18%,_#00000014_24%,_#00000040_30%,_#00000080_36%,_#000000bf_43%,_#000000e6_49%,_#000_55%)] [&_.hero-video]:[display:block] [&_.hero-video]:[width:100%] [&_.hero-video]:[height:100%] [&_.hero-video]:[object-fit:cover] [&_.hero-video]:[object-position:center]
  [&_.hero-content]:[position:relative] [&_.hero-content]:[z-index:2] [&_.hero-content]:[grid-column:1] [&_.hero-content]:[width:100%] [&_.hero-content]:[max-width:650px] [&_.hero-content]:[min-width:0]
  [&_.hero-announcement]:[display:inline-flex] [&_.hero-announcement]:[align-items:center]
  [&_.hero-announcement]:[gap:8px] [&_.hero-announcement]:[padding:8px_10px] [&_.hero-announcement]:[border:1px_solid_#ffffff17] [&_.hero-announcement]:[border-radius:30px] [&_.hero-announcement]:[background:#ffffff07]
  [&_.hero-announcement]:[color:#ccc2ef] [&_.hero-announcement]:[font-size:0.6875rem] [&_.hero-announcement]:[font-weight:700] [&_.hero-announcement]:[letter-spacing:.9px] [&_.hero-announcement_>_svg]:[margin-left:2px]
  [&_.hero-announcement_>_svg]:[color:#60d9c9] [&_.announcement-pulse]:[width:6px] [&_.announcement-pulse]:[height:6px] [&_.announcement-pulse]:[border-radius:50%] [&_.announcement-pulse]:[background:#61ddc8]
  [&_.announcement-pulse]:[box-shadow:0_0_11px_#61ddc899] [&_.story-image-tag_>_span]:[width:6px] [&_.story-image-tag_>_span]:[height:6px] [&_.story-image-tag_>_span]:[border-radius:50%] [&_.story-image-tag_>_span]:[background:#61ddc8]
  [&_.story-image-tag_>_span]:[box-shadow:0_0_11px_#61ddc899] [&_.hero-content_h1]:[margin:18px_0_12px] [&_.hero-content_h1]:[color:#60351f] [&_.hero-content_h1]:[font:700_clamp(2rem,_4.1vw,_3.75rem)/1.04_Manrope,_sans-serif] [&_.hero-content_h1]:[letter-spacing:-.045em]
  [&_.hero-content_h1_span]:[color:#a90b2e] [&_.hero-heading-break]:[display:none] [&_.hero-description]:[max-width:560px] [&_.hero-description]:[margin:0] [&_.hero-description]:[color:#68442e]
  [&_.hero-description]:[font-size:var(--font-size-lead)] [&_.hero-description]:[line-height:1.7] [&_.hero-actions]:[display:flex] [&_.hero-actions]:[align-items:center] [&_.hero-actions]:[flex-wrap:wrap]
  [&_.hero-actions]:[gap:14px] [&_.hero-actions]:[margin-top:24px] [&_.hero-primary]:[min-height:46px] [&_.hero-primary]:[display:inline-flex] [&_.hero-primary]:[align-items:center]
  [&_.hero-primary]:[gap:14px] [&_.hero-primary]:[padding:0_20px] [&_.hero-primary]:[border:1px_solid_#a90b2e] [&_.hero-primary]:[border-radius:8px] [&_.hero-primary]:[background:#a90b2e]
  [&_.hero-primary]:![color:white] [&_.hero-primary]:[font-size:var(--font-size-small)] [&_.hero-primary]:[font-weight:700] [&_.hero-primary]:[transition:transform_.18s,_background_.18s,_border-color_.18s,_box-shadow_.18s] [&_.hero-secondary]:[display:inline-flex]
  [&_.hero-secondary]:[align-items:center] [&_.hero-secondary]:[gap:8px] [&_.hero-secondary]:![color:#a90b2e] [&_.hero-secondary]:[font-size:16px] [&_.hero-secondary]:[font-weight:700] [&_.hero-secondary]:[transition:color_.18s,_transform_.18s] [&_.hero-secondary]:[padding:10px_18px]
  [&_.hero-secondary]:[border:1px_solid_#a90b2e] [&_.hero-secondary]:[border-radius:8px] [&_.hero-secondary_>_span]:[width:28px]
  [&_.hero-secondary_>_span]:[height:28px] [&_.hero-secondary_>_span]:[display:grid] [&_.hero-secondary_>_span]:[place-items:center] [&_.hero-secondary_>_span]:[border:1px_solid_#a90b2e] [&_.hero-secondary_>_span]:[border-radius:50%]
  [&_.hero-secondary_>_span]:[color:#a90b2e] [&_.hero-secondary_>_span]:[transition:background_.18s,_border-color_.18s] [&_.hero-scroll]:[position:absolute] [&_.hero-scroll]:[z-index:2] [&_.hero-scroll]:[bottom:24px] [&_.hero-scroll]:[left:clamp(25px,_6.8vw,_96px)]
  [&_.hero-scroll]:[display:flex] [&_.hero-scroll]:[align-items:center] [&_.hero-scroll]:[gap:8px] [&_.hero-scroll]:![color:#68442e] [&_.hero-scroll]:[font-size:var(--font-size-caption)]
  [&_.hero-scroll]:[letter-spacing:1px] [&_.hero-scroll_>_span]:[width:15px] [&_.hero-scroll_>_span]:[height:1px] [&_.hero-scroll_>_span]:[background:#a90b2e] [&_.hero-scroll_svg]:[color:#a90b2e]
  [&_.hero-index]:[position:absolute] [&_.hero-index]:[z-index:2] [&_.hero-index]:[right:clamp(25px,_6.8vw,_96px)] [&_.hero-index]:[bottom:25px] [&_.hero-index]:[color:#c1bdcc]
  [&_.hero-index]:[font-size:var(--font-size-caption)] [&_.hero-index]:[letter-spacing:1px] [&_.trust-strip]:[box-sizing:border-box] [&_.trust-strip]:[height:90px] [&_.trust-strip]:[padding:10px_clamp(25px,_9.2vw,_145px)_11px] [&_.trust-strip]:[border-top:1px_solid_#e8e7ed] [&_.trust-strip]:[border-bottom:1px_solid_#e8e7ed]
  [&_.trust-strip]:[background:#fff] [&_.trust-strip_>_p]:[margin:0_0_6px] [&_.trust-strip_>_p]:[color:#777482] [&_.trust-strip_>_p]:[text-align:center] [&_.trust-strip_>_p]:[font-size:0.6875rem]
  [&_.trust-strip_>_p]:[font-weight:700] [&_.trust-strip_>_p]:[letter-spacing:1.5px] [&_.trust-stats]:[display:flex] [&_.trust-stats]:[align-items:center] [&_.trust-stats]:[justify-content:space-between]
  [&_.trust-stats]:[gap:15px] [&_.trust-stats_>_div:not(.trust-partner)]:[display:grid] [&_.trust-stats_>_div:not(.trust-partner)]:[gap:3px] [&_.trust-stats_>_div_>_strong]:[color:#24232d] [&_.trust-stats_>_div_>_strong]:[font:700_19px_Manrope,_sans-serif]
  [&_.trust-stats_>_div_>_strong_span]:[color:#62d9c8] [&_.trust-stats_>_div_>_span]:[color:#777482] [&_.trust-stats_>_div_>_span]:[font-size:var(--font-size-caption)] [&_.trust-stats_>_i]:[height:26px] [&_.trust-stats_>_i]:[border-left:1px_solid_#e4e2e9]
  [&_.trust-partner]:[display:grid] [&_.trust-partner]:[gap:5px] [&_.trust-partner]:[color:#777482] [&_.trust-partner]:[font-size:0.6875rem] [&_.trust-partner]:[letter-spacing:1px]
  [&_.trust-partner_strong]:[display:flex] [&_.trust-partner_strong]:[align-items:center] [&_.trust-partner_strong]:[gap:5px] [&_.trust-partner_strong]:[color:#6550bd] [&_.trust-partner_strong]:[font-size:var(--font-size-small)]
  [&_.trust-partner_strong]:[letter-spacing:.4px] [&_.landing-section]:[padding:83px_clamp(25px,_9.2vw,_145px)] [&_.learning-section]:[background-color:#10101b] [&_.learning-section]:[color:#f8f6ff] [&_.section-intro]:[display:flex]
  [&_.section-intro]:[align-items:flex-end] [&_.section-intro]:[justify-content:space-between] [&_.section-intro]:[gap:25px] [&_.section-intro]:[margin-bottom:32px] [&_.landing-kicker]:[display:flex]
  [&_.landing-kicker]:[align-items:center] [&_.landing-kicker]:[gap:7px] [&_.landing-kicker]:[color:#8e899b] [&_.landing-kicker]:[font-size:0.6875rem] [&_.landing-kicker]:[font-weight:700]
  [&_.landing-kicker]:[letter-spacing:1.2px] [&_.landing-kicker_>_span]:[width:14px] [&_.landing-kicker_>_span]:[height:1px] [&_.landing-kicker_>_span]:[background:#63cdbd] [&_.story-copy_.landing-kicker_>_span]:[background:#a90b2e] [&_.section-intro_h2]:[margin:12px_0_0]
  [&_.section-intro_h2]:[font:700_clamp(29px,_4vw,_44px)/1.12_Manrope,_sans-serif] [&_.section-intro_h2]:[letter-spacing:-1.8px] [&_.story-copy_h2]:[margin:12px_0_0] [&_.story-copy_h2]:[font:700_clamp(29px,_4vw,_44px)/1.12_Manrope,_sans-serif] [&_.story-copy_h2]:[letter-spacing:-1.8px]
  [&_.closing-cta_h2]:[margin:13px_0_9px] [&_.closing-cta_h2]:[font:700_clamp(29px,_4vw,_44px)/1.12_Manrope,_sans-serif] [&_.closing-cta_h2]:[letter-spacing:-1.8px] [&_.section-intro_h2_span]:[color:#8171c6] [&_.section-intro_>_p]:[width:min(330px,_37%)]
  [&_.section-intro_>_p]:[margin:0_0_5px] [&_.section-intro_>_p]:[color:#82808a] [&_.section-intro_>_p]:[font-size:var(--font-size-body)] [&_.section-intro_>_p]:[line-height:1.7] [&_.benefit-grid]:[display:grid]
  [&_.benefit-grid]:[grid-template-columns:repeat(3,_minmax(0,_1fr))] [&_.benefit-grid]:[gap:16px] [&_.benefit-card]:[min-height:230px] [&_.benefit-card]:[position:relative] [&_.benefit-card]:[overflow:hidden] [&_.benefit-card]:[padding:24px]
  [&_.benefit-card]:[border:1px_solid_#ffffff24] [&_.benefit-card]:[border-radius:14px] [&_.benefit-card]:[background:linear-gradient(145deg,_#1b1a2beb,_#11111bd9)] [&_.benefit-card]:[backdrop-filter:blur(12px)] [&_.benefit-card]:[box-shadow:0_14px_40px_#0003]
  [&_.benefit-card]:[transition:border-color_.25s,_box-shadow_.25s] [&_.benefit-card:hover]:[border-color:#ffffff55] [&_.benefit-card:hover]:[box-shadow:0_22px_48px_#0006]
  [&_.benefit-card-top]:[position:relative] [&_.benefit-card-top]:[z-index:1] [&_.benefit-card-top]:[display:flex] [&_.benefit-card-top]:[align-items:center] [&_.benefit-card-top]:[justify-content:space-between]
  [&_.benefit-icon]:[width:46px] [&_.benefit-icon]:[height:46px] [&_.benefit-icon]:[display:grid] [&_.benefit-icon]:[place-items:center] [&_.benefit-icon]:[border-radius:13px]
  [&_.benefit-icon]:[border:1px_solid_#ffffff1c] [&_.benefit-icon.mint]:[color:#72e0ce] [&_.benefit-icon.mint]:[background:#3bbca51f] [&_.benefit-icon.violet]:[color:#c0aaff] [&_.benefit-icon.violet]:[background:#8b69e624]
  [&_.benefit-icon.coral]:[color:#ffb39c] [&_.benefit-icon.coral]:[background:#e985671f] [&_.benefit-number]:[color:#cbc6d7] [&_.benefit-number]:[font:700_10px_Manrope,_sans-serif] [&_.benefit-card-label]:[position:relative]
  [&_.benefit-card-label]:[z-index:1] [&_.benefit-card-label]:[display:block] [&_.benefit-card-label]:[margin-top:22px] [&_.benefit-card-label]:[color:#b9a6ff] [&_.benefit-card-label]:[font-size:0.625rem] [&_.benefit-card-label]:[font-weight:700]
  [&_.benefit-card-label]:[letter-spacing:1.1px] [&_.benefit-card_h3]:[position:relative] [&_.benefit-card_h3]:[z-index:1] [&_.benefit-card_h3]:[margin:7px_0_8px] [&_.benefit-card_h3]:[color:#fff]
  [&_.benefit-card_h3]:[font:700_17px/1.4_Manrope,_sans-serif] [&_.benefit-card_h3]:[letter-spacing:-.35px] [&_.benefit-card_p]:[position:relative] [&_.benefit-card_p]:[z-index:1]
  [&_.benefit-card_p]:[max-width:310px] [&_.benefit-card_p]:[margin:0] [&_.benefit-card_p]:[color:#d0ccdb] [&_.benefit-card_p]:[font-size:var(--font-size-small)] [&_.benefit-card_p]:[line-height:1.7]
  [&_.benefit-card-glow]:[position:absolute] [&_.benefit-card-glow]:[right:-55px] [&_.benefit-card-glow]:[bottom:-90px] [&_.benefit-card-glow]:[width:200px] [&_.benefit-card-glow]:[height:200px]
  [&_.benefit-card-glow]:[border-radius:50%] [&_.benefit-card-glow]:[background:radial-gradient(circle,_#8f79df1c,_transparent_70%)] [&_.benefit-card-glow]:[pointer-events:none]
  [&_.learning-section_.landing-kicker]:[color:#d5d0e0] [&_.learning-section_.section-intro_h2_span]:[color:#b9a6ff] [&_.learning-section_.section-intro_>_p]:[color:#d2ceda]
  [&_.courses-landing]:[color:#f8f6ff] [&_.courses-landing]:[background:#10101b] [&_.courses-intro]:[align-items:flex-end] [&_.courses-intro_h2_span]:[color:#b6a3ff] [&_.all-courses-link]:[display:inline-flex]
  [&_.all-courses-link]:[align-items:center] [&_.all-courses-link]:[gap:8px] [&_.all-courses-link]:[margin-bottom:5px] [&_.all-courses-link]:![color:#bfb0ff] [&_.all-courses-link]:[font-size:var(--font-size-small)]
  [&_.all-courses-link]:[font-weight:700] [&_.all-courses-link]:![color:white] [&_.catalog-note]:[margin:-13px_0_16px] [&_.catalog-note]:[color:#a8a4b3] [&_.catalog-note]:[font-size:var(--font-size-caption)] [&_.featured-courses]:[display:grid]
  [&_.featured-courses]:[grid-template-columns:repeat(3,_minmax(0,_1fr))] [&_.featured-courses]:[gap:14px] [&_.featured-course]:[min-width:0] [&_.featured-course]:[overflow:hidden] [&_.featured-course]:[border:1px_solid_#ffffff19]
  [&_.featured-course]:[border-radius:9px] [&_.featured-course]:[background:#191824] [&_.featured-course]:[transition:transform_.2s,_border-color_.2s] [&_.featured-course:hover]:[transform:translateY(-4px)] [&_.featured-course:hover]:[border-color:#b7a5ff73]
  [&_.featured-course-link]:[display:block] [&_.featured-image]:[height:177px] [&_.featured-image]:[position:relative] [&_.featured-image]:[overflow:hidden] [&_.featured-image]:[background:#28253a]
  [&_.featured-image::after]:[position:absolute] [&_.featured-image::after]:[inset:40%_0_0] [&_.featured-image::after]:[background:linear-gradient(transparent,_#14131fb0)] [&_.featured-image::after]:[content:''] [&_.featured-image_img]:[width:100%]
  [&_.featured-image_img]:[height:100%] [&_.featured-image_img]:[display:block] [&_.featured-image_img]:[object-fit:cover] [&_.featured-image_img]:[transition:transform_.35s] [&_.featured-course:hover_.featured-image_img]:[transform:scale(1.045)]
  [&_.featured-course-index]:[position:absolute] [&_.featured-course-index]:[z-index:1] [&_.featured-course-index]:[top:11px] [&_.featured-course-index]:[left:11px] [&_.featured-course-index]:[padding:5px_7px]
  [&_.featured-course-index]:[border:1px_solid_#ffffff35] [&_.featured-course-index]:[border-radius:4px] [&_.featured-course-index]:[background:#14131f91] [&_.featured-course-index]:[color:#fff] [&_.featured-course-index]:[font-size:0.6875rem]
  [&_.featured-course-index]:[letter-spacing:.7px] [&_.featured-arrow]:[position:absolute] [&_.featured-arrow]:[z-index:1] [&_.featured-arrow]:[right:10px] [&_.featured-arrow]:[bottom:10px]
  [&_.featured-arrow]:[width:29px] [&_.featured-arrow]:[height:29px] [&_.featured-arrow]:[display:grid] [&_.featured-arrow]:[place-items:center] [&_.featured-arrow]:[border:1px_solid_#ffffff3b]
  [&_.featured-arrow]:[border-radius:50%] [&_.featured-arrow]:[background:#14131f66] [&_.featured-arrow]:[color:white] [&_.featured-info]:[padding:14px] [&_.featured-category]:[color:#9c8be3]
  [&_.featured-category]:[font-size:0.6875rem] [&_.featured-category]:[font-weight:700] [&_.featured-category]:[letter-spacing:1.1px] [&_.teal_.featured-category]:[color:#6dd7c7] [&_.pink_.featured-category]:[color:#e78cba]
  [&_.featured-info_h3]:[min-height:35px] [&_.featured-info_h3]:[margin:7px_0_12px] [&_.featured-info_h3]:[color:#f3f0fa] [&_.featured-info_h3]:[font:700_12px/1.45_Manrope,_sans-serif] [&_.featured-meta]:[display:flex]
  [&_.featured-meta]:[align-items:center] [&_.featured-meta]:[justify-content:space-between] [&_.featured-meta]:[padding-top:10px] [&_.featured-meta]:[border-top:1px_solid_#ffffff13] [&_.featured-meta]:[color:#a19eac]
  [&_.featured-meta]:[font-size:var(--font-size-caption)] [&_.featured-meta_>_span:last-child]:[display:flex] [&_.featured-meta_>_span:last-child]:[align-items:center] [&_.featured-meta_>_span:last-child]:[gap:4px] [&_.featured-meta_>_span:last-child]:[color:#e8ba5a]
  [&_.course-bottom-cta]:[display:flex] [&_.course-bottom-cta]:[justify-content:space-between] [&_.course-bottom-cta]:[align-items:center] [&_.course-bottom-cta]:[gap:15px] [&_.course-bottom-cta]:[margin-top:18px]
  [&_.course-bottom-cta]:[padding-top:15px] [&_.course-bottom-cta]:[border-top:1px_solid_#ffffff15] [&_.course-bottom-cta]:[color:#aaa7b5] [&_.course-bottom-cta]:[font-size:var(--font-size-caption)] [&_.course-bottom-cta_a]:[display:flex]
  [&_.course-bottom-cta_a]:[align-items:center] [&_.course-bottom-cta_a]:[gap:6px] [&_.course-bottom-cta_a]:[color:#c7b9ff] [&_.course-bottom-cta_a]:[font-weight:700] [&_.story-section]:[display:grid]
  [&_.story-section]:[grid-template-columns:1fr_.9fr] [&_.story-section]:[gap:clamp(30px,_7vw,_90px)] [&_.story-section]:[align-items:center] [&_.story-section]:[padding:85px_clamp(25px,_9.2vw,_145px)] [&_.story-section]:[background:#fff]
  [&_.story-section]:[color:#292633] [&_.story-image]:[height:340px] [&_.story-image]:[position:relative] [&_.story-image]:[overflow:hidden] [&_.story-image]:[border-radius:10px]
  [&_.story-image]:[background:#d6d1de] [&_.story-image_img]:[width:100%] [&_.story-image_img]:[height:100%] [&_.story-image_img]:[object-fit:cover] [&_.story-image_img]:[filter:saturate(.77)]
  [&_.story-image::after]:[position:absolute] [&_.story-image::after]:[inset:45%_0_0] [&_.story-image::after]:[background:linear-gradient(transparent,_#181521a6)] [&_.story-image::after]:[content:''] [&_.story-image-tag]:[position:absolute]
  [&_.story-image-tag]:[z-index:1] [&_.story-image-tag]:[bottom:18px] [&_.story-image-tag]:[left:19px] [&_.story-image-tag]:[display:flex] [&_.story-image-tag]:[align-items:center]
  [&_.story-image-tag]:[gap:8px] [&_.story-image-tag]:[color:white] [&_.story-image-tag]:[font-size:0.6875rem] [&_.story-image-tag]:[font-weight:700] [&_.story-image-tag]:[letter-spacing:1px]
  [&_.story-copy_h2]:[font-size:clamp(2rem,_4vw,_2.75rem)] [&_.story-copy_h2_span]:[color:#a90b2e] [&_.story-copy_>_p]:[max-width:385px] [&_.story-copy_>_p]:[margin:14px_0_18px] [&_.story-copy_>_p]:[color:#82808a]
  [&_.story-copy_>_p]:[font-size:var(--font-size-body)] [&_.story-copy_>_p]:[line-height:1.7] [&_.story-quote]:[padding:12px_0_12px_13px] [&_.story-quote]:[border-left:2px_solid_#a90b2e] [&_.story-quote_.quote-stars]:[display:flex]
  [&_.story-quote_.quote-stars]:[gap:2px] [&_.story-quote_.quote-stars]:[margin-left:0] [&_.story-quote_.quote-stars]:[color:#eab951] [&_.story-quote_blockquote]:[max-width:365px] [&_.story-quote_blockquote]:[margin:8px_0]
  [&_.story-quote_blockquote]:[color:#514d5c] [&_.story-quote_blockquote]:[font:600_11px/1.7_Manrope,_sans-serif] [&_.story-quote_>_span]:[color:#9895a0] [&_.story-quote_>_span]:[font-size:var(--font-size-caption)] [&_.story-quote_>_span]:[font-weight:700]
  [&_.story-quote_>_span]:[letter-spacing:.8px] [&_.story-link]:[display:inline-flex] [&_.story-link]:[align-items:center] [&_.story-link]:[gap:7px] [&_.story-link]:[margin-top:14px]
  [&_.story-link]:![color:#a90b2e] [&_.story-link]:[font-size:var(--font-size-small)] [&_.story-link]:[font-weight:700] [&_.closing-cta]:[position:relative] [&_.closing-cta]:[overflow:hidden]
  [&_.closing-cta]:[padding:68px_20px_73px] [&_.closing-cta]:[background:radial-gradient(ellipse_at_50%_120%,_#6651aa73,_transparent_54%),_#201d30] [&_.closing-cta]:[color:#fff] [&_.closing-cta]:[text-align:center] [&_.closing-cta_.landing-kicker]:[justify-content:center]
  [&_.closing-cta_.landing-kicker]:[color:#b9b3c8] [&_.closing-cta_.landing-kicker_>_span]:[background:#64d8c8] [&_.closing-cta_h2]:[position:relative] [&_.closing-cta_h2]:[z-index:1] [&_.closing-cta_h2]:[font-size:clamp(2.375rem,_5vw,_3.375rem)]
  [&_.closing-cta_h2_span]:[color:#c1acff] [&_.closing-cta_>_p]:[position:relative] [&_.closing-cta_>_p]:[z-index:1] [&_.closing-cta_>_p]:[margin:0_auto] [&_.closing-cta_>_p]:[color:#c2bdce]
  [&_.closing-cta_>_p]:[font-size:var(--font-size-body)] [&_.closing-cta_>_p]:[line-height:1.7] [&_.closing-cta_>_button]:[position:relative] [&_.closing-cta_>_button]:[z-index:1] [&_.closing-cta_>_button]:[display:inline-flex]
  [&_.closing-cta_>_button]:[align-items:center] [&_.closing-cta_>_button]:[gap:9px] [&_.closing-cta_>_button]:[min-height:40px] [&_.closing-cta_>_button]:[margin-top:19px] [&_.closing-cta_>_button]:[padding:0_14px]
  [&_.closing-cta_>_button]:[border:1px_solid_#c9bbff] [&_.closing-cta_>_button]:[border-radius:6px] [&_.closing-cta_>_button]:[background:#c9bbff] [&_.closing-cta_>_button]:[color:#241e37] [&_.closing-cta_>_button]:[font-size:var(--font-size-small)]
  [&_.closing-cta_>_button]:[font-weight:700] [&_.closing-cta_>_button]:[transition:.18s] [&_.cta-decoration]:[position:absolute] [&_.cta-decoration]:[top:-143px] [&_.cta-decoration]:[left:50%]
  [&_.cta-decoration]:[color:#ffffff05] [&_.cta-decoration]:[font:800_420px_Manrope,_sans-serif] [&_.cta-decoration]:[line-height:1] [&_.cta-decoration]:[transform:translateX(-50%)]
  [&_.marketing-toast]:[position:fixed] [&_.marketing-toast]:[z-index:42] [&_.marketing-toast]:[right:20px] [&_.marketing-toast]:[bottom:20px] [&_.marketing-toast]:[display:flex]
  [&_.marketing-toast]:[align-items:center] [&_.marketing-toast]:[gap:9px] [&_.marketing-toast]:[max-width:min(400px,_calc(100vw_-_32px))] [&_.marketing-toast]:[padding:11px_12px] [&_.marketing-toast]:[border:1px_solid_#ffffff21]
  [&_.marketing-toast]:[border-radius:7px] [&_.marketing-toast]:[background:#242135] [&_.marketing-toast]:[box-shadow:0_12px_35px_#0005] [&_.marketing-toast]:[color:#efedf6] [&_.marketing-toast]:[font-size:var(--font-size-small)]
  [&_.marketing-toast_>_svg]:[flex:0_0_auto] [&_.marketing-toast_>_svg]:[color:#69d6af] [&_.marketing-toast_button]:[display:grid] [&_.marketing-toast_button]:[place-items:center] [&_.marketing-toast_button]:[margin-left:4px]
  [&_.marketing-toast_button]:[border:0] [&_.marketing-toast_button]:[background:transparent] [&_.marketing-toast_button]:[color:#aaa6b5] [&_.auth-backdrop]:[position:fixed] [&_.auth-backdrop]:[z-index:100]
  [&_.auth-backdrop]:[inset:0] [&_.auth-backdrop]:[display:grid] [&_.auth-backdrop]:[place-items:center] [&_.auth-backdrop]:[padding:15px] [&_.auth-backdrop]:[background:#080710b9]
  [&_.auth-backdrop]:[backdrop-filter:blur(5px)]
  [&_.auth-close]:[position:absolute] [&_.auth-close]:[top:12px]
  [&_.auth-close]:[right:12px] [&_.auth-close]:[width:28px] [&_.auth-close]:[height:28px] [&_.auth-close]:[display:grid] [&_.auth-close]:[place-items:center]
  [&_.auth-close]:[border:1px_solid_#ffffff1c] [&_.auth-close]:[border-radius:6px] [&_.auth-close]:[background:transparent] [&_.auth-close]:[color:#b7b3c1]

  [@media((max-width:1000px))]:[&_.landing-hero]:[padding-right:5vw] [@media((max-width:1000px))]:[&_.landing-hero]:[padding-left:5vw] [@media((max-width:1000px))]:[&_.hero-scroll]:[left:5vw]
  [@media((max-width:1000px))]:[&_.hero-index]:[right:5vw] [@media((max-width:1000px))]:[&_.trust-strip]:[padding-right:6vw] [@media((max-width:1000px))]:[&_.trust-strip]:[padding-left:6vw] [@media((max-width:1000px))]:[&_.landing-section]:[padding-right:6vw] [@media((max-width:1000px))]:[&_.landing-section]:[padding-left:6vw]
  [@media((max-width:1000px))]:[&_.story-section]:[padding-right:6vw] [@media((max-width:1000px))]:[&_.story-section]:[padding-left:6vw] [@media((max-width:1000px))]:[&_.featured-image]:[height:150px] [@media((min-width:1001px))]:[&_.hero-content_h1]:[font-size:clamp(2.75rem,_3.8vw,_3.75rem)]
  [@media((min-width:1400px))]:[&_.hero-content]:[width:min(720px,_52vw)] [@media((min-width:1400px))]:[&_.hero-content]:[max-width:720px] [@media((min-width:1400px))]:[&_.hero-content]:[transform:translate(clamp(24px,_3vw,_44px),_-24px)]
  [@media((min-width:1400px))]:[&_.hero-content_h1]:[font-size:clamp(2.75rem,_3vw,_3.25rem)] [@media((min-width:1400px))]:[&_.hero-heading-break]:[display:initial]
  [@media((max-width:900px))]:[&_.landing-hero]:[grid-template-columns:minmax(0,_1fr)] [@media((max-width:900px))]:[&_.landing-hero]:[gap:0] [@media((max-width:900px))]:[&_.landing-hero]:[min-height:100svh] [@media((max-width:900px))]:[&_.landing-hero]:[padding:clamp(112px,_16svh,_136px)_23px_72px] [@media((max-width:900px))]:[&_.hero-content]:[grid-column:1]
  [@media((max-width:900px))]:[&_.hero-content]:[order:1] [@media((max-width:900px))]:[&_.hero-content]:[max-width:650px] [@media((max-width:900px))]:[&_.hero-content_h1]:[margin-top:14px] [@media((max-width:900px))]:[&_.hero-content_h1]:[font-size:clamp(2.25rem,_7vw,_3.25rem)] [@media((max-width:900px))]:[&_.hero-content_h1]:[letter-spacing:-.045em]
  [@media((max-width:900px))]:[&_.hero-media]:[position:absolute] [@media((max-width:900px))]:[&_.hero-media]:[order:0] [@media((max-width:900px))]:[&_.hero-media]:[inset:0] [@media((max-width:900px))]:[&_.hero-media]:[width:100%] [@media((max-width:900px))]:[&_.hero-media]:[height:100%] [@media((max-width:900px))]:[&_.hero-media]:[aspect-ratio:auto] [@media((max-width:900px))]:[&_.hero-media]:[clip-path:none] [@media((max-width:900px))]:[&_.hero-media]:[-webkit-mask-image:none] [@media((max-width:900px))]:[&_.hero-media]:[mask-image:none] [@media((max-width:900px))]:[&_.hero-media]:[border-radius:0] [@media((max-width:900px))]:[&_.hero-media::before]:[display:block]
  [@media((max-width:900px))]:[&_.hero-media::before]:[inset:0] [@media((max-width:900px))]:[&_.hero-media::before]:[width:100%] [@media((max-width:900px))]:[&_.hero-media::before]:[background:linear-gradient(90deg,_rgba(255,247,239,.94)_0%,_rgba(255,247,239,.84)_52%,_rgba(255,247,239,.72)_100%)]
  [@media((max-width:720px))]:[&_.hero-description]:[max-width:450px] [@media((max-width:720px))]:[&_.hero-description]:[font-size:14px] [@media((max-width:720px))]:[&_.hero-actions]:[gap:14px] [@media((max-width:720px))]:[&_.hero-scroll]:[left:23px] [@media((max-width:720px))]:[&_.hero-scroll]:[bottom:20px]
  [@media((max-width:720px))]:[&_.hero-index]:[right:23px] [@media((max-width:720px))]:[&_.hero-index]:[bottom:21px] [@media((max-width:720px))]:[&_.trust-strip]:[height:auto] [@media((max-width:720px))]:[&_.trust-strip]:[padding:10px_23px] [@media((max-width:720px))]:[&_.trust-stats]:[flex-wrap:wrap] [@media((max-width:720px))]:[&_.trust-stats]:[justify-content:space-around]
  [@media((max-width:720px))]:[&_.trust-stats]:[row-gap:10px] [@media((max-width:720px))]:[&_.trust-stats_>_i]:[display:none] [@media((max-width:720px))]:[&_.trust-stats_>_div:not(.trust-partner)]:[width:40%] [@media((max-width:720px))]:[&_.trust-stats_>_div:not(.trust-partner)]:[text-align:center] [@media((max-width:720px))]:[&_.trust-partner]:[width:40%]
  [@media((max-width:720px))]:[&_.trust-partner]:[text-align:center] [@media((max-width:720px))]:[&_.trust-partner_strong]:[justify-content:center] [@media((max-width:720px))]:[&_.landing-section]:[padding:62px_23px] [@media((max-width:720px))]:[&_.section-intro]:[align-items:flex-start] [@media((max-width:720px))]:[&_.section-intro]:[flex-direction:column]
  [@media((max-width:720px))]:[&_.section-intro]:[gap:14px] [@media((max-width:720px))]:[&_.section-intro]:[margin-bottom:23px] [@media((max-width:720px))]:[&_.section-intro_>_p]:[width:min(100%,_440px)] [@media((max-width:720px))]:[&_.benefit-grid]:[grid-template-columns:1fr] [@media((max-width:720px))]:[&_.benefit-grid]:[gap:9px]
  [@media((max-width:720px))]:[&_.benefit-card]:[min-height:140px] [@media((max-width:720px))]:[&_.featured-courses]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] [@media((max-width:720px))]:[&_.featured-courses]:[gap:9px] [@media((max-width:720px))]:[&_.featured-course:last-child]:[grid-column:1_/_-1] [@media((max-width:720px))]:[&_.featured-course:last-child_.featured-image]:[height:190px]
  [@media((max-width:720px))]:[&_.featured-image]:[height:133px] [@media((max-width:720px))]:[&_.featured-info]:[padding:11px] [@media((max-width:720px))]:[&_.featured-info_h3]:[font-size:var(--font-size-small)] [@media((max-width:720px))]:[&_.featured-meta]:[align-items:flex-start] [@media((max-width:720px))]:[&_.featured-meta]:[gap:6px]
  [@media((max-width:720px))]:[&_.featured-meta]:[font-size:0.6875rem] [@media((max-width:720px))]:[&_.course-bottom-cta]:[align-items:flex-start] [@media((max-width:720px))]:[&_.course-bottom-cta]:[flex-direction:column] [@media((max-width:720px))]:[&_.story-section]:[grid-template-columns:1fr] [@media((max-width:720px))]:[&_.story-section]:[gap:27px]
  [@media((max-width:720px))]:[&_.story-section]:[padding:62px_23px] [@media((max-width:720px))]:[&_.story-image]:[height:265px]
  [@media((max-width:400px))]:[&_.hero-announcement]:[font-size:7px] [@media((max-width:400px))]:[&_.hero-actions]:[align-items:flex-start] [@media((max-width:400px))]:[&_.hero-actions]:[flex-direction:column] [@media((max-width:400px))]:[&_.featured-courses]:[grid-template-columns:1fr] [@media((max-width:400px))]:[&_.featured-course:last-child]:[grid-column:auto]
  [@media((max-width:400px))]:[&_.featured-image]:[height:175px] [@media((max-width:400px))]:[&_.featured-course:last-child_.featured-image]:[height:175px] [&_.trust-stats_>_div_>_strong]:[font-size:1.625rem]
  [&_.section-intro_h2]:[font-size:clamp(2rem,_4vw,_2.75rem)] [&_.section-intro_h2]:[line-height:1.15] [&_.story-copy_h2]:[line-height:1.15] [&_.benefit-number]:[font-size:var(--font-size-caption)] [&_.benefit-card_h3]:[font-size:var(--font-size-title)]
  [&_.course-bottom-cta_a]:[font-size:var(--font-size-small)] [&_.featured-info_h3]:[font-size:var(--font-size-title)] [&_.featured-info_h3]:[line-height:1.4] [&_.story-quote_blockquote]:[font-size:var(--font-size-small)] [&_.story-quote_blockquote]:[line-height:1.65]
  [&_.closing-cta_h2]:[line-height:1.12] [@media((max-width:720px))]:[&_.section-intro_h2]:[font-size:clamp(1.875rem,_8vw,_2.5rem)] [@media((max-width:720px))]:[&_.story-copy_h2]:[font-size:clamp(1.875rem,_8vw,_2.5rem)]
  [@media((max-height:600px))]:[&_.landing-hero]:[padding-top:104px] [@media((max-height:600px))]:[&_.landing-hero]:[padding-bottom:56px] [@media((max-height:600px))]:[&_.hero-content_h1]:[margin-top:8px]
  [@media((max-height:600px))]:[&_.hero-content_h1]:[margin-bottom:10px] [@media((max-height:600px))]:[&_.hero-content_h1]:[font-size:clamp(2rem,_8vh,_3rem)] [@media((max-height:600px))]:[&_.hero-description]:[font-size:1rem] [@media((max-height:600px))]:[&_.hero-description]:[line-height:1.4] [@media((max-height:600px))]:[&_.hero-actions]:[gap:10px]
  [@media((max-height:600px))]:[&_.hero-actions]:[margin-top:12px] [@media((max-height:600px))]:[&_.hero-scroll]:[bottom:8px] [@media((max-height:600px))]:[&_.hero-index]:[bottom:8px]   [@media((max-height:600px)_and_(max-width:720px))]:[&_.landing-hero]:[padding-top:98px] [@media((max-height:600px)_and_(max-width:720px))]:[&_.landing-hero]:[padding-bottom:54px]
`;

function HomePage() {
  const navigate = useNavigate();
  const [contactOpen, setContactOpen] = useState(false);
  const [activeGuidanceSlide, setActiveGuidanceSlide] = useState(0);
  const [cartCourseIds, setCartCourseIds] = useState([]);
  const [cartError, setCartError] = useState('');
  const [publicContent, setPublicContent] = useState({ banners: [], announcements: [], promotions: [], teachers: [] });
  const [bannerQueue, setBannerQueue] = useState([]);
  const [featuredCoursesError, setFeaturedCoursesError] = useState('');
  const [featuredCourses, setFeaturedCourses] = useState([]);
  const [openLearningPhases, setOpenLearningPhases] = useState(() => ['01']);
  const initializedBannerSignatureRef = useRef('');
  const partnerTrackRef = useRef(null);
  const footerRef = useRef(null);
  const [isFooterVisible, setIsFooterVisible] = useState(false);
  const shouldReduceMotion = useReducedMotion();
  const hangingBannerItems = useMemo(() => [
    ...publicContent.banners.map((banner) => ({ ...banner, id: `banner-${banner.id}`, type: 'banner' })),
    ...publicContent.promotions.map((promotion) => ({
      id: `promotion-${promotion.id}`,
      type: 'promotion',
      title: promotion.title,
      body: promotion.bannerText || promotion.courseTitle,
      image: promotion.image,
      link: `/courses/${promotion.courseId}`,
    })),
  ], [publicContent.banners, publicContent.promotions]);
  const bannerSignature = hangingBannerItems.map((item) => item.id).join('|');
  const activeHangingBanner = hangingBannerItems.find((item) => item.id === bannerQueue[0]) || null;
  const dismissBanner = () => setBannerQueue((current) => current.slice(1));
  const bannerRollEnter = { duration: shouldReduceMotion ? 0 : 1.1, delay: shouldReduceMotion ? 0 : 0.2, ease: [0.65, 0, 0.35, 1] };
  const bannerRollExit = { duration: shouldReduceMotion ? 0 : 0.65, ease: [0.4, 0, 0.2, 1] };

  useEffect(() => {
    if (shouldReduceMotion) return undefined;
    const track = partnerTrackRef.current;
    if (!track) return undefined;

    const animation = track.animate(
      [{ transform: 'translateX(0)' }, { transform: 'translateX(-50%)' }],
      { duration: 36000, iterations: Infinity, easing: 'linear' },
    );
    return () => animation.cancel();
  }, [shouldReduceMotion]);

  useEffect(() => {
    const updateCart = (cart) => setCartCourseIds(cart.map((item) => item.id));
    try {
      updateCart(getCart());
    } catch (error) {
      setCartError(error.message);
    }
    return subscribeToCart(updateCart);
  }, []);

  useEffect(() => {
    getJson('/api/platform/content')
      .then(setPublicContent)
      .catch((error) => console.error('Failed to load academy updates:', error));
  }, []);

  useEffect(() => {
    const footer = footerRef.current;
    if (!footer || typeof IntersectionObserver === 'undefined') {
      setIsFooterVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(([entry]) => {
      setIsFooterVisible(entry.isIntersecting);
    });
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!hangingBannerItems.length) {
      setBannerQueue([]);
      initializedBannerSignatureRef.current = '';
      return;
    }
    if (initializedBannerSignatureRef.current === bannerSignature) return;
    initializedBannerSignatureRef.current = bannerSignature;

    const randomized = [...hangingBannerItems];
    for (let index = randomized.length - 1; index > 0; index -= 1) {
      const randomIndex = Math.floor(Math.random() * (index + 1));
      [randomized[index], randomized[randomIndex]] = [randomized[randomIndex], randomized[index]];
    }
    setBannerQueue(randomized.map((item) => item.id));
  }, [bannerSignature]);

  useEffect(() => {
    if (!activeHangingBanner) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setBannerQueue((current) => current.slice(1));
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [Boolean(activeHangingBanner)]);

  useEffect(() => {
    let active = true;
    getJson('/api/courses/homepage-featured')
      .then((courses) => {
        if (active) setFeaturedCourses(courses);
      })
      .catch((error) => {
        if (active) setFeaturedCoursesError(error.message);
      });
    return () => { active = false; };
  }, []);

  const addProgramToCart = (course) => {
    try {
      addToCart(course);
      return true;
    } catch (error) {
      window.alert(error.message);
      return false;
    }
  };

  useEffect(() => {
    let timer;
    const scrollToHash = () => {
      const targetId = window.location.hash.slice(1);
      if (!targetId) return;

      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const target = document.getElementById(targetId);
        if (!target) return;
        window.scrollTo({
          top: target.getBoundingClientRect().top + window.scrollY,
          behavior: 'instant',
        });
      }, 100);
    };

    scrollToHash();
    window.addEventListener('hashchange', scrollToHash);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('hashchange', scrollToHash);
    };
  }, []);

  useEffect(() => {
    if (shouldReduceMotion) return undefined;

    const timer = window.setInterval(() => {
      setActiveGuidanceSlide((current) => (current + 1) % courseGuidanceSlides.length);
    }, 4500);

    return () => window.clearInterval(timer);
  }, [shouldReduceMotion]);

  return (
    <div className={`marketing-page ${homeTailwindStyles}`}>
      <Navbar />
      {createPortal(
        <AnimatePresence mode="wait">
          {activeHangingBanner && (
            <motion.div
              animate={{ opacity: 1 }}
              className="homepage-banner-popup-backdrop"
              exit={{ opacity: 0, transition: { duration: shouldReduceMotion ? 0 : 0.25, delay: shouldReduceMotion ? 0 : 0.45 } }}
              initial={{ opacity: 0 }}
              key={activeHangingBanner.id}
              onClick={dismissBanner}
              transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
            >
              <section
                aria-labelledby={`homepage-banner-title-${activeHangingBanner.id}`}
                aria-modal="true"
                className="homepage-banner-popup"
                onClick={(event) => event.stopPropagation()}
                role="dialog"
              >
                <div aria-hidden="true" className="homepage-banner-rail" />
                <motion.div
                  animate={{ clipPath: 'inset(0% 0% 0% 0%)' }}
                  className="homepage-banner-roll"
                  exit={{ clipPath: 'inset(0% 0% 100% 0%)', transition: bannerRollExit }}
                  initial={{ clipPath: shouldReduceMotion ? 'inset(0% 0% 0% 0%)' : 'inset(0% 0% 100% 0%)' }}
                  transition={bannerRollEnter}
                >
                  <div className="homepage-banner-paper">
                    <button aria-label="Close banner" autoFocus className="homepage-banner-popup-close" onClick={dismissBanner} type="button">
                      <X aria-hidden="true" size={14} />
                    </button>
                    <div aria-hidden="true" className="homepage-banner-poster-photo">
                      <img alt="" src={activeHangingBanner.image || '/images/1.png'} />
                      <svg className="homepage-banner-wave homepage-banner-wave--photo" preserveAspectRatio="none" viewBox="0 0 100 20">
                        <path d="M0 0H100V9C72 20 36 -2 0 12Z" />
                      </svg>
                    </div>
                    <section className="homepage-banner-poster-feature">
                      <svg aria-hidden="true" className="homepage-banner-wave homepage-banner-wave--feature" preserveAspectRatio="none" viewBox="0 0 100 20">
                        <path d="M0 20V10C28 22 58 -4 100 8V20Z" />
                      </svg>
                      <h2 id={`homepage-banner-title-${activeHangingBanner.id}`}>{activeHangingBanner.title}</h2>
                      <p>{activeHangingBanner.body}</p>
                    </section>
                  </div>
                  <motion.div
                    animate={{ y: '0%' }}
                    aria-hidden="true"
                    className="homepage-banner-roll-travel"
                    exit={{ y: '-100%', transition: bannerRollExit }}
                    initial={{ y: shouldReduceMotion ? '0%' : '-100%' }}
                    transition={bannerRollEnter}
                  >
                    <div className="homepage-banner-rail" />
                  </motion.div>
                </motion.div>
              </section>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}

      <main>
        <section className="landing-hero">
          <div className="hero-media">
            <video
              aria-label="BIM architecture and engineering project video"
              className="hero-video"
              src="/videos/hero.mp4"
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
            />
          </div>
          <div className="hero-content">
            <h1>Become the <span>architect</span> of ideas<br className="hero-heading-break" /> and the <span>engineer</span> of<br className="hero-heading-break" /> innovation.</h1>
            <p className="hero-description">Practical BIM courses, real projects, and industry skills to build a career in the AEC industry.</p>
            <div className="mb-3 mt-4">
              <span className="flex items-center gap-2 text-[15px] font-bold text-[#60351f]">In association with</span>
              {shouldReduceMotion ? (
                <ul aria-label="Association partner logos" className="mt-3 flex max-w-[600px] flex-wrap items-center gap-3">
                  {industryPartners.slice(0, 5).map(({ alt, logo }) => (
                    <li className="flex items-center" key={alt}>
                      <img alt={alt} className="h-8 w-20 rounded-lg border border-[#f1dfd0] bg-white px-2 py-1 object-contain" src={logo} />
                    </li>
                  ))}
                </ul>
              ) : (
                <div aria-label="Association partner logos" className="mt-3 w-[448px] max-w-full overflow-hidden" role="group">
                  <div className="flex w-max" ref={partnerTrackRef}>
                    {[false, true].map((isDuplicate) => (
                      <ul
                        aria-hidden={isDuplicate || undefined}
                        aria-label={isDuplicate ? undefined : 'Association partners'}
                        className="flex shrink-0 items-center gap-3 pr-3"
                        key={String(isDuplicate)}
                      >
                        {industryPartners.map(({ alt, logo }) => (
                          <li className="flex items-center" key={alt}>
                            <img alt={isDuplicate ? '' : alt} className="h-8 w-20 rounded-lg border border-[#f1dfd0] bg-white px-2 py-1 object-contain" src={logo} />
                          </li>
                        ))}
                      </ul>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="hero-actions">
              <a className="hero-primary" href="#courses">Find your course <ArrowRight size={17} /></a>
              <a className="hero-secondary" href="#how-it-works">Contact Us</a>
            </div>
          </div>
          <a href="#courses" className="hero-scroll"><span /> SCROLL TO EXPLORE <ChevronDown size={13} /></a>
        </section>

        <section className="trust-strip" aria-label="Learner outcomes">
          <p>GOOD THINGS HAPPEN WHEN YOU KEEP LEARNING</p>
          <div className="trust-stats"><div><strong>12k<span>+</span></strong><span>curious learners</span></div><i /><div><strong>40<span>+</span></strong><span>expert-led courses</span></div><i /><div><strong>92<span>%</span></strong><span>finish what they start</span></div><i /><div className="trust-partner">BUILT FOR <strong>WHAT'S NEXT <ArrowUpRight size={13} /></strong></div></div>
        </section>

        <section className="landing-section border-y border-[#e7e5df] !bg-white !px-[clamp(20px,7vw,100px)] !pt-[71px] !pb-[72px] !text-[#092744] max-[720px]:!px-[20px] max-[720px]:!pt-[51px] max-[720px]:!pb-[52px]" id="how-it-works">
          <div className="mx-auto max-w-[1184px]">
            <header className="mx-auto mb-11 max-w-[780px] text-center max-[720px]:mb-8">
              <p className="mb-3 text-[12px] font-bold uppercase tracking-[.14em] text-[#a46100]">Industry Reality Check</p>
              <h2 className="m-0 font-[Manrope] text-[clamp(1.8rem,3.4vw,2.4rem)] font-bold leading-[1.2] tracking-[-.045em] text-[#082744]">
                Why AEC Professionals Choose BIM for Career Growth
              </h2>
              <p className="mb-0 mt-4 text-[15px] leading-[1.55] text-[#34475d]">
                EPC mega-contractors are rapidly moving away from low-paying manual 2D CAD drafting to high-growth, high-value 3D-5D BIM coordination.
              </p>
            </header>

            <div className="grid grid-cols-2 gap-7 max-[900px]:grid-cols-1">
              {careerTrackComparisons.map((track) => {
                const isDigital = track.id === 'digital';
                const TrackIcon = track.icon;
                const ItemIcon = track.itemIcon;

                return (
                  <article
                    className="relative flex min-h-[462px] flex-col overflow-hidden rounded-[12px] border border-[#efedf4] bg-white p-8 shadow-[0_6px_18px_rgba(15,35,67,0.08)] max-[640px]:min-h-0 max-[640px]:p-5"
                    key={track.id}
                  >
                    <span aria-hidden="true" className="pointer-events-none absolute -right-0 -top-0 h-32 w-32 rounded-bl-full bg-[#f7e9df]" />
                    <div className="relative z-10 mb-5 flex items-center justify-between gap-4">
                      <span className={`inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1 text-[11px] font-bold tracking-[.04em] ${isDigital ? 'bg-[#00472e] text-[#16d18c]' : 'bg-[#ffe0df] text-[#a90f13]'}`}>
                        {isDigital && <Rocket aria-hidden="true" size={13} />}
                        {track.label}
                      </span>
                      <TrackIcon aria-hidden="true" className={`shrink-0 ${isDigital ? 'text-[#60351f]' : 'text-[#a90b2e]'}`} size={25} />
                    </div>

                    <h3 className="relative z-10 mb-5 font-[Manrope] text-[23px] font-bold leading-[1.25] tracking-[-.03em] text-[#092744]">
                      {track.title}
                    </h3>

                    <ul className="relative z-10 m-0 mb-7 list-none space-y-3.5 p-0">
                      {track.items.map((item) => (
                        <li className="flex items-start gap-3 text-[14px] leading-[1.5] text-[#263d55]" key={item.lead}>
                          <ItemIcon aria-hidden="true" className={`mt-[2px] shrink-0 ${isDigital ? 'text-[#00775a]' : 'text-[#d71920]'}`} size={15} />
                          <span><strong className="font-bold text-[#132c45]">{item.lead}</strong>{item.text}</span>
                        </li>
                      ))}
                    </ul>

                    <div className={`relative z-10 mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-[8px] px-4 py-3.5 text-[12px] ${isDigital ? 'bg-[#7a1f2b] text-[#fff7ef]' : 'bg-[#f8e9df] text-[#60351f]'}`}>
                      <span>{track.footerLabel}</span>
                      <strong className={`font-mono font-bold ${isDigital ? 'text-[#ffd6b0]' : 'text-[#a90b2e]'}`}>{track.footerText}</strong>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="landing-section !bg-white !px-[clamp(20px,5vw,72px)] !py-[64px] max-[720px]:!px-[20px] max-[720px]:!py-[48px]" aria-labelledby="expert-mentors-heading">
          <div className="mx-auto max-w-[1540px]">
            <header className="mb-8 text-center max-[720px]:mb-6">
              <div className="mb-4 flex items-center justify-center gap-4 text-[12px] font-bold uppercase tracking-[.12em] text-[#60351f]">
                <span className="h-px w-12 bg-[#a98d7a]" />
                Expert Mentors
                <span className="h-px w-12 bg-[#a98d7a]" />
              </div>
              <h2 className="mx-auto m-0 max-w-[940px] font-[Manrope] text-[clamp(1.75rem,3.3vw,2.45rem)] font-bold leading-[1.2] tracking-[-.035em] text-[#092744] max-[640px]:text-[clamp(1.5rem,6vw,1.85rem)]" id="expert-mentors-heading">
                <span className="block">Learn from the minds behind</span>
                <span className="block">the world's most innovative projects</span>
              </h2>
            </header>

            {publicContent.teachers.filter((teacher) => teacher.featured).slice(0, 5).length > 0 ? (
              <div className="flex flex-nowrap gap-4 overflow-x-auto pb-3 xl:grid xl:grid-cols-5 xl:overflow-visible xl:pb-0">
                {publicContent.teachers.filter((teacher) => teacher.featured).slice(0, 5).map((teacher) => (
                  <article className="group flex w-[260px] max-w-none shrink-0 flex-col overflow-hidden rounded-[4px] border border-[#e5ded8] bg-white shadow-[0_5px_18px_rgba(9,39,68,0.08)] transition-[translate,box-shadow,border-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform hover:-translate-y-1.5 hover:border-[#cdbdaf] hover:shadow-[0_14px_30px_rgba(9,39,68,0.16)] motion-reduce:transition-none xl:w-full xl:shrink" key={teacher.id}>
                    <div className="h-[340px] overflow-hidden bg-[#f3eee9]">
                      <img alt={teacher.name} className="h-full w-full object-cover object-top transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.035] motion-reduce:transition-none" loading="lazy" src={teacher.photo} />
                    </div>
                    <div className="flex min-h-[72px] flex-col justify-center border-t-[3px] border-[#E97832] bg-[#7A1F2B] px-4 py-2 text-center text-white">
                      <h3 className="m-0 text-[16px] font-bold leading-[1.3]">{teacher.name}</h3>
                      <p className="m-0 mt-1 text-[13px] leading-[1.35] text-[#fff3eb]">{teacher.post}</p>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="rounded-[4px] border border-dashed border-[#cdbdaf] bg-[#fbf8f5] px-6 py-10 text-center text-sm text-[#60351f]">
                Expert mentor profiles will appear here once added by the admin.
              </div>
            )}
          </div>
        </section>

        <section
          className="landing-section courses-landing !px-[clamp(20px,7vw,100px)] !py-[72px] max-[720px]:!px-[20px] max-[720px]:!py-[52px]"
          id="courses"
          style={{
            backgroundImage: "linear-gradient(rgba(16, 16, 27, 0.72), rgba(16, 16, 27, 0.72)), url('/images/courses-section-bg.jpg')",
            backgroundPosition: 'center',
            backgroundSize: 'cover',
          }}
        >
          <div className="mx-auto mb-7 max-w-[650px] text-center">
            <div className="mb-3 flex items-center justify-center gap-3 text-base font-bold tracking-[.18em] text-[#f4f1ff]"><span className="h-px w-8 bg-gradient-to-r from-transparent via-[#b6a3ff] to-transparent" /> OUR COURSES <span className="h-px w-8 bg-gradient-to-r from-transparent via-[#b6a3ff] to-transparent" /></div>
            <h2 className="m-0 font-[Manrope] text-[clamp(1.8125rem,4vw,2.75rem)] font-bold leading-[1.12] tracking-[-.045em] text-[#f7f5ff]">The future of BIM begins with you</h2>
            <p className="mx-auto mb-0 mt-3 max-w-[560px] text-base leading-[1.7] text-[#aaa6b8]">Build in-demand skills through practical programs designed for the architecture, engineering, and construction industry.</p>
          </div>

          <div className="mx-auto mb-3 grid w-full max-w-[1180px] grid-cols-3 max-[900px]:grid-cols-2 max-[640px]:grid-cols-1">
            <a
              className="all-courses-link col-start-3 justify-self-end text-sm font-bold !text-white transition-colors hover:!text-white max-[640px]:col-start-1 max-[640px]:justify-self-start"
              href="/courses"
            >
              View all <ArrowRight size={15} />
            </a>
          </div>

          <div className="mx-auto grid w-full max-w-[1180px] grid-cols-3 gap-6 max-[900px]:grid-cols-2 max-[640px]:grid-cols-1 max-[640px]:gap-5">
            {cartError && <p className="col-span-full rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{cartError}</p>}
            {featuredCourses.map((course, index) => {
              const rating = String(course.rating || 'New');
              const ratingValue = Number(course.rating) || 0;
              const cardDescription = course.cardDescription
                || course.detailsPageSubheading
                || `Build practical ${course.category} skills with this career-focused course.`;
              const cartCourse = {
                cartId: `catalog-${course.id}`,
                title: formatCourseTitle(course.title, course),
                price: Number(course.price),
                oldPrice: Number(course.oldPrice),
                image: course.image,
                duration: course.duration,
                hours: course.hours || '',
                lectureDuration: course.lectureDuration || '',
                assignmentDuration: course.assignmentDuration || '',
                projectDuration: course.projectDuration || '',
                practiceDuration: course.practiceDuration || '',
                category: course.category,
                level: course.level,
                description: cardDescription,
                instructor: course.instructor,
                rating,
                purchasable: true,
              };
              return (
                <motion.article
                  key={course.id}
                  className="overflow-hidden rounded-xl border border-[#e4e1eb] bg-white text-[#27243a] shadow-[0_18px_55px_#0005] transition-shadow hover:shadow-[0_24px_64px_#0007]"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                  whileInView={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
                  whileHover={shouldReduceMotion ? undefined : { y: -5 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.35, delay: shouldReduceMotion ? 0 : index * 0.08 }}
                >
                <div className="program-image-wrap group/image relative overflow-hidden bg-[#26243c]">
                  <a className="block h-full w-full" href={`/courses/${course.id}`} aria-label={`View ${cartCourse.title} course details`}>
                    <img className="block h-auto w-full bg-slate-100" src={cartCourse.image} alt={cartCourse.title} loading="lazy" />
                  </a>
                  <span className="absolute bottom-3 left-3 z-10 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-[#7A1F2B]">{cartCourse.category}</span>
                </div>
                <div className="relative p-6">
                  <h3 className="m-0 flex flex-wrap items-baseline gap-2 font-[Manrope] text-xl font-bold leading-7 text-[#24232d]">
                    <a className="text-inherit no-underline hover:text-[#7A1F2B]" href={`/courses/${course.id}`}><CourseTitle title={cartCourse.title} course={course} /></a>
                  </h3>
                  <p className="m-0 line-clamp-2 min-h-10 text-sm leading-5 text-[#686674]">{cardDescription}</p>
                  <p className="mb-0 mt-2 text-sm text-[#686674]">{cartCourse.level}</p>
                  <div className="mt-2 grid grid-cols-2 gap-3">
                    {[
                      ['Duration', cartCourse.duration],
                      ['Total hours', cartCourse.hours],
                      ['Lecture', cartCourse.lectureDuration],
                      ['Assignment', cartCourse.assignmentDuration],
                      ['Project', cartCourse.projectDuration],
                      ['Practice', cartCourse.practiceDuration],
                    ].filter(([, value]) => String(value ?? '').trim()).map(([label, value]) => (
                      <div key={label}>
                        <span className="block text-xs font-bold uppercase tracking-wider text-[#8e899b]">{label}</span>
                        <span className="mt-1 block text-sm font-semibold text-[#353342]">{value}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex items-center gap-1.5 text-sm text-[#686674]" aria-label={ratingValue ? `Course rating ${rating} out of 5` : 'New course'}>
                    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                      {Array.from({ length: 5 }, (_, starIndex) => {
                        const fill = Math.max(0, Math.min(1, ratingValue - starIndex)) * 100;
                        return (
                          <span key={starIndex} className="relative block size-[15px]">
                            <Star size={15} className="absolute inset-0 fill-[#e5e3eb] text-[#d3d0dc]" />
                            <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${fill}%` }}>
                              <Star size={15} className="max-w-none fill-amber-400 text-amber-500" />
                            </span>
                          </span>
                        );
                      })}
                    </span>
                    <span className="font-bold text-[#24232d]">{rating}</span>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="mt-1 block text-xl font-bold text-[#24232d]">₹{Number(cartCourse.price).toLocaleString('en-IN')}</span>
                      {cartCourse.oldPrice > cartCourse.price && <del className="text-sm text-[#8e899b]">₹{cartCourse.oldPrice.toLocaleString('en-IN')}</del>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="inline-flex size-9 items-center justify-center rounded-md border border-[#E97832] bg-white !text-[#7A1F2B] transition-colors hover:bg-[#fff3eb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7A1F2B] disabled:cursor-not-allowed disabled:opacity-50"
                        aria-label={cartCourse.purchasable
                          ? (cartCourseIds.includes(cartCourse.cartId) ? `Go to cart with ${cartCourse.title}` : `Add ${cartCourse.title} to cart`)
                          : `Enrollment for ${cartCourse.title} opens soon`}
                        title={cartCourse.purchasable
                          ? (cartCourseIds.includes(cartCourse.cartId) ? 'Go to cart' : 'Add to cart')
                          : 'Enrollment opens soon'}
                        disabled={!cartCourse.purchasable}
                        onClick={() => cartCourseIds.includes(cartCourse.cartId) ? navigate('/cart') : addProgramToCart(cartCourse)}
                      >
                        <ShoppingCart size={17} aria-hidden="true" />
                      </button>
                      <button type="button" disabled={!cartCourse.purchasable} className="inline-flex min-h-9 items-center justify-center rounded-md bg-[#7A1F2B] px-3 text-xs font-bold !text-white transition-colors hover:bg-[#641a25] disabled:cursor-not-allowed disabled:opacity-50" onClick={() => { if (addProgramToCart(cartCourse)) navigate('/cart'); }}>
                        {cartCourse.purchasable ? 'Enroll now' : 'Not available'}
                      </button>
                    </div>
                  </div>
                </div>
                </motion.article>
              );
            })}
            {!featuredCourses.length && featuredCoursesError && <p className="col-span-full text-center text-sm text-red-200" role="alert">Featured courses could not be loaded. Please try again later.</p>}
            {!featuredCourses.length && !featuredCoursesError && <p className="col-span-full text-center text-sm text-[#aaa6b8]">Featured courses will appear here soon.</p>}
          </div>

        </section>

        <section
          className="landing-section border-b border-[#e7e5df] !bg-white !px-[clamp(20px,7vw,100px)] !py-[72px] !text-[#092744] max-[720px]:!px-[20px] max-[720px]:!py-[52px]"
          id="learning-path"
        >
          <div className="mx-auto max-w-[1184px]">
            <header className="mb-10 max-w-[780px]">
              <p className="mb-2 text-[12px] font-bold tracking-[.13em] text-[#a46100]">4-PHASE LEARNING PATH</p>
              <h2 className="m-0 font-[Manrope] text-[clamp(1.9rem,3.8vw,2.4rem)] font-bold leading-[1.15] tracking-[-.045em] text-[#092744]">Build Practical BIM Skills from Foundations to Automation</h2>
              <p className="mb-0 mt-3 text-[15px] leading-[1.6] text-[#34475d]">Explore BIM modeling, documentation, coordination, and automation through practical project work.</p>
            </header>

            <div className="space-y-4">
              {learningPathPhases.map((phase) => {
                const isOpen = openLearningPhases.includes(phase.number);
                const contentId = `learning-phase-content-${phase.number}`;

                return (
                  <article className="overflow-hidden rounded-[12px] border border-[#e8e5de] bg-[#fffdfa] shadow-[0_1px_3px_rgba(15,35,67,0.04)]" key={phase.number}>
                    <button
                      aria-controls={contentId}
                      aria-expanded={isOpen}
                      className="flex w-full cursor-pointer items-center gap-4 bg-transparent px-6 py-5 text-left max-[640px]:gap-3 max-[640px]:px-4"
                      onClick={() => setOpenLearningPhases((current) => (
                        current.includes(phase.number)
                          ? current.filter((number) => number !== phase.number)
                          : [...current, phase.number]
                      ))}
                      type="button"
                    >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[9px] bg-[#f7e9df] text-[15px] font-bold text-[#a90b2e]">{phase.number}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-[Manrope] text-[19px] font-bold leading-[1.3] tracking-[-.02em] text-[#092744] max-[640px]:text-[16px]">{phase.title}</span>
                      <span className="mt-1 block text-[13px] leading-[1.4] text-[#34475d]">{phase.duration}</span>
                    </span>
                    <ChevronDown aria-hidden="true" className={`shrink-0 text-[#092744] transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} size={18} />
                    </button>

                    <div
                      aria-hidden={!isOpen}
                      className={`grid overflow-hidden transition-[grid-template-rows] duration-500 ease-in-out motion-reduce:transition-none ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
                      id={contentId}
                    >
                      <div className="min-h-0 overflow-hidden">
                        <div className="grid grid-cols-2 gap-4 border-t border-[#eeebe4] px-6 py-5 max-[720px]:grid-cols-1 max-[640px]:px-4">
                          <div className="rounded-[9px] bg-[#f4f3ef] p-4">
                            <h3 className="mb-2 text-[12px] font-bold text-[#092744]">Key Learning Modules:</h3>
                            <ul className="m-0 list-disc space-y-1 pl-5 text-[14px] leading-[1.45] text-[#34475d]">
                              {phase.modules.map((module) => <li key={module}>{module}</li>)}
                            </ul>
                          </div>
                          <div className="rounded-[9px] bg-[#f4f3ef] p-4">
                            <h3 className="mb-2 text-[12px] font-bold text-[#a46100]">Practical Lab Assignment:</h3>
                            <p className="m-0 text-[14px] leading-[1.45] text-[#34475d]">{phase.assignment}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section
          className="landing-section border-b border-[#ead8c7] !bg-white !px-[clamp(20px,7vw,100px)] !py-[48px] !text-[#60351f] max-[720px]:!px-[20px] max-[720px]:!py-[36px]"
          id="career-support"
          aria-labelledby="career-support-heading"
        >
          <div className="relative mx-auto grid max-w-[1184px] items-center gap-12 min-[1200px]:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div
              aria-hidden="true"
              className="absolute bottom-4 left-[47.3%] top-4 hidden w-px bg-[#60351f]/25 min-[1200px]:block"
            />
            <div className="min-w-0">
              <h2
                className="mb-0 mt-0 text-left font-[Manrope] text-[clamp(1.8rem,3.6vw,2.5rem)] font-bold leading-[1.2] tracking-[-.045em] text-[#60351f]"
                id="career-support-heading"
              >
                <em className="mr-3 font-bold text-[#a90b2e]">Career support</em>
                <span>for your journey to top global firms</span>
              </h2>

              <div className="mt-20 pr-[clamp(100px,10vw,140px)] max-[900px]:hidden">
                <style>{`
                  .cs-flow { pointer-events: none; background-repeat: no-repeat; animation-duration: 7s; animation-timing-function: linear; animation-iteration-count: infinite; filter: drop-shadow(0 0 3px rgba(122, 31, 43, 0.95)) drop-shadow(0 0 9px rgba(122, 31, 43, 0.55)); }
                  .cs-flow-a, .cs-flow-c { background-size: 220px 100%; }
                  .cs-flow-b { background-size: 100% 220px; }
                  .cs-flow-a { background-image: linear-gradient(to right, rgba(122, 31, 43, 0) 0%, rgba(122, 31, 43, 0.55) 45%, #b8334a 90%, #f2a3b0 100%); animation-name: cs-flow-a; }
                  .cs-flow-b { background-image: linear-gradient(to bottom, rgba(122, 31, 43, 0) 0%, rgba(122, 31, 43, 0.55) 45%, #b8334a 90%, #f2a3b0 100%); animation-name: cs-flow-b; }
                  .cs-flow-c { background-image: linear-gradient(to left, rgba(122, 31, 43, 0) 0%, rgba(122, 31, 43, 0.55) 45%, #b8334a 90%, #f2a3b0 100%); animation-name: cs-flow-c; }
                  @keyframes cs-flow-a {
                    0% { background-position: -220px 0; }
                    56.7%, 100% { background-position: calc(100% + 220px) 0; }
                  }
                  @keyframes cs-flow-b {
                    0%, 44.4% { background-position: 0 -220px; }
                    66.9%, 100% { background-position: 0 calc(100% + 220px); }
                  }
                  @keyframes cs-flow-c {
                    0%, 54.5% { background-position: calc(100% + 220px) 0; }
                    100% { background-position: -220px 0; }
                  }
                  @media (prefers-reduced-motion: reduce) { .cs-flow { animation: none; } }
                `}</style>
                <div className="relative">
                  <div className="absolute left-[16.667%] right-[16.667%] top-9 h-[2px]" style={careerSupportDash('right')} aria-hidden="true" />
                  <div className="absolute left-[83.333%] top-9 w-[2px] h-[calc(100%+3rem)] -translate-x-1/2" style={careerSupportDash('bottom')} aria-hidden="true" />
                  <div className="cs-flow cs-flow-a absolute left-[16.667%] right-[16.667%] top-9 h-[2px]" aria-hidden="true" />
                  <div className="cs-flow cs-flow-b absolute left-[83.333%] top-9 w-[2px] h-[calc(100%+3rem)] -translate-x-1/2" aria-hidden="true" />
                  <div className="absolute -top-[52px] left-[calc(16.667%+14px)] flex items-start gap-2 text-left" aria-hidden="true">
                    <svg width="46" height="40" viewBox="0 0 46 40" fill="none" stroke="#60351f" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M44 6c-10-5-26-2-31 12-1.5 4.5-1.5 8 .5 12" />
                      <path d="M7 24l6.5 7 6-8" />
                    </svg>
                    <span className="mt-1 font-[Manrope] text-[13px] font-semibold leading-[1.5] tracking-[.06em] text-[#60351f]">
                      <span className="text-[#a90b2e]">6 MONTHS</span> JOB<br />ASSISTANCE
                    </span>
                  </div>
                  <ol className="m-0 grid list-none grid-cols-6 p-0">
                    {careerSupportSteps.slice(0, 3).map((step, index) => (
                      <li className="col-span-2 list-none" key={step.label} style={{ gridColumnStart: index * 2 + 1 }}>
                        <CareerSupportNode
                          {...step}
                          className={index === 2 ? 'relative flex flex-col items-center text-center' : 'flex flex-col items-center gap-4 text-center'}
                          labelClassName={index === 2 ? 'absolute left-[calc(50%+52px)] top-9 w-[clamp(110px,11vw,150px)] -translate-y-1/2 text-left' : ''}
                        />
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="relative mt-12">
                  <div className="absolute left-[33.333%] right-[16.667%] top-9 h-[2px]" style={careerSupportDash('right')} aria-hidden="true" />
                  <div className="cs-flow cs-flow-c absolute left-[33.333%] right-[16.667%] top-9 h-[2px]" aria-hidden="true" />
                  <ol className="m-0 grid list-none grid-cols-6 p-0">
                    {careerSupportSteps.slice(3).map((step, index) => (
                      <li className="col-span-2 list-none" key={step.label} style={{ gridColumnStart: index * 2 + 2 }}>
                        <CareerSupportNode {...step} className="flex flex-col items-center gap-4 text-center" />
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              <div className="mt-10 hidden max-[900px]:block">
                <p className="mb-6 font-[Manrope] text-[13px] font-semibold tracking-[.06em] text-[#60351f]">
                  <span className="text-[#a90b2e]">6 MONTHS</span> JOB ASSISTANCE
                </p>
                <div className="relative">
                  <div className="absolute bottom-9 left-[35px] top-9 w-[2px] -translate-x-1/2" style={careerSupportDash('bottom')} aria-hidden="true" />
                  <ol className="m-0 grid list-none gap-9 p-0">
                    {careerSupportSteps.map((step) => (
                      <li className="list-none" key={step.label}>
                        <CareerSupportNode {...step} className="flex items-center gap-5 text-left" />
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
            <div className="min-w-0">
              <h2 className="mb-5 text-center font-[Manrope] text-[clamp(1.35rem,2.2vw,1.75rem)] font-bold leading-[1.25] tracking-[-.035em] text-[#60351f]">
                Master skills that <em className="font-bold text-[#a90b2e]">shape your future</em>
              </h2>
              <CareerGraphCard />
            </div>
          </div>
        </section>

        <section className="landing-section border-b border-[#e7e5df] !bg-white !px-[clamp(20px,7vw,100px)] !py-[72px] !text-[#092744] max-[720px]:!px-[20px] max-[720px]:!py-[52px]" id="career-mobility">
          <div className="mx-auto max-w-[1184px]">
            <header className="mx-auto mb-11 max-w-[740px] text-center max-[720px]:mb-8">
              <p className="mb-2 text-[12px] font-bold tracking-[.13em] text-[#a46100]">DESIGNED FOR CAREER MOBILITY</p>
              <h2 className="m-0 font-[Manrope] text-[clamp(1.9rem,3.8vw,2.4rem)] font-bold leading-[1.15] tracking-[-.045em] text-[#092744]">Who Can Join &amp; Available Batch Modes</h2>
              <p className="mb-0 mt-3 text-[15px] leading-[1.6] text-[#34475d]">Tailored learning tracks for diploma candidates, degree engineers, and working site professionals.</p>
            </header>

            <div className="grid grid-cols-[1.2fr_.8fr] gap-8 max-[900px]:grid-cols-1">
              <section aria-labelledby="eligible-profiles-heading">
                <h3 className="mb-4 font-[Manrope] text-[20px] font-bold text-[#092744]" id="eligible-profiles-heading">Eligible Profiles</h3>
                <div className="grid gap-3">
                  {eligibleProfiles.map(({ icon: Icon, title, description }) => (
                    <article className="flex items-start gap-4 rounded-[12px] bg-[#f7f6f2] p-5 max-[640px]:gap-3 max-[640px]:p-4" key={title}>
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[9px] bg-[#f7e9df] text-[#a90b2e]">
                        <Icon aria-hidden="true" size={21} />
                      </span>
                      <div>
                        <h4 className="mb-1 font-[Manrope] text-[17px] font-bold leading-[1.3] tracking-[-.02em] text-[#092744]">{title}</h4>
                        <p className="m-0 text-[14px] leading-[1.5] text-[#34475d]">{description}</p>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              <section aria-labelledby="learning-tracks-heading">
                <h3 className="mb-4 font-[Manrope] text-[20px] font-bold text-[#092744]" id="learning-tracks-heading">Flexible Learning Tracks</h3>
                <div className="grid gap-3">
                  {flexibleLearningTracks.map(({ icon: Icon, label, title, tone, iconTone, details }) => (
                    <article className="rounded-[12px] border border-[#ebe8e1] bg-white p-5 shadow-[0_8px_24px_rgba(15,35,67,0.10)] transition-shadow hover:shadow-[0_12px_30px_rgba(15,35,67,0.14)] max-[640px]:p-4" key={label}>
                      <div className="mb-3 flex items-center justify-between gap-4">
                        <span className={`rounded-[4px] px-3 py-1 text-[11px] font-bold tracking-[.04em] ${tone}`}>{label}</span>
                        <Icon aria-hidden="true" className={`shrink-0 ${iconTone}`} size={19} />
                      </div>
                      <h4 className="mb-3 font-[Manrope] text-[18px] font-bold leading-[1.3] tracking-[-.02em] text-[#092744]">{title}</h4>
                      <ul className="m-0 list-disc space-y-1 pl-5 text-[clamp(9px,2.6vw,13px)] leading-[1.45] text-[#34475d]">
                        {details.map((detail) => <li className="whitespace-nowrap" key={detail}>{detail}</li>)}
                      </ul>
                    </article>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </section>

        <section className="story-section" id="stories">
          <div className="story-image"><img src="https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1200&q=85" alt="Learners sharing ideas around a table" /></div>
          <div className="story-copy"><div className="landing-kicker"><span /> MADE FOR YOUR MOMENT</div><h2>Your next chapter<br />doesn’t write <span>itself.</span></h2><p>Start with one skill. Find your people. Make a little progress every week. You don’t need it all figured out to begin.</p><div className="story-quote"><div className="quote-stars"><Star size={13} fill="currentColor" /><Star size={13} fill="currentColor" /><Star size={13} fill="currentColor" /><Star size={13} fill="currentColor" /><Star size={13} fill="currentColor" /></div><blockquote>“I stopped waiting until I felt ready. The projects helped me prove I already was.”</blockquote><span>RIYA M. · PRODUCT DESIGNER</span></div><a href="/dashboard" className="story-link">Start learning <ArrowRight size={15} /></a></div>
        </section>

        <motion.section
          id="contact-me"
          className="relative scroll-mt-24 overflow-hidden px-[clamp(25px,9.2vw,145px)] py-12 max-[720px]:px-[23px] max-[720px]:py-8"
          style={{
            backgroundColor: '#10101b',
          }}
          initial={shouldReduceMotion ? false : { opacity: 0, y: 22 }}
          whileInView={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
            <div
              className="pointer-events-none absolute inset-[-12px] scale-[1.03] bg-cover bg-center blur-[8px]"
              style={{
                backgroundImage: 'linear-gradient(rgba(16, 16, 27, 0.72), rgba(16, 16, 27, 0.72)), url("/images/course-guidance-bg.jpg")',
              }}
              aria-hidden="true"
            />
            <div className="pointer-events-none absolute -left-24 -top-24 size-80 rounded-full bg-[#7c5cff]/15 blur-[90px]" aria-hidden="true" />
            <div className="pointer-events-none absolute -bottom-28 right-0 size-96 rounded-full bg-[#2fd4b8]/10 blur-[110px]" aria-hidden="true" />

            <div className="relative z-10 grid grid-cols-[1.05fr_.95fr] items-center gap-10 py-8 max-[960px]:grid-cols-1 max-[960px]:gap-8 max-[720px]:py-4">
              <div>
                <h2 className="mb-0 font-[Manrope] text-[clamp(1.8rem,3.6vw,2.7rem)] font-bold leading-[1.12] tracking-[-.045em] text-white">
                  Not sure where to begin?{' '}
                  <span className="bg-gradient-to-r from-[#c4b3ff] to-[#7ae8d5] bg-clip-text text-transparent">
                    We’ll map your path.
                  </span>
                </h2>
                <p className="mb-0 mt-4 max-w-[540px] text-base leading-[1.75] text-[#c5c1d3]">
                  Tell us what you want to learn and where you’re starting from. Our team can help
                  you find a program that fits your experience and career goals.
                </p>
                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setContactOpen(true)}
                    className="group inline-flex min-h-12 items-center gap-2.5 rounded-xl bg-white px-6 text-sm font-bold !text-[#49358a] shadow-[0_10px_30px_#0003] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#f1edff] hover:shadow-[0_14px_36px_#0005] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white max-[480px]:w-full max-[480px]:justify-center"
                  >
                    <PhoneCall size={17} aria-hidden="true" />
                    Request a call
                  </button>
                  <a
                    href="#courses"
                    className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/20 bg-white/[0.04] px-5 text-sm font-semibold !text-[#e6e1ff] transition-colors hover:border-white/40 hover:bg-white/10 max-[480px]:w-full max-[480px]:justify-center"
                  >
                    Explore programs
                  </a>
                </div>
              </div>

              <div
                className="relative aspect-[4/3] min-h-[250px] overflow-hidden rounded-2xl border border-white/10 bg-[#0b0b13] shadow-[0_18px_48px_#0005] max-[960px]:aspect-[16/8] max-[720px]:aspect-[4/3]"
                role="region"
                aria-label="Course guidance image carousel"
                aria-roledescription="carousel"
              >
                <AnimatePresence initial={false} mode="sync">
                  <motion.img
                    key={courseGuidanceSlides[activeGuidanceSlide].src}
                    src={courseGuidanceSlides[activeGuidanceSlide].src}
                    alt={courseGuidanceSlides[activeGuidanceSlide].alt}
                    className="absolute inset-0 h-full w-full object-cover"
                    initial={shouldReduceMotion ? false : { x: '100%' }}
                    animate={{ x: 0 }}
                    exit={shouldReduceMotion ? undefined : { x: '-100%' }}
                    whileHover={shouldReduceMotion ? undefined : { scale: 1.05 }}
                    transition={{ duration: shouldReduceMotion ? 0 : 0.65, ease: [0.22, 1, 0.36, 1] }}
                    draggable="false"
                  />
                </AnimatePresence>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#080813]/55 to-transparent" aria-hidden="true" />
                <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2" role="group" aria-label="Choose a course guidance image">
                  {courseGuidanceSlides.map((slide, index) => (
                    <button
                      key={slide.src}
                      type="button"
                      className={`h-2.5 rounded-full transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white ${activeGuidanceSlide === index ? 'w-8 bg-white' : 'w-2.5 bg-white/60 hover:bg-white/90'}`}
                      aria-label={`Show image ${index + 1}`}
                      aria-pressed={activeGuidanceSlide === index}
                      onClick={() => setActiveGuidanceSlide(index)}
                    />
                  ))}
                </div>
              </div>
            </div>
        </motion.section>

      </main>

      <a
        className="fixed bottom-5 right-16 z-30 grid size-16 max-w-[42vw] place-items-center rounded-full bg-white transition-transform duration-300 hover:scale-110 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2 max-[720px]:bottom-5 max-[720px]:right-16"
        href="https://wa.me/?text=Hi%2C%20I%27d%20like%20to%20know%20more%20about%20your%20courses."
        target="_blank"
        rel="noreferrer"
        aria-label="Chat with us on WhatsApp"
      >
        <span className="relative grid size-14 place-items-center rounded-full bg-[#25D366] text-white">
          <MessageCircle size={36} strokeWidth={1.8} aria-hidden="true" />
          <PhoneCall className="absolute" size={15} strokeWidth={2.4} aria-hidden="true" />
        </span>
      </a>

      {contactOpen && (
        <JoinApplication
          onClose={() => setContactOpen(false)}
          onComplete={(message) => {
            window.dispatchEvent(new CustomEvent('scs-contact-complete', { detail: message }));
          }}
        />
      )}

      {publicContent.announcements.length > 0 && (
        <>
          <section
            className={`space-y-2 bg-[#111827] px-5 py-3 sm:px-8 ${isFooterVisible ? '' : 'invisible'}`}
            aria-label="Academy updates"
            aria-hidden={!isFooterVisible}
          >
            {publicContent.announcements.map((announcement) => (
              <article className="mx-auto max-w-6xl px-4 py-2 text-sm text-slate-200" key={announcement.id}>
                <span aria-hidden="true" className="relative mr-4 inline-flex size-5 align-middle">
                  <span className="absolute inset-0 animate-[ping_1.4s_cubic-bezier(0,0,0.2,1)_infinite] rounded-full bg-yellow-300/70 motion-reduce:animate-none" />
                  <span className="relative m-auto size-4 animate-[pulse_1.2s_ease-in-out_infinite] rounded-full bg-yellow-300 motion-reduce:animate-none" />
                </span>
                <strong className="text-white">{announcement.title}</strong><span className="ml-2">{announcement.body}</span>
              </article>
            ))}
          </section>
          {!isFooterVisible && (
            <section
              className="fixed inset-x-0 bottom-0 z-20 max-h-[35vh] space-y-2 overflow-y-auto bg-[#111827] px-5 py-3 pr-28 shadow-[0_-8px_24px_#00000012] sm:px-8 sm:pr-32"
              aria-label="Academy updates"
            >
              {publicContent.announcements.map((announcement) => (
                <article className="mx-auto max-w-6xl px-4 py-2 text-sm text-slate-200" key={announcement.id}>
                  <span aria-hidden="true" className="relative mr-4 inline-flex size-5 align-middle">
                    <span className="absolute inset-0 animate-[ping_1.4s_cubic-bezier(0,0,0.2,1)_infinite] rounded-full bg-yellow-300/70 motion-reduce:animate-none" />
                    <span className="relative m-auto size-4 animate-[pulse_1.2s_ease-in-out_infinite] rounded-full bg-yellow-300 motion-reduce:animate-none" />
                  </span>
                  <strong className="text-white">{announcement.title}</strong><span className="ml-2">{announcement.body}</span>
                </article>
              ))}
            </section>
          )}
        </>
      )}

      <div ref={footerRef}>
        <Footer />
      </div>
    </div>
  );
}

export default HomePage;