import app from './app';
import { prisma } from './config/db';
import { env } from './config/env';
import { redis } from './config/redis';
import { AuthService } from './services/auth.service';

const server = app.listen(env.PORT, () => {
  console.log(`API listening on :${env.PORT} (${env.NODE_ENV})`);
});

// Hourly cleanup of expired refresh tokens (safe to run on every instance)
const purgeTimer = setInterval(() => {
  AuthService.purgeExpiredTokens().catch((err) => console.error('Token purge failed:', err));
}, 60 * 60 * 1000);
purgeTimer.unref();

const shutdown = (signal: string) => {
  console.log(`${signal} received, shutting down...`);
  server.close(async () => {
    clearInterval(purgeTimer);
    await prisma.$disconnect();
    await redis?.quit();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref(); // force exit if connections hang
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));