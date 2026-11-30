const Subscription = require('../models/Subscription');
const Review = require('../models/Review');
const Course = require('../models/Course');

async function hasActiveSubscription(userId, courseId) {
  if (!userId || !courseId) return false;
  const now = new Date();
  const sub = await Subscription.findOne({
    user: userId,
    course: courseId,
    status: 'active',
    $or: [{ endDate: null }, { endDate: { $gt: now } }],
  }).lean();
  return Boolean(sub);
}

function isCourseOwnerOrAdmin(user, course) {
  if (!user || !course) return false;
  if (user.role === 'admin') return true;
  const creatorId = course.createdBy?._id
    ? course.createdBy._id.toString()
    : course.createdBy.toString();
  return creatorId === user._id.toString();
}

function sanitizeCourseForViewer(courseDoc, { isOwnerOrAdmin = false, hasSubscription = false } = {}) {
  const course = typeof courseDoc.toObject === 'function' ? courseDoc.toObject() : { ...courseDoc };

  course.sections = (course.sections || [])
    .slice()
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .map((section) => ({
      ...section,
      lessons: (section.lessons || [])
        .slice()
        .sort((a, b) => (a.order || 0) - (b.order || 0))
        .map((lesson) => {
          const unlocked = Boolean(lesson.isFreePreview || isOwnerOrAdmin || hasSubscription);
          if (unlocked) {
            return {
              ...lesson,
              isLocked: false,
            };
          }
          return {
            _id: lesson._id,
            title: lesson.title,
            order: lesson.order,
            durationMinutes: lesson.durationMinutes,
            isFreePreview: false,
            contentType: lesson.contentType,
            isLocked: true,
          };
        }),
    }));

  return course;
}

async function recalculateCourseStats(courseId) {
  const [reviewAgg, activeSubs] = await Promise.all([
    Review.aggregate([
      { $match: { course: courseId } },
      {
        $group: {
          _id: '$course',
          avgRating: { $avg: '$rating' },
          count: { $sum: 1 },
        },
      },
    ]),
    Subscription.countDocuments({ course: courseId, status: 'active' }),
  ]);

  const averageRating = reviewAgg.length ? Math.round(reviewAgg[0].avgRating * 10) / 10 : 0;
  const reviewCount = reviewAgg.length ? reviewAgg[0].count : 0;

  await Course.findByIdAndUpdate(courseId, {
    averageRating,
    reviewCount,
    subscriberCount: activeSubs,
  });

  return { averageRating, reviewCount, subscriberCount: activeSubs };
}

function calculateNextBillingDate(startDate, billingPeriod) {
  const next = new Date(startDate);
  if (billingPeriod === 'yearly') {
    next.setFullYear(next.getFullYear() + 1);
  } else if (billingPeriod === 'quarterly') {
    next.setMonth(next.getMonth() + 3);
  } else {
    next.setMonth(next.getMonth() + 1);
  }
  return next;
}

module.exports = {
  hasActiveSubscription,
  isCourseOwnerOrAdmin,
  sanitizeCourseForViewer,
  recalculateCourseStats,
  calculateNextBillingDate,
};
