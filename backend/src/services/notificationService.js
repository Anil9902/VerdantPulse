const nodemailer = require('nodemailer');
const twilio = require('twilio');
const prisma = require('../config/prisma');
const { getUserLocalDateTime, isWithinQuietHours } = require('../utils/dateUtils');

function isEmailConfigured() {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
  );
}

function isSmsConfigured() {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_PHONE_NUMBER
  );
}

function getNotificationServiceStatus() {
  const missingEmailVars = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'].filter(
    (k) => !process.env[k]
  );
  const missingSmsVars = ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_PHONE_NUMBER'].filter(
    (k) => !process.env[k]
  );
  return {
    emailConfigured: isEmailConfigured(),
    smsConfigured: isSmsConfigured(),
    missingEmailVars,
    missingSmsVars,
  };
}

function createMailTransporter() {
  if (!isEmailConfigured()) return null;
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

function createTwilioClient() {
  if (!isSmsConfigured()) return null;
  return twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
}

async function sendEmailNotification({ to, subject, text, html }) {
  if (!to) {
    return { sent: false, status: 'skipped', reason: 'No recipient email address provided.' };
  }
  if (!isEmailConfigured()) {
    return {
      sent: false,
      status: 'not_configured',
      reason:
        'SMTP credentials are not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM in backend/.env.',
    };
  }
  try {
    const transporter = createMailTransporter();
    const info = await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject,
      text,
      html,
    });
    return { sent: true, status: 'sent', messageId: info.messageId };
  } catch (err) {
    console.error('[Email] Delivery error:', err.message);
    return { sent: false, status: 'failed', reason: err.message };
  }
}

async function sendSmsNotification({ to, body }) {
  if (!to) {
    return { sent: false, status: 'skipped', reason: 'No mobile number provided.' };
  }
  if (!isSmsConfigured()) {
    return {
      sent: false,
      status: 'not_configured',
      reason:
        'Twilio credentials are not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_PHONE_NUMBER in backend/.env.',
    };
  }
  try {
    const client = createTwilioClient();
    const msg = await client.messages.create({
      from: process.env.TWILIO_PHONE_NUMBER,
      to,
      body,
    });
    return { sent: true, status: 'sent', sid: msg.sid };
  } catch (err) {
    console.error('[SMS] Delivery error:', err.message);
    return { sent: false, status: 'failed', reason: err.message };
  }
}

async function getOrCreateUserSettings(userId) {
  let settings = await prisma.userNotificationSettings.findUnique({
    where: { userId },
  });
  if (!settings) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    settings = await prisma.userNotificationSettings.create({
      data: {
        userId,
        emailAddress: user?.email || '',
      },
    });
  }
  return settings;
}

/**
 * Dispatches in-app, email, and SMS notifications honestly according to user preferences,
 * verified contact channels, quiet hours, duplicate alertKey prevention, and backend credentials.
 */
async function dispatchMultiChannelNotification({
  userId,
  plantId = null,
  type,
  title,
  message,
  priority = 'normal',
  dueDate = null,
  alertKey = null,
  metadata = {},
  emailSubject,
  emailHtml,
  smsBody,
  preferenceKey = null,
  now = new Date(),
  bypassQuietHours = false,
}) {
  // Duplicate notification prevention via alertKey
  if (alertKey) {
    const existing = await prisma.notification.findFirst({
      where: { userId, alertKey },
      select: { id: true },
    });
    if (existing) {
      return {
        skippedDuplicate: true,
        notification: null,
        emailResult: { sent: false, status: 'duplicate_skipped' },
        smsResult: { sent: false, status: 'duplicate_skipped' },
        channelSummary: 'duplicate_skipped',
      };
    }
  }

  const settings = await getOrCreateUserSettings(userId);
  const prefAllowed = preferenceKey ? Boolean(settings[preferenceKey]) : true;

  const localNow = getUserLocalDateTime(settings.timezone, now);
  const inQuietHours =
    Boolean(settings.quietHoursEnabled) &&
    !bypassQuietHours &&
    isWithinQuietHours(localNow.timeStr, settings.quietHoursStart, settings.quietHoursEnd);

  const channels = [];
  let emailResult = { sent: false, status: 'disabled' };
  let smsResult = { sent: false, status: 'disabled' };

  // 1. Email channel
  if (settings.emailEnabled && prefAllowed) {
    if (inQuietHours) {
      emailResult = {
        sent: false,
        status: 'quiet_hours',
        reason: `Quiet hours active (${settings.quietHoursStart}–${settings.quietHoursEnd} ${settings.timezone}).`,
      };
    } else if (!settings.emailVerified) {
      emailResult = {
        sent: false,
        status: 'unverified',
        reason: 'Email address is not verified yet.',
      };
    } else {
      emailResult = await sendEmailNotification({
        to: settings.emailAddress,
        subject: emailSubject || title,
        text: message,
        html:
          emailHtml ||
          `<div style="font-family:Arial,sans-serif;padding:20px;border:1px solid #d8f3dc;border-radius:12px;">
            <h2 style="color:#1b4332;margin-top:0;">${title}</h2>
            <p style="color:#15241c;font-size:15px;">${message}</p>
            <p style="color:#4e6357;font-size:12px;margin-top:20px;">VerdantPulse Smart Plant Protection</p>
          </div>`,
      });
    }
    channels.push(`email:${emailResult.status}`);
  }

  // 2. SMS channel
  if (settings.smsEnabled && prefAllowed) {
    if (inQuietHours) {
      smsResult = {
        sent: false,
        status: 'quiet_hours',
        reason: `Quiet hours active (${settings.quietHoursStart}–${settings.quietHoursEnd} ${settings.timezone}).`,
      };
    } else if (!settings.mobileVerified || !settings.mobileNumber) {
      smsResult = {
        sent: false,
        status: 'unverified',
        reason: 'Mobile number is not verified yet.',
      };
    } else {
      smsResult = await sendSmsNotification({
        to: settings.mobileNumber,
        body: smsBody || `${title}: ${message}`,
      });
    }
    channels.push(`sms:${smsResult.status}`);
  }

  // 3. In-app database notification
  let notification = null;
  if (settings.inAppEnabled) {
    channels.unshift('in_app:saved');
    notification = await prisma.notification.create({
      data: {
        userId,
        plantId,
        type,
        title,
        message,
        priority,
        alertKey,
        dueDate,
        channelSummary: channels.join(', '),
        metadata: JSON.stringify({ ...metadata, quietHoursDeferred: inQuietHours }),
      },
    });
  }

  return {
    skippedDuplicate: false,
    inQuietHours,
    notification,
    emailResult,
    smsResult,
    channelSummary: channels.join(', '),
  };
}

module.exports = {
  isEmailConfigured,
  isSmsConfigured,
  getNotificationServiceStatus,
  getOrCreateUserSettings,
  sendEmailNotification,
  sendSmsNotification,
  dispatchMultiChannelNotification,
};
