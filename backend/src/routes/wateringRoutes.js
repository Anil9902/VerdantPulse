const express = require('express');
const router = express.Router();
const wateringController = require('../controllers/wateringController');
const authMiddleware = require('../middleware/auth');

router.use(authMiddleware);

router.get('/schedule', wateringController.getSchedule);
router.get('/history', wateringController.getHistory);
router.post('/:plantId/mark-watered', wateringController.markWatered);
router.post('/:plantId/reschedule', wateringController.reschedule);

module.exports = router;
