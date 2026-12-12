# VerdantPulse — AI-Powered Full-Stack Plant Watering & Health Tracker

VerdantPulse is a complete full-stack plant care, watering, and AI agriculture management SaaS built with **React + Vite**, **Node.js + Express**, **Prisma ORM**, and **SQLite**.

## Features

- **Authentication & Private Workspaces**: JWT authentication, `bcryptjs` password hashing, registration, login, and profile management. Each user manages their own private botanical collection, photos, and AI reports.
- **Dashboard 1 — Overview**: Total plants, watered today, plants requiring water, overdue count, weekly watering chart, plant health breakdown, upcoming reminders, and recently added plants.
- **Dashboard 2 — My Plants**: Add any plant species with photo upload or studio botanical presets, edit, delete, inspect details, search, filter, and sort.
- **Dashboard 3 — Watering Schedule**: Overdue, Today's Tasks, and Upcoming Watering with 1-click **Mark as Watered**, **Reschedule**, and **Watering History**.
- **Dashboard 4 — Interactive Calendar**: Monthly and Weekly views displaying completed, pending/projected, due today, and overdue events. Click any date to inspect plant details and water directly.
- **Dashboard 5 — Plant Health**: Healthy, Needs Attention, Dry Soil Warning, and Overwatering Warning summaries, sunlight breakdowns, care guidelines, and manual health updates.
- **Dashboard 6 — AI Disease Detection**: Upload plant photographs, link to registered plants, enter symptoms/observations, receive a structured 10-point AI analysis, compare plant photographs over time, and receive automated Disease Alerts (with duplicate-alert suppression).
- **Dashboard 7 — PlantCare AI Assistant**: Natural-language chatbot strictly restricted to plants, gardening, and agriculture, with persistent SQLite chat history and Clear Chat option.
- **Dashboard 8 — Reports & Analytics**: Weekly/monthly statistics, completion rate, missed watering history, most frequently watered plants, interactive charts, and **PDF** & **CSV** exports.
- **Dashboard 9 — Notifications**: Unified notification & disease alert center showing delivery channels (in-app, email, SMS), priority badges, and watering/photo reminders.
- **Dashboard 10 — Settings**: Email & Mobile (E.164) verification, Nodemailer SMTP & Twilio SMS channel preferences, configurable automatic photo monitoring interval (**Every 2, 3, or 7 days**), and account profile/security.

## Required Credentials (backend/.env)

To protect API keys, all external service credentials live strictly in `backend/.env` (never in the React frontend):

1. **AI Assistant & AI Disease Detection (Google Gemini SDK `@google/genai`)**:
   - `GEMINI_API_KEY` (Google AI Studio) and `GEMINI_MODEL="gemini-2.5-flash"`
2. **Email Notifications (Nodemailer SMTP)**:
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
3. **Mobile SMS Notifications (Twilio)**:
   - `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`

*(If credentials are not yet set, the app clearly informs you in the UI rather than generating fake AI responses or pretending emails/SMS were delivered.)*

## Running the Project

### 1. Start the Backend Server

```powershell
cd "C:\Users\Pallavi L\.gemini\antigravity\scratch\plant-watering-tracker\backend"
npm run dev
```

### 2. Start the Frontend Dev Server

```powershell
cd "C:\Users\Pallavi L\.gemini\antigravity\scratch\plant-watering-tracker\frontend"
npm run dev
```

Open **http://localhost:5173** in your browser.

### Demo Account

- **Email:** `demo@verdant.app`
- **Password:** `PlantCare123!`
