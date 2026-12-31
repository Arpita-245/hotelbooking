import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { PoolClient } from 'pg';
import { mapUserRow } from '../../db/mappers';
import { pool } from '../../db/pool';
import { getPgErrorCode } from '../../middleware/errorHandler';
import type { AuthUser } from '../../types/api';
import { HttpError } from '../../utils/httpError';
import {
  generateRefreshToken,
  hashRefreshToken,
  REFRESH_SESSION_TTL_MS,
  signSessionToken,
} from '../../utils/tokens';
import { recordAuditLog } from '../audit/audit.service';
import { emitAdminAuditChanged } from '../events/events.hub';
import * as authRepo from './auth.repo';
import type {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  UpdateProfileInput,
} from './auth.schema';

const BCRYPT_COST = 12;

let dummyHashPromise: Promise<string> | null = null;

function getDummyHash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = bcrypt.hash(crypto.randomBytes(24).toString('hex'), BCRYPT_COST);
  }
  return dummyHashPromise;
}

export interface SessionMeta {
  userAgent?: string | null;
  ipAddress?: string | null;
  requestId?: string;
}

export interface AuthResult {
  user: AuthUser;
  token: string;
  refreshToken: string;
}

async function issueSession(
  user: AuthUser,
  meta?: SessionMeta,
  db?: PoolClient,
): Promise<AuthResult> {
  const refreshToken = generateRefreshToken();
  const expiresAt = new Date(Date.now() + REFRESH_SESSION_TTL_MS);
  const session = await authRepo.createRefreshSession(
    {
      userId: user.id,
      tokenHash: hashRefreshToken(refreshToken),
      expiresAt,
      userAgent: meta?.userAgent,
      ipAddress: meta?.ipAddress,
    },
    db,
  );

  return {
    user: { ...user, sessionId: session.id },
    token: signSessionToken(user, session.id),
    refreshToken,
  };
}

export async function registerGuest(input: RegisterInput, meta?: SessionMeta): Promise<AuthResult> {
  const existing = await authRepo.findUserByEmail(input.email);
  if (existing) {
    throw new HttpError(409, 'EMAIL_EXISTS', 'An account with this email address already exists.');
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);
  const client = await pool.connect();
  let released = false;

  try {
    await client.query('BEGIN');
    const created = await authRepo.createGuestUser(
      {
        fullName: input.fullName,
        email: input.email,
        passwordHash,
        phone: input.phone ?? null,
      },
      client,
    );
    const user = mapUserRow(created);
    const result = await issueSession(user, meta, client);
    await recordAuditLog(
      {
        requestId: meta?.requestId,
        actorUserId: user.id,
        actorRole: user.role,
        action: 'auth.registered',
        entityType: 'user',
        entityId: user.id,
        metadata: { email: user.email },
      },
      client,
    );
    await client.query('COMMIT');
    emitAdminAuditChanged();
    return result;
  } catch (err) {
    let destroyClient = false;
    try {
      await client.query('ROLLBACK');
    } catch {
      destroyClient = true;
    }
    if (destroyClient) {
      client.release(true);
      released = true;
    }
    if (getPgErrorCode(err) === '23505') {
      throw new HttpError(409, 'EMAIL_EXISTS', 'An account with this email address already exists.');
    }
    throw err;
  } finally {
    if (!released) {
      client.release();
    }
  }
}

export async function login(input: LoginInput, meta?: SessionMeta): Promise<AuthResult> {
  const row = await authRepo.findUserByEmail(input.email);
  const hashToCompare = row ? row.password_hash : await getDummyHash();
  const isValid = await bcrypt.compare(input.password, hashToCompare);

  if (!row || !isValid) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Invalid email or password.');
  }

  const user = mapUserRow(row);
  return issueSession(user, meta);
}

