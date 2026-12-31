export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'CAPACITY_EXCEEDED'
  | 'UNAUTHORIZED'
  | 'INVALID_CREDENTIALS'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'ROOM_UNAVAILABLE'
  | 'BOOKING_CONFLICT'
  | 'ALREADY_CANCELLED'
  | 'INVALID_STATUS_TRANSITION'
  | 'EMAIL_EXISTS'
  | 'ROOM_HAS_BOOKINGS'
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'
  | 'GATEWAY_TIMEOUT'
  | 'INTERNAL_ERROR';

export class HttpError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly details?: Record<string, string[]>;

  constructor(
    statusCode: number,
    code: ErrorCode,
    message: string,
    details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
