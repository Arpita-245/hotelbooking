import type { PoolClient } from 'pg';
import { pool } from '../../db/pool';
import { logger } from '../../utils/logger';

export interface AuditLogInput {
  requestId?: string;
  actorUserId?: number | null;
  actorRole?: string | null;
  action: string;
  entityType: 'booking' | 'room' | 'user' | 'auth';
  entityId?: string | number | null;
  metadata?: Record<string, unknown>;
}

/**
 * Records an immutable audit event. Safe inside a transaction when `client` is passed,
 * or non-blocking best-effort on the shared pool when omitted.
 */
export async function recordAuditLog(input: AuditLogInput, client?: PoolClient): Promise<void> {
  const target = client ?? pool;
  try {
    await target.query(
      `INSERT INTO audit_logs (request_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
      [
        input.requestId ?? null,
        input.actorUserId ?? null,
        input.actorRole ?? null,
        input.action,
        input.entityType,
        input.entityId !== undefined && input.entityId !== null ? String(input.entityId) : null,
        JSON.stringify(input.metadata ?? {}),
      ],
    );
  } catch (err) {
    if (client) {
      throw err;
    }
    logger.warn('audit_log_write_failed', {
      action: input.action,
      error: err instanceof Error ? err.message : 'Unknown error',
    });
  }
}
