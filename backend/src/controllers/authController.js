const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');
const { checkUserReminders } = require('../services/scheduler');

function signToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    location: user.location || '',
    bio: user.bio || '',
    preferredReminderTime: user.preferredReminderTime || '09:00',
    createdAt: user.createdAt,
  };
}

exports.register = async (req, res) => {
  try {
    const { name, email, password, location } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Full name is required.' });
    }
    if (!email || !/^\S+@\S+\.\S+$/.test(email.trim())) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        location: location ? location.trim() : '',
      },
    });

    await prisma.userNotificationSettings.create({
      data: {
        userId: user.id,
        emailAddress: normalizedEmail,
      },
    });

    await prisma.notification.create({
      data: {
        userId: user.id,
        type: 'system',
        title: 'Welcome to VerdantPulse!',
        message: 'Add your first plant in My Plants or load a sample collection to explore reminders and schedules.',
      },
    });

    const token = signToken(user.id);
    return res.status(201).json({
      message: 'Account created successfully.',
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    console.error('[Auth] Register error:', err);
    return res.status(500).json({ error: 'Failed to register user.' });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Refresh reminders immediately on login
    await checkUserReminders(user.id);

    const token = signToken(user.id);
    return res.json({
      message: 'Signed in successfully.',
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    console.error('[Auth] Login error:', err);
    return res.status(500).json({ error: 'Failed to log in.' });
  }
};

exports.getMe = async (req, res) => {
  try {
    const [plantCount, historyCount, unreadNotifications] = await Promise.all([
      prisma.plant.count({ where: { userId: req.user.id } }),
      prisma.wateringHistory.count({ where: { userId: req.user.id, status: 'completed' } }),
      prisma.notification.count({ where: { userId: req.user.id, isRead: false } }),
    ]);

    return res.json({
      user: req.user,
      stats: {
        plantCount,
        wateringCount: historyCount,
        unreadNotifications,
      },
    });
  } catch (err) {
    console.error('[Auth] GetMe error:', err);
    return res.status(500).json({ error: 'Failed to load profile.' });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { name, location, bio, preferredReminderTime, currentPassword, newPassword } = req.body;

    const existing = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!existing) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const updateData = {};
    if (name !== undefined) {
      if (!name.trim()) return res.status(400).json({ error: 'Name cannot be empty.' });
      updateData.name = name.trim();
    }
    if (location !== undefined) updateData.location = location.trim();
    if (bio !== undefined) updateData.bio = bio.trim();
    if (preferredReminderTime !== undefined) updateData.preferredReminderTime = preferredReminderTime;

    if (newPassword) {
      if (newPassword.length < 6) {
        return res.status(400).json({ error: 'New password must be at least 6 characters.' });
      }
      if (!currentPassword) {
        return res.status(400).json({ error: 'Current password is required to set a new password.' });
      }
      const match = await bcrypt.compare(currentPassword, existing.passwordHash);
      if (!match) {
        return res.status(401).json({ error: 'Current password is incorrect.' });
      }
      updateData.passwordHash = await bcrypt.hash(newPassword, 10);
    }

    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: updateData,
    });

    return res.json({
      message: 'Profile updated successfully.',
      user: sanitizeUser(updated),
    });
  } catch (err) {
    console.error('[Auth] UpdateProfile error:', err);
    return res.status(500).json({ error: 'Failed to update profile.' });
  }
};
