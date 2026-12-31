import type { AuthUser, BookingTokenPayload } from './api';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      bookingToken?: BookingTokenPayload;
      requestId?: string;
    }
  }
}

export {};
