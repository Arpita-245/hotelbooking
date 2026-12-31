import type { Response } from 'express';

export interface PublicRealtimeEvent {
  type: 'availability.changed' | 'rooms.changed';
  roomId?: number;
  at: string;
}

export interface AdminRealtimeEvent {
  type: 'bookings.changed' | 'stats.changed' | 'rooms.changed' | 'customers.changed' | 'audit.changed';
  bookingId?: number;
  roomId?: number;
  action?: string;
  at: string;
}

const publicClients = new Set<Response>();
const adminClients = new Set<Response>();

export const MAX_PUBLIC_SSE_CLIENTS = 100;
export const MAX_ADMIN_SSE_CLIENTS = 50;

function writeSse(res: Response, event: PublicRealtimeEvent | AdminRealtimeEvent): void {
  try {
    res.write(`event: ${event.type}\n`);
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  } catch {
    publicClients.delete(res);
    adminClients.delete(res);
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

export function registerAdminEventClient(res: Response): () => void {
  adminClients.add(res);
  return () => {
    adminClients.delete(res);
  };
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
  for (const client of adminClients) {
    try {
      client.end();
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
  for (const client of publicClients) {
    writeSse(client, payload);
  }
}

export function emitRoomsChanged(roomId?: number): void {
  const at = new Date().toISOString();
  const publicPayload: PublicRealtimeEvent = {
    type: 'rooms.changed',
    ...(roomId !== undefined ? { roomId } : {}),
    at,
  };
  for (const client of publicClients) {
    writeSse(client, publicPayload);
  }
  const adminPayload: AdminRealtimeEvent = {
    type: 'rooms.changed',
    ...(roomId !== undefined ? { roomId } : {}),
    at,
  };
  for (const client of adminClients) {
    writeSse(client, adminPayload);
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
  for (const client of adminClients) {
    writeSse(client, payload);
  }
  const statsPayload: AdminRealtimeEvent = {
    type: 'stats.changed',
    at,
  };
  for (const client of adminClients) {
    writeSse(client, statsPayload);
  }
}

export function emitAdminAuditChanged(): void {
  const payload: AdminRealtimeEvent = {
    type: 'audit.changed',
    at: new Date().toISOString(),
  };
  for (const client of adminClients) {
    writeSse(client, payload);
  }
}
