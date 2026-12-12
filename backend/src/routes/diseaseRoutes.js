const express = require('express');
const router = express.Router();
const diseaseController = require('../controllers/diseaseController');
const authMiddleware = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { aiLimiter } = require('../middleware/rateLimiters');

router.use(authMiddleware);

router.get('/status', diseaseController.getStatus);
router.get('/reports', diseaseController.listReports);
router.get('/plants/:plantId/timeline', diseaseController.getPlantTimeline);
router.post('/analyze', aiLimiter, upload.single('photo'), diseaseController.analyzePlantImage);
router.patch('/alerts/:id/resolve', diseaseController.resolveAlert);
router.post('/check-photo-reminders', diseaseController.checkPhotoRemindersNow);

module.exports = router;
