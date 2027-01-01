import { useEffect, useRef } from 'react';
import { API_BASE_URL, refreshAuthSessionStatus } from '../lib/api';

interface UseRealtimeEventsOptions {
  enabled?: boolean;
  adminStream?: boolean;
  onEvent: (eventType: string) => void;
}

const MAX_BACKOFF_MS = 15_000;

/**
 * Lightweight SSE subscription keeping availability, guest stays, and admin KPIs
 * synchronized across browser tabs with bounded reconnect and admin token refresh.
 */
export function useRealtimeEvents({
  enabled = true,
  adminStream = false,
  onEvent,
}: UseRealtimeEventsOptions): void {
  const onEventRef = useRef(onEvent);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    if (!enabled || typeof EventSource === 'undefined') return;

    const url = `${API_BASE_URL}${adminStream ? '/admin/events' : '/events'}`;
    const eventNames = adminStream
      ? ['bookings.changed', 'stats.changed', 'rooms.changed', 'audit.changed']
      : ['availability.changed', 'rooms.changed'];

    let cancelled = false;
    let source: EventSource | null = null;
    let retryTimer: number | null = null;
    let attempts = 0;
    let hasConnectedOnce = false;

    const detach = () => {
      if (!source) return;
      for (const name of eventNames) {
        source.removeEventListener(name, onMessage);
      }
      source.removeEventListener('connected', onConnected);
      source.onerror = null;
      source.close();
      source = null;
    };

    const onMessage = (event: Event) => {
      onEventRef.current(event.type);
    };

    const onConnected = () => {
      attempts = 0;
      if (hasConnectedOnce) {
        onEventRef.current('reconnected');
      }
      hasConnectedOnce = true;
    };

    const connect = () => {
      if (cancelled) return;
      detach();
      const next = new EventSource(url, { withCredentials: true });
      source = next;

      next.addEventListener('connected', onConnected);
      for (const name of eventNames) {
        next.addEventListener(name, onMessage);
      }

      next.onerror = () => {
        if (cancelled) return;
        detach();
        const delay = Math.min(1000 * 2 ** attempts, MAX_BACKOFF_MS);
        attempts += 1;
        retryTimer = window.setTimeout(async () => {
          if (cancelled) return;
          if (adminStream) {
            const status = await refreshAuthSessionStatus();
            if (cancelled) return;
            if (status === 'unauthorized') {
              return;
            }
            // Retry with bounded backoff on transient network/5xx errors without stopping forever.
            if (status === 'error') {
              const retryDelay = Math.min(1000 * 2 ** attempts, MAX_BACKOFF_MS);
              attempts = Math.min(attempts + 1, 5);
              retryTimer = window.setTimeout(connect, retryDelay);
              return;
            }
          }
          connect();
        }, delay);
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
      }
      detach();
    };
  }, [enabled, adminStream]);
}
