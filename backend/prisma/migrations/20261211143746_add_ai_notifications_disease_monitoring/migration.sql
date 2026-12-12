-- AlterTable
ALTER TABLE "Plant" ADD COLUMN "lastPhotoUploadAt" DATETIME;
ALTER TABLE "Plant" ADD COLUMN "photoMonitoringIntervalDays" INTEGER;

-- CreateTable
CREATE TABLE "UserNotificationSettings" (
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

-- CreateTable
CREATE TABLE "PlantPhotoHistory" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "plantId" INTEGER,
    "plantName" TEXT NOT NULL,
    "plantCategory" TEXT DEFAULT '',
    "photoUrl" TEXT NOT NULL,
    "symptoms" TEXT DEFAULT '',
    "observations" TEXT DEFAULT '',
    "capturedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlantPhotoHistory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PlantPhotoHistory_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PlantHealthReports" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "plantId" INTEGER,
    "photoHistoryId" INTEGER,
    "plantName" TEXT NOT NULL,
    "plantCategory" TEXT NOT NULL,
    "photoUrl" TEXT NOT NULL,
    "plantIdentification" TEXT NOT NULL,
    "healthStatus" TEXT NOT NULL,
    "possibleDisease" TEXT NOT NULL,
    "visibleSymptoms" TEXT NOT NULL,
    "possibleCauses" TEXT NOT NULL,
    "possiblePestProblems" TEXT NOT NULL,
    "suggestedTreatment" TEXT NOT NULL,
    "preventionMethods" TEXT NOT NULL,
    "recommendedFollowUp" TEXT NOT NULL,
    "confidenceLevel" TEXT NOT NULL,
    "severity" TEXT NOT NULL DEFAULT 'low',
    "comparisonSummary" TEXT DEFAULT '',
    "newSymptomsDetected" TEXT DEFAULT '',
    "aiProvider" TEXT DEFAULT '',
    "aiModel" TEXT DEFAULT '',
    "reportHash" TEXT NOT NULL,
    "analyzedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlantHealthReports_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PlantHealthReports_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "PlantHealthReports_photoHistoryId_fkey" FOREIGN KEY ("photoHistoryId") REFERENCES "PlantPhotoHistory" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AIChatHistory" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "role" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "isDomainRejected" BOOLEAN NOT NULL DEFAULT false,
    "aiProvider" TEXT DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AIChatHistory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DiseaseAlerts" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "plantId" INTEGER,
    "reportId" INTEGER NOT NULL,
    "plantName" TEXT NOT NULL,
    "possibleDisease" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "suggestedNextSteps" TEXT NOT NULL,
    "alertHash" TEXT NOT NULL,
    "emailSent" BOOLEAN NOT NULL DEFAULT false,
    "smsSent" BOOLEAN NOT NULL DEFAULT false,
    "inAppSent" BOOLEAN NOT NULL DEFAULT true,
    "deliveryNote" TEXT DEFAULT '',
    "isResolved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DiseaseAlerts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DiseaseAlerts_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "DiseaseAlerts_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "PlantHealthReports" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Notification" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "plantId" INTEGER,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'normal',
    "channelSummary" TEXT DEFAULT 'in_app',
    "metadata" TEXT DEFAULT '',
    "dueDate" DATETIME,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Notification_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Notification" ("createdAt", "dueDate", "id", "isRead", "message", "plantId", "title", "type", "userId") SELECT "createdAt", "dueDate", "id", "isRead", "message", "plantId", "title", "type", "userId" FROM "Notification";
DROP TABLE "Notification";
ALTER TABLE "new_Notification" RENAME TO "Notification";
CREATE INDEX "Notification_userId_isRead_idx" ON "Notification"("userId", "isRead");
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "UserNotificationSettings_userId_key" ON "UserNotificationSettings"("userId");

-- CreateIndex
CREATE INDEX "PlantPhotoHistory_userId_capturedAt_idx" ON "PlantPhotoHistory"("userId", "capturedAt");

-- CreateIndex
CREATE INDEX "PlantPhotoHistory_plantId_capturedAt_idx" ON "PlantPhotoHistory"("plantId", "capturedAt");

-- CreateIndex
CREATE UNIQUE INDEX "PlantHealthReports_photoHistoryId_key" ON "PlantHealthReports"("photoHistoryId");

-- CreateIndex
CREATE INDEX "PlantHealthReports_userId_analyzedAt_idx" ON "PlantHealthReports"("userId", "analyzedAt");

-- CreateIndex
CREATE INDEX "PlantHealthReports_plantId_analyzedAt_idx" ON "PlantHealthReports"("plantId", "analyzedAt");

-- CreateIndex
CREATE INDEX "AIChatHistory_userId_createdAt_idx" ON "AIChatHistory"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "DiseaseAlerts_userId_createdAt_idx" ON "DiseaseAlerts"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "DiseaseAlerts_userId_alertHash_key" ON "DiseaseAlerts"("userId", "alertHash");
