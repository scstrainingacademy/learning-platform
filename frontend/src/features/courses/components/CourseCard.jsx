import React from 'react';
import { ArrowRight, Clock3, MoreHorizontal, ShoppingCart, Star } from 'lucide-react';
import { formatCourseTitle } from '../../../utils/courseTitle.js';
import CourseTitle from '../../landing/components/CourseTitle.jsx';

function CourseCard({ course, onAddToCart, onBuyNow, onContinue }) {
  const durationFacts = [
    ['Duration', course.duration],
    ['Total hours', course.hours],
    ['Lecture', course.lectureDuration],
    ['Assignment', course.assignmentDuration],
    ['Project', course.projectDuration],
    ['Practice', course.practiceDuration],
  ].filter(([, value]) => String(value ?? '').trim());
  return (
    <article className="course-card">
      <div className="course-image-wrap relative">
        <img className="course-image object-contain bg-slate-100" src={course.image} alt="" loading="lazy" />
        <span className={`course-category ${course.color}`}>{course.category}</span>
        <button className="course-more" aria-label={`More about ${formatCourseTitle(course.title, course)}`} onClick={onAddToCart}>
          <MoreHorizontal size={18} />
        </button>
      </div>
      <div className="course-body">
        <div className="course-rating">
          <Star size={13} fill="currentColor" />
          <strong>{course.rating}</strong>
          <span>({course.students})</span>
          <span className="level-dot">·</span>
          <span>{course.level}</span>
        </div>
        <h3><CourseTitle title={course.title} course={course} /></h3>
        {durationFacts.length > 0 && (
          <div className="course-facts">
            {durationFacts.map(([label, value]) => (
              <span key={label}><Clock3 size={13} /> {label}: {value}</span>
            ))}
          </div>
        )}
        {course.enrolled && course.progress > 0 && (
          <div className="progress-wrap">
            <div className="progress-label">
              <span>Your progress</span>
              <strong>{course.progress}%</strong>
            </div>
            <div className="progress-track"><span style={{ width: `${course.progress}%` }} /></div>
          </div>
        )}
        <div className="course-bottom">
          <div className="price">
            {course.enrolled
              ? <strong>Enrolled</strong>
              : <><strong>₹{course.price.toLocaleString('en-IN')}</strong><del>₹{course.oldPrice.toLocaleString('en-IN')}</del></>}
          </div>
          {course.enrolled ? (
            <button className="course-action continue-button" onClick={onContinue}>
              Continue <ArrowRight size={14} />
            </button>
          ) : (
            <div className="flex flex-wrap justify-end gap-2">
              <button className="course-action" onClick={onAddToCart}>
                Add to cart <ShoppingCart size={14} />
              </button>
              <button className="course-action" onClick={onBuyNow}>
                Buy now <ArrowRight size={14} />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export default CourseCard;
