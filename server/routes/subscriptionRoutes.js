const express = require('express');
const subscriptionController = require('../controllers/subscriptionController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/config', subscriptionController.getPaymentConfig);
router.get('/me', authenticate, subscriptionController.getMySubscriptions);
router.post('/confirm', authenticate, subscriptionController.confirmStripeSession);
router.delete('/:id', authenticate, subscriptionController.cancelSubscription);

module.exports = router;
