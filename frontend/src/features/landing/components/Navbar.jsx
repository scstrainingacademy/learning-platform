import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, Bell, BookOpen, Heart, HelpCircle, LogOut, Menu, MoreVertical, Plus, Settings, ShoppingCart, Trash2, User, Video, Wallet, X } from 'lucide-react';
import { getBlob, getJson, patchJson, postJson } from '../../../services/api.js';
import { clearCartData, getCart, subscribeToCart } from '../../../services/cart.js';
import { getWishlist } from '../../../services/wishlist.js';

function ShoppingCartPlus({ size = 21 }) {
  return (
    <span className="relative inline-flex" style={{ width: size, height: size }} aria-hidden="true">
      <ShoppingCart size={size} strokeWidth={1.8} />
      <Plus className="absolute -right-1 -top-1 rounded-full bg-white" size={11} strokeWidth={2.5} />
    </span>
  );
}

function formatNotificationAge(dateValue) {
  const timestamp = new Date(dateValue).getTime();
  if (!Number.isFinite(timestamp)) return '';

  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 60) return seconds === 0 ? 'Just now' : `${seconds} second${seconds === 1 ? '' : 's'} ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months === 1 ? '' : 's'} ago`;
  const years = Math.floor(days / 365);
  return `${years} year${years === 1 ? '' : 's'} ago`;
}

const RING_WIDTH = 6; // golden line ki thickness (px)
const RING_CORNER = 28; // bottom corner radius (px) - className ke rounded-b-[28px] ke saath same rakhna
const RING_FADE = 90; // bottom corners ke baad line kitni door tak fade hoke khatam hogi (px)

// Orange-to-maroon accent gradient
const RING_GRADIENT =
  'linear-gradient(90deg, #7A1F2B 0%, #A52A32 22%, #D34B2F 48%, #E97832 68%, #C94C2D 84%, #7A1F2B 100%)';

// Top + left + right edge aur dono bottom corners
const ringStyle = {
  padding: `${RING_WIDTH}px`,
  WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
  WebkitMaskComposite: 'xor',
  mask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
  maskComposite: 'exclude',
  background: RING_GRADIENT,
};

// Bottom corners ke baad line smoothly fade hoke khatam hoti hai, bottom ka beech wala hissa khali rehta hai
const ringFadeMask = {
  WebkitMaskImage: 'linear-gradient(#000, #000), linear-gradient(to right, #000, transparent), linear-gradient(to left, #000, transparent)',
  maskImage: 'linear-gradient(#000, #000), linear-gradient(to right, #000, transparent), linear-gradient(to left, #000, transparent)',
  WebkitMaskSize: `100% calc(100% - ${RING_CORNER}px), ${RING_FADE}px ${RING_CORNER + 2}px, ${RING_FADE}px ${RING_CORNER + 2}px`,
  maskSize: `100% calc(100% - ${RING_CORNER}px), ${RING_FADE}px ${RING_CORNER + 2}px, ${RING_FADE}px ${RING_CORNER + 2}px`,
  WebkitMaskPosition: 'top left, bottom left, bottom right',
  maskPosition: 'top left, bottom left, bottom right',
  WebkitMaskRepeat: 'no-repeat',
  maskRepeat: 'no-repeat',
};

