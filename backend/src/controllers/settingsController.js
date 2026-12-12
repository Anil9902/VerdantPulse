const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const prisma = require('../config/prisma');
const {
  getOrCreateUserSettings,
  getNotificationServiceStatus,
  sendEmailNotification,
  sendSmsNotification,
} = require('../services/notificationService');
const { resolveProviderConfig } = require('../services/aiService');
const { isValidTimezone } = require('../utils/dateUtils');

function generate6DigitCode() {
  return String(crypto.randomInt(100000, 999999));
}

function sanitizeSettings(settings) {
  return {
    id: settings.id,
    userId: settings.userId,
    emailAddress: settings.emailAddress,
    emailVerified: settings.emailVerified,
    mobileNumber: settings.mobileNumber,
    mobileVerified: settings.mobileVerified,
    timezone: settings.timezone,
    morningReminderTime: settings.morningReminderTime,
    eveningReminderTime: settings.eveningReminderTime,
    missedWateringAlerts: settings.missedWateringAlerts,
    urgentAlertRepeatHours: settings.urgentAlertRepeatHours,
    quietHoursEnabled: settings.quietHoursEnabled,
    quietHoursStart: settings.quietHoursStart,
    quietHoursEnd: settings.quietHoursEnd,
    emailEnabled: settings.emailEnabled,
    smsEnabled: settings.smsEnabled,
    inAppEnabled: settings.inAppEnabled,
    wateringConfirmations: settings.wateringConfirmations,
    wateringReminders: settings.wateringReminders,
    photoRemindersEnabled: settings.photoRemindersEnabled,
    photoReminderIntervalDays: settings.photoReminderIntervalDays,
    lastPhotoReminderAt: settings.lastPhotoReminderAt,
    diseaseAlertsEnabled: settings.diseaseAlertsEnabled,
    healthWarningsEnabled: settings.healthWarningsEnabled,
  };
}

exports.getSettings = async (req, res) => {
  try {
    const settings = await getOrCreateUserSettings(req.user.id);
    const serviceStatus = getNotificationServiceStatus();
    const aiStatus = resolveProviderConfig();

    return res.json({
      settings: sanitizeSettings(settings),
      services: {
        ...serviceStatus,
        aiConfigured: aiStatus.configured,
        aiProvider: aiStatus.provider,
        aiModel: aiStatus.model,
        aiMessage: aiStatus.message || '',
      },
    });
  } catch (err) {
    console.error('[Settings] Get error:', err);
    return res.status(500).json({ error: 'Failed to load settings.' });
  }
};

