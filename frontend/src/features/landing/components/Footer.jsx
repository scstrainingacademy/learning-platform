import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUp,
  Facebook,
  Instagram,
  Linkedin,
  Mail,
  MapPin,
  Phone,
  Twitter,
  Youtube,
} from 'lucide-react';

function WhatsAppIcon({ size = 21, strokeWidth = 1.8, ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M20.5 11.7a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.4-4.2A8.5 8.5 0 1 1 20.5 11.7Z" />
      <path d="M8.2 7.7c.2-.4.4-.4.7-.4h.5c.2 0 .4.1.5.4l.7 1.7c.1.3 0 .5-.1.7l-.5.6c-.2.2-.1.4 0 .6.7 1.4 1.8 2.5 3.2 3.2.2.1.4.2.6 0l.7-.8c.2-.2.4-.3.7-.2l1.7.8c.3.1.5.3.5.5 0 .4-.2 1.1-.7 1.5-.5.5-1.2.7-2.1.5-1.2-.3-2.7-1-4.3-2.5-1.3-1.2-2.2-2.7-2.5-3.9-.3-1.1.1-2.2.4-2.7Z" />
    </svg>
  );
}
import { getJson } from '../../../services/api.js';
import JoinApplication from './JoinApplication.jsx';

const quickLinks = [
  { label: 'Home', href: '/' },
  { label: 'About Us', href: '/about' },
  { label: 'Contact Us', href: '/support', action: 'contact' },
  { label: 'Learn BIM', href: '/bim' },
  { label: 'Refund Policy', href: '/refund-policy' },
  { label: 'Privacy Policy', href: '/privacy-policy' },
  { label: 'Terms & Conditions', href: '/terms-and-conditions' },
];

const officeLinks = [
  {
    label: 'Office address',
    lines: [
      'SCS Training Academy ,',
      'Plot No. 549/1653, Bomikhal,',
      'Bhubaneswar, 7510100, Odisha',
    ],
    href: 'https://www.google.com/maps/search/?api=1&query=SCS+Training+Academy+Plot+No.+549%2F1653+Bomikhal+Near+Saheed+Nagar+Railway+Level+Crossing+Bhubaneswar+751010+Odisha',
    icon: MapPin,
  },
  {
    label: 'Helpline: +91 XXXXX XXXXX / XXXX-XXXXXXX',
    href: '/support',
    icon: Phone,
  },
];

const socialLinks = [
  { label: 'Call', href: '/support', icon: Phone },
  { label: 'Mail', href: '/support', icon: Mail },
  { label: 'WhatsApp', href: 'https://wa.me/?text=Hi%2C%20I%27d%20like%20to%20know%20about%20SCS%20Academy.', icon: WhatsAppIcon },
  { label: 'Facebook', href: 'https://www.facebook.com/', icon: Facebook },
  { label: 'Instagram', href: 'https://www.instagram.com/', icon: Instagram },
  { label: 'Twitter', href: 'https://x.com/', icon: Twitter },
  { label: 'YouTube', href: 'https://www.youtube.com/', icon: Youtube },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/', icon: Linkedin },
];

// "!" keeps these colours even when the footer is rendered inside a wrapper
// that forces `a { color: inherit }` (like the marketing page does).
const linkClass =
  'group inline-flex w-full items-start gap-2 text-sm leading-[1.55] !text-[#686674] no-underline transition-colors duration-200 hover:!text-[#6048b7]';

function FooterColumn({ title, links, onContactUs }) {
  return (
    <nav className="grid content-start gap-3" aria-label={title}>
      <h2 className="m-0 mb-1 min-h-5 text-sm font-bold uppercase tracking-[.16em] text-[#24232d]">{title}</h2>
      {links.map(({ label, href, lines, courseMode, icon: Icon, action }) => {
        const isExternal = /^https?:\/\//i.test(href);
        const LinkComponent = isExternal ? 'a' : Link;
        const destinationProps = isExternal
          ? { href, target: '_blank', rel: 'noreferrer' }
          : { to: href };
        if (action === 'contact') {
          return (
            <button
              key={label}
              type="button"
              className={`${linkClass} cursor-pointer border-0 bg-transparent p-0 text-left`}
              onClick={onContactUs}
            >
              <span className="h-px w-0 bg-[#7ae8d5] transition-all duration-200 group-hover:w-3" aria-hidden="true" />
              <span className="whitespace-pre-line">{label}</span>
            </button>
          );
        }

        return (
          <LinkComponent
            key={href}
            className={linkClass}
            {...destinationProps}
          >
            {Icon ? (
              <Icon size={17} className="mt-0.5 shrink-0 text-[#6048b7]" aria-hidden="true" />
            ) : (
              <span className="h-px w-0 bg-[#7ae8d5] transition-all duration-200 group-hover:w-3" aria-hidden="true" />
            )}
            <span className="flex flex-wrap items-center gap-1.5">
              {lines ? (
                <span className="flex flex-col">
                  {lines.map((line) => (
                    <span
                      key={line}
                      className={line.includes('Near Saheed Nagar Railway Level Crossing') ? 'whitespace-nowrap' : ''}
                    >
                      {line}
                    </span>
                  ))}
                </span>
              ) : (
                <span>{label}</span>
              )}
              {courseMode && (
                <span className={courseMode === 'Offline' ? 'font-bold text-[#2563eb]' : 'font-bold text-[#15803d]'}>
                  {courseMode}
                </span>
              )}
            </span>
          </LinkComponent>
        );
      })}
    </nav>
  );
}