function Navbar({ onAuth, logoSrc = '/images/logo.png', isHomePageOverride, disableScrollShift = false }) {
  const navigate = useNavigate();
  const isHomePage = isHomePageOverride ?? window.location.pathname === '/';
  const [menuOpen, setMenuOpen] = useState(false);
  const [isCompactNav, setIsCompactNav] = useState(() => window.matchMedia('(max-width: 1239px)').matches);
  const [compactNavHeight, setCompactNavHeight] = useState(0);
  const navigationRef = useRef(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileMenuPosition, setProfileMenuPosition] = useState(null);
  const profileButtonRef = useRef(null);
  const mobileProfileButtonRef = useRef(null);
  const profileMenuContainerRef = useRef(null);
  const profileMenuRef = useRef(null);
  const [isScrolled, setIsScrolled] = useState(() => window.scrollY > 32);
  const showScrolledStyle = isScrolled && !disableScrollShift;
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('scs_user') || 'null');
    } catch {
      return null;
    }
  });
  const [profileAvatarUrl, setProfileAvatarUrl] = useState('');
  const [cartCount, setCartCount] = useState(0);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState('');
  const [clearingNotifications, setClearingNotifications] = useState(false);
  const notificationWrapperRef = useRef(null);

  const updateProfileMenuPosition = (button = (isCompactNav ? mobileProfileButtonRef.current : profileButtonRef.current)) => {
    if (!button) return;

    const anchor = button.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const menuWidth = Math.min(280, viewportWidth - 24);
    const menuLeft = Math.max(12, Math.min(anchor.right - menuWidth, viewportWidth - menuWidth - 12));
    const menuHeight = profileMenuRef.current?.scrollHeight || 560;
    const spaceBelow = Math.max(0, viewportHeight - anchor.bottom - 24);
    const spaceAbove = Math.max(0, anchor.top - 24);
    const opensAbove = spaceBelow < Math.min(menuHeight, viewportHeight - 24) && spaceAbove > spaceBelow;

    setProfileMenuPosition({
      left: menuLeft,
      width: menuWidth,
      maxHeight: opensAbove ? spaceAbove : spaceBelow,
      opensAbove,
      top: anchor.bottom,
      bottom: viewportHeight - anchor.top,
    });
  };

  useEffect(() => {
    try {
      setCartCount(getCart().length);
    } catch (error) {
      console.error('Unable to load the shopping cart count.', error);
    }

    return subscribeToCart((cart) => setCartCount(cart.length));
  }, []);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      setNotificationsError('');
      return undefined;
    }

    let active = true;
    const loadNotifications = async (showLoading = false) => {
      if (showLoading) setNotificationsLoading(true);
      let wishlistSyncError = '';
      try {
        const wishlist = getWishlist();
        const items = wishlist
          .map((item) => String(item.id || ''))
          .filter((id) => /^(catalog|mock-interview)-[1-9]\d*$/.test(id));
        await postJson('/api/notifications/wishlist-sync', { items });
      } catch (error) {
        wishlistSyncError = error.message;
      }
      try {
        const result = await getJson('/api/notifications?limit=20');
        if (!active) return;
        setNotifications(Array.isArray(result.notifications) ? result.notifications : []);
        setUnreadCount(Number(result.unreadCount) || 0);
        setNotificationsError(wishlistSyncError);
      } catch (error) {
        if (active) setNotificationsError(error.message);
      } finally {
        if (active && showLoading) setNotificationsLoading(false);
      }
    };

    loadNotifications(true);
    const intervalId = window.setInterval(() => loadNotifications(false), 30000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [user]);

  useEffect(() => {
    if (!notificationsOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!notificationWrapperRef.current?.contains(event.target)) setNotificationsOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setNotificationsOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [notificationsOpen]);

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

  useEffect(() => {
    const updateCompactNav = () => setIsCompactNav(window.matchMedia('(max-width: 1239px)').matches);
    window.addEventListener('resize', updateCompactNav, { passive: true });
    return () => window.removeEventListener('resize', updateCompactNav);
  }, []);

  useEffect(() => {
    if (isCompactNav && menuOpen) {
      setCompactNavHeight(navigationRef.current?.scrollHeight ?? 0);
    }
  }, [isCompactNav, menuOpen, notificationsOpen, user]);

  useEffect(() => {
    if (!profileOpen) return undefined;

    const updatePosition = () => updateProfileMenuPosition();

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [profileOpen]);

  useEffect(() => {
    const updateUser = (event) => {
      const nextUser = event.detail || null;
      setUser(nextUser);
      if (!nextUser) {
        clearCartData();
      }
    };
    window.addEventListener('scs-auth-state', updateUser);
    return () => window.removeEventListener('scs-auth-state', updateUser);
  }, []);

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    setProfileAvatarUrl('');
    if (!user) return () => { active = false; };

    getBlob('/api/auth/profile/avatar')
      .then((image) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(image);
        setProfileAvatarUrl(objectUrl);
      })
      .catch((error) => {
        if (active && error.message !== 'No profile photo has been uploaded.') {
          console.error('Unable to load the profile photo for the account menu.', error);
        }
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [user]);

  const openAuth = (mode) => {
    setMenuOpen(false);
    if (onAuth) {
      onAuth(mode);
      return;
    }
    window.dispatchEvent(new CustomEvent('scs-auth', { detail: mode }));
  };

  const closeMenu = () => {
    setMenuOpen(false);
    setNotificationsOpen(false);
  };
  const toggleMenu = () => {
    if (!menuOpen && isCompactNav) {
      setCompactNavHeight(navigationRef.current?.scrollHeight ?? 0);
    }
    if (menuOpen) setNotificationsOpen(false);
    setMenuOpen((isOpen) => !isOpen);
  };

  const logout = () => {
    localStorage.removeItem('scs_session_token');
    localStorage.removeItem('scs_user');
    clearCartData();
    setUser(null);
    setNotificationsOpen(false);
    setMenuOpen(false);
    setProfileOpen(false);
    window.dispatchEvent(new CustomEvent('scs-auth-state', { detail: null }));
    navigate('/');
  };

  const markNotificationRead = async (notification) => {
    if (!notification.read) {
      try {
        await patchJson(`/api/notifications/${encodeURIComponent(notification.id)}/read`, {});
        setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, read: true } : item));
        setUnreadCount((current) => Math.max(0, current - 1));
      } catch (error) {
        setNotificationsError(error.message);
      }
    }
    setNotificationsOpen(false);
    if (notification.link?.startsWith('/')) navigate(notification.link);
  };

  const markAllNotificationsRead = async () => {
    try {
      await postJson('/api/notifications/read-all', {});
      setNotifications((current) => current.map((item) => ({ ...item, read: true })));
      setUnreadCount(0);
      setNotificationsError('');
    } catch (error) {
      setNotificationsError(error.message);
    }
  };

  const clearAllNotifications = async () => {
    if (!window.confirm('Clear all notifications? This cannot be undone.')) return;
    setClearingNotifications(true);
    try {
      await postJson('/api/notifications/clear', {});
      setNotifications([]);
      setUnreadCount(0);
      setNotificationsError('');
    } catch (error) {
      setNotificationsError(error.message);
    } finally {
      setClearingNotifications(false);
    }
  };

  const profileItems = [
    { label: 'Live Classes', icon: Video, href: '/live-classes', accent: true },
    { label: "My SCS Profile", icon: User, href: '/profile' },
    { label: 'My Learning', icon: BookOpen, href: '/dashboard' },
    { label: 'My Cart', icon: ShoppingCart, href: '/cart' },
    { label: 'Wishlist', icon: Heart, href: '/wishlist' },
    { label: 'Notification', icon: Bell, href: '/dashboard' },
    { label: 'Account Setting', icon: Settings, href: '/account-settings' },
    { label: 'Payment Method', icon: Wallet, href: '/payment-method' },
    { label: 'Purch history', icon: MoreVertical, href: '/orders' },
    { label: 'Help & Support', icon: HelpCircle, href: '/support' },
  ];

  const avatarUrl = profileAvatarUrl || (user
    ? user.avatarUrl || `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" rx="40" fill="#7658e8"/><text x="40" y="46" text-anchor="middle" fill="white" font-family="Arial,sans-serif" font-size="28" font-weight="700">${(user.name || user.identifier || 'U').trim().slice(0, 1).toUpperCase()}</text></svg>`)}`
    : '');

  const scrollToSection = (event, sectionId) => {
    closeMenu();

    event.preventDefault();
    if (window.location.pathname !== '/') {
      window.location.assign(`/#${sectionId}`);
      return;
    }

    const section = document.getElementById(sectionId);
    if (!section) {
      window.location.assign(`/#${sectionId}`);
      return;
    }

    window.history.replaceState(null, '', `#${sectionId}`);
    section.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  return (
    <header className={`${isHomePage ? 'fixed' : 'sticky'} inset-x-0 top-0 z-50 h-[96px] px-4 pt-6 max-[1240px]:h-[78px] max-[1240px]:px-2 max-[1240px]:pt-4`}>
      <div className={`relative mx-auto flex h-[72px] w-full max-w-[1240px] items-center justify-start gap-[clamp(12px,1.5vw,24px)] border bg-white px-[clamp(18px,2.4vw,36px)] text-[#202330] transition-[translate,border-radius,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none max-[1240px]:h-[62px] max-[1240px]:justify-between max-[1240px]:px-[18px] ${showScrolledStyle ? '-translate-y-6 max-[1240px]:-translate-y-4 rounded-t-none rounded-b-[28px] border-transparent shadow-[0_8px_24px_#15162918]' : 'translate-y-0 rounded-2xl border-[#e7e9ef] shadow-[0_8px_30px_#15162920]'}`}>
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-500 motion-reduce:transition-none ${showScrolledStyle ? 'opacity-100' : 'opacity-0'}`}
        style={ringFadeMask}
      >
        <div className="absolute inset-0 rounded-[inherit]" style={ringStyle} />
      </div>
      <a className="relative z-10 inline-flex h-[68px] w-[clamp(170px,18vw,210px)] shrink-0 items-center overflow-hidden no-underline max-[1240px]:h-[58px]" href="/" aria-label="SCS Academy home" onClick={closeMenu}>
        <img className="h-full w-full object-contain object-left" src={logoSrc} alt="SCS Academy" />
      </a>
      <button
        type="button"
        className="relative z-10 hidden size-[35px] place-items-center rounded-md border border-[#dfe3ea] bg-white text-[#24384d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#64748b] max-[1240px]:order-3 max-[1240px]:ml-1 max-[1240px]:grid max-[380px]:size-8"
        aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
        aria-expanded={menuOpen}
        aria-controls="marketing-navigation"
        onClick={toggleMenu}
      >
        {menuOpen ? <X size={21} /> : <Menu size={21} />}
      </button>
      <nav
        ref={navigationRef}
        id="marketing-navigation"
        className="relative z-10 flex flex-1 items-center justify-start gap-[clamp(16px,1.5vw,22px)] max-[1280px]:gap-[14px] text-[#303545] transition-[height,opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none max-[1240px]:absolute max-[1240px]:top-[61px] max-[1240px]:right-0 max-[1240px]:left-0 max-[1240px]:flex-col max-[1240px]:items-stretch max-[1240px]:justify-start max-[1240px]:gap-0 max-[1240px]:min-h-0 max-[1240px]:overflow-hidden max-[1240px]:border max-[1240px]:border-t-0 max-[1240px]:border-[#e7e9ef] max-[1240px]:bg-white max-[1240px]:px-[17px] max-[1240px]:pb-4 max-[1240px]:pt-2 max-[1240px]:shadow-[0_12px_20px_#15162918]"
        style={{
          height: isCompactNav ? `${menuOpen ? compactNavHeight : 0}px` : 'auto',
          opacity: isCompactNav && !menuOpen ? 0 : 1,
          transform: isCompactNav && !menuOpen ? 'translateY(-10px)' : 'translateY(0)',
          pointerEvents: isCompactNav && !menuOpen ? 'none' : 'auto',
        }}
        aria-hidden={isCompactNav && !menuOpen}
        inert={isCompactNav && !menuOpen ? '' : undefined}
        aria-label="Main navigation"
      >
        <a className="shrink-0 whitespace-nowrap text-[14px] font-bold text-[#171923] no-underline transition-colors hover:text-[#6048b7] max-[1240px]:px-[3px] max-[1240px]:py-3" href="/bim" onClick={closeMenu}>Learn BIM</a>
        <a className="shrink-0 whitespace-nowrap text-[14px] font-bold text-[#171923] no-underline transition-colors hover:text-[#6048b7] max-[1240px]:px-[3px] max-[1240px]:py-3" href="/#courses" onClick={(event) => scrollToSection(event, 'courses')}>Explore courses</a>
        <a className="shrink-0 whitespace-nowrap text-[14px] font-bold text-[#171923] no-underline transition-colors hover:text-[#6048b7] max-[1240px]:px-[3px] max-[1240px]:py-3" href="/#how-it-works" onClick={(event) => scrollToSection(event, 'how-it-works')}>About SAS Academy</a>
        <a className="shrink-0 whitespace-nowrap text-[14px] font-bold text-[#171923] no-underline transition-colors hover:text-[#6048b7] max-[1240px]:px-[3px] max-[1240px]:py-3" href="/#stories" onClick={(event) => scrollToSection(event, 'stories')}>Our learners</a>
        <a
          className="inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-2 text-[14px] font-bold text-emerald-600 no-underline transition-colors hover:text-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#64748b] max-[1240px]:mt-1 max-[1240px]:min-h-11 max-[1240px]:justify-center max-[1240px]:px-[3px]"
          style={{ color: '#059669' }}
          href="/live-classes"
          onClick={(event) => {
            closeMenu();
            if (!user) {
              event.preventDefault();
              openAuth('signup');
            }
          }}
        >
          <span className="relative grid size-5 place-items-center">
            <span className="absolute inset-0 animate-ping rounded-full bg-emerald-200/80 motion-reduce:animate-none" />
            <Video className="relative" size={17} strokeWidth={2} />
          </span>
          Live Classes
        </a>
        <div className="ml-auto flex shrink-0 items-center gap-1 max-[1240px]:order-first max-[1240px]:mb-3 max-[1240px]:ml-0 max-[1240px]:w-full max-[1240px]:flex-col max-[1240px]:items-stretch max-[1240px]:gap-0 max-[1240px]:border-b max-[1240px]:border-[#e7e9ef] max-[1240px]:pb-3">
          <div ref={notificationWrapperRef} className="relative">
            <button
              type="button"
              className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-full text-[#7A1F2B] transition-colors hover:bg-[#fff3eb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#64748b] max-[1240px]:h-11 max-[1240px]:w-full max-[1240px]:justify-start max-[1240px]:gap-3 max-[1240px]:rounded-none max-[1240px]:px-[3px]"
              aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
              title="Notifications"
              aria-expanded={notificationsOpen}
              aria-controls="notifications-panel"
              onClick={() => {
                if (!user) {
                  openAuth('login');
                  return;
                }
                setNotificationsOpen((open) => !open);
              }}
            >
              <Bell size={21} strokeWidth={1.8} />
              <span className="hidden max-[1240px]:inline">Notifications</span>
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 grid min-h-[18px] min-w-[18px] place-items-center rounded-full border-2 border-white bg-[#E97832] px-1 text-[9px] font-bold leading-none text-white">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
            {notificationsOpen && (
              <section
                id="notifications-panel"
                className="absolute right-0 top-[48px] z-[70] w-[360px] max-w-[calc(100vw-24px)] overflow-hidden rounded-none border border-[#e1e3ea] bg-white shadow-[0_18px_50px_#1718272e] max-[1240px]:static max-[1240px]:mt-1 max-[1240px]:w-full max-[1240px]:max-w-full"
                role="dialog"
                aria-label="Notifications"
              >
                <div className="flex min-h-[52px] items-center justify-between border-b border-[#eceef3] px-4">
                  <div>
                    <h2 className="m-0 text-sm font-bold text-[#252735]">Notifications</h2>
                    {unreadCount > 0 && <p className="m-0 mt-0.5 text-[11px] text-[#85899a]">{unreadCount} unread</p>}
                  </div>
                  <div className="flex items-center gap-3">
                    {unreadCount > 0 && (
                      <button type="button" className="text-[12px] font-bold text-[#7A1F2B] hover:underline" onClick={markAllNotificationsRead}>Mark all read</button>
                    )}
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 text-[12px] font-bold text-[#7A1F2B] hover:underline disabled:cursor-wait disabled:opacity-60"
                        disabled={clearingNotifications}
                        onClick={clearAllNotifications}
                      >
                        <Trash2 size={13} />{clearingNotifications ? 'Clearing…' : 'Clear all'}
                      </button>
                    )}
                  </div>
                </div>
                <div className="max-h-[420px] overflow-y-auto">
                  {notificationsLoading && notifications.length === 0 ? (
                    <p className="m-0 px-4 py-8 text-center text-sm text-[#777582]">Loading notifications…</p>
                  ) : notificationsError ? (
                    <p className="m-0 px-4 py-5 text-center text-sm text-red-700" role="alert">{notificationsError}</p>
                  ) : notifications.length === 0 ? (
                    <div className="px-6 py-8 text-center">
                      <Bell className="mx-auto text-[#b8bcc8]" size={26} />
                      <p className="mb-0 mt-2 text-sm font-semibold text-[#555b6d]">You're all caught up</p>
                      <p className="mb-0 mt-1 text-xs text-[#85899a]">New payment, course, and support updates will appear here.</p>
                    </div>
                  ) : notifications.map((notification) => (
                    <button
                      type="button"
                      key={notification.id}
                      className="flex w-full items-start gap-3 border-b border-[#f0f1f4] bg-white px-4 py-3 text-left transition-colors last:border-b-0"
                      onClick={() => markNotificationRead(notification)}
                    >
                      <span className={`mt-1.5 size-2 shrink-0 rounded-full ${notification.read ? 'bg-[#cfd3dc]' : 'bg-[#E97832]'}`} aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <strong className="block text-[13px] leading-5 text-[#2f3040]">{notification.title}</strong>
                        <span className="mt-0.5 block text-[12px] leading-5 text-[#74798a]">{notification.body}</span>
                      </span>
                      {notification.createdAt && formatNotificationAge(notification.createdAt) && (
                        <time className="shrink-0 pt-0.5 text-right text-[10px] font-medium text-[#9a9dab]" dateTime={notification.createdAt}>
                          {formatNotificationAge(notification.createdAt)}
                        </time>
                      )}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
          <a
            href="/wishlist"
            className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-full text-[#7A1F2B] transition-colors hover:bg-[#fff3eb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#64748b] max-[1240px]:h-11 max-[1240px]:w-full max-[1240px]:justify-start max-[1240px]:gap-3 max-[1240px]:rounded-none max-[1240px]:px-[3px]"
            aria-label="Wishlist"
            onClick={closeMenu}
          >
            <Heart size={21} strokeWidth={1.8} />
            <span className="hidden max-[1240px]:inline">Wishlist</span>
          </a>
          <a
            href="/cart"
            className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-full text-[#7A1F2B] transition-colors hover:bg-[#fff3eb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#64748b] max-[1240px]:h-11 max-[1240px]:w-full max-[1240px]:justify-start max-[1240px]:gap-3 max-[1240px]:rounded-none max-[1240px]:px-[3px]"
            aria-label={`Shopping cart${cartCount ? `, ${cartCount} ${cartCount === 1 ? 'course' : 'courses'}` : ''}`}
            onClick={closeMenu}
          >
            <ShoppingCartPlus />
            <span className="hidden max-[1240px]:inline">Cart</span>
            {cartCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid min-h-[18px] min-w-[18px] place-items-center rounded-full bg-[#E97832] px-1 text-[10px] font-bold leading-none text-white">
                {cartCount}
              </span>
            )}
          </a>
        </div>
        {!user && (
          <div className="mt-3 flex items-center gap-2 min-[1240px]:hidden max-[1240px]:order-last max-[1240px]:mt-3 max-[1240px]:w-full max-[1240px]:flex-col max-[1240px]:items-stretch max-[1240px]:border-t max-[1240px]:border-[#e7e9ef] max-[1240px]:pt-3">
            <button className="min-h-10 cursor-pointer rounded-md border border-[#7A1F2B] bg-white px-4 font-['DM_Sans'] text-[14px] font-bold text-[#7A1F2B] transition-colors hover:border-[#641a25] hover:bg-[#fdf3f4] max-[1240px]:w-full max-[1240px]:justify-center" onClick={() => openAuth('login')}>Login</button>
            <button className="inline-flex min-h-10 cursor-pointer items-center gap-[7px] rounded-full border border-[#7A1F2B] bg-[#7A1F2B] px-4 font-['DM_Sans'] text-[14px] font-bold text-white transition-colors hover:border-[#641a25] hover:bg-[#641a25] max-[1240px]:w-full max-[1240px]:justify-center" onClick={() => openAuth('join')}>
              Join now <ArrowUpRight size={15} />
            </button>
          </div>
        )}
        {!user && (
            <div className="hidden shrink-0 items-center gap-2 min-[1240px]:flex">
              <button className="min-h-10 cursor-pointer rounded-md border border-[#dfe3ea] bg-white px-4 font-['DM_Sans'] text-[14px] font-bold text-[#24384d] transition-colors hover:border-[#aeb8c6] hover:bg-[#f8fafc]" onClick={() => openAuth('login')}>Login</button>
              <button className="inline-flex min-h-10 cursor-pointer items-center gap-[7px] rounded-full border border-[#dfe3ea] bg-white px-4 font-['DM_Sans'] text-[14px] font-bold text-[#202330] transition-colors hover:border-[#aeb8c6] hover:bg-[#f8fafc]" onClick={() => openAuth('join')}>
                Join now <ArrowUpRight size={15} />
              </button>
            </div>
          )}
      </nav>
      <div className="relative z-10 ml-auto flex shrink-0 items-center gap-[10px] max-[1240px]:order-2 max-[1240px]:gap-0">
          {user && (
            <button
              ref={mobileProfileButtonRef}
              type="button"
              className="hidden size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#e1e5ec] bg-white shadow-sm transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#64748b] max-[1240px]:inline-flex max-[1240px]:size-8 max-[380px]:size-[30px]"
              aria-label={`Open ${user.name || 'your'} account menu`}
              aria-expanded={profileOpen}
              aria-controls="profile-menu"
              onClick={(event) => {
                updateProfileMenuPosition(event.currentTarget);
                setProfileOpen((open) => (
                  window.matchMedia('(hover: hover) and (pointer: fine)').matches ? true : !open
                ));
              }}
            >
              <img className="size-full object-cover" src={avatarUrl} alt="" />
            </button>
          )}
          {user ? (
            <>
              <div
                className="relative size-10 shrink-0 max-[1240px]:hidden"
                onMouseEnter={() => {
                  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) setProfileOpen(true);
                }}
                onMouseLeave={(event) => {
                  if (
                    window.matchMedia('(hover: hover) and (pointer: fine)').matches
                    && !profileMenuContainerRef.current?.contains(event.relatedTarget)
                  ) setProfileOpen(false);
                }}
              >
                <button
                  ref={profileButtonRef}
                  type="button"
                  className="inline-flex size-10 items-center justify-center overflow-hidden rounded-full border-2 border-[#e1e5ec] bg-white shadow-sm transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#64748b]"
                  aria-label={`Open ${user.name || 'your'} account menu`}
                  aria-expanded={profileOpen}
                  aria-controls="profile-menu"
                  onClick={(event) => {
                    updateProfileMenuPosition(event.currentTarget);
                    setProfileOpen((open) => (
                      window.matchMedia('(hover: hover) and (pointer: fine)').matches ? true : !open
                    ));
                  }}
                >
                  <img className="size-full object-cover" src={avatarUrl} alt="" />
                </button>
              </div>
              {profileMenuPosition && createPortal(
                <div
                  ref={profileMenuContainerRef}
                  className="fixed z-[60] overflow-hidden motion-reduce:transition-none"
                  style={{
                    left: `${profileMenuPosition.left}px`,
                    top: profileMenuPosition.opensAbove ? 'auto' : `${profileMenuPosition.top}px`,
                    bottom: profileMenuPosition.opensAbove ? `${profileMenuPosition.bottom}px` : 'auto',
                    width: `${profileMenuPosition.width}px`,
                    maxHeight: profileOpen ? `${profileMenuPosition.maxHeight + 12}px` : '0px',
                    paddingTop: profileMenuPosition.opensAbove ? 0 : '12px',
                    paddingBottom: profileMenuPosition.opensAbove ? '12px' : 0,
                    opacity: profileOpen ? 1 : 0,
                    transform: profileOpen
                      ? 'translateY(0) scaleY(1)'
                      : `translateY(${profileMenuPosition.opensAbove ? '8px' : '-8px'}) scaleY(0.96)`,
                    transformOrigin: profileMenuPosition.opensAbove ? 'bottom right' : 'top right',
                    transition: window.matchMedia('(prefers-reduced-motion: reduce)').matches
                      ? 'none'
                      : 'max-height 700ms cubic-bezier(0.16, 1, 0.3, 1), opacity 420ms ease, transform 600ms cubic-bezier(0.16, 1, 0.3, 1)',
                    pointerEvents: profileOpen ? 'auto' : 'none',
                  }}
                  onMouseEnter={() => {
                    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) setProfileOpen(true);
                  }}
                  onMouseLeave={() => {
                    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) setProfileOpen(false);
                  }}
                  aria-hidden={!profileOpen}
                  inert={!profileOpen ? '' : undefined}
                >
                  <div
                    ref={profileMenuRef}
                    id="profile-menu"
                    className="overflow-y-auto overflow-x-hidden overscroll-contain border border-[#d9dce5] bg-white shadow-[0_16px_40px_#10101b26]"
                    style={{ maxHeight: profileOpen ? `${profileMenuPosition.maxHeight}px` : undefined }}
                    role="menu"
                    aria-label="Account menu"
                  >
                    <div className="flex min-h-[88px] items-center gap-3 border-b border-[#e3e5eb] px-5 py-4">
                      <img className="size-14 shrink-0 rounded-full object-cover" src={avatarUrl} alt="" />
                      <div className="min-w-0">
                        <strong className="block truncate text-[15px] font-bold text-[#252735]">{user.name || 'SCS Academy learner'}</strong>
                        <span className="mt-1 block truncate text-[12px] text-[#74798a]">{user.identifier}</span>
                      </div>
                    </div>
                    <div className="p-2">
                      {profileItems.map(({ label, icon: Icon, href, accent }) => (
                        <a
                          key={label}
                          href={href}
                          role="menuitem"
                          className={`!flex !min-h-11 !items-center !gap-3 !rounded-none !px-3 !py-2.5 !text-[13px] !font-semibold no-underline transition-colors hover:!bg-[#f4f3ff] ${
                            accent ? '!text-emerald-600 hover:!text-emerald-700' : '!text-[#555b6d] hover:!text-[#6048b7]'
                          }`}
                          onClick={() => setProfileOpen(false)}
                        >
                          <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
                          {label}
                        </a>
                      ))}
                    </div>
                    <div className="border-t border-[#e3e5eb] p-2">
                      <button
                        role="menuitem"
                        className="!flex !min-h-11 !w-full !items-center !gap-3 !rounded-none !px-3 !py-2.5 !text-left !text-[13px] !font-semibold !text-[#c2414f] transition-colors hover:!bg-[#fff1f2]"
                        onClick={logout}
                      >
                        <LogOut size={16} aria-hidden="true" />
                        Log Out
                      </button>
                    </div>
                  </div>
                </div>,
                document.body,
              )}
            </>
          ) : null}
      </div>
      </div>
    </header>
  );
}

export default Navbar;