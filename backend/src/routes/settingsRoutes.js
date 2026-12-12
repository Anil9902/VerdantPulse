const express = require('express');
const router = express.Router();
const settingsController = require('../controllers/settingsController');
const authMiddleware = require('../middleware/auth');
const { verificationLimiter } = require('../middleware/rateLimiters');

router.use(authMiddleware);

router.get('/notifications', settingsController.getSettings);
router.put('/notifications', settingsController.updateSettings);
router.put('/credentials', verificationLimiter, settingsController.updateCredentials);
router.post('/verify-email/request', verificationLimiter, settingsController.requestEmailVerification);
router.post('/verify-email/confirm', verificationLimiter, settingsController.confirmEmailVerification);
router.post('/verify-mobile/request', verificationLimiter, settingsController.requestMobileVerification);
router.post('/verify-mobile/confirm', verificationLimiter, settingsController.confirmMobileVerification);
router.post('/test-notification', verificationLimiter, settingsController.sendTestNotification);

module.exports = router;