function Footer({ logoSrc = '/images/logo.png' }) {
  const [courseLinks, setCourseLinks] = useState([]);
  const [contactOpen, setContactOpen] = useState(false);
  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  useEffect(() => {
    let active = true;

    getJson('/api/courses')
      .then((courses) => {
        if (!active) return;
        setCourseLinks(
          courses.map((course) => {
            const title = String(course.title || '')
              .trim()
              .replace(/\s*[—-]?\s*\(?\b(?:online|offline)\b\)?\s*$/i, '')
              .trim();
            const mode = String(course.courseType || '').toLowerCase() === 'offline'
              ? 'Offline'
              : 'Online';

            return {
              label: title,
              courseMode: mode,
              href: `/courses/${course.id}`,
            };
          }),
        );
      })
      .catch(() => {
        if (active) setCourseLinks([]);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <footer className="relative overflow-hidden border-t border-[#e7e5ed] bg-white px-[clamp(24px,5vw,80px)] pt-12 text-[#686674] max-[720px]:pt-10">

      <div className="relative z-10 mx-auto w-full max-w-[1280px]">
        <div className="grid grid-cols-[minmax(240px,1fr)_minmax(130px,.7fr)_minmax(200px,1fr)_minmax(280px,1.3fr)] gap-x-6 gap-y-10 pb-10 max-[1100px]:grid-cols-2 max-[720px]:gap-x-6 max-[720px]:pb-8 max-[480px]:grid-cols-1">
          {/* Brand */}
          <div className="max-w-[330px]">
            <a
              className="-translate-y-2 flex h-[100px] w-full max-w-[330px] items-center overflow-hidden no-underline max-[480px]:h-[88px]"
              href="/"
              aria-label="SCS Academy home"
            >
              <img className="h-full w-full -translate-x-[10%] object-contain object-center" src={logoSrc} alt="SCS Academy" />
            </a>

            <p className="-mt-1 mb-0 max-w-[310px] text-left text-sm leading-[1.7] text-[#686674] max-[480px]:-mt-1 max-[480px]:text-xs max-[480px]:leading-[1.55]">
              Explore BIM learning resources and course information for professional training, internships, and automation.
            </p>
            <div className="mt-4 grid w-[260px] grid-cols-5 gap-x-3 gap-y-3" aria-label="Follow us">
              {socialLinks.map(({ label, href, icon: Icon }) => (
                <a
                  key={label}
                  href={href}
                  target={/^https?:\/\//i.test(href) ? '_blank' : undefined}
                  rel={/^https?:\/\//i.test(href) ? 'noreferrer' : undefined}
                  aria-label={label}
                  title={label}
                  className="grid size-10 place-items-center rounded-full border border-[#d9d5e5] !text-[#686674] no-underline transition-colors hover:border-[#6048b7] hover:bg-[#f7f5ff] hover:!text-[#6048b7]"
                >
                  <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
                </a>
              ))}
            </div>

          </div>

          <FooterColumn title="Quick Links" links={quickLinks} onContactUs={() => setContactOpen(true)} />
          <FooterColumn
            title="Our Courses"
            links={courseLinks}
          />
          <FooterColumn title="Our Office Location" links={officeLinks} />

        </div>

        {/* Bottom bar */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center border-t border-[#e7e5ed] py-5 max-[720px]:grid-cols-[1fr_auto] max-[560px]:grid-cols-1 max-[560px]:justify-items-center max-[560px]:gap-4">
          <button
            type="button"
            onClick={scrollToTop}
            className="group inline-flex items-center gap-2 justify-self-start rounded-full border border-[#d9d5e5] bg-white px-4 py-2 text-sm font-semibold text-[#555263] transition-colors duration-200 hover:border-[#a895f4] hover:bg-[#f7f5ff] hover:text-[#49358a]"
          >
            <ArrowUp size={14} className="transition-transform duration-200 group-hover:-translate-y-0.5" aria-hidden="true" />
            Back to top
          </button>
          <small className="justify-self-center text-sm text-[#8e899b] max-[720px]:col-span-2 max-[720px]:row-start-2 max-[560px]:col-span-1">
            © 2026 SCS Academy. All rights reserved.
          </small>
          <span aria-hidden="true" />
        </div>
      </div>
      {contactOpen && (
        <JoinApplication
          onClose={() => setContactOpen(false)}
          onComplete={(message) => {
            window.dispatchEvent(new CustomEvent('scs-contact-complete', { detail: message }));
          }}
        />
      )}
    </footer>
  );
}

export default Footer;