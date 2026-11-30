const Course = require('../models/Course');
const User = require('../models/User');
const Subscription = require('../models/Subscription');
const Review = require('../models/Review');
const Report = require('../models/Report');
const LessonProgress = require('../models/LessonProgress');
const { ApiError } = require('../middleware/errorHandler');
const {
  hasActiveSubscription,
  isCourseOwnerOrAdmin,
  sanitizeCourseForViewer,
} = require('../services/accessService');

function parseArrayInput(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((item) => String(item).trim()).filter(Boolean);
        }
      } catch {
        // Fallback to newline/comma splitting
      }
    }
    return trimmed
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function buildCourseCardSummary(course) {
  const totalLessons = (course.sections || []).reduce(
    (sum, s) => sum + (s.lessons ? s.lessons.length : 0),
    0
  );
  const freePreviewCount = (course.sections || []).reduce(
    (sum, s) => sum + (s.lessons ? s.lessons.filter((l) => l.isFreePreview).length : 0),
    0
  );

  return {
    _id: course._id,
    title: course.title,
    shortDescription: course.shortDescription,
    thumbnail: course.thumbnail,
    category: course.category,
    skillLevel: course.skillLevel,
    subscriptionPrice: course.subscriptionPrice,
    billingPeriod: course.billingPeriod,
    status: course.status,
    isFeatured: course.isFeatured,
    averageRating: course.averageRating,
    reviewCount: course.reviewCount,
    subscriberCount: course.subscriberCount,
    createdBy: course.createdBy,
    createdAt: course.createdAt,
    updatedAt: course.updatedAt,
    totalLessons,
    freePreviewCount,
  };
}

async function listCourses(req, res, next) {
  try {
    const {
      search = '',
      category = '',
      skillLevel = '',
      sort = 'newest',
      featured = '',
      mine = '',
      limit = '50',
    } = req.query;

    const filter = {};

    if (mine === 'true') {
      if (!req.user) {
        throw new ApiError(401, 'Authentication required to view your courses.');
      }
      filter.createdBy = req.user._id;
    } else {
      filter.status = 'Published';
    }

    if (category && category !== 'All') {
      filter.category = { $regex: new RegExp(`^${escapeRegex(category.trim())}$`, 'i') };
    }

    if (skillLevel && skillLevel !== 'All') {
      filter.skillLevel = skillLevel;
    }

    if (featured === 'true') {
      filter.isFeatured = true;
    }

    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      const matchingCreators = await User.find({
        $or: [{ name: regex }, { skills: regex }],
      })
        .select('_id')
        .lean();
      const creatorIds = matchingCreators.map((u) => u._id);

      filter.$or = [
        { title: regex },
        { shortDescription: regex },
        { description: regex },
        { category: regex },
        { learningOutcomes: regex },
        ...(creatorIds.length ? [{ createdBy: { $in: creatorIds } }] : []),
      ];
    }

    let sortObj = { createdAt: -1 };
    if (sort === 'rating') {
      sortObj = { averageRating: -1, reviewCount: -1, createdAt: -1 };
    } else if (sort === 'price' || sort === 'price_asc') {
      sortObj = { subscriptionPrice: 1, createdAt: -1 };
    } else if (sort === 'price_desc') {
      sortObj = { subscriptionPrice: -1, createdAt: -1 };
    }

    const parsedLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100);

    const courses = await Course.find(filter)
      .populate('createdBy', 'name profilePhoto bio skills')
      .sort(sortObj)
      .limit(parsedLimit)
      .lean();

    return res.status(200).json({
      count: courses.length,
      courses: courses.map(buildCourseCardSummary),
    });
  } catch (err) {
    return next(err);
  }
}

