-- AlterTable
ALTER TABLE "Notification" ADD COLUMN "alertKey" TEXT;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_UserNotificationSettings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "emailAddress" TEXT NOT NULL DEFAULT '',
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "emailVerificationCode" TEXT,
    "emailVerificationExpires" DATETIME,
    "mobileNumber" TEXT NOT NULL DEFAULT '',
    "mobileVerified" BOOLEAN NOT NULL DEFAULT false,
    "mobileVerificationCode" TEXT,
    "mobileVerificationExpires" DATETIME,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "morningReminderTime" TEXT NOT NULL DEFAULT '08:00',
    "eveningReminderTime" TEXT NOT NULL DEFAULT '19:00',
    "missedWateringAlerts" BOOLEAN NOT NULL DEFAULT true,
    "urgentAlertRepeatHours" INTEGER NOT NULL DEFAULT 24,
    "quietHoursEnabled" BOOLEAN NOT NULL DEFAULT false,
    "quietHoursStart" TEXT NOT NULL DEFAULT '22:00',
    "quietHoursEnd" TEXT NOT NULL DEFAULT '07:00',
    "emailEnabled" BOOLEAN NOT NULL DEFAULT true,
    "smsEnabled" BOOLEAN NOT NULL DEFAULT false,
    "inAppEnabled" BOOLEAN NOT NULL DEFAULT true,
    "wateringConfirmations" BOOLEAN NOT NULL DEFAULT true,
    "wateringReminders" BOOLEAN NOT NULL DEFAULT true,
    "photoRemindersEnabled" BOOLEAN NOT NULL DEFAULT true,
    "photoReminderIntervalDays" INTEGER NOT NULL DEFAULT 3,
    "lastPhotoReminderAt" DATETIME,
    "diseaseAlertsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "healthWarningsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "UserNotificationSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_UserNotificationSettings" ("createdAt", "diseaseAlertsEnabled", "emailAddress", "emailEnabled", "emailVerificationCode", "emailVerificationExpires", "emailVerified", "healthWarningsEnabled", "id", "inAppEnabled", "lastPhotoReminderAt", "mobileNumber", "mobileVerificationCode", "mobileVerificationExpires", "mobileVerified", "photoReminderIntervalDays", "photoRemindersEnabled", "smsEnabled", "updatedAt", "userId", "wateringConfirmations", "wateringReminders") SELECT "createdAt", "diseaseAlertsEnabled", "emailAddress", "emailEnabled", "emailVerificationCode", "emailVerificationExpires", "emailVerified", "healthWarningsEnabled", "id", "inAppEnabled", "lastPhotoReminderAt", "mobileNumber", "mobileVerificationCode", "mobileVerificationExpires", "mobileVerified", "photoReminderIntervalDays", "photoRemindersEnabled", "smsEnabled", "updatedAt", "userId", "wateringConfirmations", "wateringReminders" FROM "UserNotificationSettings";
DROP TABLE "UserNotificationSettings";
ALTER TABLE "new_UserNotificationSettings" RENAME TO "UserNotificationSettings";
CREATE UNIQUE INDEX "UserNotificationSettings_userId_key" ON "UserNotificationSettings"("userId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Notification_userId_alertKey_idx" ON "Notification"("userId", "alertKey");
