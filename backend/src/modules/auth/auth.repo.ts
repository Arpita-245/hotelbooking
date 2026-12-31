import type { PoolClient } from 'pg';
import { pool } from '../../db/pool';
import type { UserRow } from '../../db/mappers';

type Queryable = Pick<PoolClient, 'query'>;

const USER_COLUMNS = `id, full_name, email, password_hash, phone, role, password_changed_at, created_at, updated_at`;

export interface RefreshSessionRow {
  id: string;
  user_id: number;
  token_hash: string;
  expires_at: Date | string;
  revoked_at: Date | string | null;
}

export async function findUserByEmail(email: string, db: Queryable = pool): Promise<UserRow | null> {
  const result = await db.query<UserRow>(
    `SELECT ${USER_COLUMNS}
     FROM users
     WHERE LOWER(email) = LOWER($1)
     LIMIT 1`,
    [email],
  );
  return result.rows[0] ?? null;
}

export async function findUserById(id: number, db: Queryable = pool): Promise<UserRow | null> {
  const result = await db.query<UserRow>(
    `SELECT ${USER_COLUMNS}
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function findUserByIdForUpdate(
  id: number,
  client: PoolClient,
): Promise<UserRow | null> {
  const result = await client.query<UserRow>(
    `SELECT ${USER_COLUMNS}
     FROM users
     WHERE id = $1
     FOR UPDATE`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function createGuestUser(
  input: {
    fullName: string;
    email: string;
    passwordHash: string;
    phone: string | null;
  },
  db: Queryable = pool,
): Promise<UserRow> {
  const result = await db.query<UserRow>(
    `INSERT INTO users (full_name, email, password_hash, phone, role)
     VALUES ($1, $2, $3, $4, 'guest')
     RETURNING ${USER_COLUMNS}`,
    [input.fullName, input.email, input.passwordHash, input.phone],
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error('User insert did not return a row.');
  }
  return row;
}

export async function updateUserProfile(
  userId: number,
  input: { fullName?: string; phone?: string | null },
  db: Queryable = pool,
): Promise<UserRow | null> {
  const sets: string[] = [];
  const params: unknown[] = [];

  if (input.fullName !== undefined) {
    params.push(input.fullName);
    sets.push(`full_name = $${params.length}`);
  }
  if (input.phone !== undefined) {
    params.push(input.phone);
    sets.push(`phone = $${params.length}`);
  }
  if (sets.length === 0) {
    return findUserById(userId, db);
  }
  params.push(userId);
  const result = await db.query<UserRow>(
    `UPDATE users
     SET ${sets.join(', ')}
     WHERE id = $${params.length}
     RETURNING ${USER_COLUMNS}`,
    params,
  );
  return result.rows[0] ?? null;
}

export async function updateUserPassword(
  userId: number,
  passwordHash: string,
  db: Queryable = pool,
): Promise<void> {
  await db.query(
    `UPDATE users
     SET password_hash = $1, password_changed_at = NOW()
     WHERE id = $2`,
    [passwordHash, userId],
  );
}

export async function createRefreshSession(
  input: {
    userId: number;
    tokenHash: string;
    expiresAt: Date;
    userAgent?: string | null;
    ipAddress?: string | null;
  },
  db: Queryable = pool,
): Promise<RefreshSessionRow> {
  const result = await db.query<RefreshSessionRow>(
    `INSERT INTO refresh_sessions (user_id, token_hash, expires_at, user_agent, ip_address)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, user_id, token_hash, expires_at, revoked_at`,
    [
      input.userId,
      input.tokenHash,
      input.expiresAt.toISOString(),
      input.userAgent ? input.userAgent.slice(0, 255) : null,
      input.ipAddress ? input.ipAddress.slice(0, 64) : null,
    ],
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error('Refresh session insert did not return a row.');
  }
  return row;
}

export async function findActiveRefreshSessionByHash(
  tokenHash: string,
  db: Queryable = pool,
): Promise<RefreshSessionRow | null> {
  const result = await db.query<RefreshSessionRow>(
    `SELECT id, user_id, token_hash, expires_at, revoked_at
     FROM refresh_sessions
     WHERE token_hash = $1
       AND revoked_at IS NULL
       AND expires_at > NOW()
     LIMIT 1`,
    [tokenHash],
  );
  return result.rows[0] ?? null;
}

export async function rotateRefreshSession(
  input: {
    sessionId: string;
    oldTokenHash: string;
    newTokenHash: string;
    newExpiresAt: Date;
  },
  db: Queryable = pool,
): Promise<RefreshSessionRow | null> {
  const result = await db.query<RefreshSessionRow>(
    `UPDATE refresh_sessions
     SET token_hash = $3,
         expires_at = $4,
         last_used_at = NOW()
     WHERE id = $1
       AND token_hash = $2
       AND revoked_at IS NULL
       AND expires_at > NOW()
     RETURNING id, user_id, token_hash, expires_at, revoked_at`,
    [input.sessionId, input.oldTokenHash, input.newTokenHash, input.newExpiresAt.toISOString()],
  );
  return result.rows[0] ?? null;
}

export async function revokeSessionByHash(tokenHash: string, db: Queryable = pool): Promise<void> {
  await db.query(
    `UPDATE refresh_sessions
     SET revoked_at = NOW()
     WHERE token_hash = $1 AND revoked_at IS NULL`,
    [tokenHash],
  );
}

export async function revokeSessionById(sessionId: string, db: Queryable = pool): Promise<void> {
  await db.query(
    `UPDATE refresh_sessions
     SET revoked_at = NOW()
     WHERE id = $1 AND revoked_at IS NULL`,
    [sessionId],
  );
}

export async function revokeAllUserSessions(
  userId: number,
  exceptSessionId?: string,
  db: Queryable = pool,
): Promise<number> {
  if (exceptSessionId) {
    const res = await db.query(
      `UPDATE refresh_sessions
       SET revoked_at = NOW()
       WHERE user_id = $1 AND id <> $2 AND revoked_at IS NULL`,
      [userId, exceptSessionId],
    );
    return res.rowCount ?? 0;
  }
  const res = await db.query(
    `UPDATE refresh_sessions
     SET revoked_at = NOW()
     WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId],
  );
  return res.rowCount ?? 0;
}
