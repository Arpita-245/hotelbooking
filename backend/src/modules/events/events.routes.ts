import { Router, type Response } from 'express';
import { attachSession, requireAdmin } from '../../middleware/auth';
import {
  canAcceptAdminEventClient,
  canAcceptPublicEventClient,
  registerAdminEventClient,
  registerPublicEventClient,
} from './events.hub';

export const eventsRouter = Router();
export const adminEventsRouter = Router();

function initSseStream(
  res: Response,
  canAccept: () => boolean,
  register: (r: Response) => () => void,
): void {
  if (!canAccept()) {
    res.setHeader('Retry-After', '5');
    res.status(503).json({
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Too many live event connections. Please retry shortly.',
      },
    });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, at: new Date().toISOString() })}\n\n`);

  const unregister = register(res);
  let cleaned = false;
  const heartbeat = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch {
      cleanup();
    }
  }, 25_000);
  heartbeat.unref?.();

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    clearInterval(heartbeat);
    unregister();
  };

  res.on('close', cleanup);
  res.on('error', cleanup);
}

eventsRouter.get('/', (_req, res) => {
  initSseStream(res, canAcceptPublicEventClient, registerPublicEventClient);
});

adminEventsRouter.get('/', attachSession, requireAdmin, (_req, res) => {
  initSseStream(res, canAcceptAdminEventClient, registerAdminEventClient);
});
