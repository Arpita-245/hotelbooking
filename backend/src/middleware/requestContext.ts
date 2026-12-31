import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { logger } from '../utils/logger';

const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{8,64}$/;

export const requestContext: RequestHandler = (req, res, next) => {
  const incoming = req.get('x-request-id')?.trim();
  const requestId = incoming && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  const startedAt = process.hrtime.bigint();
  res.on('finish', () => {
    // Skip logging high-frequency SSE disconnect chatter unless error
    if (req.path === '/api/events' || req.path === '/api/admin/events') {
      return;
    }
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    logger.info('http_request', {
      requestId,
      method: req.method,
      path: req.originalUrl.split('?')[0],
      status: res.statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
    });
  });

  next();
};
