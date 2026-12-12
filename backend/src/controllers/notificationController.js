const prisma = require('../config/prisma');
const { toDateStr } = require('../utils/dateUtils');
const { checkUserReminders } = require('../services/scheduler');

exports.listNotifications = async (req, res) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user.id },
      include: {
        plant: { select: { id: true, name: true, photoUrl: true, nextWateringDate: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 80,
    });

    const formatted = notifications.map((n) => {
      let parsedMeta = {};
      try {
        parsedMeta = n.metadata ? JSON.parse(n.metadata) : {};
      } catch {
        parsedMeta = {};
      }
      return {
        ...n,
        metadataObj: parsedMeta,
        dueDateStr: n.dueDate ? toDateStr(n.dueDate) : null,
      };
    });

    const unreadCount = formatted.filter((n) => !n.isRead).length;
    const overdue = formatted.filter((n) => n.type === 'overdue' || n.type === 'urgent_alert');
    const dueToday = formatted.filter((n) => n.type === 'due_today' || n.type === 'daily_reminder');
    const missedWatering = formatted.filter((n) => n.type === 'missed_watering');
    const upcoming = formatted.filter((n) => n.type === 'upcoming');
    const photoReminders = formatted.filter((n) => n.type === 'photo_reminder');
    const diseaseAlerts = formatted.filter((n) => n.type === 'disease_alert');
    const healthWarnings = formatted.filter((n) => n.type === 'health');

    return res.json({
      unreadCount,
      notifications: formatted,
      grouped: {
        overdue,
        dueToday,
        missedWatering,
        upcoming,
        photoReminders,
        diseaseAlerts,
        healthWarnings,
      },
    });
  } catch (err) {
    console.error('[Notifications] List error:', err);
    return res.status(500).json({ error: 'Failed to load notifications.' });
  }
};

exports.markAsRead = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Invalid notification ID.' });

    const existing = await prisma.notification.findFirst({
      where: { id, userId: req.user.id },
    });
    if (!existing) return res.status(404).json({ error: 'Notification not found.' });

    const updated = await prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });

    return res.json({ notification: updated });
  } catch (err) {
    console.error('[Notifications] MarkRead error:', err);
    return res.status(500).json({ error: 'Failed to update notification.' });
  }
};

exports.markAllRead = async (req, res) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user.id, isRead: false },
      data: { isRead: true },
    });
    return res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    console.error('[Notifications] MarkAllRead error:', err);
    return res.status(500).json({ error: 'Failed to mark notifications as read.' });
  }
};

exports.deleteNotification = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Invalid notification ID.' });

    const existing = await prisma.notification.findFirst({
      where: { id, userId: req.user.id },
    });
    if (!existing) return res.status(404).json({ error: 'Notification not found.' });

    await prisma.notification.delete({ where: { id } });
    return res.json({ message: 'Notification deleted.' });
  } catch (err) {
    console.error('[Notifications] Delete error:', err);
    return res.status(500).json({ error: 'Failed to delete notification.' });
  }
};

exports.checkRemindersNow = async (req, res) => {
  try {
    const result = await checkUserReminders(req.user.id);
    return res.json({
      message: `Reminder check complete. ${result.created} new reminder(s) generated.`,
      created: result.created,
    });
  } catch (err) {
    console.error('[Notifications] Check error:', err);
    return res.status(500).json({ error: 'Failed to check reminders.' });
  }
};
