import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, BadgePercent, CalendarClock, CheckCircle2, CreditCard, LoaderCircle, LockKeyhole } from 'lucide-react';
import Footer from '../components/Footer.jsx';
import Navbar from '../components/Navbar.jsx';
import { clearCartData, getCart, removeFromCart } from '../../../services/cart.js';
import { getJson, postJson } from '../../../services/api.js';

const scriptUrl = 'https://checkout.razorpay.com/v1/checkout.js';
const installmentAmount = 50000;

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${scriptUrl}"]`);
    if (existing) {
      if (existing.dataset.razorpayLoaded === 'true') {
        resolve(Boolean(window.Razorpay));
        return;
      }
      if (existing.dataset.razorpayLoaded === 'false') {
        reject(new Error('Payment checkout could not be loaded. Please try again.'));
        return;
      }
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => reject(new Error('Payment checkout could not be loaded. Please try again.')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = scriptUrl;
    script.async = true;
    script.onload = () => {
      script.dataset.razorpayLoaded = 'true';
      resolve(Boolean(window.Razorpay));
    };
    script.onerror = () => {
      script.dataset.razorpayLoaded = 'false';
      reject(new Error('Payment checkout could not be loaded. Please check your connection and try again.'));
    };
    document.body.append(script);
  });
}

