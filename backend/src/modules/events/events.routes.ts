import { Router, type Response } from 'express';
import { requireAdmin } from '../../middleware/auth';
import { registerAdminEventClient, registerPublicEventClient } from './events.hub';

export const eventsRouter = Router();
export const adminEventsRouter = Router();

function initSseStream(res: Response, register: (r: Response) => () => void): void {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, at: new Date().toISOString() })}\n\n`);

  const unregister = register(res);
  const heartbeat = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch {
      clearInterval(heartbeat);
      unregister();
    }
  }, 25_000);
  heartbeat.unref?.();

  res.on('close', () => {
    clearInterval(heartbeat);
    unregister();
  });
}

eventsRouter.get('/', (_req, res) => {
  initSseStream(res, registerPublicEventClient);
});

adminEventsRouter.get('/', requireAdmin, (_req, res) => {
  initSseStream(res, registerAdminEventClient);
});
