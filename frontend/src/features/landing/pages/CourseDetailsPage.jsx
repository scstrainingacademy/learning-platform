import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, BookOpen, Check, Clock3, GraduationCap, Heart,
  LoaderCircle, LockKeyhole, PlayCircle, ShieldCheck, Star, Users,
} from 'lucide-react';
import Navbar from '../components/Navbar.jsx';
import Footer from '../components/Footer.jsx';
import { getJson } from '../../../services/api.js';
import { addToCart, getCart } from '../../../services/cart.js';
import { getWishlist, subscribeToWishlist, toggleWishlist } from '../../../services/wishlist.js';

function CourseDetailsPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const courseId = Number(slug);
  const [course, setCourse] = useState(null);
  const [sections, setSections] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [enrolled, setEnrolled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [curriculumError, setCurriculumError] = useState('');
  const [reviewsError, setReviewsError] = useState('');
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [actionMessage, setActionMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const [openSection, setOpenSection] = useState('');

  useEffect(() => {
    let active = true;
    if (!Number.isSafeInteger(courseId) || courseId < 1) {
      setError('Course not found.');
      setLoading(false);
      return () => { active = false; };
    }

    async function loadCourse() {
      setLoading(true);
      setError('');
      setCurriculumError('');
      setReviewsError('');
      try {
        const catalog = await getJson('/api/courses');
        if (!Array.isArray(catalog)) throw new Error('The course catalog response was invalid.');
        const selectedCourse = catalog.find((item) => Number(item.id) === courseId);
        if (!selectedCourse) throw new Error('Course not found.');
        if (!Number.isFinite(Number(selectedCourse.price)) || Number(selectedCourse.price) < 0) {
          throw new Error('Course pricing information is unavailable.');
        }
        if (!active) return;
        setCourse(selectedCourse);

        const [curriculumResult, reviewsResult] = await Promise.allSettled([
          getJson(`/api/platform/courses/${courseId}/content`),
          getJson(`/api/platform/courses/${courseId}/reviews`),
        ]);
        if (!active) return;
        if (curriculumResult.status === 'fulfilled') {
          if (Array.isArray(curriculumResult.value.sections)) {
            setSections(curriculumResult.value.sections.map((section) => ({
              ...section,
              lessons: Array.isArray(section.lessons) ? section.lessons : [],
            })));
          } else {
            setCurriculumError('The server returned an invalid course curriculum.');
          }
          setEnrolled(curriculumResult.value.enrolled === true);
        } else {
          setCurriculumError(curriculumResult.reason.message);
        }
        if (reviewsResult.status === 'fulfilled') {
          if (Array.isArray(reviewsResult.value.reviews)) {
            setReviews(reviewsResult.value.reviews);
          } else {
            setReviewsError('The server returned an invalid reviews response.');
          }
        } else {
          setReviewsError(reviewsResult.reason.message);
        }
      } catch (requestError) {
        if (active) setError(requestError.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadCourse();
    return () => { active = false; };
  }, [courseId]);

  useEffect(() => {
    if (!course) return undefined;
    const updateWishlist = (wishlist) => setIsWishlisted(wishlist.some((item) => item.id === `catalog-${course.id}`));
    try {
      updateWishlist(getWishlist());
    } catch (wishlistError) {
      setActionError(wishlistError.message);
    }
    return subscribeToWishlist(updateWishlist);
  }, [course]);

  const cartItem = course && {
    ...course,
    cartId: `catalog-${course.id}`,
    productType: 'course',
    category: course.category,
    hours: `${Number(course.lessons) || 0} lessons`,
    description: course.description || `A ${course.level || 'guided'} course in ${course.category}.`,
  };
  const currentPrice = Number(course?.price);
  const oldPrice = Number(course?.oldPrice);
  const hasDiscount = Number.isFinite(oldPrice) && oldPrice > currentPrice;
  const discountPercent = hasDiscount ? Math.round(((oldPrice - currentPrice) / oldPrice) * 100) : 0;
  const rating = Number(course?.rating);
  const hasRating = Number.isFinite(rating) && rating > 0;
  const learnerCount = String(course?.students || '');
  const hasLearners = learnerCount !== '' && learnerCount !== '0';

  const addCourseToCart = () => {
    setActionError('');
    setActionMessage('');
    try {
      if (getCart().some((item) => item.id === `catalog-${course.id}`)) {
        setActionMessage('This course is already in your cart.');
        return;
      }
      addToCart(cartItem);
      setActionMessage('Course added to your cart.');
    } catch (requestError) {
      setActionError(requestError.message);
    }
  };

  const buyNow = () => {
    setActionError('');
    try {
      addToCart(cartItem);
      navigate('/checkout');
    } catch (requestError) {
      setActionError(requestError.message);
    }
  };

  const toggleCourseWishlist = () => {
    setActionError('');
    setActionMessage('');
    try {
      const wishlist = toggleWishlist(cartItem);
      setIsWishlisted(wishlist.some((item) => item.id === `catalog-${course.id}`));
      setActionMessage(isWishlisted ? 'Course removed from your wishlist.' : 'Course saved to your wishlist.');
    } catch (requestError) {
      setActionError(requestError.message);
    }
  };

  const openCurriculum = () => navigate(`/learn/catalog-${course.id}`);

  return (
    <div className="min-h-screen bg-white font-['DM_Sans',_sans-serif] text-[#29283a]">
      <Navbar />
      {loading ? (
        <main className="grid min-h-[55vh] place-items-center">
          <p className="flex items-center gap-2 text-sm text-slate-600" role="status">
            <LoaderCircle className="animate-spin text-[#7A1F2B]" size={18} /> Loading course details…
          </p>
        </main>
      ) : error ? (
        <main className="customer-page-main grid min-h-[55vh] place-items-center text-center">
          <div>
            <h1 className="customer-page-title">{error === 'Course not found.' ? error : 'Course details could not be loaded'}</h1>
            {error !== 'Course not found.' && <p className="text-sm text-red-700" role="alert">{error}</p>}
            <Link className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#7A1F2B] px-4 py-2.5 text-sm font-bold text-white no-underline" to="/courses">
              <ArrowLeft size={16} /> Browse courses
            </Link>
          </div>
        </main>
      ) : (
        <>
          <div className="relative -mt-[96px] pt-[96px] max-[980px]:-mt-[78px] max-[980px]:pt-[78px]">
            <div aria-hidden="true" className="absolute left-1/2 top-0 h-[526px] w-screen -translate-x-1/2 bg-[linear-gradient(120deg,#321019_0%,#641f2a_62%,#8d392c_100%)] max-[980px]:h-[506px]" />
            <div className="relative z-10 mx-auto grid max-w-[1180px] grid-cols-1 px-5 sm:px-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-x-8">
              <section className="relative z-10 text-white lg:col-start-1 lg:col-span-2 lg:row-start-1">
                <div className="py-9 sm:py-12 lg:min-h-[430px] lg:w-[calc(100%-400px)] lg:py-12">
                <nav className="mb-5 flex flex-wrap items-center gap-2 text-xs font-semibold text-white/75" aria-label="Breadcrumb">
                  <Link className="text-white/75 no-underline hover:text-white" to="/courses">Courses</Link>
                  <span aria-hidden="true">/</span>
                  <span>{course.category}</span>
                </nav>
                <div className="mb-4 flex flex-wrap gap-2">
                  {course.category && <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-bold">{course.category}</span>}
                  {course.level && <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-bold">{course.level}</span>}
                </div>
                <h1 className="m-0 max-w-3xl font-[Manrope] text-[clamp(1.5rem,2.8vw,2rem)] font-extrabold leading-[1.08] tracking-[-.04em]">{course.detailsPageHeading || course.title}</h1>
                <p className="mb-0 mt-5 max-w-2xl text-[15px] leading-7 text-white/80">
                  {course.detailsPageSubheading || course.description || `A structured ${course.level || ''} ${course.category} course with ${Number(course.lessons) || 0} lessons, led by ${course.instructor || 'SCS Academy'}.`}
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-white/85">
                  {hasRating ? (
                    <span className="inline-flex items-center gap-1.5"><Star size={16} className="fill-amber-300 text-amber-300" /><strong className="text-white">{rating.toFixed(1)}</strong><span>course rating</span></span>
                  ) : <span className="rounded-md bg-[#f7c873] px-2.5 py-1 text-xs font-bold text-[#3b111b]">New course</span>}
                  {hasLearners && <span className="inline-flex items-center gap-1.5"><Users size={16} />{learnerCount} learners</span>}
                  {course.updatedAt && <span>Updated {new Date(course.updatedAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}</span>}
                </div>
                <p className="mb-0 mt-5 text-sm text-white/80">
                  Created by <strong className="text-white">{course.instructor || 'SCS Academy'}</strong>
                </p>
              </div>
              </section>
              <aside className="relative z-20 mt-2 translate-x-4 overflow-hidden border border-white/20 bg-white text-[#29283a] shadow-[0_20px_55px_#19060b55] sm:translate-x-6 lg:sticky lg:top-[96px] lg:col-start-2 lg:row-start-1 lg:row-span-3 lg:mt-8 lg:w-[360px] lg:translate-x-0 lg:self-start">
                <div className="relative aspect-video bg-[#2b1018]">
                  {course.image
                    ? <img className="h-full w-full object-cover" src={course.image} alt={`${course.title} course cover`} />
                    : <div className="grid h-full place-items-center text-white"><GraduationCap size={56} /></div>}
                  <button type="button" className="absolute inset-0 grid place-items-center bg-[#18080d55] text-white" onClick={openCurriculum} aria-label="Preview course curriculum">
                    <span className="grid size-14 place-items-center rounded-full bg-white text-[#7A1F2B] shadow-lg"><PlayCircle size={30} /></span>
                    <span className="absolute bottom-4 text-sm font-bold">Preview course curriculum</span>
                  </button>
                </div>
                <div className="p-5">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <strong className="text-3xl font-extrabold text-[#252330]">₹{Number.isFinite(currentPrice) ? currentPrice.toLocaleString('en-IN') : '0'}</strong>
                    {hasDiscount && <del className="text-sm text-[#858392]">₹{oldPrice.toLocaleString('en-IN')}</del>}
                    {discountPercent > 0 && <span className="rounded bg-[#f9e6d9] px-2 py-1 text-xs font-bold text-[#7A1F2B]">{discountPercent}% off</span>}
                  </div>
                  <p className="mb-0 mt-1 text-xs text-[#747280]">One-time purchase · Course access in your account</p>
                  <div className="mt-4 grid gap-2.5">
                    <button type="button" className="min-h-12 bg-[#7A1F2B] px-4 text-sm font-bold text-white transition-colors hover:bg-[#641a25]" onClick={buyNow}>Buy this course</button>
                    <button type="button" className="min-h-12 border border-[#7A1F2B] bg-white px-4 text-sm font-bold text-[#7A1F2B] transition-colors hover:bg-[#f8f2f1]" onClick={addCourseToCart}>Add to cart</button>
                  </div>
                  <button type="button" className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 border border-[#dedce3] px-4 text-sm font-semibold text-[#403d4a] hover:border-[#7A1F2B] hover:text-[#7A1F2B]" onClick={toggleCourseWishlist} aria-pressed={isWishlisted}>
                    <Heart size={16} fill={isWishlisted ? 'currentColor' : 'none'} />{isWishlisted ? 'Saved to wishlist' : 'Save to wishlist'}
                  </button>
                  {actionMessage && <p className="mb-0 mt-3 text-center text-xs font-semibold text-emerald-700" role="status">{actionMessage}</p>}
                  {actionError && <p className="mb-0 mt-3 text-center text-xs font-semibold text-red-700" role="alert">{actionError}</p>}
                  <div className="mt-4 space-y-2 border-t border-[#eceaf0] pt-4 text-xs text-[#5f5c69]">
                    <p className="m-0 flex items-center gap-2"><ShieldCheck size={15} className="text-[#7A1F2B]" />Secure checkout and account access</p>
                    <p className="m-0 flex items-center gap-2"><BookOpen size={15} className="text-[#7A1F2B]" />{Number(course.lessons) || 0} lessons included</p>
                  </div>
                </div>
              </aside>

              <section className="pt-6 sm:pt-8 lg:col-start-1 lg:row-start-2" aria-label="Course highlights">
            <div className="grid border border-[#e7e5ed] bg-white shadow-[0_8px_24px_#2115190b] sm:grid-cols-2 lg:grid-cols-4">
              <div className="border-b border-[#eceaf0] p-4 sm:border-r lg:border-b-0">
                <p className="m-0 text-[10px] font-bold uppercase tracking-[.13em] text-[#8a8792]">SCS Academy</p>
                <p className="mb-0 mt-1 text-sm font-bold text-[#29283a]">Expert-led learning</p>
              </div>
              <div className="border-b border-[#eceaf0] p-4 lg:border-b-0 lg:border-r">
                <p className="m-0 text-[10px] font-bold uppercase tracking-[.13em] text-[#8a8792]">Course rating</p>
                <p className="mb-0 mt-1 flex items-center gap-1.5 text-sm font-bold text-[#29283a]">
                  {hasRating ? <><Star size={15} className="fill-amber-400 text-amber-500" />{rating.toFixed(1)} / 5</> : 'Recently added'}
                </p>
              </div>
              <div className="border-b border-[#eceaf0] p-4 sm:border-b-0 sm:border-r">
                <p className="m-0 text-[10px] font-bold uppercase tracking-[.13em] text-[#8a8792]">Learners</p>
                <p className="mb-0 mt-1 text-sm font-bold text-[#29283a]">{hasLearners ? learnerCount : 'Enrollment open'}</p>
              </div>
              <div className="p-4">
                <p className="m-0 text-[10px] font-bold uppercase tracking-[.13em] text-[#8a8792]">Course content</p>
                <p className="mb-0 mt-1 text-sm font-bold text-[#29283a]">{Number(course.lessons) || 0} lessons</p>
              </div>
            </div>
          </section>

          <main className="py-9 sm:py-12 lg:col-start-1 lg:row-start-3">
            <div className="max-w-[780px] space-y-9">
                <section className="border border-[#e7e5ed] p-5 sm:p-7">
                  <h2 className="m-0 font-[Manrope] text-xl font-bold text-[#202330]">Course overview</h2>
                  <p className="mb-0 mt-3 text-sm leading-7 text-[#686674]">
                    {course.description || `Explore ${course.category} through a structured ${course.level || 'guided'} program led by ${course.instructor || 'SCS Academy'}. The course is organized into ${Number(course.lessons) || 0} lessons and can be accessed from your learning dashboard after enrollment.`}
                  </p>
                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    {[
                      ['Learning level', course.level || 'All levels'],
                      ['Course length', course.duration || 'Self-paced'],
                      ['Lessons', String(Number(course.lessons) || 0)],
                      ['Instructor', course.instructor || 'SCS Academy'],
                    ].map(([label, value]) => (
                      <div className="flex items-start gap-3 border-t border-[#efedf2] py-3" key={label}>
                        <Check size={16} className="mt-0.5 shrink-0 text-[#7A1F2B]" />
                        <p className="m-0 text-sm text-[#686674]"><strong className="text-[#29283a]">{label}:</strong> {value}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <section id="course-curriculum">
                  <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#e7e5ed] pb-4">
                    <div>
                      <h2 className="m-0 font-[Manrope] text-xl font-bold text-[#202330]">Course curriculum</h2>
                      <p className="mb-0 mt-1 text-sm text-[#777582]">
                        {sections.length
                          ? `${sections.length} ${sections.length === 1 ? 'section' : 'sections'} · ${enrolled ? 'Full curriculum' : 'Available previews'}`
                          : 'Explore the course structure'}
                      </p>
                    </div>
                    {sections.length > 0 && (
                      <button type="button" className="text-xs font-bold text-[#7A1F2B] hover:underline" onClick={() => setOpenSection(openSection ? '' : sections[0].id)}>
                        {openSection ? 'Collapse sections' : 'Preview curriculum'}
                      </button>
                    )}
                  </div>
                  {curriculumError ? (
                    <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="alert">
                      Course structure could not be loaded: {curriculumError} You can still add the course to your cart or contact <Link className="font-semibold underline" to="/support">support</Link>.
                    </p>
                  ) : sections.length ? (
                    <div className="mt-4 divide-y divide-[#e7e5ed] border border-[#e7e5ed]">
                      {sections.map((section, index) => {
                        const expanded = openSection === section.id;
                        return (
                          <article key={section.id} className="bg-white">
                            <button
                              type="button"
                              className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left hover:bg-[#faf8f8] sm:px-5"
                              aria-expanded={expanded}
                              onClick={() => setOpenSection(expanded ? '' : section.id)}
                            >
                              <span className="grid size-8 shrink-0 place-items-center bg-[#f5e9e7] text-xs font-bold text-[#7A1F2B]">{index + 1}</span>
                              <span className="min-w-0 flex-1">
                                <strong className="block text-sm text-[#29283a]">{section.title}</strong>
                                <span className="mt-1 block text-xs text-[#777582]">{section.lessons.length} {section.lessons.length === 1 ? 'lesson' : 'lessons'}{!enrolled && ' available to preview'}</span>
                              </span>
                              <span className={`text-xl leading-none text-[#7A1F2B] transition-transform ${expanded ? 'rotate-45' : ''}`} aria-hidden="true">+</span>
                            </button>
                            {expanded && (
                              <div className="divide-y divide-[#f0eef2] border-t border-[#eceaf0] px-4 sm:px-5">
                                {section.lessons.map((lesson) => (
                                  <div className="flex flex-wrap items-center justify-between gap-3 py-3" key={lesson.id}>
                                    <span className="flex min-w-0 items-center gap-2.5 text-sm text-[#44414e]">
                                      <PlayCircle size={16} className="shrink-0 text-[#7A1F2B]" />
                                      <span>{lesson.title}</span>
                                    </span>
                                    {lesson.durationMinutes > 0 && <span className="text-xs text-[#858392]">{lesson.durationMinutes} min</span>}
                                  </div>
                                ))}
                                {!section.lessons.length && <p className="py-3 text-sm text-[#777582]">Enroll to unlock this section.</p>}
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="mt-4 border border-[#e7e5ed] p-5">
                      <p className="m-0 text-sm text-[#686674]">The instructor is preparing the course curriculum.</p>
                    </div>
                  )}
                  {!enrolled && !curriculumError && (
                    <p className="mb-0 mt-3 flex items-start gap-2 text-xs leading-5 text-[#777582]">
                      <LockKeyhole size={14} className="mt-0.5 shrink-0 text-[#7A1F2B]" />
                      Enroll to unlock all lessons and continue learning from your dashboard.
                    </p>
                  )}
                </section>

                <section>
                  <h2 className="m-0 border-b border-[#e7e5ed] pb-4 font-[Manrope] text-xl font-bold text-[#202330]">Learner reviews</h2>
                  {reviewsError ? (
                    <p className="mt-4 text-sm text-red-700" role="alert">Reviews could not be loaded: {reviewsError}</p>
                  ) : reviews.length ? (
                    <div className="divide-y divide-[#eceaf0]">
                      {reviews.slice(0, 5).map((review) => (
                        <article className="py-4" key={review.id}>
                          <p className="m-0 flex items-center gap-2 text-sm font-bold text-[#29283a]">
                            <span className="flex items-center gap-1 text-[#8a5a00]"><Star size={14} className="fill-amber-400 text-amber-500" />{review.rating}/5</span>
                            <span className="font-medium text-[#686674]">· {review.userName}</span>
                          </p>
                          <p className="mb-0 mt-2 whitespace-pre-wrap text-sm leading-6 text-[#686674]">{review.body}</p>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p className="mb-0 mt-4 text-sm text-[#686674]">There are no approved reviews for this course yet.</p>
                  )}
                </section>
            </div>
          </main>
            </div>
          </div>
          <Footer />
        </>
      )}
    </div>
  );
}

export default CourseDetailsPage;