async function getCategories(_req, res, next) {
  try {
    const categories = await Course.aggregate([
      { $match: { status: 'Published' } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
    ]);

    return res.status(200).json({
      categories: categories.map((c) => ({ name: c._id, count: c.count })),
    });
  } catch (err) {
    return next(err);
  }
}

async function createCourse(req, res, next) {
  try {
    const {
      title,
      shortDescription,
      description,
      thumbnail,
      category,
      skillLevel,
      learningOutcomes,
      requirements,
      subscriptionPrice,
      billingPeriod,
      status,
    } = req.body;

    if (!title || !shortDescription || !description || !category || subscriptionPrice === undefined) {
      throw new ApiError(
        400,
        'Title, short description, description, category, and subscription price are required.'
      );
    }

    const numericPrice = Number(subscriptionPrice);
    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      throw new ApiError(400, 'Subscription price must be a non-negative number.');
    }

    const thumbnailPath = req.file
      ? `/uploads/thumbnails/${req.file.filename}`
      : thumbnail
        ? String(thumbnail).trim()
        : '';

    const allowedStatuses = ['Draft', 'Published', 'Unpublished'];
    const initialStatus = allowedStatuses.includes(status) ? status : 'Draft';

    const course = await Course.create({
      title: String(title).trim(),
      shortDescription: String(shortDescription).trim(),
      description: String(description).trim(),
      thumbnail: thumbnailPath,
      category: String(category).trim(),
      skillLevel: ['Beginner', 'Intermediate', 'Advanced'].includes(skillLevel)
        ? skillLevel
        : 'Beginner',
      learningOutcomes: parseArrayInput(learningOutcomes),
      requirements: parseArrayInput(requirements),
      subscriptionPrice: numericPrice,
      billingPeriod: ['monthly', 'quarterly', 'yearly'].includes(billingPeriod)
        ? billingPeriod
        : 'monthly',
      status: initialStatus,
      createdBy: req.user._id,
    });

    return res.status(201).json({
      message: 'Course created successfully.',
      course,
    });
  } catch (err) {
    return next(err);
  }
}

