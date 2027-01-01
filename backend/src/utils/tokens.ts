import { createHash, randomBytes } from 'node:crypto';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { env } from '../config/env';
import type { AuthUser, BookingTokenPayload, UserRole } from '../types/api';

const ACCESS_TOKEN_TTL = '15m';
const BOOKING_TOKEN_TTL = '7d';
export const REFRESH_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface SessionClaims extends JwtPayload {
  typ: 'session';
  sub: string;
  email: string;
  fullName: string;
  role: UserRole;
  sid?: string;
}

interface BookingClaims extends JwtPayload {
  typ: 'booking';
  bookingId: number;
  referenceCode: string;
}

export function generateRefreshToken(): string {
  return randomBytes(32).toString('hex');
}

export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function signSessionToken(user: AuthUser, sessionId?: string): string {
  return jwt.sign(
    {
      typ: 'session',
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      ...(sessionId ? { sid: sessionId } : {}),
    },
    env.JWT_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: ACCESS_TOKEN_TTL,
      subject: String(user.id),
    },
  );
}

export function verifySessionToken(token: string): AuthUser | null {
  try {
    const raw = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
    });
    if (typeof raw !== 'object' || raw === null) {
      return null;
    }
    const decoded = raw as Partial<SessionClaims>;

    if (decoded.typ !== 'session') {
      return null;
    }

    const id = Number(decoded.sub);
    if (
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      typeof decoded.email !== 'string' ||
      typeof decoded.fullName !== 'string' ||
      (decoded.role !== 'guest' && decoded.role !== 'admin') ||
      typeof decoded.sid !== 'string' ||
      decoded.sid.trim().length === 0
    ) {
      return null;
    }

    return {
      id,
      email: decoded.email,
      fullName: decoded.fullName,
      phone: null,
      role: decoded.role,
      sessionId: decoded.sid,
    };
  } catch {
    return null;
  }
}

export function signBookingToken(bookingId: number, referenceCode: string): string {
  return jwt.sign(
    {
      typ: 'booking',
      bookingId,
      referenceCode,
    },
    env.JWT_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: BOOKING_TOKEN_TTL,
    },
  );
}

export function verifyBookingToken(token: string): BookingTokenPayload | null {
  try {
    const raw = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
    });
    if (typeof raw !== 'object' || raw === null) {
      return null;
    }
    const decoded = raw as Partial<BookingClaims>;

    if (
      decoded.typ !== 'booking' ||
      typeof decoded.bookingId !== 'number' ||
      !Number.isSafeInteger(decoded.bookingId) ||
      decoded.bookingId <= 0 ||
      typeof decoded.referenceCode !== 'string' ||
      decoded.referenceCode.trim().length === 0
    ) {
      return null;
    }

    return {
      typ: 'booking',
      bookingId: decoded.bookingId,
      referenceCode: decoded.referenceCode,
    };
  } catch {
    return null;
  }
}
