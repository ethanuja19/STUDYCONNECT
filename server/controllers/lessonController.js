const path = require('path');
const fs = require('fs');
const Course = require('../models/Course');
const { ApiError } = require('../middleware/errorHandler');
const { lessonFileDir } = require('../middleware/upload');
const {
  hasActiveSubscription,
  isCourseOwnerOrAdmin,
} = require('../services/accessService');

function findSectionAndLesson(course, lessonId) {
  for (const section of course.sections) {
    const lesson = section.lessons.id(lessonId);
    if (lesson) {
      return { section, lesson };
    }
  }
  return { section: null, lesson: null };
}

function parseResourceLinks(links) {
  if (!links) return [];
  let arr = links;
  if (typeof links === 'string') {
    try {
      arr = JSON.parse(links);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((item) => item && item.label && item.url)
    .map((item) => ({
      label: String(item.label).trim().slice(0, 120),
      url: String(item.url).trim().slice(0, 500),
    }));
}

async function addSection(req, res, next) {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) throw new ApiError(404, 'Course not found.');
    if (!isCourseOwnerOrAdmin(req.user, course)) {
      throw new ApiError(403, 'You do not have permission to edit this course.');
    }

    const { title, order } = req.body;
    if (!title || !String(title).trim()) {
      throw new ApiError(400, 'Section title is required.');
    }

    course.sections.push({
      title: String(title).trim(),
      order: order !== undefined ? Number(order) : course.sections.length,
      lessons: [],
    });

    await course.save();
    const createdSection = course.sections[course.sections.length - 1];

    return res.status(201).json({
      message: 'Section added successfully.',
      section: createdSection,
      course,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateSection(req, res, next) {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) throw new ApiError(404, 'Course not found.');
    if (!isCourseOwnerOrAdmin(req.user, course)) {
      throw new ApiError(403, 'You do not have permission to edit this course.');
    }

    const section = course.sections.id(req.params.sectionId);
    if (!section) throw new ApiError(404, 'Section not found.');

    if (req.body.title !== undefined) {
      const trimmed = String(req.body.title).trim();
      if (!trimmed) throw new ApiError(400, 'Section title cannot be empty.');
      section.title = trimmed;
    }
    if (req.body.order !== undefined) {
      section.order = Number(req.body.order);
    }

    await course.save();

    return res.status(200).json({
      message: 'Section updated successfully.',
      section,
      course,
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteSection(req, res, next) {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) throw new ApiError(404, 'Course not found.');
    if (!isCourseOwnerOrAdmin(req.user, course)) {
      throw new ApiError(403, 'You do not have permission to edit this course.');
    }

    const section = course.sections.id(req.params.sectionId);
    if (!section) throw new ApiError(404, 'Section not found.');

    section.deleteOne();
    await course.save();

    return res.status(200).json({
      message: 'Section deleted successfully.',
      course,
    });
  } catch (err) {
    return next(err);
  }
}

async function addLesson(req, res, next) {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) throw new ApiError(404, 'Course not found.');
    if (!isCourseOwnerOrAdmin(req.user, course)) {
      throw new ApiError(403, 'You do not have permission to edit this course.');
    }

    const section = course.sections.id(req.params.sectionId);
    if (!section) throw new ApiError(404, 'Section not found.');

    const {
      title,
      order,
      durationMinutes,
      isFreePreview,
      contentType,
      textContent,
      videoUrl,
      resourceLinks,
    } = req.body;

    if (!title || !String(title).trim()) {
      throw new ApiError(400, 'Lesson title is required.');
    }

    section.lessons.push({
      title: String(title).trim(),
      order: order !== undefined ? Number(order) : section.lessons.length,
      durationMinutes: durationMinutes !== undefined ? Math.max(0, Number(durationMinutes)) : 5,
      isFreePreview: Boolean(isFreePreview === true || isFreePreview === 'true'),
      contentType: ['text', 'video', 'mixed'].includes(contentType) ? contentType : 'mixed',
      textContent: textContent ? String(textContent) : '',
      videoUrl: videoUrl ? String(videoUrl).trim() : '',
      resourceLinks: parseResourceLinks(resourceLinks),
      downloadableFiles: [],
    });

    await course.save();
    const createdLesson = section.lessons[section.lessons.length - 1];

    return res.status(201).json({
      message: 'Lesson added successfully.',
      lesson: createdLesson,
      course,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateLesson(req, res, next) {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) throw new ApiError(404, 'Course not found.');
    if (!isCourseOwnerOrAdmin(req.user, course)) {
      throw new ApiError(403, 'You do not have permission to edit this course.');
    }

    const { lesson } = findSectionAndLesson(course, req.params.lessonId);
    if (!lesson) throw new ApiError(404, 'Lesson not found.');

    const {
      title,
      order,
      durationMinutes,
      isFreePreview,
      contentType,
      textContent,
      videoUrl,
      resourceLinks,
    } = req.body;

    if (title !== undefined) {
      const trimmed = String(title).trim();
      if (!trimmed) throw new ApiError(400, 'Lesson title cannot be empty.');
      lesson.title = trimmed;
    }
    if (order !== undefined) lesson.order = Number(order);
    if (durationMinutes !== undefined) lesson.durationMinutes = Math.max(0, Number(durationMinutes));
    if (isFreePreview !== undefined) {
      lesson.isFreePreview = Boolean(isFreePreview === true || isFreePreview === 'true');
    }
    if (contentType !== undefined && ['text', 'video', 'mixed'].includes(contentType)) {
      lesson.contentType = contentType;
    }
    if (textContent !== undefined) lesson.textContent = String(textContent);
    if (videoUrl !== undefined) lesson.videoUrl = String(videoUrl).trim();
    if (resourceLinks !== undefined) lesson.resourceLinks = parseResourceLinks(resourceLinks);

    await course.save();

    return res.status(200).json({
      message: 'Lesson updated successfully.',
      lesson,
      course,
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteLesson(req, res, next) {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) throw new ApiError(404, 'Course not found.');
    if (!isCourseOwnerOrAdmin(req.user, course)) {
      throw new ApiError(403, 'You do not have permission to edit this course.');
    }

    const { lesson } = findSectionAndLesson(course, req.params.lessonId);
    if (!lesson) throw new ApiError(404, 'Lesson not found.');

    lesson.deleteOne();
    await course.save();

    return res.status(200).json({
      message: 'Lesson deleted successfully.',
      course,
    });
  } catch (err) {
    return next(err);
  }
}

async function getLesson(req, res, next) {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) throw new ApiError(404, 'Course not found.');

    const ownerOrAdmin = isCourseOwnerOrAdmin(req.user, course);
    if (course.status !== 'Published' && !ownerOrAdmin) {
      throw new ApiError(404, 'Course not found or unavailable.');
    }

    const { section, lesson } = findSectionAndLesson(course, req.params.lessonId);
    if (!lesson) throw new ApiError(404, 'Lesson not found.');

    if (lesson.isFreePreview || ownerOrAdmin) {
      return res.status(200).json({
        courseId: course._id,
        sectionTitle: section.title,
        lesson,
        accessReason: ownerOrAdmin ? 'owner' : 'free_preview',
      });
    }

    if (!req.user) {
      return res.status(403).json({
        error: 'This lesson is for subscribers only. Please log in and subscribe to unlock it.',
        requiresAuth: true,
        requiresSubscription: true,
        courseId: course._id,
        subscriptionPrice: course.subscriptionPrice,
        billingPeriod: course.billingPeriod,
      });
    }

    const subscribed = await hasActiveSubscription(req.user._id, course._id);
    if (!subscribed) {
      return res.status(403).json({
        error: 'Active course subscription required to access this lesson.',
        requiresSubscription: true,
        courseId: course._id,
        subscriptionPrice: course.subscriptionPrice,
        billingPeriod: course.billingPeriod,
      });
    }

    return res.status(200).json({
      courseId: course._id,
      sectionTitle: section.title,
      lesson,
      accessReason: 'subscription',
    });
  } catch (err) {
    return next(err);
  }
}

async function uploadLessonAttachment(req, res, next) {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) throw new ApiError(404, 'Course not found.');
    if (!isCourseOwnerOrAdmin(req.user, course)) {
      throw new ApiError(403, 'You do not have permission to upload files to this course.');
    }

    const { lesson } = findSectionAndLesson(course, req.params.lessonId);
    if (!lesson) throw new ApiError(404, 'Lesson not found.');

    if (!req.file) {
      throw new ApiError(400, 'Please select a file to upload.');
    }

    lesson.downloadableFiles.push({
      filename: req.file.filename,
      originalName: req.file.originalname,
      size: req.file.size,
      mimeType: req.file.mimetype,
    });

    await course.save();
    return res.status(201).json({
      message: 'File uploaded to lesson successfully.',
      lesson,
    });
  } catch (err) {
    return next(err);
  }
}

async function downloadLessonFile(req, res, next) {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course) throw new ApiError(404, 'Course not found.');

    const ownerOrAdmin = isCourseOwnerOrAdmin(req.user, course);
    if (course.status !== 'Published' && !ownerOrAdmin) {
      throw new ApiError(404, 'Course not found.');
    }

    const { lesson } = findSectionAndLesson(course, req.params.lessonId);
    if (!lesson) throw new ApiError(404, 'Lesson not found.');

    const fileEntry = lesson.downloadableFiles.id(req.params.fileId);
    if (!fileEntry) throw new ApiError(404, 'File not found.');

    if (!lesson.isFreePreview && !ownerOrAdmin) {
      if (!req.user) {
        throw new ApiError(403, 'Active subscription required to download this file.');
      }
      const subscribed = await hasActiveSubscription(req.user._id, course._id);
      if (!subscribed) {
        throw new ApiError(403, 'Active subscription required to download this file.');
      }
    }

    const safeName = path.basename(fileEntry.filename);
    const fullPath = path.join(lessonFileDir, safeName);
    if (!fs.existsSync(fullPath)) {
      throw new ApiError(404, 'File no longer exists on server.');
    }

    return res.download(fullPath, fileEntry.originalName);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  addSection,
  updateSection,
  deleteSection,
  addLesson,
  updateLesson,
  deleteLesson,
  getLesson,
  uploadLessonAttachment,
  downloadLessonFile,
};
