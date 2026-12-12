const prisma = require('../config/prisma');
const { generatePlantChatReply, resolveProviderConfig } = require('../services/aiService');

exports.getStatus = (req, res) => {
  const status = resolveProviderConfig();
  return res.json(status);
};

exports.getHistory = async (req, res) => {
  try {
    const messages = await prisma.aIChatHistory.findMany({
      where: { userId: req.user.id },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: 100,
    });
    return res.json({ messages });
  } catch (err) {
    console.error('[AI Chat] History error:', err);
    return res.status(500).json({ error: 'Failed to load chat history.' });
  }
};

exports.sendMessage = async (req, res) => {
  try {
    const { message } = req.body;
    if (!message || !String(message).trim()) {
      return res.status(400).json({ error: 'Please enter a plant or agriculture question.' });
    }

    const cleanMessage = String(message).trim();
    if (cleanMessage.length > 2000) {
      return res.status(400).json({ error: 'Message is too long (max 2000 characters).' });
    }

    const [history, userPlants] = await Promise.all([
      prisma.aIChatHistory.findMany({
        where: { userId: req.user.id },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        take: 20,
      }),
      prisma.plant.findMany({
        where: { userId: req.user.id },
        select: { name: true, category: true, wateringFrequencyDays: true, healthStatus: true },
        take: 15,
      }),
    ]);

    const result = await generatePlantChatReply({
      userMessage: cleanMessage,
      history,
      userPlants,
    });

    const [savedUserMsg, savedAiMsg] = await prisma.$transaction([
      prisma.aIChatHistory.create({
        data: {
          userId: req.user.id,
          role: 'user',
          message: cleanMessage,
          isDomainRejected: result.isDomainRejected,
        },
      }),
      prisma.aIChatHistory.create({
        data: {
          userId: req.user.id,
          role: 'assistant',
          message: result.reply,
          isDomainRejected: result.isDomainRejected,
          aiProvider: result.provider,
        },
      }),
    ]);

    return res.json({
      userMessage: savedUserMsg,
      assistantMessage: savedAiMsg,
      isDomainRejected: result.isDomainRejected,
    });
  } catch (err) {
    if (err.code === 'AI_NOT_CONFIGURED') {
      return res.status(503).json({
        configured: false,
        code: err.code,
        error: err.message,
      });
    }
    const status = err.status || 502;
    console.error('[AI Chat] Send error:', err.message);
    return res.status(status).json({
      configured: true,
      code: err.code || 'AI_ERROR',
      error: err.message || 'Failed to generate AI response.',
    });
  }
};

exports.clearHistory = async (req, res) => {
  try {
    await prisma.aIChatHistory.deleteMany({
      where: { userId: req.user.id },
    });
    return res.json({ message: 'Chat history cleared.' });
  } catch (err) {
    console.error('[AI Chat] Clear error:', err);
    return res.status(500).json({ error: 'Failed to clear chat history.' });
  }
};