exports.updateSettings = async (req, res) => {
  try {
    const existing = await getOrCreateUserSettings(req.user.id);
    const {
      emailAddress,
      mobileNumber,
      timezone,
      morningReminderTime,
      eveningReminderTime,
      missedWateringAlerts,
      urgentAlertRepeatHours,
      quietHoursEnabled,
      quietHoursStart,
      quietHoursEnd,
      emailEnabled,
      smsEnabled,
      inAppEnabled,
      wateringConfirmations,
      wateringReminders,
      photoRemindersEnabled,
      photoReminderIntervalDays,
      diseaseAlertsEnabled,
      healthWarningsEnabled,
    } = req.body;

    const updateData = {};

    if (emailAddress !== undefined) {
      const cleanEmail = emailAddress.trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
        return res.status(400).json({ error: 'Please enter a valid notification email address.' });
      }
      if (cleanEmail !== existing.emailAddress) {
        updateData.emailAddress = cleanEmail;
        updateData.emailVerified = false;
        updateData.emailVerificationCode = null;
      }
    }

    if (mobileNumber !== undefined) {
      const cleanMobile = mobileNumber.trim();
      if (cleanMobile && !/^\+[1-9]\d{6,14}$/.test(cleanMobile)) {
        return res.status(400).json({
          error: 'Mobile number must be in international E.164 format (e.g., +14155552671 or +919876543210).',
        });
      }
      if (cleanMobile !== existing.mobileNumber) {
        updateData.mobileNumber = cleanMobile;
        updateData.mobileVerified = false;
        updateData.mobileVerificationCode = null;
      }
    }

    if (photoReminderIntervalDays !== undefined) {
      const interval = Number(photoReminderIntervalDays);
      if (![2, 3, 7].includes(interval)) {
        return res.status(400).json({
          error: 'Photo monitoring interval must be 2, 3, or 7 days.',
        });
      }
      updateData.photoReminderIntervalDays = interval;
    }

    if (timezone !== undefined) {
      if (!isValidTimezone(timezone)) {
        return res.status(400).json({ error: 'Invalid IANA timezone identifier.' });
      }
      updateData.timezone = timezone;
    }

    const hhmmRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
    for (const [field, val] of [
      ['morningReminderTime', morningReminderTime],
      ['eveningReminderTime', eveningReminderTime],
      ['quietHoursStart', quietHoursStart],
      ['quietHoursEnd', quietHoursEnd],
    ]) {
      if (val !== undefined) {
        if (!hhmmRegex.test(String(val))) {
          return res.status(400).json({ error: `${field} must be in HH:MM (24-hour) format.` });
        }
        updateData[field] = String(val);
      }
    }

    if (urgentAlertRepeatHours !== undefined) {
      const rep = Number(urgentAlertRepeatHours);
      if (![12, 24, 48].includes(rep)) {
        return res.status(400).json({ error: 'Urgent alert repeat interval must be 12, 24, or 48 hours.' });
      }
      updateData.urgentAlertRepeatHours = rep;
    }

    const boolFields = {
      missedWateringAlerts,
      quietHoursEnabled,
      emailEnabled,
      smsEnabled,
      inAppEnabled,
      wateringConfirmations,
      wateringReminders,
      photoRemindersEnabled,
      diseaseAlertsEnabled,
      healthWarningsEnabled,
    };

    for (const [key, val] of Object.entries(boolFields)) {
      if (val !== undefined) updateData[key] = Boolean(val);
    }

    const updated = await prisma.userNotificationSettings.update({
      where: { userId: req.user.id },
      data: updateData,
    });

    return res.json({
      message: 'Notification preferences saved.',
      settings: sanitizeSettings(updated),
    });
  } catch (err) {
    console.error('[Settings] Update error:', err);
    return res.status(500).json({ error: 'Failed to update settings.' });
  }
};

