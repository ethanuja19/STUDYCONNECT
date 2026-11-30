const User = require('../models/User');
const Course = require('../models/Course');
const Subscription = require('../models/Subscription');
const LessonProgress = require('../models/LessonProgress');
const { ApiError } = require('../middleware/errorHandler');

function parseSkills(skills) {
  if (Array.isArray(skills)) {
    return skills.map((s) => String(s).trim()).filter(Boolean);
  }
  if (typeof skills === 'string') {
    return skills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

async function getUserProfile(req, res, next) {
  try {
    const user = await User.findById(req.params.id).select(
      'name role profilePhoto bio skills createdAt'
    );
    if (!user) {
      throw new ApiError(404, 'User not found.');
    }

    const publishedCourses = await Course.find({
      createdBy: user._id,
      status: 'Published',
    })
      .select(
        'title shortDescription thumbnail category skillLevel subscriptionPrice billingPeriod averageRating reviewCount subscriberCount createdAt'
      )
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      user,
      courses: publishedCourses,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateMe(req, res, next) {
  try {
    const { name, bio, skills, profilePhoto } = req.body;
    const updates = {};

    if (name !== undefined) {
      const trimmed = String(name).trim();
      if (trimmed.length < 2) {
        throw new ApiError(400, 'Name must be at least 2 characters.');
      }
      updates.name = trimmed;
    }
    if (bio !== undefined) {
      updates.bio = String(bio).trim().slice(0, 500);
    }
    if (skills !== undefined) {
      updates.skills = parseSkills(skills);
    }
    if (profilePhoto !== undefined) {
      updates.profilePhoto = String(profilePhoto).trim();
    }

    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select('-password');

    return res.status(200).json({
      message: 'Profile updated successfully.',
      user: updated.toSafeObject(),
    });
  } catch (err) {
    return next(err);
  }
}

async function getLearnerDashboard(req, res, next) {
  try {
    const userId = req.user._id;
    const now = new Date();

    const [subscriptions, userDoc, recentCourses] = await Promise.all([
      Subscription.find({ user: userId })
        .populate({
          path: 'course',
          select:
            'title shortDescription thumbnail category skillLevel subscriptionPrice billingPeriod status averageRating reviewCount sections createdBy',
          populate: { path: 'createdBy', select: 'name profilePhoto' },
        })
        .sort({ createdAt: -1 })
        .lean(),
      User.findById(userId)
        .populate({
          path: 'recentlyViewedCourses.course',
          select:
            'title shortDescription thumbnail category skillLevel subscriptionPrice billingPeriod status averageRating reviewCount createdBy',
          populate: { path: 'createdBy', select: 'name' },
        })
        .lean(),
      Course.find({ status: 'Published' })
        .populate('createdBy', 'name profilePhoto')
        .select(
          'title shortDescription thumbnail category skillLevel subscriptionPrice billingPeriod averageRating reviewCount subscriberCount createdAt createdBy'
        )
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
    ]);

    const activeSubscriptions = subscriptions.filter(
      (sub) => sub.status === 'active' && sub.course && (!sub.endDate || new Date(sub.endDate) > now)
    );

    const activeCourseIds = activeSubscriptions.map((s) => s.course._id);
    const progressDocs = await LessonProgress.find({
      user: userId,
      course: { $in: activeCourseIds },
      completed: true,
    }).lean();

    const progressByCourse = new Map();
    for (const p of progressDocs) {
      const key = p.course.toString();
      if (!progressByCourse.has(key)) progressByCourse.set(key, new Set());
      progressByCourse.get(key).add(p.lessonId.toString());
    }

    const coursesLearning = activeSubscriptions.map((sub) => {
      const c = sub.course;
      const totalLessons = (c.sections || []).reduce(
        (sum, sec) => sum + (sec.lessons ? sec.lessons.length : 0),
        0
      );
      const completedSet = progressByCourse.get(c._id.toString()) || new Set();
      const completedCount = completedSet.size;
      const percentage = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

      return {
        subscriptionId: sub._id,
        subscriptionStatus: sub.status,
        nextBillingDate: sub.nextBillingDate,
        paymentProvider: sub.paymentProvider,
        course: {
          _id: c._id,
          title: c.title,
          shortDescription: c.shortDescription,
          thumbnail: c.thumbnail,
          category: c.category,
          skillLevel: c.skillLevel,
          subscriptionPrice: c.subscriptionPrice,
          billingPeriod: c.billingPeriod,
          averageRating: c.averageRating,
          createdBy: c.createdBy,
        },
        progress: {
          completedCount,
          totalLessons,
          percentage,
        },
      };
    });

    const recentlyViewed = (userDoc?.recentlyViewedCourses || [])
      .filter((item) => item.course && item.course.status === 'Published')
      .sort((a, b) => new Date(b.viewedAt) - new Date(a.viewedAt))
      .slice(0, 4)
      .map((item) => ({
        viewedAt: item.viewedAt,
        course: item.course,
      }));

    const subscribedIds = new Set(activeCourseIds.map((id) => id.toString()));
    const recommendedCourses = recentCourses
      .filter((c) => !subscribedIds.has(c._id.toString()))
      .slice(0, 4);

    return res.status(200).json({
      activeSubscriptionsCount: activeSubscriptions.length,
      coursesLearning,
      recentlyViewed,
      recommendedCourses,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getUserProfile,
  updateMe,
  getLearnerDashboard,
};
