const express = require('express');
const courseController = require('../controllers/courseController');
const lessonController = require('../controllers/lessonController');
const subscriptionController = require('../controllers/subscriptionController');
const progressController = require('../controllers/progressController');
const reviewController = require('../controllers/reviewController');
const adminController = require('../controllers/adminController');
const { authenticate, optionalAuth, authorizeRoles } = require('../middleware/auth');
const { uploadThumbnail, uploadLessonFile } = require('../middleware/upload');

const router = express.Router();

// Course discovery & creator dashboard
router.get('/categories', courseController.getCategories);
router.get('/creator/dashboard', authenticate, authorizeRoles('creator', 'admin'), courseController.getCreatorDashboard);
router.get('/', optionalAuth, courseController.listCourses);
router.post(
  '/',
  authenticate,
  authorizeRoles('creator', 'admin'),
  uploadThumbnail.single('thumbnailFile'),
  courseController.createCourse
);

// Course CRUD & publishing
router.get('/:id', optionalAuth, courseController.getCourseById);
router.put(
  '/:id',
  authenticate,
  authorizeRoles('creator', 'admin'),
  uploadThumbnail.single('thumbnailFile'),
  courseController.updateCourse
);
router.delete('/:id', authenticate, authorizeRoles('creator', 'admin'), courseController.deleteCourse);
router.post('/:id/publish', authenticate, authorizeRoles('creator', 'admin'), courseController.publishCourse);

// Sections & Lessons
router.post('/:courseId/sections', authenticate, authorizeRoles('creator', 'admin'), lessonController.addSection);
router.put('/:courseId/sections/:sectionId', authenticate, authorizeRoles('creator', 'admin'), lessonController.updateSection);
router.delete('/:courseId/sections/:sectionId', authenticate, authorizeRoles('creator', 'admin'), lessonController.deleteSection);

router.post(
  '/:courseId/sections/:sectionId/lessons',
  authenticate,
  authorizeRoles('creator', 'admin'),
  lessonController.addLesson
);
router.put(
  '/:courseId/lessons/:lessonId',
  authenticate,
  authorizeRoles('creator', 'admin'),
  lessonController.updateLesson
);
router.delete(
  '/:courseId/lessons/:lessonId',
  authenticate,
  authorizeRoles('creator', 'admin'),
  lessonController.deleteLesson
);
router.get('/:courseId/lessons/:lessonId', optionalAuth, lessonController.getLesson);
router.post(
  '/:courseId/lessons/:lessonId/files',
  authenticate,
  authorizeRoles('creator', 'admin'),
  uploadLessonFile.single('file'),
  lessonController.uploadLessonAttachment
);
router.get('/:courseId/lessons/:lessonId/files/:fileId', optionalAuth, lessonController.downloadLessonFile);

// Course Subscriptions, Progress, Reviews, Reports
router.post('/:courseId/subscribe', authenticate, subscriptionController.subscribeToCourse);
router.get('/:courseId/progress', authenticate, progressController.getCourseProgress);
router.get('/:courseId/reviews', reviewController.getCourseReviews);
router.post('/:courseId/reviews', authenticate, reviewController.createReview);
router.post('/:courseId/report', authenticate, adminController.createReport);

module.exports = router;
