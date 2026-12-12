const express = require('express');
const router = express.Router();
const aiChatController = require('../controllers/aiChatController');
const authMiddleware = require('../middleware/auth');
const { aiLimiter } = require('../middleware/rateLimiters');

router.use(authMiddleware);

router.get('/status', aiChatController.getStatus);
router.get('/history', aiChatController.getHistory);
router.post('/message', aiLimiter, aiChatController.sendMessage);
router.delete('/history', aiChatController.clearHistory);

module.exports = router;