export async function refreshSession(
  rawRefreshToken: string | undefined,
): Promise<AuthResult> {
  if (!rawRefreshToken || rawRefreshToken.trim().length < 32) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Refresh token is missing or invalid.');
  }

  const tokenHash = hashRefreshToken(rawRefreshToken.trim());
  const existing = await authRepo.findActiveRefreshSessionByHash(tokenHash);
  if (!existing) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Session has expired or been revoked.');
  }

  const userRow = await authRepo.findUserById(Number(existing.user_id));
  if (!userRow) {
    await authRepo.revokeSessionById(existing.id);
    throw new HttpError(401, 'UNAUTHORIZED', 'Account no longer exists.');
  }

  const newRefreshToken = generateRefreshToken();
  const rotated = await authRepo.rotateRefreshSession({
    sessionId: existing.id,
    oldTokenHash: tokenHash,
    newTokenHash: hashRefreshToken(newRefreshToken),
    newExpiresAt: new Date(Date.now() + REFRESH_SESSION_TTL_MS),
  });
  if (!rotated) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Session has expired or been revoked.');
  }

  const user = mapUserRow(userRow);
  return {
    user: { ...user, sessionId: rotated.id },
    token: signSessionToken(user, rotated.id),
    refreshToken: newRefreshToken,
  };
}

export async function logoutSession(
  rawRefreshToken: string | undefined,
  sessionId?: string,
): Promise<void> {
  if (sessionId) {
    await authRepo.revokeSessionById(sessionId);
  }
  if (rawRefreshToken && rawRefreshToken.trim().length >= 32) {
    await authRepo.revokeSessionByHash(hashRefreshToken(rawRefreshToken.trim()));
  }
}

export async function logoutAllSessions(user: AuthUser, requestId?: string): Promise<number> {
  const revokedCount = await authRepo.revokeAllUserSessions(user.id);
  await recordAuditLog({
    requestId,
    actorUserId: user.id,
    actorRole: user.role,
    action: 'auth.logout_all',
    entityType: 'auth',
    entityId: user.id,
    metadata: { revokedSessions: revokedCount },
  });
  emitAdminAuditChanged();
  return revokedCount;
}

export async function getCurrentUser(userId: number): Promise<AuthUser> {
  const row = await authRepo.findUserById(userId);
  if (!row) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Authentication session is no longer valid.');
  }
  return mapUserRow(row);
}

export async function updateProfile(
  user: AuthUser,
  input: UpdateProfileInput,
  requestId?: string,
): Promise<AuthUser> {
  const updated = await authRepo.updateUserProfile(user.id, input);
  if (!updated) {
    throw new HttpError(404, 'NOT_FOUND', 'User account not found.');
  }
  await recordAuditLog({
    requestId,
    actorUserId: user.id,
    actorRole: user.role,
    action: 'auth.profile_updated',
    entityType: 'user',
    entityId: user.id,
    metadata: { updatedFields: Object.keys(input) },
  });
  emitAdminAuditChanged();
  return mapUserRow(updated);
}

export async function changePassword(
  user: AuthUser,
  input: ChangePasswordInput,
  meta?: SessionMeta,
): Promise<AuthResult> {
  const newHash = await bcrypt.hash(input.newPassword, BCRYPT_COST);
  const client = await pool.connect();
  let released = false;

  try {
    await client.query('BEGIN');
    const row = await authRepo.findUserByIdForUpdate(user.id, client);
    if (!row) {
      throw new HttpError(404, 'NOT_FOUND', 'User account not found.');
    }

    const valid = await bcrypt.compare(input.currentPassword, row.password_hash);
    if (!valid) {
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'Current password is incorrect.');
    }

    await authRepo.updateUserPassword(user.id, newHash, client);
    const revokedCount = await authRepo.revokeAllUserSessions(user.id, undefined, client);
    const freshSession = await issueSession(mapUserRow(row), meta, client);

    await recordAuditLog(
      {
        requestId: meta?.requestId,
        actorUserId: user.id,
        actorRole: user.role,
        action: 'auth.password_changed',
        entityType: 'auth',
        entityId: user.id,
        metadata: { revokedSessions: revokedCount },
      },
      client,
    );

    await client.query('COMMIT');
    emitAdminAuditChanged();
    return freshSession;
  } catch (err) {
    let destroyClient = false;
    try {
      await client.query('ROLLBACK');
    } catch {
      destroyClient = true;
    }
    if (destroyClient) {
      client.release(true);
      released = true;
    }
    throw err;
  } finally {
    if (!released) {
      client.release();
    }
  }
}
