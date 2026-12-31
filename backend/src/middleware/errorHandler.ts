import type { ErrorRequestHandler, Response } from 'express';
import { ZodError } from 'zod';
import { logger } from '../utils/logger';
import { HttpError } from '../utils/httpError';
import { formatZodError } from './validate';

interface PostgresErrorLike {
  code?: string;
  constraint?: string;
}

const TRANSIENT_DB_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ETIMEDOUT',
  '57P01',
  '57P02',
  '57P03',
  '08001',
  '08003',
  '08006',
  '08P01',
  '55P03',
]);

function sendError(
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  details?: Record<string, string[]>,
): void {
  const requestId = res.getHeader('X-Request-Id');
  res.status(statusCode).json({
    error: {
      code,
      message,
      ...(details ? { details } : {}),
      ...(requestId ? { requestId: String(requestId) } : {}),
    },
  });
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
    sendError(res, err.statusCode, err.code, err.message, err.details);
    return;
  }

  if (err instanceof ZodError) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Invalid request input.', formatZodError(err));
    return;
  }

  if (
    typeof err === 'object' &&
    err !== null &&
    (('type' in err && (err as { type?: unknown }).type === 'entity.too.large') ||
      ('status' in err && (err as { status?: unknown }).status === 413))
  ) {
    sendError(res, 413, 'VALIDATION_ERROR', 'Request payload is too large.');
    return;
  }

  if (
    err instanceof SyntaxError &&
    typeof err === 'object' &&
    err !== null &&
    'status' in err &&
    (err as { status?: unknown }).status === 400
  ) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Malformed JSON request body.');
    return;
  }

  if (
    err instanceof URIError &&
    typeof err === 'object' &&
    err !== null &&
    'status' in err &&
    (err as { status?: unknown }).status === 400
  ) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Malformed URL encoding.');
    return;
  }

  const pgCode = getPgErrorCode(err);
  const pgConstraint = getPgErrorConstraint(err);
  const errMessage = err instanceof Error ? err.message : '';

  if (pgCode === '23P01') {
    sendError(res, 409, 'BOOKING_CONFLICT', 'The selected room is already booked for those dates.');
    return;
  }

  if (pgCode === '40P01' || pgCode === '40001') {
    sendError(
      res,
      409,
      'BOOKING_CONFLICT',
      'A concurrent database update conflicted. Please retry.',
    );
    return;
  }

  if (pgCode === '23505') {
    if (pgConstraint === 'idx_users_email_lower') {
      sendError(res, 409, 'EMAIL_EXISTS', 'An account with this email address already exists.');
      return;
    }
    sendError(res, 409, 'BOOKING_CONFLICT', 'A conflicting record already exists.');
    return;
  }

  if (pgCode === '23503') {
    if (pgConstraint === 'bookings_room_id_fkey') {
      sendError(
        res,
        409,
        'ROOM_HAS_BOOKINGS',
        'Cannot delete a room that has existing bookings. Mark it unavailable instead.',
      );
      return;
    }
    sendError(res, 400, 'VALIDATION_ERROR', 'Referenced record does not exist.');
    return;
  }

  if (pgCode === '57014' || /Query read timeout/i.test(errMessage)) {
    sendError(res, 504, 'GATEWAY_TIMEOUT', 'Database request timed out. Please try again.');
    return;
  }

  if (
    (pgCode && TRANSIENT_DB_CODES.has(pgCode)) ||
    /timeout exceeded when trying to connect/i.test(errMessage)
  ) {
    res.setHeader('Retry-After', '5');
    sendError(
      res,
      503,
      'SERVICE_UNAVAILABLE',
      'Database is temporarily unavailable. Please try again shortly.',
    );
    return;
  }

  if (pgCode === '22P02' || pgCode === '22003' || pgCode === '22021' || pgCode === '23514') {
    sendError(
      res,
      400,
      'VALIDATION_ERROR',
      'Invalid identifier or value violates data constraints.',
    );
    return;
  }

  // Log minimal safe context without dumping request payloads, cookies, or secrets.
  const requestId = res.getHeader('X-Request-Id');
  logger.error('Unhandled API error', {
    ...(requestId ? { requestId: String(requestId) } : {}),
    message: err instanceof Error ? err.message : 'Unknown error',
  });

  sendError(res, 500, 'INTERNAL_ERROR', 'An unexpected server error occurred.');
};
