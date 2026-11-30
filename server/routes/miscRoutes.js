const express = require('express');
const progressController = require('../controllers/progressController');
const reviewController = require('../controllers/reviewController');
const adminController = require('../controllers/adminController');
const { authenticate, authorizeRoles } = require('../middleware/auth');

const progressRouter = express.Router();
progressRouter.post('/:lessonId/complete', authenticate, progressController.toggleLessonComplete);

const reviewRouter = express.Router();
reviewRouter.put('/:id', authenticate, reviewController.updateReview);
reviewRouter.delete('/:id', authenticate, reviewController.deleteReview);

const adminRouter = express.Router();
adminRouter.use(authenticate, authorizeRoles('admin'));
adminRouter.get('/overview', adminController.getAdminOverview);
adminRouter.get('/reports', adminController.getReports);
adminRouter.put('/reports/:id', adminController.updateReportStatus);
adminRouter.get('/users', adminController.getAdminUsers);
adminRouter.put('/users/:id/role', adminController.updateUserRole);
adminRouter.get('/courses', adminController.getAdminCourses);
adminRouter.put('/courses/:id/status', adminController.updateCourseStatus);

module.exports = {
  progressRouter,
  reviewRouter,
  adminRouter,
};
