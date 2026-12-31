import { Router } from 'express';
import { readBookingToken, requireAdmin, requireAuth } from '../../middleware/auth';
import {
  bookingAccessRateLimiter,
  bookingCreateRateLimiter,
  bookingLookupRateLimiter,
} from '../../middleware/rateLimit';
import { asyncHandler, parseOrThrow, validateBody } from '../../middleware/validate';
import {
  createBookingSchema,
  listBookingsQuerySchema,
  lookupBookingSchema,
} from './bookings.schema';
import * as bookingsService from './bookings.service';

export const bookingsRouter = Router();

// Register static paths before /:idOrRef so Express never treats them as booking identifiers.
bookingsRouter.get(
  '/mine',
  requireAuth,
  asyncHandler(async (req, res) => {
    const bookings = await bookingsService.listMyBookings(req.user!);
    res.status(200).json({
      data: bookings,
      meta: { count: bookings.length },
    });
  }),
);

bookingsRouter.post(
  '/lookup',
  bookingLookupRateLimiter,
  validateBody(lookupBookingSchema),
  asyncHandler(async (req, res) => {
    const { booking, bookingToken } = await bookingsService.lookupBooking(req.body);
    res.status(200).json({
      data: booking,
      meta: { bookingToken },
    });
  }),
);

bookingsRouter.get(
  '/',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const query = parseOrThrow(listBookingsQuerySchema, req.query);
    const bookings = await bookingsService.listAllBookings(query);
    res.status(200).json({
      data: bookings,
      meta: { count: bookings.length },
    });
  }),
);

bookingsRouter.post(
  '/',
  bookingCreateRateLimiter,
  validateBody(createBookingSchema),
  asyncHandler(async (req, res) => {
    const { booking, bookingToken } = await bookingsService.createBooking(req.body, req.user);
    res.status(201).json({
      data: booking,
      meta: { bookingToken },
    });
  }),
);

bookingsRouter.get(
  '/:idOrRef',
  bookingAccessRateLimiter,
  readBookingToken,
  asyncHandler(async (req, res) => {
    const booking = await bookingsService.getBookingByIdOrRef(
      req.params.idOrRef ?? '',
      req.user,
      req.bookingToken,
    );
    res.status(200).json({ data: booking });
  }),
);

bookingsRouter.patch(
  '/:idOrRef/cancel',
  bookingAccessRateLimiter,
  readBookingToken,
  asyncHandler(async (req, res) => {
    const booking = await bookingsService.cancelBookingByIdOrRef(
      req.params.idOrRef ?? '',
      req.user,
      req.bookingToken,
    );
    res.status(200).json({ data: booking });
  }),
);
