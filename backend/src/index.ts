import { createApp } from './app';
import { env } from './config/env';
import { closePool, pingDatabase } from './db/pool';
import { closeAllEventClients } from './modules/events/events.hub';

async function startServer(): Promise<void> {
  await pingDatabase();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`Aurelia Grand API listening on port ${env.PORT} (${env.NODE_ENV})`);
  });
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;

  let isShuttingDown = false;
  const shutdown = (reason: string, exitCode = 0) => {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;
    console.log(`Received ${reason}. Shutting down gracefully...`);

    const forceExitTimer = setTimeout(() => {
      console.error('Graceful shutdown timed out; forcing exit.');
      process.exit(1);
    }, 10_000);
    forceExitTimer.unref();

    server.close(async (closeErr) => {
      if (closeErr) {
        console.error('Error closing HTTP server:', closeErr.message);
      }
      try {
        await closePool();
        clearTimeout(forceExitTimer);
        process.exit(closeErr ? 1 : exitCode);
      } catch (err) {
        console.error('Error closing database pool:', err instanceof Error ? err.message : 'Unknown error');
        clearTimeout(forceExitTimer);
        process.exit(1);
      }
    });
    closeAllEventClients();
    server.closeIdleConnections?.();
    const drainTimer = setTimeout(() => {
      server.closeAllConnections?.();
    }, 5_000);
    drainTimer.unref();
  };

  server.on('error', (err) => {
    console.error('HTTP server error:', err.message);
    void closePool().finally(() => process.exit(1));
  });

  process.on('SIGTERM', () => shutdown('SIGTERM', 0));
  process.on('SIGINT', () => shutdown('SIGINT', 0));
  process.on('unhandledRejection', (reason) => {
    console.error('Unhandled promise rejection:', reason instanceof Error ? reason.message : 'Unknown error');
    shutdown('unhandledRejection', 1);
  });
  process.on('uncaughtException', (err) => {
    console.error('Uncaught exception:', err.message);
    shutdown('uncaughtException', 1);
  });
}

startServer().catch((err: unknown) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