async function getCourseById(req, res, next) {
  try {
    const course = await Course.findById(req.params.id).populate(
      'createdBy',
      'name role profilePhoto bio skills createdAt'
    );

    if (!course) {
      throw new ApiError(404, 'Course not found.');
    }

    const ownerOrAdmin = isCourseOwnerOrAdmin(req.user, course);
    if (course.status !== 'Published' && !ownerOrAdmin) {
      throw new ApiError(404, 'Course not found or currently unavailable.');
    }

    let subscribed = false;
    if (req.user) {
      subscribed = await hasActiveSubscription(req.user._id, course._id);

      // Update recently viewed courses for logged-in learners/users
      User.updateOne(
        { _id: req.user._id },
        {
          $pull: { recentlyViewedCourses: { course: course._id } },
        }
      )
        .then(() =>
          User.updateOne(
            { _id: req.user._id },
            {
              $push: {
                recentlyViewedCourses: {
                  $each: [{ course: course._id, viewedAt: new Date() }],
                  $position: 0,
                  $slice: 10,
                },
              },
            }
          )
        )
        .catch(() => {});
    }

    const sanitizedCourse = sanitizeCourseForViewer(course, {
      isOwnerOrAdmin: ownerOrAdmin,
      hasSubscription: subscribed,
    });

    return res.status(200).json({
      course: sanitizedCourse,
      viewerAccess: {
        isAuthenticated: Boolean(req.user),
        isOwnerOrAdmin: ownerOrAdmin,
        hasActiveSubscription: subscribed,
        canAccessAllLessons: ownerOrAdmin || subscribed,
        canReview: Boolean(req.user && subscribed && !ownerOrAdmin),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateCourse(req, res, next) {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      throw new ApiError(404, 'Course not found.');
    }

    if (!isCourseOwnerOrAdmin(req.user, course)) {
      throw new ApiError(403, 'You do not have permission to edit this course.');
    }

    const {
      title,
      shortDescription,
      description,
      thumbnail,
      category,
      skillLevel,
      learningOutcomes,
      requirements,
      subscriptionPrice,
      billingPeriod,
      status,
      isFeatured,
    } = req.body;

    if (title !== undefined) course.title = String(title).trim();
    if (shortDescription !== undefined) course.shortDescription = String(shortDescription).trim();
    if (description !== undefined) course.description = String(description).trim();
    if (category !== undefined) course.category = String(category).trim();
    if (skillLevel !== undefined) course.skillLevel = skillLevel;
    if (learningOutcomes !== undefined) course.learningOutcomes = parseArrayInput(learningOutcomes);
    if (requirements !== undefined) course.requirements = parseArrayInput(requirements);
    if (subscriptionPrice !== undefined) {
      const numericPrice = Number(subscriptionPrice);
      if (Number.isNaN(numericPrice) || numericPrice < 0) {
        throw new ApiError(400, 'Subscription price must be a non-negative number.');
      }
      course.subscriptionPrice = numericPrice;
    }
    if (billingPeriod !== undefined) course.billingPeriod = billingPeriod;
    if (status !== undefined && ['Draft', 'Published', 'Unpublished'].includes(status)) {
      course.status = status;
    }
    if (req.file) {
      course.thumbnail = `/uploads/thumbnails/${req.file.filename}`;
    } else if (thumbnail !== undefined) {
      course.thumbnail = String(thumbnail).trim();
    }
    if (isFeatured !== undefined && req.user.role === 'admin') {
      course.isFeatured = Boolean(isFeatured);
    }

    await course.save();

    return res.status(200).json({
      message: 'Course updated successfully.',
      course,
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteCourse(req, res, next) {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      throw new ApiError(404, 'Course not found.');
    }

    if (!isCourseOwnerOrAdmin(req.user, course)) {
      throw new ApiError(403, 'You do not have permission to delete this course.');
    }

    await Promise.all([
      Course.deleteOne({ _id: course._id }),
      Review.deleteMany({ course: course._id }),
      Report.deleteMany({ course: course._id }),
      LessonProgress.deleteMany({ course: course._id }),
      Subscription.updateMany(
        { course: course._id, status: 'active' },
        { $set: { status: 'cancelled', endDate: new Date() } }
      ),
    ]);

    return res.status(200).json({
      message: 'Course deleted successfully.',
    });
  } catch (err) {
    return next(err);
  }
}

async function publishCourse(req, res, next) {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      throw new ApiError(404, 'Course not found.');
    }

    if (!isCourseOwnerOrAdmin(req.user, course)) {
      throw new ApiError(403, 'You do not have permission to change this course status.');
    }

    const requestedStatus = req.body?.status;
    if (requestedStatus && ['Draft', 'Published', 'Unpublished'].includes(requestedStatus)) {
      course.status = requestedStatus;
    } else {
      course.status = course.status === 'Published' ? 'Unpublished' : 'Published';
    }

    await course.save();

    return res.status(200).json({
      message: `Course status updated to ${course.status}.`,
      course,
    });
  } catch (err) {
    return next(err);
  }
}

async function getCreatorDashboard(req, res, next) {
  try {
    const courses = await Course.find({ createdBy: req.user._id })
      .sort({ updatedAt: -1 })
      .lean();

    const courseIds = courses.map((c) => c._id);

    const [activeSubAgg, completedLessonsAgg] = await Promise.all([
      Subscription.aggregate([
        { $match: { course: { $in: courseIds }, status: 'active' } },
        { $group: { _id: '$course', count: { $sum: 1 } } },
      ]),
      LessonProgress.aggregate([
        { $match: { course: { $in: courseIds }, completed: true } },
        { $group: { _id: '$course', completions: { $sum: 1 } } },
      ]),
    ]);

    const subMap = new Map(activeSubAgg.map((item) => [item._id.toString(), item.count]));
    const completionMap = new Map(
      completedLessonsAgg.map((item) => [item._id.toString(), item.completions])
    );

    const enrichedCourses = courses.map((c) => {
      const id = c._id.toString();
      const totalLessons = (c.sections || []).reduce(
        (sum, s) => sum + (s.lessons ? s.lessons.length : 0),
        0
      );
      const freePreviewCount = (c.sections || []).reduce(
        (sum, s) => sum + (s.lessons ? s.lessons.filter((l) => l.isFreePreview).length : 0),
        0
      );
      const activeSubscribers = subMap.get(id) ?? c.subscriberCount ?? 0;

      return {
        ...buildCourseCardSummary(c),
        totalLessons,
        freePreviewCount,
        activeSubscribers,
        lessonCompletions: completionMap.get(id) || 0,
        estimatedRecurringRevenue: Math.round(activeSubscribers * (c.subscriptionPrice || 0) * 100) / 100,
      };
    });

    const summary = {
      totalCourses: enrichedCourses.length,
      publishedCourses: enrichedCourses.filter((c) => c.status === 'Published').length,
      totalActiveSubscribers: enrichedCourses.reduce((sum, c) => sum + c.activeSubscribers, 0),
      totalLessonCompletions: enrichedCourses.reduce((sum, c) => sum + c.lessonCompletions, 0),
    };

    return res.status(200).json({
      summary,
      courses: enrichedCourses,
    });
  } catch (err) {
    return next(err);
  }
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
  listCourses,
  getCategories,
  createCourse,
  getCourseById,
  updateCourse,
  deleteCourse,
  publishCourse,
  getCreatorDashboard,
};
