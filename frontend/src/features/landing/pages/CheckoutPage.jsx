import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, BadgePercent, CalendarClock, CheckCircle2, ChevronDown, CreditCard, Globe, LoaderCircle, LockKeyhole } from 'lucide-react';
import Footer from '../components/Footer.jsx';
import Navbar from '../components/Navbar.jsx';
import { clearCartData, getCart, removeFromCart } from '../../../services/cart.js';
import { getJson, postJson } from '../../../services/api.js';
import CourseTitle from '../components/CourseTitle.jsx';

const scriptUrl = 'https://checkout.razorpay.com/v1/checkout.js';
const installmentAmount = 50000;
const indianStatesAndTerritories = [
  { name: 'Andaman and Nicobar Islands', code: '35' },
  { name: 'Andhra Pradesh', code: '37' },
  { name: 'Arunachal Pradesh', code: '12' },
  { name: 'Assam', code: '18' },
  { name: 'Bihar', code: '10' },
  { name: 'Chandigarh', code: '04' },
  { name: 'Chhattisgarh', code: '22' },
  { name: 'Dadra and Nagar Haveli and Daman and Diu', code: '26' },
  { name: 'Delhi', code: '07' },
  { name: 'Goa', code: '30' },
  { name: 'Gujarat', code: '24' },
  { name: 'Haryana', code: '06' },
  { name: 'Himachal Pradesh', code: '02' },
  { name: 'Jammu and Kashmir', code: '01' },
  { name: 'Jharkhand', code: '20' },
  { name: 'Karnataka', code: '29' },
  { name: 'Kerala', code: '32' },
  { name: 'Ladakh', code: '38' },
  { name: 'Lakshadweep', code: '31' },
  { name: 'Madhya Pradesh', code: '23' },
  { name: 'Maharashtra', code: '27' },
  { name: 'Manipur', code: '14' },
  { name: 'Meghalaya', code: '17' },
  { name: 'Mizoram', code: '15' },
  { name: 'Nagaland', code: '13' },
  { name: 'Odisha', code: '21' },
  { name: 'Puducherry', code: '34' },
  { name: 'Punjab', code: '03' },
  { name: 'Rajasthan', code: '08' },
  { name: 'Sikkim', code: '11' },
  { name: 'Tamil Nadu', code: '33' },
  { name: 'Telangana', code: '36' },
  { name: 'Tripura', code: '16' },
  { name: 'Uttar Pradesh', code: '09' },
  { name: 'Uttarakhand', code: '05' },
  { name: 'West Bengal', code: '19' },
];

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

