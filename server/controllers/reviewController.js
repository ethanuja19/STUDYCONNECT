const Course = require('../models/Course');
const Review = require('../models/Review');
const Subscription = require('../models/Subscription');
const { ApiError } = require('../middleware/errorHandler');
const { recalculateCourseStats } = require('../services/accessService');

async function getCourseReviews(req, res, next) {
  try {
    const course = await Course.findById(req.params.courseId).select(
      'averageRating reviewCount status createdBy'
    );
    if (!course) throw new ApiError(404, 'Course not found.');

    const reviews = await Review.find({ course: course._id })
      .populate('user', 'name profilePhoto role')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      averageRating: course.averageRating,
      reviewCount: course.reviewCount,
      reviews,
    });
  } catch (err) {
    return next(err);
  }
}

async function createReview(req, res, next) {
  try {
    const { courseId } = req.params;
    const { rating, reviewText } = req.body;

    const course = await Course.findById(courseId);
    if (!course || course.status !== 'Published') {
      throw new ApiError(404, 'Published course not found.');
    }

    if (course.createdBy.toString() === req.user._id.toString()) {
      throw new ApiError(403, 'Creators cannot review their own courses.');
    }

    const sub = await Subscription.findOne({
      user: req.user._id,
      course: course._id,
      status: { $in: ['active', 'cancelled', 'expired'] },
    }).lean();

    if (!sub) {
      throw new ApiError(403, 'You must subscribe to this course before leaving a review.');
    }

    const existing = await Review.findOne({ user: req.user._id, course: course._id });
    if (existing) {
      throw new ApiError(409, 'You have already reviewed this course. You can edit your review.');
    }

    const numericRating = Number(rating);
    if (!numericRating || numericRating < 1 || numericRating > 5) {
      throw new ApiError(400, 'Rating must be between 1 and 5.');
    }
    if (!reviewText || String(reviewText).trim().length < 5) {
      throw new ApiError(400, 'Review text must be at least 5 characters.');
    }

    const review = await Review.create({
      user: req.user._id,
      course: course._id,
      rating: numericRating,
      reviewText: String(reviewText).trim(),
    });

    await recalculateCourseStats(course._id);
    const populated = await review.populate('user', 'name profilePhoto role');

    return res.status(201).json({
      message: 'Review submitted successfully.',
      review: populated,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateReview(req, res, next) {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) throw new ApiError(404, 'Review not found.');

    if (review.user.toString() !== req.user._id.toString()) {
      throw new ApiError(403, 'You can only edit your own reviews.');
    }

    const { rating, reviewText } = req.body;
    if (rating !== undefined) {
      const numericRating = Number(rating);
      if (numericRating < 1 || numericRating > 5) {
        throw new ApiError(400, 'Rating must be between 1 and 5.');
      }
      review.rating = numericRating;
    }
    if (reviewText !== undefined) {
      const trimmed = String(reviewText).trim();
      if (trimmed.length < 5) {
        throw new ApiError(400, 'Review text must be at least 5 characters.');
      }
      review.reviewText = trimmed;
    }

    await review.save();
    await recalculateCourseStats(review.course);
    const populated = await review.populate('user', 'name profilePhoto role');

    return res.status(200).json({
      message: 'Review updated successfully.',
      review: populated,
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteReview(req, res, next) {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) throw new ApiError(404, 'Review not found.');

    if (
      review.user.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      throw new ApiError(403, 'You do not have permission to delete this review.');
    }

    const courseId = review.course;
    await Review.deleteOne({ _id: review._id });
    await recalculateCourseStats(courseId);

    return res.status(200).json({
      message: 'Review deleted successfully.',
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getCourseReviews,
  createReview,
  updateReview,
  deleteReview,
};
