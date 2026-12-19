import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Download, FileText, LoaderCircle, Search } from 'lucide-react';
import Navbar from '../../landing/components/Navbar.jsx';
import Footer from '../../landing/components/Footer.jsx';
import { getBlob, getJson } from '../../../services/api.js';

function PurchaseHistoryPage() {
  const [orders, setOrders] = useState([]);
  const [courses, setCourses] = useState([]);
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showDateRange, setShowDateRange] = useState(false);
  const pageSize = 5;

  const loadOrders = useCallback(() => {
    setLoading(true);
    Promise.all([
      getJson('/api/payments/my-orders'),
      getJson('/api/courses').catch(() => []),
    ])
      .then(([result, courseResult]) => {
        setOrders(result.orders);
        setCourses(Array.isArray(courseResult) ? courseResult : []);
        setCurrentPage(1);
        setError('');
      })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (localStorage.getItem('scs_session_token')) loadOrders();
    else {
      setLoading(false);
      window.dispatchEvent(new CustomEvent('scs-auth', { detail: 'login' }));
    }
    window.addEventListener('scs-auth-state', loadOrders);
    return () => window.removeEventListener('scs-auth-state', loadOrders);
  }, [loadOrders]);

  const viewReceipt = async (id) => {
    setError('');
    try {
      const billing = await getJson(`/api/payments/my-orders/${encodeURIComponent(id)}/billing`);
      const document = billing.documents?.[0];
      if (!document) {
        const legacy = await getJson(`/api/payments/my-orders/${encodeURIComponent(id)}/receipt`);
        setReceipt(legacy.receipt);
        setError('The archived PDF is preparing. This legacy printable receipt is available now.');
        return;
      }
      const blob = await getBlob(`/api/payments/my-orders/${encodeURIComponent(id)}/documents/${encodeURIComponent(document.id)}/pdf?inline=1`);
      const objectUrl = URL.createObjectURL(blob);
      window.open(objectUrl, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
      setReceipt(billing.order);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const courseImageById = useMemo(() => new Map(
    courses.map((course) => [String(course.id), course.image]),
  ), [courses]);
  const courseByTitle = useMemo(() => new Map(
    courses.map((course) => [String(course.title).trim().toLowerCase(), course]),
  ), [courses]);

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();
    return orders.filter((order) => {
      const titles = (order.itemTitles || order.courseTitles || []).join(' ');
      const matchesSearch = !query
        || titles.toLowerCase().includes(query)
        || String(order.razorpayOrderId || '').toLowerCase().includes(query);
      const matchesStatus = statusFilter === 'all'
        || String(order.status).toLowerCase() === statusFilter;
      const orderTime = order.createdAt ? new Date(order.createdAt).getTime() : 0;
      const fromTime = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : 0;
      const toTime = dateTo ? new Date(`${dateTo}T23:59:59`).getTime() : Number.POSITIVE_INFINITY;
      return matchesSearch && matchesStatus && orderTime >= fromTime && orderTime <= toTime;
    });
  }, [orders, search, statusFilter, dateFrom, dateTo]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, dateFrom, dateTo]);

  const pageCount = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const visibleOrders = filteredOrders.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const totalSpent = orders
    .filter((order) => ['paid', 'partially_refunded', 'refunded'].includes(order.status))
    .reduce((sum, order) => sum + Number(order.amount || 0), 0);
  const successfulPurchases = orders.filter((order) => ['paid', 'partially_refunded', 'refunded'].includes(order.status)).length;
  const refundTotal = orders.reduce((sum, order) => sum + Number(order.refundedAmount || 0), 0);

  const getCourseInfo = (order) => {
    const courseItem = order.courseItems?.find((item) =>
      item.courseId && (item.image || courseImageById.has(String(item.courseId))),
    );
    if (courseItem) {
      const catalogCourse = courseImageById.has(String(courseItem.courseId))
        ? courses.find((course) => String(course.id) === String(courseItem.courseId))
        : courseByTitle.get(String(courseItem.title).trim().toLowerCase());
      return {
        title: courseItem.title || catalogCourse?.title || 'Course',
        image: courseItem.image || catalogCourse?.image || courseImageById.get(String(courseItem.courseId)) || null,
      };
    }
    const title = (order.itemTitles || order.courseTitles || []).find(Boolean) || 'Course';
    const catalogCourse = courseByTitle.get(String(title).trim().toLowerCase());
    return {
      title: catalogCourse?.title || title,
      image: catalogCourse?.image || null,
    };
  };

  const formatDate = (value) => value
    ? new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : '—';

  return (
    <div className="min-h-screen bg-[#fbfbfc] font-['DM_Sans',_sans-serif] text-slate-900">
      <Navbar />
      <main className="customer-page-main">
        <div>
          <h1 className="customer-page-title">Purchase History</h1>
          <p className="mt-1 text-sm text-[#686674]">Manage your course purchases, payments and invoices.</p>
        </div>
        {error && <p className="mt-4 text-sm text-red-800" role="alert">{error}</p>}

        <div className="mt-7 grid gap-4 sm:grid-cols-3">
          {[
            { label: 'Total spent', value: `₹${totalSpent.toLocaleString('en-IN')}` },
            { label: 'Successful purchases', value: String(successfulPurchases) },
            { label: 'Refunds', value: `₹${refundTotal.toLocaleString('en-IN')}` },
          ].map((card) => (
            <section key={card.label} className="relative overflow-hidden rounded-lg border border-[#e5e5e7] bg-white px-5 py-4 shadow-[0_1px_2px_rgba(16,24,40,.02)] before:absolute before:inset-y-3 before:left-0 before:w-[3px] before:rounded-r before:bg-[#a64d18]">
              <p className="m-0 text-xs text-[#777582]">{card.label}</p>
              <strong className="mt-1 block text-xl font-extrabold text-[#24232d]">{card.value}</strong>
            </section>
          ))}
        </div>

        <section className="mt-6 overflow-visible rounded-lg border border-[#e5e5e7] bg-white shadow-[0_1px_3px_rgba(16,24,40,.04)]">
          <div className="border-b border-[#ececf0] px-5 py-5">
            <h2 className="m-0 text-lg font-extrabold">Transactions</h2>
          </div>
          <div className="flex flex-wrap items-center gap-3 border-b border-[#ececf0] px-5 py-4">
            <label className="relative min-w-[240px] flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9b9aa3]" size={16} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} className="h-9 w-full rounded-md border border-[#dedee4] pl-9 pr-3 text-sm outline-none placeholder:text-[#a3a3aa] focus:border-[#a64d18] focus:ring-2 focus:ring-[#a64d18]/10" placeholder="Search course or order ID" />
            </label>
            <label className="relative">
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-9 appearance-none rounded-md border border-[#dedee4] bg-white pl-3 pr-8 text-sm text-[#464553] outline-none focus:border-[#a64d18]">
                <option value="all">All statuses</option>
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
                <option value="refunded">Refunded</option>
                <option value="partially_refunded">Partially refunded</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[#777582]" size={14} />
            </label>
            <div className="relative">
              <button type="button" onClick={() => setShowDateRange((visible) => !visible)} className="flex h-9 items-center gap-2 rounded-md border border-[#dedee4] px-3 text-sm text-[#464553]">
                <CalendarDays size={14} /> {dateFrom || dateTo ? 'Date range set' : 'Select date range'} <ChevronDown size={14} />
              </button>
              {showDateRange && (
                <div className="absolute right-0 z-20 mt-2 w-[280px] rounded-lg border border-[#e1e1e5] bg-white p-3 shadow-lg">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-xs text-[#777582]">From<input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} className="mt-1 h-9 w-full rounded border border-[#dedee4] px-2 text-sm" /></label>
                    <label className="text-xs text-[#777582]">To<input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} className="mt-1 h-9 w-full rounded border border-[#dedee4] px-2 text-sm" /></label>
                  </div>
                  <button type="button" onClick={() => { setDateFrom(''); setDateTo(''); setShowDateRange(false); }} className="mt-3 text-xs font-bold text-[#7A1F2B]">Clear dates</button>
                </div>
              )}
            </div>
          </div>

          {loading ? (
            <p className="flex items-center justify-center gap-2 px-5 py-12 text-sm text-slate-500"><LoaderCircle className="animate-spin" size={16} />Loading purchases…</p>
          ) : filteredOrders.length ? (
            <>
              <div className="hidden overflow-x-auto md:block">
                <div className="min-w-[760px]">
                  <div className="grid grid-cols-[minmax(300px,2.2fr)_120px_120px_90px_110px_120px] items-center border-b border-[#ececf0] px-5 py-3 text-xs font-bold text-[#34333d]">
                    <span>Course</span><span>Order ID</span><span>Purchase date</span><span>Amount</span><span>Status</span><span className="text-right">Invoice</span>
                  </div>
                  {visibleOrders.map((order) => {
                    const courseInfo = getCourseInfo(order);
                    const title = courseInfo.title;
                    const hasReceipt = ['paid', 'partially_refunded', 'refunded'].includes(order.status);
                    const status = String(order.status).replaceAll('_', ' ');
                    const image = courseInfo.image;
                    return (
                      <article key={order.razorpayOrderId} className="grid grid-cols-[minmax(300px,2.2fr)_120px_120px_90px_110px_120px] items-center border-b border-[#f0f0f2] px-5 py-3 text-xs last:border-b-0">
                        <div className="flex min-w-0 items-center gap-3 pr-4">
                          {image ? <img src={image} alt="" className="h-12 w-[72px] shrink-0 rounded-sm object-cover" /> : <div className="grid h-12 w-[72px] shrink-0 place-items-center rounded-sm bg-[#f1edf0] text-[10px] font-bold text-[#7A1F2B]">SCS</div>}
                          <strong className="truncate font-bold text-[#25242d]" title={title}>{title}</strong>
                        </div>
                        <span className="text-[#5f5e69]">{order.razorpayOrderId || '—'}</span>
                        <span className="text-[#3f3e49]">{formatDate(order.createdAt)}</span>
                        <strong className="text-[#25242d]">₹{Number(order.amount || 0).toLocaleString('en-IN')}</strong>
                        <span>
                          {hasReceipt
                            ? <span className="inline-flex items-center gap-1 rounded-full bg-[#edf8f1] px-2 py-1 font-bold text-[#27905a]"><Check size={12} /> Paid</span>
                            : <span className="inline-flex rounded-full bg-[#f2f2f4] px-2 py-1 font-bold capitalize text-[#686774]">{status}</span>}
                        </span>
                        <div className="flex justify-end">
                          {hasReceipt ? (
                            <button type="button" onClick={() => viewReceipt(order.razorpayOrderId)} className="inline-flex items-center gap-1 rounded border-0 bg-transparent px-2 py-1 text-xs font-bold text-[#be5a18]"><Download size={13} /> Invoice</button>
                          ) : <span className="text-[#a2a1a8]">—</span>}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
              <div className="divide-y divide-[#eeeef1] md:hidden">
                {visibleOrders.map((order) => {
                  const courseInfo = getCourseInfo(order);
                  const title = courseInfo.title;
                  const image = courseInfo.image;
                  return (
                    <article key={order.razorpayOrderId} className="p-4">
                      <div className="flex gap-3">
                        <div className="h-16 w-20 shrink-0 overflow-hidden rounded">
                          {image ? <img src={image} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center bg-[#f1edf0] text-xs font-bold text-[#7A1F2B]">SCS</div>}
                        </div>
                        <div className="min-w-0">
                          <strong className="block text-sm">{title}</strong>
                          <p className="mt-1 text-xs text-[#777582]">{order.razorpayOrderId} · {formatDate(order.createdAt)}</p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
              <footer className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs">
                <p className="m-0 text-[#777582]">
                  Showing {filteredOrders.length ? (currentPage - 1) * pageSize + 1 : 0}–{Math.min(currentPage * pageSize, filteredOrders.length)} of {filteredOrders.length}
                </p>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={currentPage === 1} className="grid h-8 w-8 place-items-center rounded border border-[#dfdfe4] text-[#777582] disabled:opacity-40"><ChevronLeft size={15} /></button>
                  {Array.from({ length: pageCount }, (_, index) => index + 1).slice(0, 5).map((page) => (
                    <button key={page} type="button" onClick={() => setCurrentPage(page)} className={`h-8 min-w-8 rounded border px-2 ${page === currentPage ? 'border-[#e7a35f] bg-[#fff9f3] text-[#b04d12]' : 'border-[#dfdfe4] text-[#777582]'}`}>{page}</button>
                  ))}
                  <button type="button" onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))} disabled={currentPage === pageCount} className="grid h-8 w-8 place-items-center rounded border border-[#dfdfe4] text-[#777582] disabled:opacity-40"><ChevronRight size={15} /></button>
                </div>
              </footer>
            </>
          ) : (
            <section className="py-12 text-center"><FileText className="mx-auto text-slate-400" size={28} /><h2 className="mt-3 text-lg font-bold">No purchases found</h2><Link className="mt-2 inline-block text-sm font-semibold text-[#7A1F2B]" to="/courses">Explore courses</Link></section>
          )}
        </section>
        {receipt && <section className="receipt-print mt-7 border-t border-slate-200 pt-6">
          <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="m-0 text-xs font-bold uppercase tracking-wider text-[#7A1F2B]">{receipt.issuer} · Payment receipt</p><h2 className="mb-1 mt-2 text-xl font-bold">{receipt.status === 'refunded' ? 'Refunded purchase' : 'Payment received'}</h2><p className="m-0 text-sm text-slate-600">{receipt.paidAt ? new Date(receipt.paidAt).toLocaleString() : ''}</p></div><button className="print:hidden rounded-lg bg-[#7A1F2B] px-4 py-2 text-sm font-bold text-white" onClick={() => window.print()}>Print / Save PDF</button></div>
          <dl className="mt-5 grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2"><div><dt className="text-slate-500">Receipt</dt><dd className="m-0 break-all font-semibold">{receipt.receipt || receipt.razorpayOrderId}</dd></div><div><dt className="text-slate-500">Payment ID</dt><dd className="m-0 break-all font-semibold">{receipt.razorpayPaymentId || 'No gateway payment ID'}</dd></div><div><dt className="text-slate-500">Items</dt><dd className="m-0 font-semibold">{(receipt.itemTitles || receipt.courseTitles || []).join(', ')}</dd></div><div><dt className="text-slate-500">Paid</dt><dd className="m-0 font-semibold">₹{Number(receipt.amount).toLocaleString('en-IN')} {receipt.currency}</dd></div>{receipt.discount > 0 && <div><dt className="text-slate-500">Discount</dt><dd className="m-0 font-semibold">₹{Number(receipt.discount).toLocaleString('en-IN')} ({receipt.couponCode})</dd></div>}</dl>
        </section>}
      </main>
      <Footer />
    </div>
  );
}

export default PurchaseHistoryPage;
