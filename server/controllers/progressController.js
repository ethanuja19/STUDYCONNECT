const Course = require('../models/Course');
const LessonProgress = require('../models/LessonProgress');
const { ApiError } = require('../middleware/errorHandler');
const {
  hasActiveSubscription,
  isCourseOwnerOrAdmin,
} = require('../services/accessService');

function findLessonInCourse(course, lessonId) {
  for (const section of course.sections || []) {
    const found = section.lessons.id(lessonId);
    if (found) return found;
  }
  return null;
}

async function computeCourseProgress(userId, course) {
  const totalLessons = (course.sections || []).reduce(
    (sum, s) => sum + (s.lessons ? s.lessons.length : 0),
    0
  );

  const completedDocs = await LessonProgress.find({
    user: userId,
    course: course._id,
    completed: true,
  }).lean();

  const validLessonIds = new Set();
  for (const section of course.sections || []) {
    for (const lesson of section.lessons || []) {
      validLessonIds.add(lesson._id.toString());
    }
  }

  const completedLessonIds = completedDocs
    .map((d) => d.lessonId.toString())
    .filter((id) => validLessonIds.has(id));

  const completedCount = completedLessonIds.length;
  const percentage = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  return {
    courseId: course._id,
    completedLessonIds,
    completedCount,
    totalLessons,
    percentage,
  };
}

async function toggleLessonComplete(req, res, next) {
  try {
    const { lessonId } = req.params;
    const { courseId, completed } = req.body || {};

    let course;
    if (courseId) {
      course = await Course.findById(courseId);
    } else {
      course = await Course.findOne({ 'sections.lessons._id': lessonId });
    }

    if (!course) {
      throw new ApiError(404, 'Course or lesson not found.');
    }

    const lesson = findLessonInCourse(course, lessonId);
    if (!lesson) {
      throw new ApiError(404, 'Lesson not found in this course.');
    }

    const ownerOrAdmin = isCourseOwnerOrAdmin(req.user, course);
    if (!lesson.isFreePreview && !ownerOrAdmin) {
      const subscribed = await hasActiveSubscription(req.user._id, course._id);
      if (!subscribed) {
        throw new ApiError(403, 'Active subscription required to track progress on this lesson.');
      }
    }

    const existing = await LessonProgress.findOne({
      user: req.user._id,
      course: course._id,
      lessonId: lesson._id,
    });

    const nextCompleted =
      completed !== undefined ? Boolean(completed) : existing ? !existing.completed : true;

    if (existing) {
      existing.completed = nextCompleted;
      existing.completedAt = nextCompleted ? new Date() : existing.completedAt;
      await existing.save();
    } else {
      await LessonProgress.create({
        user: req.user._id,
        course: course._id,
        lessonId: lesson._id,
        completed: nextCompleted,
        completedAt: new Date(),
      });
    }

    const progress = await computeCourseProgress(req.user._id, course);
    return res.status(200).json({
      message: nextCompleted ? 'Lesson marked as completed.' : 'Lesson marked as incomplete.',
      lessonId: lesson._id,
      completed: nextCompleted,
      progress,
    });
  } catch (err) {
    return next(err);
  }
}

async function getCourseProgress(req, res, next) {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) {
      throw new ApiError(404, 'Course not found.');
    }

    const progress = await computeCourseProgress(req.user._id, course);
    return res.status(200).json(progress);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  toggleLessonComplete,
  getCourseProgress,
};
