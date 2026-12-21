import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, LoaderCircle, MoreVertical, Star, X } from 'lucide-react';
import Navbar from '../../landing/components/Navbar.jsx';
import Footer from '../../landing/components/Footer.jsx';
import { deleteJson, getJson, postJson } from '../../../services/api.js';
import CourseTitle from '../../landing/components/CourseTitle.jsx';

const ratingLabel = (value) => {
  if (value <= 0.5) return 'Poor';
  if (value <= 1.5) return 'Awful / Poor';
  if (value <= 2.5) return 'Average, could be better';
  if (value <= 3.5) return 'Good / Amazing';
  return 'Amazing, above expectations!';
};

function HalfStarRating({ value, size = 18 }) {
  const rating = Number(value) || 0;
  return (
    <span className="flex text-[#d97706]" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => {
        const fill = Math.max(0, Math.min(1, rating - (star - 1)));
        return (
          <span key={star} className="relative block" style={{ width: size, height: size }}>
            <Star size={size} fill="none" className="absolute inset-0" />
            {fill > 0 && (
              <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <Star size={size} fill="currentColor" />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

function MyLearning() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('scs_session_token')));
  const [error, setError] = useState('');
  const [signedIn, setSignedIn] = useState(Boolean(localStorage.getItem('scs_session_token')));
  const [ratingCourse, setRatingCourse] = useState(null);
  const [hoverRating, setHoverRating] = useState(0);
  const [selectedRating, setSelectedRating] = useState(0);
  const [ratingError, setRatingError] = useState('');
  const [reviewDraft, setReviewDraft] = useState('');
  const [savingReview, setSavingReview] = useState(false);
  const [reviewViewCourse, setReviewViewCourse] = useState(null);
  const [deleteReviewCourse, setDeleteReviewCourse] = useState(null);
  const [deletingReview, setDeletingReview] = useState(false);

  const loadCourses = useCallback(async () => {
    if (!localStorage.getItem('scs_session_token')) {
      setSignedIn(false);
      setCourses([]);
      setLoading(false);
      return;
    }

    setSignedIn(true);
    setLoading(true);
    setError('');
    try {
      const result = await getJson('/api/enrollments/my');
      if (!Array.isArray(result.courses)) {
        throw new Error('Your learning courses could not be loaded due to an invalid server response.');
      }
      setCourses(result.courses);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCourses();
    const updateAuth = (event) => {
      if (event.detail) loadCourses();
      else {
        setSignedIn(false);
        setCourses([]);
        setError('');
        setLoading(false);
      }
    };
    window.addEventListener('scs-auth-state', updateAuth);
    return () => window.removeEventListener('scs-auth-state', updateAuth);
  }, [loadCourses]);

  const requestSignIn = () => window.dispatchEvent(new CustomEvent('scs-auth', { detail: 'login' }));

  const openRating = (course) => {
    const savedRating = Number(course.reviewRating);
    if (savedRating > 0) {
      setReviewViewCourse(course);
      return;
    }
    setRatingCourse(course);
    setHoverRating(savedRating > 0 ? savedRating : 0);
    setSelectedRating(savedRating > 0 ? savedRating : 0);
    setRatingError('');
    setReviewDraft(typeof course.reviewBody === 'string' ? course.reviewBody : '');
    setSavingReview(false);
  };

  const closeRating = async () => {
    if (savingReview) return;
    if (!ratingCourse) return;

    if (selectedRating > 0) {
      setSavingReview(true);
      setRatingError('');
      try {
        await postJson('/api/support/reviews', {
          courseId: Number(ratingCourse.id),
          rating: selectedRating,
          body: reviewDraft.trim(),
        });
        setCourses(current => current.map(course => course.id === Number(ratingCourse.id)
          ? { ...course, reviewRating: selectedRating, reviewBody: reviewDraft.trim() }
          : course));
      } catch (requestError) {
        setRatingError(requestError.message);
        setSavingReview(false);
        return;
      } finally {
        setSavingReview(false);
      }
    }

    setRatingCourse(null);
    setHoverRating(0);
    setSelectedRating(0);
    setReviewDraft('');
  };

  const previewRating = (rating) => {
    setHoverRating(rating);
  };

  const previewRatingByPointer = (event, rating) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const isLeftHalf = event.clientX - bounds.left < bounds.width / 2;
    setHoverRating(isLeftHalf ? rating - 0.5 : rating);
  };

  const restoreRating = () => {
    setHoverRating(selectedRating);
  };

  const selectRating = (event, rating) => {
    if (!ratingCourse) return;
    if (event.detail === 0) {
      setSelectedRating(rating);
      setHoverRating(rating);
      setRatingError('');
      return;
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    const isLeftHalf = event.clientX - bounds.left < bounds.width / 2;
    const value = isLeftHalf ? rating - 0.5 : rating;
    setSelectedRating(value);
    setHoverRating(value);
    setRatingError('');
  };

  const saveReview = async (event) => {
    event.preventDefault();
    if (!ratingCourse || !selectedRating || savingReview) return;
    await closeRating();
  };

  const editReview = () => {
    if (!reviewViewCourse) return;
    const course = reviewViewCourse;
    setReviewViewCourse(null);
    openRatingForEdit(course);
  };

  const openRatingForEdit = (course) => {
    const savedRating = Number(course.reviewRating);
    setRatingCourse(course);
    setHoverRating(savedRating > 0 ? savedRating : 0);
    setSelectedRating(savedRating > 0 ? savedRating : 0);
    setRatingError('');
    setReviewDraft(typeof course.reviewBody === 'string' ? course.reviewBody : '');
    setSavingReview(false);
  };

  const deleteReview = async () => {
    if (!deleteReviewCourse || deletingReview) return;
    setDeletingReview(true);
    setRatingError('');
    try {
      await deleteJson(`/api/support/reviews/${Number(deleteReviewCourse.id)}`);
      setCourses(current => current.map(course => course.id === Number(deleteReviewCourse.id)
        ? { ...course, reviewRating: 0, reviewBody: '' }
        : course));
      setDeleteReviewCourse(null);
      setReviewViewCourse(null);
    } catch (requestError) {
      setRatingError(requestError.message);
    } finally {
      setDeletingReview(false);
    }
  };

  return (
    <div className="min-h-screen bg-white font-['DM_Sans',_sans-serif] text-slate-900">
      <Navbar />
      <main className="customer-page-main min-h-[calc(100vh-250px)]">
        <header className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <h1 className="customer-page-title">My Learning</h1>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link className="inline-flex items-center gap-2 rounded-lg bg-[#7A1F2B] px-4 py-2.5 text-sm font-semibold text-white no-underline hover:bg-[#641a25]" to="/courses">
              Explore courses <ArrowRight size={16} />
            </Link>
          </div>
        </header>

        {error && <p className="mt-6 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}

        {loading ? (
          <p className="mt-8 flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-12 text-sm text-slate-600" role="status">
            <LoaderCircle className="animate-spin" size={18} /> Loading your courses…
          </p>
        ) : !signedIn ? (
          <section className="mt-8 rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
            <BookOpen className="mx-auto text-[#7A1F2B]" size={34} />
            <h2 className="mt-4 font-[Manrope] text-xl font-bold">Sign in to see your courses</h2>
            <p className="mt-2 text-sm text-slate-600">Your purchased courses and progress are available after you sign in.</p>
            <button className="mt-5 rounded-lg bg-[#7A1F2B] px-5 py-2.5 text-sm font-bold text-white" onClick={requestSignIn}>Sign in</button>
          </section>
        ) : courses.length === 0 ? (
          <section className="mt-8 rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
            <BookOpen className="mx-auto text-slate-400" size={34} />
            <h2 className="mt-4 font-[Manrope] text-xl font-bold">No courses yet</h2>
            <p className="mt-2 text-sm text-slate-600">Once you enroll in a course, it will appear here.</p>
            <Link className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#7A1F2B] px-5 py-2.5 text-sm font-bold text-white no-underline" to="/courses">
              Browse courses <ArrowRight size={16} />
            </Link>
          </section>
        ) : (
          <section className="mt-8" aria-labelledby="enrolled-courses-title">
            <div className="grid max-w-5xl gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {courses.map((course) => {
                const progress = Math.min(100, Math.max(0, Number(course.progress) || 0));
                return (
                  <article className="group min-w-0 bg-white" key={course.id}>
                    <div className="relative aspect-video overflow-hidden border border-slate-300 bg-white">
                      <Link className="absolute inset-0 grid place-items-center no-underline" to={`/courses/${course.id}`} aria-label={`View ${course.title}`}>
                        {course.image ? <img className="h-full w-full object-contain" src={course.image} alt="" loading="lazy" /> : <BookOpen className="text-slate-400" size={32} />}
                      </Link>
                      <details className="absolute right-2 top-2">
                        <summary className="grid size-7 cursor-pointer list-none place-items-center rounded-full bg-white/90 text-slate-700 shadow-sm hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#6048b7]" aria-label={`Options for ${course.title}`}>
                          <MoreVertical size={17} />
                        </summary>
                        <div className="absolute right-0 top-full z-10 mt-1 min-w-36 rounded-md border border-slate-200 bg-white py-1 shadow-lg">
                          <Link className="block px-3 py-2 text-xs text-slate-700 no-underline hover:bg-slate-50" to={`/courses/${course.id}`}>View course</Link>
                          <button type="button" className="block w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50" onClick={() => openRating(course)}>Leave a rating</button>
                        </div>
                      </details>
                    </div>
                    <div className="pt-2.5">
                      <Link className="block no-underline" to={`/courses/${course.id}`}>
                        <h3 className="m-0 line-clamp-2 font-[Manrope] text-[15px] font-bold leading-[1.3] text-slate-900"><CourseTitle title={course.title} course={course} /></h3>
                      </Link>
                      {course.installment?.remaining > 0 && <p className="mb-0 mt-2 text-xs text-[#7A1F2B]">
                        ₹{Number(course.installment.remaining).toLocaleString('en-IN')} installment balance · <Link className="font-semibold text-[#7A1F2B]" to={`/courses/${course.id}`}>View payment</Link>
                      </p>}
                      <div className="mt-4 h-2 overflow-hidden bg-[#dedee5]" role="progressbar" aria-label={`${course.title} progress`} aria-valuemin="0" aria-valuemax="100" aria-valuenow={progress}>
                        <div className="h-full bg-[#7b2be7]" style={{ width: `${progress}%` }} />
                      </div>
                      <div className="mt-1 flex items-start justify-between gap-2 text-xs leading-4">
                        <span className="font-medium text-slate-700">{progress}% complete</span>
                        <button type="button" className="flex flex-col items-end gap-0.5 font-medium text-slate-700 hover:text-[#6048b7]" onClick={() => openRating(course)} aria-label={`Leave a rating for ${course.title}`}>
                          <span className="flex text-amber-500" aria-label={Number(course.reviewRating) > 0 ? `Your rating: ${course.reviewRating} out of 5` : 'No rating submitted'} aria-hidden="true">
                            {[1, 2, 3, 4, 5].map((star) => {
                              const fill = Math.max(0, Math.min(1, Number(course.reviewRating || 0) - (star - 1)));
                              return (
                                <span key={star} className="relative block size-[10px]">
                                  <Star size={10} fill="none" className="absolute inset-0" />
                                  {fill > 0 && (
                                    <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                                      <Star size={10} fill="currentColor" />
                                    </span>
                                  )}
                                </span>
                              );
                            })}
                          </span>
                          <span>{Number(course.reviewRating) > 0 ? 'Edit rating' : 'Leave a rating'}</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </main>
      {ratingCourse && (
        <div
          className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
          role="presentation"
          onMouseDown={(event) => { if (event.target === event.currentTarget) closeRating(); }}
        >
          <section className="relative w-full max-w-[620px] rounded-xl bg-white px-5 py-5 text-center shadow-[0_18px_50px_rgba(15,23,42,.22)] sm:px-7 sm:py-6" role="dialog" aria-modal="true" aria-labelledby="course-rating-title">
            <button type="button" className="absolute right-4 top-4 grid size-9 place-items-center rounded-full text-slate-700 hover:bg-slate-100" onClick={closeRating} aria-label="Close rating dialog">
              <X size={20} />
            </button>
            <h2 id="course-rating-title" className="m-0 px-8 font-[Manrope] text-xl font-extrabold text-slate-900 sm:text-2xl">How would you rate this course?</h2>
            <p className="mt-5 mb-0 min-h-6 text-sm font-semibold text-slate-900 sm:text-lg">
              {(hoverRating || selectedRating) ? ratingLabel(hoverRating || selectedRating) : 'Select Rating'}
            </p>
            {ratingError && <p className="mx-auto mt-3 max-w-md rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{ratingError}</p>}
            <div className="mt-4 flex justify-center gap-1.5 sm:gap-2" onMouseLeave={restoreRating}>
              {[1, 2, 3, 4, 5].map((rating) => {
                const visibleRating = hoverRating || selectedRating;
                const fill = Math.max(0, Math.min(1, visibleRating - (rating - 1)));
                return (
                  <button
                    type="button"
                    key={rating}
                    className="grid size-11 place-items-center text-amber-500 transition-transform hover:scale-105 disabled:cursor-wait"
                    aria-label={`Rate ${rating} out of 5`}
                    aria-pressed={selectedRating === rating}
                    onMouseEnter={() => previewRating(rating)}
                    onMouseMove={(event) => previewRatingByPointer(event, rating)}
                    onFocus={() => previewRating(rating)}
                    onBlur={restoreRating}
                    onClick={(event) => selectRating(event, rating)}
                  >
                    <span className="relative block size-9 sm:size-12" aria-hidden="true">
                      <Star size={40} strokeWidth={2.2} fill="none" className="absolute inset-0 size-9 text-amber-500 sm:size-10" />
                      {fill > 0 && (
                        <span
                          className="absolute inset-y-0 left-0 overflow-hidden"
                          style={{ width: `${fill * 100}%` }}
                        >
                          <Star size={40} strokeWidth={2.2} fill="currentColor" className="size-9 text-amber-500 sm:size-10" />
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
            <form className="mx-auto mt-4 max-w-[520px] text-left" onSubmit={saveReview}>
              <label htmlFor="course-review" className="mb-2 block text-sm font-bold text-slate-800">
                Share your review <span className="font-normal text-slate-500">(optional)</span>
              </label>
              <textarea
                id="course-review"
                className="min-h-24 w-full resize-y rounded-lg border border-slate-300 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-[#7A1F2B] focus:ring-2 focus:ring-[#7A1F2B]/10"
                placeholder="Tell other learners what you thought..."
                maxLength={5000}
                value={reviewDraft}
                onChange={(event) => setReviewDraft(event.target.value)}
              />
              <div className="mt-3 flex flex-wrap justify-end gap-2">
                <button type="button" className="rounded-lg px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-100" onClick={closeRating}>
                  Not now
                </button>
                <button type="submit" className="rounded-lg bg-[#7A1F2B] px-5 py-2.5 text-sm font-bold text-white disabled:cursor-wait disabled:opacity-60" disabled={savingReview || selectedRating === 0}>
                  {savingReview ? 'Saving...' : 'Submit'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {reviewViewCourse && !ratingCourse && (
        <div
          className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
          role="presentation"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setReviewViewCourse(null); }}
        >
          <section className="relative w-full max-w-[520px] rounded-xl bg-white px-5 py-5 shadow-[0_18px_50px_rgba(15,23,42,.22)] sm:px-7" role="dialog" aria-modal="true" aria-labelledby="your-review-title">
            <button type="button" className="absolute right-4 top-4 grid size-9 place-items-center rounded-full text-slate-700 hover:bg-slate-100" onClick={() => setReviewViewCourse(null)} aria-label="Close review">
              <X size={20} />
            </button>
            <h2 id="your-review-title" className="m-0 pr-10 text-xl font-[Manrope] font-extrabold text-[#302a34]">Your Review</h2>
            <div className="mt-4">
              <HalfStarRating value={reviewViewCourse.reviewRating} size={21} />
            </div>
            <p className="mb-0 mt-4 text-sm leading-6 text-[#66616c]">
              {reviewViewCourse.reviewBody?.trim() || 'There are no written comments for your review.'}
            </p>
            {ratingError && <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{ratingError}</p>}
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" className="rounded-lg border border-[#ded6d9] bg-white px-4 py-2.5 text-sm font-bold text-[#7A1F2B] hover:border-[#7A1F2B] hover:bg-[#faf7f8]" onClick={() => {
                setRatingError('');
                setDeleteReviewCourse(reviewViewCourse);
              }}>Delete</button>
              <button type="button" className="rounded-lg bg-[#7A1F2B] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#601823]" onClick={editReview}>Edit Review</button>
            </div>
          </section>
        </div>
      )}
      {deleteReviewCourse && (
        <div
          className="fixed inset-0 z-[110] grid place-items-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
          role="presentation"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setDeleteReviewCourse(null); }}
        >
          <section className="relative w-full max-w-[520px] rounded-xl bg-white px-5 py-5 shadow-[0_18px_50px_rgba(15,23,42,.22)] sm:px-7" role="dialog" aria-modal="true" aria-labelledby="delete-review-title">
            <button type="button" className="absolute right-4 top-4 grid size-9 place-items-center rounded-full text-slate-700 hover:bg-slate-100" onClick={() => setDeleteReviewCourse(null)} aria-label="Close delete confirmation">
              <X size={20} />
            </button>
            <h2 id="delete-review-title" className="m-0 pr-10 text-xl font-[Manrope] font-extrabold text-[#302a34]">Delete Your Review?</h2>
            <p className="mb-0 mt-5 text-sm leading-6 text-[#66616c]">Are you sure you want to delete your review?</p>
            {ratingError && <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{ratingError}</p>}
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" className="rounded-lg border border-[#ded6d9] bg-white px-4 py-2.5 text-sm font-bold text-[#7A1F2B] hover:border-[#7A1F2B] hover:bg-[#faf7f8]" onClick={() => setDeleteReviewCourse(null)}>Cancel</button>
              <button type="button" className="rounded-lg bg-[#7A1F2B] px-4 py-2.5 text-sm font-bold text-white disabled:cursor-wait disabled:opacity-60 hover:bg-[#601823]" onClick={deleteReview} disabled={deletingReview}>
                {deletingReview ? 'Deleting...' : 'Yes, Delete My Review'}
              </button>
            </div>
          </section>
        </div>
      )}
      <Footer />
    </div>
  );
}

export default MyLearning;
