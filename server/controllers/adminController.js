const User = require('../models/User');
const Course = require('../models/Course');
const Report = require('../models/Report');
const Subscription = require('../models/Subscription');
const { ApiError } = require('../middleware/errorHandler');

async function createReport(req, res, next) {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) throw new ApiError(404, 'Course not found.');

    const { reason, details } = req.body;
    if (!reason) {
      throw new ApiError(400, 'Please select a reason for reporting this course.');
    }

    const report = await Report.create({
      course: course._id,
      reportedBy: req.user._id,
      reason,
      details: details ? String(details).trim() : '',
    });

    return res.status(201).json({
      message: 'Course report submitted. An administrator will review it shortly.',
      report,
    });
  } catch (err) {
    return next(err);
  }
}

async function getAdminOverview(_req, res, next) {
  try {
    const [
      totalUsers,
      totalCourses,
      publishedCourses,
      activeSubscriptions,
      pendingReports,
    ] = await Promise.all([
      User.countDocuments(),
      Course.countDocuments(),
      Course.countDocuments({ status: 'Published' }),
      Subscription.countDocuments({ status: 'active' }),
      Report.countDocuments({ status: 'pending' }),
    ]);

    return res.status(200).json({
      stats: {
        totalUsers,
        totalCourses,
        publishedCourses,
        activeSubscriptions,
        pendingReports,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getReports(req, res, next) {
  try {
    const filter = {};
    if (req.query.status && req.query.status !== 'All') {
      filter.status = req.query.status;
    }

    const reports = await Report.find(filter)
      .populate({
        path: 'course',
        select: 'title status category createdBy',
        populate: { path: 'createdBy', select: 'name email' },
      })
      .populate('reportedBy', 'name email role')
      .populate('reviewedBy', 'name')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      count: reports.length,
      reports,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateReportStatus(req, res, next) {
  try {
    const report = await Report.findById(req.params.id);
    if (!report) throw new ApiError(404, 'Report not found.');

    const { status, adminNotes } = req.body;
    if (status && ['pending', 'reviewed', 'resolved', 'dismissed'].includes(status)) {
      report.status = status;
    }
    if (adminNotes !== undefined) {
      report.adminNotes = String(adminNotes).trim();
    }
    report.reviewedBy = req.user._id;

    await report.save();

    return res.status(200).json({
      message: 'Report updated successfully.',
      report,
    });
  } catch (err) {
    return next(err);
  }
}

async function getAdminUsers(_req, res, next) {
  try {
    const users = await User.find()
      .select('-password -recentlyViewedCourses')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      count: users.length,
      users,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateUserRole(req, res, next) {
  try {
    const { role } = req.body;
    if (!['learner', 'creator', 'admin'].includes(role)) {
      throw new ApiError(400, 'Invalid role. Must be learner, creator, or admin.');
    }

    if (req.params.id === req.user._id.toString() && role !== 'admin') {
      throw new ApiError(400, 'You cannot remove your own admin role.');
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { role } },
      { new: true }
    ).select('-password');

    if (!user) throw new ApiError(404, 'User not found.');

    return res.status(200).json({
      message: `User role updated to ${role}.`,
      user,
    });
  } catch (err) {
    return next(err);
  }
}

async function getAdminCourses(_req, res, next) {
  try {
    const courses = await Course.find()
      .populate('createdBy', 'name email role')
      .select(
        'title category skillLevel subscriptionPrice billingPeriod status isFeatured averageRating reviewCount subscriberCount createdBy createdAt'
      )
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      count: courses.length,
      courses,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateCourseStatus(req, res, next) {
  try {
    const { status, isFeatured } = req.body;
    const course = await Course.findById(req.params.id);
    if (!course) throw new ApiError(404, 'Course not found.');

    if (status !== undefined) {
      if (!['Draft', 'Published', 'Unpublished'].includes(status)) {
        throw new ApiError(400, 'Invalid course status.');
      }
      course.status = status;
    }

    if (isFeatured !== undefined) {
      course.isFeatured = Boolean(isFeatured);
    }

    await course.save();

    return res.status(200).json({
      message: `Course updated (status: ${course.status}).`,
      course,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createReport,
  getAdminOverview,
  getReports,
  updateReportStatus,
  getAdminUsers,
  updateUserRole,
  getAdminCourses,
  updateCourseStatus,
};
