const express = require('express');
const router = express.Router();
const calendarController = require('../controllers/calendarController');
const authMiddleware = require('../middleware/auth');

router.use(authMiddleware);
router.get('/', calendarController.getCalendarEvents);

module.exports = router;
