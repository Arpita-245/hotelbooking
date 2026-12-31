import { useEffect, useRef } from 'react';
import { API_BASE_URL } from '../lib/api';

interface UseRealtimeEventsOptions {
  enabled?: boolean;
  adminStream?: boolean;
  onEvent: (eventType: string) => void;
}

/**
 * Lightweight SSE subscription keeping availability, guest stays, and admin KPIs
 * synchronized across browser tabs without polling overhead.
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
    const source = new EventSource(url, { withCredentials: true });
    const eventNames = adminStream
      ? ['bookings.changed', 'stats.changed', 'rooms.changed', 'customers.changed', 'audit.changed']
      : ['availability.changed', 'rooms.changed'];

    const listener = (event: Event) => {
      onEventRef.current(event.type);
    };

    for (const name of eventNames) {
      source.addEventListener(name, listener);
    }

    return () => {
      for (const name of eventNames) {
        source.removeEventListener(name, listener);
      }
      source.close();
    };
  }, [enabled, adminStream]);
}
