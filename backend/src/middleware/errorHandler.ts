import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { HttpError } from '../utils/httpError';
import { formatZodError } from './validate';

interface PostgresErrorLike {
  code?: string;
  constraint?: string;
}

export function getPgErrorCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const candidate = (error as PostgresErrorLike).code;
    return typeof candidate === 'string' ? candidate : undefined;
  }
  return undefined;
}

export function getPgErrorConstraint(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'constraint' in error) {
    const candidate = (error as PostgresErrorLike).constraint;
    return typeof candidate === 'string' ? candidate : undefined;
  }
  return undefined;
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
        ...(res.getHeader('X-Request-Id') ? { requestId: String(res.getHeader('X-Request-Id')) } : {}),
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request input.',
        details: formatZodError(err),
      },
    });
    return;
  }

  if (
    typeof err === 'object' &&
    err !== null &&
    (('type' in err && (err as { type?: unknown }).type === 'entity.too.large') ||
      ('status' in err && (err as { status?: unknown }).status === 413))
  ) {
    res.status(413).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request payload is too large.',
      },
    });
    return;
  }

  if (
    err instanceof SyntaxError &&
    typeof err === 'object' &&
    err !== null &&
    'status' in err &&
    (err as { status?: unknown }).status === 400
  ) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Malformed JSON request body.',
      },
    });
    return;
  }

  const pgCode = getPgErrorCode(err);
  const pgConstraint = getPgErrorConstraint(err);

  if (pgCode === '23P01') {
    res.status(409).json({
      error: {
        code: 'BOOKING_CONFLICT',
        message: 'The selected room is already booked for those dates.',
      },
    });
    return;
  }

  if (pgCode === '23505') {
    if (pgConstraint === 'idx_users_email_lower') {
      res.status(409).json({
        error: {
          code: 'EMAIL_EXISTS',
          message: 'An account with this email address already exists.',
        },
      });
      return;
    }
    res.status(409).json({
      error: {
        code: 'BOOKING_CONFLICT',
        message: 'A conflicting record already exists.',
      },
    });
    return;
  }

  if (pgCode === '23503') {
    if (pgConstraint === 'bookings_room_id_fkey') {
      res.status(409).json({
        error: {
          code: 'ROOM_HAS_BOOKINGS',
          message: 'Cannot delete a room that has existing bookings. Mark it unavailable instead.',
        },
      });
      return;
    }
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Referenced record does not exist.',
      },
    });
    return;
  }

  if (pgCode === '57014') {
    res.status(504).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Database request timed out. Please try again.',
      },
    });
    return;
  }

  if (pgCode === '22P02' || pgCode === '22003' || pgCode === '22021' || pgCode === '23514') {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid identifier or value violates data constraints.',
      },
    });
    return;
  }

  // Log minimal safe context without dumping request payloads, cookies, or secrets.
  console.error('Unhandled API error:', err instanceof Error ? err.message : 'Unknown error');

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected server error occurred.',
    },
  });
};
