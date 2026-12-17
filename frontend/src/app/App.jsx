import React, { useEffect, useLayoutEffect, useState } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { CART_FEEDBACK_EVENT } from '../services/cart.js';
import HomePage from '../features/landing/pages/HomePage.jsx';
import CoursesPage from '../features/landing/pages/CoursesPage.jsx';
import PrivacyPolicyPage from '../features/landing/pages/PrivacyPolicyPage.jsx';
import TermsAndConditionsPage from '../features/landing/pages/TermsAndConditionsPage.jsx';
import RefundPolicyPage from '../features/landing/pages/RefundPolicyPage.jsx';
import MyLearning from '../features/learner/pages/mylearning.jsx';
import BimPage from '../features/landing/pages/BimPage.jsx';
import AuthModal from '../features/landing/components/AuthModal.jsx';
import ScsProfilePage from '../features/landing/pages/ScsProfilePage.jsx';
import CartPage from '../features/landing/pages/CartPage.jsx';
import CheckoutPage from '../features/landing/pages/CheckoutPage.jsx';
import AccountSettingsPage from '../features/landing/pages/AccountSettingsPage.jsx';
import SupportPage from '../features/landing/pages/SupportPage.jsx';
import PurchaseHistoryPage from '../features/learner/pages/PurchaseHistoryPage.jsx';
import PaymentMethodPage from '../features/landing/pages/PaymentMethodPage.jsx';
import CourseDetailsPage from '../features/landing/pages/CourseDetailsPage.jsx';
import LiveClassesPage from '../features/learner/pages/LiveClassesPage.jsx';
import AboutPage from '../features/landing/pages/AboutPage.jsx';

function ScrollToTop() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

function CartFeedback() {
  const [message, setMessage] = useState('');

  useEffect(() => {
    let timeoutId;
    const showFeedback = (event) => {
      window.clearTimeout(timeoutId);
      setMessage(event.detail?.message || 'Added to cart');
      timeoutId = window.setTimeout(() => setMessage(''), 3500);
    };

    window.addEventListener(CART_FEEDBACK_EVENT, showFeedback);
    return () => {
      window.clearTimeout(timeoutId);
      window.removeEventListener(CART_FEEDBACK_EVENT, showFeedback);
    };
  }, []);

  if (!message) return null;
  return (
    <div
      className="fixed bottom-5 left-1/2 z-[120] inline-flex -translate-x-1/2 items-center gap-2 rounded-xl bg-[#60351F] px-5 py-3 text-sm font-semibold text-white shadow-[0_12px_35px_rgba(47,27,19,0.28)]"
      role="status"
      aria-live="polite"
    >
      <CheckCircle2 size={18} className="shrink-0 text-[#F7D6BE]" aria-hidden="true" />
      {message}
    </div>
  );
}

function PlaceholderPage({ title, notFound = false }) {
  return (
    <main className="grid min-h-screen place-items-center bg-white px-6 py-16 text-center text-[#29283a]">
      <section className="max-w-lg" aria-labelledby="placeholder-title">
        <p className="text-sm font-bold uppercase tracking-[.18em] text-[#7A1F2B]">SCS Academy</p>
        <h1 id="placeholder-title" className="customer-page-title customer-page-title--spaced">{title}</h1>
        <p className="customer-page-lead text-[#686674]">
          {notFound ? "We couldn't find the page you're looking for." : 'This page is coming soon.'}
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link className="rounded-lg bg-[#7A1F2B] px-5 py-3 font-semibold text-white" to="/">Go home</Link>
          <Link className="rounded-lg border border-[#dfe3ea] px-5 py-3 font-semibold text-[#29283a]" to="/dashboard">Dashboard</Link>
        </div>
      </section>
    </main>
  );
}

function AuthEntryPage({ mode }) {
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('scs-auth', { detail: mode }));
  }, [mode]);

  return <main className="min-h-screen bg-white" aria-label="Authentication" />;
}

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <AuthModal />
      <CartFeedback />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/dashboard" element={<MyLearning />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/profile" element={<ScsProfilePage />} />
        <Route path="/account-settings" element={<AccountSettingsPage />} />
        <Route path="/payment-method" element={<PaymentMethodPage />} />
        <Route path="/courses" element={<CoursesPage />} />
        <Route path="/bim" element={<BimPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/courses/:slug" element={<CourseDetailsPage />} />
        <Route path="/support" element={<SupportPage />} />
        <Route path="/orders" element={<PurchaseHistoryPage />} />
        <Route path="/live-classes" element={<LiveClassesPage />} />
        <Route path="/login" element={<AuthEntryPage mode="login" />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="/terms-and-conditions" element={<TermsAndConditionsPage />} />
        <Route path="/refund-policy" element={<RefundPolicyPage />} />
        <Route path="*" element={<PlaceholderPage title="Page not found" notFound />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
