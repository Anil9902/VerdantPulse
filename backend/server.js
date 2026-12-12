require('dotenv').config();
const app = require('./src/app');
const prisma = require('./src/config/prisma');
const { startScheduler } = require('./src/services/scheduler');
const { ensureDemoAccount } = require('./src/utils/seedData');

const PORT = Number(process.env.PORT) || 5000;

process.on('unhandledRejection', (reason) => {
  console.error('[Server] Unhandled promise rejection:', reason?.message || reason);
});

process.on('uncaughtException', (err) => {
  console.error('[Server] Uncaught exception:', err?.message || err);
});

async function bootstrap() {
  try {
    await prisma.$connect();
    await prisma.$queryRaw`SELECT 1`;
    console.log('[Database] Connected to SQLite via Prisma.');

    await ensureDemoAccount();
    startScheduler();

    const server = app.listen(PORT, () => {
      console.log(`[Server] VerdantPulse API running at http://localhost:${PORT}`);
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(
          `[Server] Port ${PORT} is already in use. Stop the existing process on port ${PORT} before starting a new instance.`
        );
        process.exit(1);
      }
      console.error('[Server] HTTP server error:', err.message);
    });

    const shutdown = async () => {
      await prisma.$disconnect();
      server.close(() => process.exit(0));
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('[Server] Startup error:', err.message);
    process.exit(1);
  }
}

bootstrap();
