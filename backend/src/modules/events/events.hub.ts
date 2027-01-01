import type { Response } from 'express';

export interface PublicRealtimeEvent {
  type: 'availability.changed' | 'rooms.changed';
  roomId?: number;
  at: string;
}

export interface AdminRealtimeEvent {
  type: 'bookings.changed' | 'stats.changed' | 'rooms.changed' | 'audit.changed';
  bookingId?: number;
  roomId?: number;
  action?: string;
  at: string;
}

interface AdminClientEntry {
  res: Response;
  userId: number;
  sessionId: string | undefined;
}

const publicClients = new Set<Response>();
const adminClients = new Set<AdminClientEntry>();

export const MAX_PUBLIC_SSE_CLIENTS = 100;
export const MAX_ADMIN_SSE_CLIENTS = 50;

function writeSse(res: Response, event: PublicRealtimeEvent | AdminRealtimeEvent): boolean {
  if (res.writableEnded || res.destroyed) {
    return false;
  }
  try {
    res.write(`event: ${event.type}\n`);
    res.write(`data: ${JSON.stringify(event)}\n\n`);
    return true;
  } catch {
    return false;
  }
}

export function canAcceptPublicEventClient(): boolean {
  return publicClients.size < MAX_PUBLIC_SSE_CLIENTS;
}

export function canAcceptAdminEventClient(): boolean {
  return adminClients.size < MAX_ADMIN_SSE_CLIENTS;
}

export function registerPublicEventClient(res: Response): () => void {
  publicClients.add(res);
  return () => {
    publicClients.delete(res);
  };
}

export function registerAdminEventClient(
  res: Response,
  meta: { userId: number; sessionId?: string },
): () => void {
  const entry: AdminClientEntry = { res, userId: meta.userId, sessionId: meta.sessionId };
  adminClients.add(entry);
  return () => {
    adminClients.delete(entry);
  };
}

export function closeAdminEventClientsForSession(sessionId: string): void {
  for (const entry of Array.from(adminClients)) {
    if (entry.sessionId === sessionId) {
      try {
        entry.res.end();
      } catch {
        // Ignore already closed streams.
      }
      adminClients.delete(entry);
    }
  }
}

export function closeAdminEventClientsForUser(userId: number): void {
  for (const entry of Array.from(adminClients)) {
    if (entry.userId === userId) {
      try {
        entry.res.end();
      } catch {
        // Ignore already closed streams.
      }
      adminClients.delete(entry);
    }
  }
}

export function closeAllEventClients(): void {
  for (const client of publicClients) {
    try {
      client.end();
    } catch {
      // Ignore already closed streams.
    }
  }
  publicClients.clear();
  for (const entry of adminClients) {
    try {
      entry.res.end();
    } catch {
      // Ignore already closed streams.
    }
  }
  adminClients.clear();
}

export function emitAvailabilityChanged(roomId?: number): void {
  const payload: PublicRealtimeEvent = {
    type: 'availability.changed',
    ...(roomId !== undefined ? { roomId } : {}),
    at: new Date().toISOString(),
  };
  for (const client of Array.from(publicClients)) {
    if (!writeSse(client, payload)) {
      publicClients.delete(client);
    }
  }
}

export function emitRoomsChanged(roomId?: number): void {
  const at = new Date().toISOString();
  const publicPayload: PublicRealtimeEvent = {
    type: 'rooms.changed',
    ...(roomId !== undefined ? { roomId } : {}),
    at,
  };
  for (const client of Array.from(publicClients)) {
    if (!writeSse(client, publicPayload)) {
      publicClients.delete(client);
    }
  }
  const adminPayload: AdminRealtimeEvent = {
    type: 'rooms.changed',
    ...(roomId !== undefined ? { roomId } : {}),
    at,
  };
  for (const entry of Array.from(adminClients)) {
    if (!writeSse(entry.res, adminPayload)) {
      adminClients.delete(entry);
    }
  }
}

export function emitAdminBookingEvent(action: string, bookingId?: number, roomId?: number): void {
  const at = new Date().toISOString();
  const payload: AdminRealtimeEvent = {
    type: 'bookings.changed',
    action,
    ...(bookingId !== undefined ? { bookingId } : {}),
    ...(roomId !== undefined ? { roomId } : {}),
    at,
  };
  const statsPayload: AdminRealtimeEvent = {
    type: 'stats.changed',
    at,
  };
  for (const entry of Array.from(adminClients)) {
    if (!writeSse(entry.res, payload) || !writeSse(entry.res, statsPayload)) {
      adminClients.delete(entry);
    }
  }
}

export function emitAdminAuditChanged(): void {
  const payload: AdminRealtimeEvent = {
    type: 'audit.changed',
    at: new Date().toISOString(),
  };
  for (const entry of Array.from(adminClients)) {
    if (!writeSse(entry.res, payload)) {
      adminClients.delete(entry);
    }
  }
}