function getSavedPayment() {
  try {
    const payment = JSON.parse(sessionStorage.getItem('scs_pending_payment') || 'null');
    return payment
      && typeof payment.razorpay_order_id === 'string'
      && typeof payment.razorpay_payment_id === 'string'
      && typeof payment.razorpay_signature === 'string'
      ? payment
      : null;
  } catch {
    return null;
  }
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function formatScheduleDate(date) {
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function PaymentOption({ checked, onChange, title, description, badge }) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 border p-4 transition ${checked ? 'border-[#7A1F2B] bg-[#7A1F2B]/[0.04] ring-1 ring-[#7A1F2B]' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
      <input className="mt-1 h-4 w-4 shrink-0 accent-[#7A1F2B]" type="radio" name="payment-option" checked={checked} onChange={onChange} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <strong className="text-sm text-slate-900">{title}</strong>
          {badge && <span className="bg-[#7A1F2B]/10 px-2 py-0.5 text-[11px] font-semibold text-[#7A1F2B]">{badge}</span>}
        </span>
        <span className="mt-1 block text-[13px] leading-5 text-slate-600">{description}</span>
      </span>
    </label>
  );
}

function CheckoutPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const installmentCourseId = Number(new URLSearchParams(location.search).get('installmentCourseId')) || 0;
  const [cart, setCart] = useState([]);
  const [installmentDetails, setInstallmentDetails] = useState(null);
  const [installmentLoading, setInstallmentLoading] = useState(Boolean(installmentCourseId));
  const [payByInstallments, setPayByInstallments] = useState(Boolean(installmentCourseId));
  const [couponCode, setCouponCode] = useState('');
  const [coupon, setCoupon] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [paid, setPaid] = useState(false);
  const [paidIncludesCourses, setPaidIncludesCourses] = useState(false);
  const [paidIncludesMockInterviews, setPaidIncludesMockInterviews] = useState(false);
  const [paidInstallment, setPaidInstallment] = useState(null);
  const [pendingPayment, setPendingPayment] = useState(getSavedPayment);
  const checkoutItems = installmentCourseId
    ? cart.filter((item) => item.id === `catalog-${installmentCourseId}`)
    : cart;
  const courseIds = useMemo(() => checkoutItems.map((item) => item.id.match(/^catalog-(\d+)$/)?.[1]).filter(Boolean).map(Number), [checkoutItems]);
  const mockInterviewIds = useMemo(() => checkoutItems.map((item) => item.id.match(/^mock-interview-(\d+)$/)?.[1]).filter(Boolean).map(Number), [checkoutItems]);
  const unsupportedCartItems = checkoutItems.filter((item) => !/^(catalog|mock-interview)-\d+$/.test(item.id));
  const subtotal = checkoutItems.reduce((total, item) => total + Number(item.price || 0), 0);
  const installmentEligible = !installmentCourseId
    && checkoutItems.length === 1
    && courseIds.length === 1
    && mockInterviewIds.length === 0
    && subtotal >= 100000;
  const installmentRemaining = Number(installmentDetails?.remaining);
  const installmentPaymentAmount = Math.min(
    installmentAmount,
    installmentCourseId && Number.isFinite(installmentRemaining) ? installmentRemaining : subtotal,
  );
  const installmentDueAt = installmentDetails?.nextDueAt ? new Date(installmentDetails.nextDueAt).getTime() : 0;
  const installmentNotDue = Boolean(installmentCourseId && installmentDueAt && installmentDueAt > Date.now());
  const dueDateLabel = installmentDueAt
    ? new Date(installmentDueAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
    : '';
  const fullInstallmentCount = subtotal > 0 ? Math.ceil(subtotal / installmentAmount) : 0;
  const scheduleTotal = installmentCourseId ? (Number.isFinite(installmentRemaining) ? installmentRemaining : 0) : subtotal;
  const installmentSchedule = payByInstallments && scheduleTotal > 0
    ? Array.from({ length: Math.ceil(scheduleTotal / installmentAmount) }, (_, index) => ({
      amount: Math.min(installmentAmount, scheduleTotal - index * installmentAmount),
      label: formatScheduleDate(addDays(installmentNotDue ? new Date(installmentDueAt) : new Date(), index * 30)),
    }))
    : [];

  useEffect(() => {
    try {
      setCart(getCart());
    } catch (loadError) {
      setError(loadError.message);
    }
  }, []);

  useEffect(() => {
    if (!installmentCourseId) return undefined;
    let active = true;
    getJson(`/api/platform/courses/${installmentCourseId}/content`)
      .then((result) => {
        if (!result.enrolled || !result.installment) {
          throw new Error('No installment balance is available for this course.');
        }
        if (active) setInstallmentDetails(result.installment);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setInstallmentLoading(false);
      });
    return () => { active = false; };
  }, [installmentCourseId]);

  const verifyPayment = async (payment) => {
    if (!localStorage.getItem('scs_session_token')) {
      localStorage.setItem('scs_checkout_redirect', '1');
      window.dispatchEvent(new CustomEvent('scs-auth', { detail: 'login' }));
      setError('Sign in again to confirm this payment and complete your purchase.');
      return;
    }

    setBusy(true);
    setError('');
    setPendingPayment(payment);
    try {
      sessionStorage.setItem('scs_pending_payment', JSON.stringify(payment));
    } catch (storageError) {
      console.error('Unable to save the pending payment confirmation for recovery.', storageError);
    }

    try {
      const result = await postJson('/api/payments/verify-signature', payment);
      if (result.success !== true) throw new Error('The server did not confirm the payment.');
      setPaidIncludesCourses(Boolean(result.summary?.courseIds?.length));
      setPaidIncludesMockInterviews(Boolean(result.summary?.mockInterviewIds?.length));
      setPaidInstallment(result.summary?.installment || null);
      try {
        sessionStorage.removeItem('scs_pending_payment');
      } catch (storageError) {
        console.error('Unable to clear the saved payment confirmation.', storageError);
      }
      setPendingPayment(null);
      if (result.summary?.installment) {
        setCart(removeFromCart(`catalog-${result.summary.courseIds[0]}`));
      } else {
        clearCartData();
        setCart([]);
      }
      setPaid(true);
      setNotice('Payment verified. Your purchase is recorded.');
    } catch (verificationError) {
      setError(`Payment confirmation is pending. Retry confirmation before starting another payment. ${verificationError.message}`);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (pendingPayment && localStorage.getItem('scs_session_token')) verifyPayment(pendingPayment);
  }, []);

  const applyCoupon = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (payByInstallments || !couponCode.trim() || !courseIds.length) return;
    setBusy(true);
    try {
      const result = await postJson('/api/platform/coupons/validate', { code: couponCode, courseIds });
      setCoupon({ code: result.code, discount: result.discount });
      setNotice('Coupon applied. Final discount is calculated again securely at checkout.');
    } catch (requestError) {
      setCoupon(null);
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const startCheckout = async () => {
    setError('');
    setNotice('');
    if (!localStorage.getItem('scs_session_token')) {
      localStorage.setItem('scs_checkout_redirect', '1');
      window.dispatchEvent(new CustomEvent('scs-auth', { detail: 'login' }));
      return;
    }
    if (unsupportedCartItems.length || (!courseIds.length && !mockInterviewIds.length)) {
      setError('Some cart items are not available in the published catalog. Remove them and try again.');
      return;
    }
    setBusy(true);
    let orderId = '';
    try {
      const ready = await loadRazorpay();
      if (!ready) throw new Error('Payment checkout is not available in this browser.');
      if (payByInstallments && (installmentNotDue || installmentLoading || !installmentPaymentAmount)) {
        throw new Error(installmentNotDue ? `Your next installment is due on ${dueDateLabel}.` : 'Installment details are still loading.');
      }
      const result = await postJson('/api/payments/create-order', {
        courseIds,
        mockInterviewIds,
        couponCode: payByInstallments ? '' : coupon?.code || '',
        paymentMode: payByInstallments ? 'installment' : 'full',
      });
      if (result.freeEnrollment) {
        setPaidIncludesCourses(Boolean(result.summary?.courseIds?.length || courseIds.length));
        setPaidIncludesMockInterviews(Boolean(result.summary?.mockInterviewIds?.length || mockInterviewIds.length));
        clearCartData();
        setCart([]);
        setPaid(true);
        setNotice(result.message);
        return;
      }
      orderId = result.order.id;
      let user = {};
      try {
        user = JSON.parse(localStorage.getItem('scs_user') || '{}');
      } catch (parseError) {
        console.error('Unable to read the signed-in user for Razorpay prefill.', parseError);
      }
      const checkout = new window.Razorpay({
        key: result.keyId,
        amount: result.order.amount,
        currency: result.order.currency,
        name: 'SCS Academy',
        description: (result.summary.itemTitles || result.summary.courseTitles || []).join(', '),
        order_id: result.order.id,
        prefill: { name: user.name || '', email: user.identifier || '' },
        theme: { color: '#7A1F2B' },
        handler: (payment) => { void verifyPayment(payment); },
        modal: {
          ondismiss: () => {
            if (orderId) postJson('/api/payments/failure', { orderId, reason: 'Checkout was closed before payment completed.' })
              .catch((failureError) => console.error('Unable to record the cancelled payment attempt.', failureError));
            setBusy(false);
          },
        },
      });
      checkout.on('payment.failed', (failure) => {
        postJson('/api/payments/failure', { orderId, reason: failure.error?.description || 'Payment was declined.' })
          .catch((failureError) => console.error('Unable to record the failed payment.', failureError));
        setError(failure.error?.description || 'Payment failed. You can try again.');
        setBusy(false);
      });
      checkout.open();
    } catch (requestError) {
      setError(requestError.message);
      setBusy(false);
    }
  };

  const displayedTotal = payByInstallments
    ? installmentPaymentAmount
    : Math.max(0, subtotal - (coupon?.discount || 0));

  return (
    <div className="min-h-screen bg-white font-['DM_Sans',_sans-serif] text-[#29283a]">
      <Navbar />
      <main className="customer-page-main min-h-[calc(100vh-250px)]">
        <Link className="inline-flex items-center gap-2 text-sm font-semibold text-[#7A1F2B] no-underline" to="/cart"><ArrowLeft size={16} />Back to cart</Link>
        <header className="mt-5"><p className="mb-1 text-xs font-bold uppercase tracking-[.16em] text-[#7A1F2B]">Secure checkout</p><h1 className="customer-page-title">Complete your purchase</h1><p className="customer-page-lead text-slate-600">Payments are processed securely by Razorpay. Prices and coupons are verified by the server.</p></header>
        {(error || notice) && <p className={`mt-5 border p-3 text-sm ${error ? 'border-red-200 bg-red-50 text-red-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`} role={error ? 'alert' : 'status'}>{error || notice}</p>}
        {paid ? (
          <section className="mt-7 border border-emerald-200 bg-white p-8 text-center shadow-sm">
            <CheckCircle2 className="mx-auto text-emerald-600" size={40} />
            <h2 className="mt-4 font-[Manrope] text-xl font-bold">{paidIncludesMockInterviews ? 'Purchase complete' : 'You’re enrolled'}</h2>
            <p className="text-sm text-slate-600">
              {paidIncludesCourses && (paidInstallment
                ? paidInstallment.remaining > 0
                  ? `Installment ${paidInstallment.number} received. ₹${Number(paidInstallment.remaining).toLocaleString('en-IN')} remains; the next ₹${Number(paidInstallment.nextAmount).toLocaleString('en-IN')} installment is due ${paidInstallment.nextDueAt ? new Date(paidInstallment.nextDueAt).toLocaleDateString('en-IN') : 'in 30 days'}. `
                  : 'Your installment plan is fully paid. '
                : 'Your course access is available in your learning dashboard. ')}
              {paidIncludesMockInterviews && 'Your mock interview purchase is recorded and will appear in purchase history.'}
            </p>
            <button className="mt-3 bg-[#7A1F2B] px-5 py-3 text-sm font-bold text-white" onClick={() => navigate(paidIncludesCourses ? '/dashboard' : '/orders')}>{paidIncludesCourses ? 'Go to learning' : 'View purchase history'}</button>
          </section>
        ) : pendingPayment ? (
          <section className="mt-7 border border-amber-200 bg-white p-8 text-center shadow-sm"><LoaderCircle className={`mx-auto text-[#7A1F2B] ${busy ? 'animate-spin' : ''}`} size={36} /><h2 className="mt-4 font-[Manrope] text-xl font-bold">Payment confirmation pending</h2><p className="text-sm text-slate-600">We’ll verify the payment before you try to pay again.</p><button className="mt-4 bg-[#7A1F2B] px-5 py-3 text-sm font-bold text-white disabled:opacity-50" onClick={() => verifyPayment(pendingPayment)} disabled={busy}>{busy ? 'Confirming payment…' : 'Retry payment confirmation'}</button></section>
        ) : !cart.length ? (
          <section className="mt-7 border border-slate-200 bg-white p-8 text-center"><h2 className="font-[Manrope] text-xl font-bold">Your cart is empty</h2><Link className="mt-3 inline-block font-semibold text-[#7A1F2B]" to="/courses">Browse courses and mock interviews</Link></section>
        ) : (
          <div className="mt-7 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_350px]">
            <section className="border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <h2 className="m-0 text-lg font-bold">Order summary <span className="text-sm font-normal text-slate-500">({cart.length} {cart.length === 1 ? 'item' : 'items'})</span></h2>
              <div className="mt-4 divide-y divide-slate-100">{checkoutItems.map((item) => <article className="flex items-center gap-4 py-4 first:pt-0" key={item.id}>{item.image && <img className="h-16 w-24 object-cover" src={item.image} alt="" />}<div className="min-w-0 flex-1"><strong className="block text-sm">{item.title}</strong><span className="text-xs text-slate-500">{item.category} · {item.level}</span></div><strong className="text-sm">₹{Number(item.price).toLocaleString('en-IN')}</strong></article>)}</div>
              {unsupportedCartItems.length > 0 && <p className="bg-amber-50 p-3 text-xs text-amber-900">Some items in the cart are not available for secure online checkout. Remove those items from your cart to continue.</p>}
              {installmentEligible && (
                <fieldset className="mt-6 space-y-3 border-t border-slate-100 pt-5">
                  <legend className="pr-3 text-sm font-bold">Choose payment option</legend>
                  <PaymentOption
                    checked={!payByInstallments}
                    onChange={() => { setPayByInstallments(false); setError(''); }}
                    title="Pay full amount"
                    description={`₹${subtotal.toLocaleString('en-IN')} one-time payment. Coupons can be applied.`}
                  />
                  <PaymentOption
                    checked={payByInstallments}
                    onChange={() => { setPayByInstallments(true); setCoupon(null); setCouponCode(''); setError(''); }}
                    title="Pay in installments"
                    badge={`${fullInstallmentCount} installments`}
                    description={`₹${Math.min(installmentAmount, subtotal).toLocaleString('en-IN')} today, then the next installment after 30 days. Coupons are not applicable.`}
                  />
                </fieldset>
              )}
              {installmentSchedule.length > 0 && (
                <div className="mt-5 border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="m-0 flex items-center gap-2 text-sm font-bold text-slate-900"><CalendarClock size={16} className="text-[#7A1F2B]" />Your installment schedule</h3>
                    <span className="text-xs font-semibold text-slate-600">{installmentSchedule.length} {installmentSchedule.length === 1 ? 'installment' : 'installments'}</span>
                  </div>
                  <ol className="m-0 mt-4 list-none p-0">
                    {installmentSchedule.map((step, index) => (
                      <li className="relative flex gap-3 pb-4 last:pb-0" key={`${step.label}-${index}`}>
                        {index < installmentSchedule.length - 1 && <span className="absolute bottom-0 left-[11px] top-6 w-px bg-slate-300" aria-hidden="true" />}
                        <span className={`z-10 flex h-6 w-6 shrink-0 items-center justify-center text-[11px] font-bold ${index === 0 ? 'bg-[#7A1F2B] text-white' : 'border border-slate-300 bg-white text-slate-600'}`}>{index + 1}</span>
                        <div className="flex min-w-0 flex-1 items-center justify-between gap-3 text-sm">
                          <div>
                            <p className="m-0 font-semibold text-slate-900">{step.label}</p>
                            <p className="m-0 text-xs text-slate-600">{index === 0 ? (installmentNotDue ? 'Next installment due' : 'Today · charged now') : `Installment ${index + 1} `}</p>
                          </div>
                          <strong className="text-slate-900">₹{step.amount.toLocaleString('en-IN')}</strong>
                        </div>
                      </li>
                    ))}
                  </ol>
                  <div className="mt-3 flex items-start gap-2 border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900" role="note">
                    <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <p className="m-0"><strong>Important:</strong> If an installment is not paid by its due date, your class access will be paused until the payment is completed.</p>
                  </div>
                </div>
              )}
              {courseIds.length > 0 && !installmentCourseId && (
                <form className="mt-5 flex gap-2" onSubmit={applyCoupon}>
                  <label className="sr-only" htmlFor="checkout-coupon">Coupon code</label>
                  <input id="checkout-coupon" className="min-w-0 flex-1 border border-slate-200 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400" placeholder={payByInstallments ? 'Coupons are not applicable with installments' : 'Coupon code (courses only)'} value={couponCode} onChange={(event) => setCouponCode(event.target.value)} disabled={payByInstallments} />
                  <button className="border border-slate-200 px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50" disabled={busy || payByInstallments}><BadgePercent size={15} className="mr-1 inline" />Apply</button>
                </form>
              )}
            </section>
            <aside className="border border-slate-200 bg-white p-5 shadow-sm lg:sticky lg:top-24">
              <h2 className="m-0 text-base font-bold">Payment details</h2>
              <div className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between"><span className="text-slate-600">Course fee</span><span>₹{subtotal.toLocaleString('en-IN')}</span></div>
                {payByInstallments && Boolean(installmentCourseId) && installmentDetails && <div className="flex justify-between"><span className="text-slate-600">Balance remaining</span><span>₹{Number(installmentDetails.remaining).toLocaleString('en-IN')}</span></div>}
                {coupon && !payByInstallments && <div className="flex justify-between text-emerald-700"><span>Coupon ({coupon.code})</span><span>-₹{coupon.discount.toLocaleString('en-IN')}</span></div>}
                <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-bold"><span>{payByInstallments ? 'Pay today' : 'Total'}</span><span>₹{displayedTotal.toLocaleString('en-IN')}</span></div>
                {payByInstallments && scheduleTotal - displayedTotal > 0 && <div className="flex justify-between text-slate-600"><span>Remaining after this payment</span><span>₹{(scheduleTotal - displayedTotal).toLocaleString('en-IN')}</span></div>}
                {payByInstallments && <p className="m-0 text-xs leading-5 text-slate-600">{installmentCourseId && installmentDetails ? installmentNotDue ? `Next installment due ${dueDateLabel}` : 'Next installment due 30 days after successful payment' : 'Next installment due 30 days after successful payment'}</p>}
              </div>
              <button className="mt-5 flex min-h-11 w-full items-center justify-center gap-2 bg-[#7A1F2B] px-4 text-sm font-bold text-white hover:bg-[#641a25] disabled:opacity-50" onClick={pendingPayment ? () => verifyPayment(pendingPayment) : startCheckout} disabled={busy || installmentLoading || installmentNotDue || (payByInstallments && !installmentPaymentAmount) || (installmentCourseId && !installmentDetails) || unsupportedCartItems.length > 0 || (!courseIds.length && !mockInterviewIds.length)}>
                {busy ? <LoaderCircle className="animate-spin" size={17} /> : pendingPayment ? <LoaderCircle size={17} /> : <CreditCard size={17} />}{busy ? 'Confirming payment…' : pendingPayment ? 'Retry payment confirmation' : payByInstallments ? `Pay ₹${displayedTotal.toLocaleString('en-IN')} installment` : displayedTotal === 0 && coupon ? 'Redeem coupon' : displayedTotal === 0 ? 'Complete free purchase' : 'Pay securely'}
              </button>
              <p className="mt-3 flex items-center justify-center gap-1 text-[11px] text-slate-500"><LockKeyhole size={12} />Encrypted payment · Razorpay</p>
              <p className="mt-4 text-[11px] leading-5 text-slate-500">Refunds are subject to the platform refund policy. Your receipt appears in purchase history once payment is verified.</p>
            </aside>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default CheckoutPage;