exports.requestEmailVerification = async (req, res) => {
  try {
    const settings = await getOrCreateUserSettings(req.user.id);
    const targetEmail = (req.body.emailAddress || settings.emailAddress || req.user.email).trim().toLowerCase();

    if (!/^\S+@\S+\.\S+$/.test(targetEmail)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    const code = generate6DigitCode();
    const expires = new Date(Date.now() + 15 * 60 * 1000);

    await prisma.userNotificationSettings.update({
      where: { userId: req.user.id },
      data: {
        emailAddress: targetEmail,
        emailVerified: targetEmail === settings.emailAddress ? settings.emailVerified : false,
        emailVerificationCode: code,
        emailVerificationExpires: expires,
      },
    });

    const result = await sendEmailNotification({
      to: targetEmail,
      subject: 'VerdantPulse Email Verification Code',
      text: `Your VerdantPulse verification code is ${code}. It expires in 15 minutes.`,
      html: `<div style="font-family:Arial,sans-serif;padding:24px;border:1px solid #d8f3dc;border-radius:12px;">
        <h2 style="color:#1b4332;margin-top:0;">Verify Your Email Address</h2>
        <p>Use the verification code below in VerdantPulse Settings:</p>
        <div style="font-size:28px;font-weight:800;letter-spacing:4px;color:#1b4332;padding:12px 18px;background:#eef6f0;border-radius:10px;display:inline-block;">${code}</div>
        <p style="color:#4e6357;font-size:13px;margin-top:16px;">Expires in 15 minutes.</p>
      </div>`,
    });

    if (!result.sent) {
      return res.status(result.status === 'not_configured' ? 424 : 502).json({
        sent: false,
        status: result.status,
        error: result.reason,
      });
    }

    return res.json({
      sent: true,
      status: 'sent',
      message: `Verification code sent to ${targetEmail}.`,
    });
  } catch (err) {
    console.error('[Settings] Email verify request error:', err);
    return res.status(500).json({ error: 'Failed to send email verification code.' });
  }
};

exports.confirmEmailVerification = async (req, res) => {
  try {
    const { code } = req.body;
    if (!code || !String(code).trim()) {
      return res.status(400).json({ error: 'Verification code is required.' });
    }

    const settings = await getOrCreateUserSettings(req.user.id);
    if (!settings.emailVerificationCode || !settings.emailVerificationExpires) {
      return res.status(400).json({ error: 'No pending email verification request found.' });
    }
    if (new Date() > settings.emailVerificationExpires) {
      return res.status(400).json({ error: 'Verification code has expired. Please request a new one.' });
    }
    if (String(code).trim() !== settings.emailVerificationCode) {
      return res.status(400).json({ error: 'Incorrect verification code.' });
    }

    const updated = await prisma.userNotificationSettings.update({
      where: { userId: req.user.id },
      data: {
        emailVerified: true,
        emailVerificationCode: null,
        emailVerificationExpires: null,
      },
    });

    return res.json({
      message: 'Email address verified successfully!',
      settings: sanitizeSettings(updated),
    });
  } catch (err) {
    console.error('[Settings] Email verify confirm error:', err);
    return res.status(500).json({ error: 'Failed to confirm email verification.' });
  }
};

exports.requestMobileVerification = async (req, res) => {
  try {
    const settings = await getOrCreateUserSettings(req.user.id);
    const targetMobile = (req.body.mobileNumber || settings.mobileNumber || '').trim();

    if (!/^\+[1-9]\d{6,14}$/.test(targetMobile)) {
      return res.status(400).json({
        error: 'Enter a valid mobile number in E.164 format (e.g., +14155552671 or +919876543210).',
      });
    }

    const code = generate6DigitCode();
    const expires = new Date(Date.now() + 15 * 60 * 1000);

    await prisma.userNotificationSettings.update({
      where: { userId: req.user.id },
      data: {
        mobileNumber: targetMobile,
        mobileVerified: targetMobile === settings.mobileNumber ? settings.mobileVerified : false,
        mobileVerificationCode: code,
        mobileVerificationExpires: expires,
      },
    });

    const result = await sendSmsNotification({
      to: targetMobile,
      body: `VerdantPulse verification code: ${code}. Valid for 15 minutes.`,
    });

    if (!result.sent) {
      return res.status(result.status === 'not_configured' ? 424 : 502).json({
        sent: false,
        status: result.status,
        error: result.reason,
      });
    }

    return res.json({
      sent: true,
      status: 'sent',
      message: `Verification SMS sent to ${targetMobile}.`,
    });
  } catch (err) {
    console.error('[Settings] Mobile verify request error:', err);
    return res.status(500).json({ error: 'Failed to send SMS verification code.' });
  }
};

exports.confirmMobileVerification = async (req, res) => {
  try {
    const { code } = req.body;
    if (!code || !String(code).trim()) {
      return res.status(400).json({ error: 'SMS verification code is required.' });
    }

    const settings = await getOrCreateUserSettings(req.user.id);
    if (!settings.mobileVerificationCode || !settings.mobileVerificationExpires) {
      return res.status(400).json({ error: 'No pending mobile verification request found.' });
    }
    if (new Date() > settings.mobileVerificationExpires) {
      return res.status(400).json({ error: 'SMS code has expired. Please request a new one.' });
    }
    if (String(code).trim() !== settings.mobileVerificationCode) {
      return res.status(400).json({ error: 'Incorrect SMS verification code.' });
    }

    const updated = await prisma.userNotificationSettings.update({
      where: { userId: req.user.id },
      data: {
        mobileVerified: true,
        mobileVerificationCode: null,
        mobileVerificationExpires: null,
      },
    });

    return res.json({
      message: 'Mobile number verified successfully!',
      settings: sanitizeSettings(updated),
    });
  } catch (err) {
    console.error('[Settings] Mobile verify confirm error:', err);
    return res.status(500).json({ error: 'Failed to confirm mobile verification.' });
  }
};

exports.sendTestNotification = async (req, res) => {
  try {
    const { channel } = req.body; // 'email' | 'sms'
    const settings = await getOrCreateUserSettings(req.user.id);

    if (channel === 'email') {
      if (!settings.emailVerified) {
        return res.status(400).json({ error: 'Verify your email address first before sending a test email.' });
      }
      const resEmail = await sendEmailNotification({
        to: settings.emailAddress,
        subject: 'VerdantPulse Test Email Notification',
        text: 'Your VerdantPulse SMTP email notifications are configured and working properly.',
      });
      if (!resEmail.sent) {
        return res.status(resEmail.status === 'not_configured' ? 424 : 502).json({
          sent: false,
          status: resEmail.status,
          error: resEmail.reason,
        });
      }
      return res.json({ sent: true, message: `Test email sent to ${settings.emailAddress}.` });
    }

    if (channel === 'sms') {
      if (!settings.mobileVerified || !settings.mobileNumber) {
        return res.status(400).json({ error: 'Verify your mobile number first before sending a test SMS.' });
      }
      const resSms = await sendSmsNotification({
        to: settings.mobileNumber,
        body: 'VerdantPulse: Your Twilio SMS plant notifications are active!',
      });
      if (!resSms.sent) {
        return res.status(resSms.status === 'not_configured' ? 424 : 502).json({
          sent: false,
          status: resSms.status,
          error: resSms.reason,
        });
      }
      return res.json({ sent: true, message: `Test SMS sent to ${settings.mobileNumber}.` });
    }

    return res.status(400).json({ error: 'Channel must be "email" or "sms".' });
  } catch (err) {
    console.error('[Settings] Test notification error:', err);
    return res.status(500).json({ error: 'Failed to send test notification.' });
  }
};

function upsertEnvContent(existingContent, updates) {
  const lines = existingContent.split(/\r?\n/);
  const seen = new Set();
  const out = lines.map((line) => {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=/);
    if (!match) return line;
    const key = match[1];
    if (Object.prototype.hasOwnProperty.call(updates, key)) {
      seen.add(key);
      const safeVal = String(updates[key]).replace(/"/g, '\\"').replace(/[\r\n]/g, '');
      return `${key}="${safeVal}"`;
    }
    return line;
  });

  for (const [key, val] of Object.entries(updates)) {
    if (!seen.has(key)) {
      const safeVal = String(val).replace(/"/g, '\\"').replace(/[\r\n]/g, '');
      out.push(`${key}="${safeVal}"`);
    }
  }
  return out.join('\n');
}

exports.updateCredentials = async (req, res) => {
  try {
    const {
      geminiApiKey,
      geminiModel,
      smtpHost,
      smtpPort,
      smtpSecure,
      smtpUser,
      smtpPass,
      smtpFrom,
      twilioAccountSid,
      twilioAuthToken,
      twilioPhoneNumber,
    } = req.body || {};

    const updates = {};
    if (geminiApiKey && geminiApiKey.trim()) updates.GEMINI_API_KEY = geminiApiKey.trim();
    if (geminiModel && geminiModel.trim()) updates.GEMINI_MODEL = geminiModel.trim();

    if (smtpHost !== undefined && smtpHost.trim()) updates.SMTP_HOST = smtpHost.trim();
    if (smtpPort !== undefined && String(smtpPort).trim()) updates.SMTP_PORT = String(smtpPort).trim();
    if (smtpSecure !== undefined) updates.SMTP_SECURE = smtpSecure ? 'true' : 'false';
    if (smtpUser !== undefined && smtpUser.trim()) updates.SMTP_USER = smtpUser.trim();
    if (smtpPass !== undefined && smtpPass.trim()) updates.SMTP_PASS = smtpPass.trim();
    if (smtpFrom !== undefined && smtpFrom.trim()) updates.SMTP_FROM = smtpFrom.trim();

    if (twilioAccountSid && twilioAccountSid.trim()) {
      updates.TWILIO_ACCOUNT_SID = twilioAccountSid.trim();
    }
    if (twilioAuthToken && twilioAuthToken.trim()) {
      updates.TWILIO_AUTH_TOKEN = twilioAuthToken.trim();
    }
    if (twilioPhoneNumber && twilioPhoneNumber.trim()) {
      updates.TWILIO_PHONE_NUMBER = twilioPhoneNumber.trim();
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'Please enter at least one credential to save.' });
    }

    const envPath = path.resolve(__dirname, '../../.env');
    const existing = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
    const updatedEnv = upsertEnvContent(existing, updates);
    fs.writeFileSync(envPath, updatedEnv, 'utf8');

    for (const [k, v] of Object.entries(updates)) {
      process.env[k] = v;
    }

    const serviceStatus = getNotificationServiceStatus();
    const aiStatus = resolveProviderConfig();

    return res.json({
      message: 'Backend credentials saved to backend/.env and activated!',
      services: {
        ...serviceStatus,
        aiConfigured: aiStatus.configured,
        aiProvider: aiStatus.provider,
        aiModel: aiStatus.model,
        aiMessage: aiStatus.message || '',
      },
    });
  } catch (err) {
    console.error('[Settings] Update credentials error:', err);
    return res.status(500).json({ error: 'Failed to save credentials to backend/.env.' });
  }
};
