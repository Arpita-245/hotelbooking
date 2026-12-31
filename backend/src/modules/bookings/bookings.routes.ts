import { Router } from 'express';
import { readBookingToken, requireAdmin, requireAuth } from '../../middleware/auth';
import {
  bookingAccessRateLimiter,
  bookingCreateRateLimiter,
  bookingLookupRateLimiter,
} from '../../middleware/rateLimit';
import { asyncHandler, validateBody } from '../../middleware/validate';
import * as bookingsController from './bookings.controller';
import {
  createBookingSchema,
  lookupBookingSchema,
  modifyBookingSchema,
} from './bookings.schema';

export const bookingsRouter = Router();

bookingsRouter.post(
  '/',
  bookingCreateRateLimiter,
  validateBody(createBookingSchema),
  asyncHandler(bookingsController.createBooking),
);
bookingsRouter.post(
  '/lookup',
  bookingLookupRateLimiter,
  validateBody(lookupBookingSchema),
  asyncHandler(bookingsController.lookupBooking),
);
bookingsRouter.get('/mine', requireAuth, asyncHandler(bookingsController.listMyBookings));
bookingsRouter.get('/', requireAdmin, asyncHandler(bookingsController.listAllBookings));
bookingsRouter.get(
  '/:idOrRef',
  bookingAccessRateLimiter,
  readBookingToken,
  asyncHandler(bookingsController.getBooking),
);
bookingsRouter.patch(
  '/:idOrRef',
  bookingAccessRateLimiter,
  readBookingToken,
  validateBody(modifyBookingSchema),
  asyncHandler(bookingsController.modifyBooking),
);
bookingsRouter.patch(
  '/:idOrRef/check-in',
  requireAdmin,
  asyncHandler(bookingsController.checkInBooking),
);
bookingsRouter.patch(
  '/:idOrRef/check-out',
  requireAdmin,
  asyncHandler(bookingsController.checkOutBooking),
);
bookingsRouter.patch(
  '/:idOrRef/cancel',
  bookingAccessRateLimiter,
  readBookingToken,
  asyncHandler(bookingsController.cancelBooking),
);
