import { createApp } from './app';
import { env } from './config/env';
import { closePool, pingDatabase } from './db/pool';

async function startServer(): Promise<void> {
  await pingDatabase();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`Aurelia Grand API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  let isShuttingDown = false;
  const shutdown = (signal: string) => {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;
    console.log(`Received ${signal}. Shutting down gracefully...`);

    const forceExitTimer = setTimeout(() => {
      console.error('Graceful shutdown timed out; forcing exit.');
      process.exit(1);
    }, 10_000);
    forceExitTimer.unref();

    server.close(async () => {
      try {
        await closePool();
        clearTimeout(forceExitTimer);
        process.exit(0);
      } catch (err) {
        console.error('Error closing database pool:', err instanceof Error ? err.message : 'Unknown error');
        clearTimeout(forceExitTimer);
        process.exit(1);
      }
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err: unknown) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
