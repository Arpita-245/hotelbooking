import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { allowedOrigins, env } from './config/env';
import { pingDatabase } from './db/pool';
import { attachSession } from './middleware/auth';
import { errorHandler } from './middleware/errorHandler';
import { requestContext } from './middleware/requestContext';
import { asyncHandler } from './middleware/validate';
import { adminRouter } from './modules/admin/admin.routes';
import { authRouter } from './modules/auth/auth.routes';
import { bookingsRouter } from './modules/bookings/bookings.routes';
import { docsRouter } from './modules/docs/docs.routes';
import { adminEventsRouter, eventsRouter } from './modules/events/events.routes';
import { roomsRouter } from './modules/rooms/rooms.routes';

export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);
  app.use(requestContext);
  app.use(
    helmet({
      hsts: env.NODE_ENV === 'production' ? undefined : false,
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
    }),
  );
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Booking-Token', 'X-Request-Id'],
      exposedHeaders: ['X-Request-Id', 'X-Export-Truncated', 'X-Export-Row-Count'],
      maxAge: 600,
    }),
  );
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use('/api/docs', docsRouter);

  app.get(
    '/api/health',
    asyncHandler(async (_req, res) => {
      try {
        await pingDatabase();
      } catch {
        res.status(503).json({
          data: {
            status: 'error',
            database: 'disconnected',
          },
        });
        return;
      }
      res.status(200).json({
        data: {
          status: 'ok',
          database: 'connected',
        },
      });
    }),
  );

  app.use('/api/events', eventsRouter);
  app.use('/api/admin/events', adminEventsRouter);
  app.use(attachSession);
  app.use('/api/auth', authRouter);
  app.use('/api/rooms', roomsRouter);
  app.use('/api/bookings', bookingsRouter);
  app.use('/api/admin', adminRouter);

  app.use((_req, res) => {
    const requestId = res.getHeader('X-Request-Id');
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'API route not found.',
        ...(requestId ? { requestId: String(requestId) } : {}),
      },
    });
  });

  app.use(errorHandler);

  return app;
}