function formatRupees(amount) {
  return `₹${Number(amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function getInstallmentTaxAmounts(baseMinor, taxQuote) {
  if (!taxQuote?.taxApplicable || !Number.isSafeInteger(taxQuote.rateBasisPoints)) {
    return { taxMinor: 0, grossMinor: baseMinor };
  }
  if (taxQuote.priceBasis === 'exclusive') {
    const taxMinor = Math.round(baseMinor * taxQuote.rateBasisPoints / 10000);
    return { taxMinor, grossMinor: baseMinor + taxMinor };
  }
  if (taxQuote.priceBasis === 'inclusive') {
    const taxableMinor = Math.round(baseMinor * 10000 / (10000 + taxQuote.rateBasisPoints));
    return { taxMinor: baseMinor - taxableMinor, grossMinor: baseMinor };
  }
  return { taxMinor: 0, grossMinor: baseMinor };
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
  const [billingState, setBillingState] = useState('');
  const [taxQuote, setTaxQuote] = useState(null);
  const [taxQuoteLoading, setTaxQuoteLoading] = useState(false);
  const [taxQuoteError, setTaxQuoteError] = useState('');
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
    ? Array.from({ length: Math.ceil(scheduleTotal / installmentAmount) }, (_, index) => {
      const baseAmount = Math.min(installmentAmount, scheduleTotal - index * installmentAmount);
      const taxAmounts = getInstallmentTaxAmounts(Math.round(baseAmount * 100), taxQuote);
      return {
        amount: taxAmounts.grossMinor / 100,
        taxMinor: taxAmounts.taxMinor,
        label: formatScheduleDate(addDays(installmentNotDue ? new Date(installmentDueAt) : new Date(), index * 30)),
      };
    })
    : [];
  useEffect(() => {
    let active = true;
    try {
      const savedCart = getCart();
      setCart(savedCart);
      const courseItems = savedCart.filter((item) => /^catalog-\d+$/.test(item.id));
      const interviewItems = savedCart.filter((item) => /^mock-interview-\d+$/.test(item.id));
      const needsCoursePrices = courseItems.some((item) => !(Number(item.originalPrice) > Number(item.price)));
      const needsInterviewPrices = interviewItems.some((item) => !(Number(item.originalPrice) > Number(item.price)));
      if (needsCoursePrices || needsInterviewPrices) {
        const courseRequest = needsCoursePrices ? getJson('/api/courses') : Promise.resolve([]);
        const interviewRequest = needsInterviewPrices ? getJson('/api/mock-interviews') : Promise.resolve([]);
        Promise.all([courseRequest, interviewRequest])
          .then(([courses, interviews]) => {
            if (!active) return;
            if (!Array.isArray(courses) || !Array.isArray(interviews)) {
              throw new Error('The catalog response for original prices was invalid.');
            }
            const originalPrices = new Map([
              ...courses.map((course) => [`catalog-${course.id}`, Number(course.oldPrice)]),
              ...interviews.map((interview) => [`mock-interview-${interview.id}`, Number(interview.oldPrice)]),
            ]);
            setCart((currentCart) => currentCart.map((item) => {
              if (Number(item.originalPrice) > Number(item.price)) return item;
              const originalPrice = originalPrices.get(item.id);
              return Number.isFinite(originalPrice) && originalPrice > Number(item.price)
                ? { ...item, originalPrice }
                : item;
            }));
          })
          .catch((loadError) => {
            if (active) console.error('Unable to load original prices for the checkout cart.', loadError);
          });
      }
    } catch (loadError) {
      setError(loadError.message);
    }
    return () => { active = false; };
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

  useEffect(() => {
    if (!billingState || !checkoutItems.length) {
      setTaxQuote(null);
      setTaxQuoteError('');
      setTaxQuoteLoading(false);
      return undefined;
    }
    let active = true;
    setTaxQuote(null);
    setTaxQuoteError('');
    setTaxQuoteLoading(true);
    const quoteSubtotal = payByInstallments ? installmentPaymentAmount : subtotal;
    const quoteDiscount = payByInstallments ? 0 : coupon?.discount || 0;
    postJson('/api/payments/quote', {
      stateCode: billingState,
      subtotalMinor: Math.round(quoteSubtotal * 100),
      discountMinor: Math.round(quoteDiscount * 100),
      paymentMode: payByInstallments ? 'installment' : 'full',
    })
      .then((quote) => {
        if (!Number.isSafeInteger(quote.totalMinor) || !Number.isSafeInteger(quote.taxMinor)) {
          throw new Error('The checkout tax quote response was invalid.');
        }
        if (!quote.configured && quote.totalMinor > 0) {
          throw new Error('Checkout tax is not configured. Please contact support before purchasing.');
        }
        if (active) setTaxQuote(quote);
      })
      .catch((quoteError) => {
        if (active) setTaxQuoteError(quoteError.message);
      })
      .finally(() => {
        if (active) setTaxQuoteLoading(false);
      });
    return () => { active = false; };
  }, [billingState, checkoutItems.length, coupon?.discount, installmentPaymentAmount, payByInstallments, subtotal]);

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
      setTaxQuote(null);
      setTaxQuoteError('');
      setCoupon({ code: result.code, discount: result.discount });
      setNotice('Coupon applied. Final discount is calculated again securely at checkout.');
    } catch (requestError) {
      if (coupon) {
        setTaxQuote(null);
        setTaxQuoteError('');
      }
      setCoupon(null);
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const startCheckout = async () => {
    setError('');
    setNotice('');
    if (!billingState) {
      setError('Please select State / Union Territory');
      return;
    }
    if (!localStorage.getItem('scs_session_token')) {
      localStorage.setItem('scs_checkout_redirect', '1');
      window.dispatchEvent(new CustomEvent('scs-auth', { detail: 'login' }));
      return;
    }
    if (unsupportedCartItems.length || (!courseIds.length && !mockInterviewIds.length)) {
      setError('Some cart items are not available in the published catalog. Remove them and try again.');
      return;
    }
    if (taxQuoteLoading || !taxQuote || taxQuoteError) {
      setError(taxQuoteError || 'Wait for the tax calculation to finish before paying.');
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
        stateCode: billingState,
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
  const originalTotal = checkoutItems.reduce((total, item) => {
    const price = Number(item.price) || 0;
    const originalPrice = Number(item.originalPrice);
    return total + (Number.isFinite(originalPrice) && originalPrice > price ? originalPrice : price);
  }, 0);
  const couponDiscount = payByInstallments ? 0 : Number(coupon?.discount || 0);
  const discountTotal = Math.max(0, originalTotal - subtotal + couponDiscount);
  const discountPercent = originalTotal > 0 ? Math.round((discountTotal / originalTotal) * 100) : 0;
  const summarySubtotal = Math.max(0, subtotal - couponDiscount);
  const paymentTotal = taxQuote ? taxQuote.totalMinor / 100 : displayedTotal;
  const totalLabel = payByInstallments
    ? 'Total due today'
    : `Total (${checkoutItems.length} ${checkoutItems.length === 1 ? (courseIds.length ? 'course' : 'item') : 'items'})`;

  return (
    <div className="min-h-screen bg-white font-['DM_Sans',_sans-serif] text-[#29283a]">
      <Navbar />
      <main className="customer-page-main min-h-[calc(100vh-250px)]">
        <Link className="inline-flex items-center gap-2 text-sm font-semibold text-[#7A1F2B] no-underline" to="/cart"><ArrowLeft size={16} />Back to cart</Link>
        <header className="mt-5 max-w-3xl">
          <h1 className="m-0 font-[Manrope] text-2xl font-bold leading-tight text-slate-900">Checkout</h1>
        </header>
        <div className={`mt-6 grid items-start gap-6 ${!paid && !pendingPayment && cart.length > 0 ? 'lg:grid-cols-[minmax(0,1fr)_350px]' : ''}`}>
          <div className="min-w-0">
            <section className="w-full" aria-labelledby="billing-address-heading">
              <h2 id="billing-address-heading" className="mb-4 text-xl font-bold text-slate-900">Billing address</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-semibold text-slate-900">
                  <span className="mb-1.5 block">Country</span>
                  <span className="relative block">
                    <Globe className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-700" size={18} aria-hidden="true" />
                    <select className="h-12 w-full appearance-none border border-slate-300 bg-white pl-12 pr-10 text-base font-normal text-slate-700 focus:border-[#7A1F2B] focus:outline-none focus:ring-1 focus:ring-[#7A1F2B]" defaultValue="India" aria-label="Country">
                      <option value="India">India</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-700" size={18} aria-hidden="true" />
                  </span>
                </label>
                <label className="block text-sm font-semibold text-slate-900">
                  <span className="mb-1.5 block">State / Union Territory</span>
                  <span className="relative block">
                    <select
                      className="h-12 w-full appearance-none border border-slate-300 bg-white px-4 pr-10 text-base font-normal text-slate-700 focus:border-[#7A1F2B] focus:outline-none focus:ring-1 focus:ring-[#7A1F2B]"
                      value={billingState}
                      onChange={(event) => { setBillingState(event.target.value); setTaxQuote(null); setTaxQuoteError(''); setError(''); }}
                    >
                      <option value="">Select a state or union territory</option>
                      {indianStatesAndTerritories.map((state) => <option key={state.code} value={state.code}>{state.name}</option>)}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-700" size={18} aria-hidden="true" />
                  </span>
                </label>
              </div>
              <p className="mb-0 mt-3 text-sm leading-6 text-slate-500">SCS Academy is required by law to collect applicable transaction taxes for purchases made in certain tax jurisdictions.</p>
            </section>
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
              <section className="mt-6 border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                <h2 className="m-0 text-lg font-bold">Order summary <span className="text-sm font-normal text-slate-500">({cart.length} {cart.length === 1 ? 'item' : 'items'})</span></h2>
                <div className="mt-4 divide-y divide-slate-100">
                  {checkoutItems.map((item) => (
                    <article className="flex items-center gap-4 py-4 first:pt-0" key={item.id}>
                      {item.image && <img className="h-16 w-24 object-cover" src={item.image} alt="" />}
                      <div className="min-w-0 flex-1">
                        <strong className="block text-sm"><CourseTitle title={item.title} course={item} /></strong>
                        <span className="text-xs text-slate-500">{item.category} · {item.level}</span>
                      </div>
                      <div className="shrink-0 text-right">
                        <strong className="block text-sm">₹{Number(item.price).toLocaleString('en-IN')}</strong>
                        {Number(item.originalPrice) > Number(item.price) && (
                          <del className="block text-xs text-slate-400">₹{Number(item.originalPrice).toLocaleString('en-IN')}</del>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
                {unsupportedCartItems.length > 0 && <p className="bg-amber-50 p-3 text-xs text-amber-900">Some items in the cart are not available for secure online checkout. Remove those items from your cart to continue.</p>}
                {installmentEligible && (
                  <fieldset className="mt-6 space-y-3 border-t border-slate-100 pt-5">
                    <legend className="pr-3 text-sm font-bold">Choose payment option</legend>
                    <PaymentOption
                      checked={!payByInstallments}
                      onChange={() => { setPayByInstallments(false); setTaxQuote(null); setTaxQuoteError(''); setError(''); }}
                      title="Pay full amount"
                      description={`₹${subtotal.toLocaleString('en-IN')} one-time payment. Coupons can be applied.`}
                    />
                    <PaymentOption
                      checked={payByInstallments}
                      onChange={() => { setPayByInstallments(true); setCoupon(null); setCouponCode(''); setTaxQuote(null); setTaxQuoteError(''); setError(''); }}
                      title="Pay in installments"
                      badge={`${fullInstallmentCount} installments`}
                      description={`₹${Math.min(installmentAmount, subtotal).toLocaleString('en-IN')} course installment; applicable tax is calculated for each installment and included in the amount due. The next installment is due after 30 days. Coupons are not applicable.`}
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
                              {step.taxMinor > 0 && <p className="m-0 text-[11px] text-slate-500">Includes {formatRupees(step.taxMinor / 100)} tax</p>}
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
            )}
          </div>
          {!paid && !pendingPayment && cart.length > 0 && (
            <aside className="sticky top-44 self-start border border-slate-200 bg-[#f7f8fa] p-5 shadow-sm">
              <h2 className="m-0 font-[Manrope] text-xl font-bold">Order summary</h2>
              <div className="mt-5 space-y-3 text-sm">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4">
                  <span>Original Price:</span>
                  <span className="text-right">{formatRupees(originalTotal)}</span>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4">
                  <span>Discounts ({discountPercent}% Off):</span>
                  <span className="text-right">-{formatRupees(discountTotal)}</span>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 border-t border-slate-300 pt-3 font-bold">
                  <span>Subtotal:</span>
                  <span className="text-right">{formatRupees(summarySubtotal)}</span>
                </div>
                {payByInstallments && (
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 text-slate-600">
                    <span>Installment amount:</span>
                    <span className="text-right">{formatRupees(installmentPaymentAmount)}</span>
                  </div>
                )}
                {billingState && taxQuoteLoading && (
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 text-slate-600">
                    <span>Tax:</span>
                    <span className="text-right">Calculating…</span>
                  </div>
                )}
                {billingState && taxQuote?.taxApplicable && (
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 text-slate-600">
                    <span>Tax ({(taxQuote.rateBasisPoints / 100).toLocaleString('en-IN')}{taxQuote.priceBasis === 'inclusive' ? '% included' : '%'}):</span>
                    <span className="text-right">
                      {taxQuote.priceBasis === 'exclusive' ? '+' : ''}{formatRupees(taxQuote.taxMinor / 100)}
                    </span>
                  </div>
                )}
                {taxQuoteError && billingState && <p className="m-0 text-xs text-red-700" role="alert">{taxQuoteError}</p>}
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 border-t border-slate-300 pt-4 text-base font-bold">
                  <span>{totalLabel}:</span>
                  <span className="text-right">{formatRupees(paymentTotal)}</span>
                </div>
              </div>
              <button className="mt-5 flex min-h-11 w-full items-center justify-center gap-2 bg-[#7A1F2B] px-4 text-sm font-bold text-white hover:bg-[#641a25] disabled:opacity-50" onClick={pendingPayment ? () => verifyPayment(pendingPayment) : startCheckout} disabled={busy || installmentLoading || installmentNotDue || (payByInstallments && !installmentPaymentAmount) || (installmentCourseId && !installmentDetails) || unsupportedCartItems.length > 0 || (!courseIds.length && !mockInterviewIds.length) || (!pendingPayment && billingState && (taxQuoteLoading || !taxQuote || Boolean(taxQuoteError)))}>
                {busy ? <LoaderCircle className="animate-spin" size={17} /> : pendingPayment ? <LoaderCircle size={17} /> : <CreditCard size={17} />}{busy ? 'Confirming payment…' : pendingPayment ? 'Retry payment confirmation' : payByInstallments ? `Pay ${formatRupees(paymentTotal)} installment` : paymentTotal === 0 && coupon ? 'Redeem coupon' : paymentTotal === 0 ? 'Complete free purchase' : `Pay securely · ${formatRupees(paymentTotal)}`}
              </button>
              <p className="mt-3 flex items-center justify-center gap-1 text-[11px] text-slate-500"><LockKeyhole size={12} />Encrypted payment · Razorpay</p>
              <p className="mt-4 text-xs leading-5 text-slate-500">By completing your purchase, you agree to these <Link className="text-[#7A1F2B] underline" to="/terms-and-conditions">Terms and Conditions</Link>.</p>
            </aside>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default CheckoutPage;