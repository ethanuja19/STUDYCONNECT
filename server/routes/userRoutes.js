const express = require('express');
const userController = require('../controllers/userController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/me/dashboard', authenticate, userController.getLearnerDashboard);
router.put('/me', authenticate, userController.updateMe);
router.get('/:id', userController.getUserProfile);

module.exports = router;
