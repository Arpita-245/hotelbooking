import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { mapUserRow } from '../../db/mappers';
import { getPgErrorCode } from '../../middleware/errorHandler';
import type { AuthUser } from '../../types/api';
import { HttpError } from '../../utils/httpError';
import { signSessionToken } from '../../utils/tokens';
import * as authRepo from './auth.repo';
import type { LoginInput, RegisterInput } from './auth.schema';

const BCRYPT_COST = 12;

let dummyHashPromise: Promise<string> | null = null;

function getDummyHash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = bcrypt.hash(crypto.randomBytes(24).toString('hex'), BCRYPT_COST);
  }
  return dummyHashPromise;
}

export interface AuthResult {
  user: AuthUser;
  token: string;
}

export async function registerGuest(input: RegisterInput): Promise<AuthResult> {
  const existing = await authRepo.findUserByEmail(input.email);
  if (existing) {
    throw new HttpError(409, 'EMAIL_EXISTS', 'An account with this email address already exists.');
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);

  try {
    const created = await authRepo.createGuestUser({
      fullName: input.fullName,
      email: input.email,
      passwordHash,
    });
    const user = mapUserRow(created);
    return {
      user,
      token: signSessionToken(user),
    };
  } catch (err) {
    if (getPgErrorCode(err) === '23505') {
      throw new HttpError(409, 'EMAIL_EXISTS', 'An account with this email address already exists.');
    }
    throw err;
  }
}

export async function login(input: LoginInput): Promise<AuthResult> {
  const row = await authRepo.findUserByEmail(input.email);
  const hashToCompare = row ? row.password_hash : await getDummyHash();
  const isValid = await bcrypt.compare(input.password, hashToCompare);

  if (!row || !isValid) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Invalid email or password.');
  }

  const user = mapUserRow(row);
  return {
    user,
    token: signSessionToken(user),
  };
}

export async function getCurrentUser(userId: number): Promise<AuthUser> {
  const row = await authRepo.findUserById(userId);
  if (!row) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Authentication session is no longer valid.');
  }
  return mapUserRow(row);
}
