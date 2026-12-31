import { parseOrThrow, type AsyncRequestHandler } from '../../middleware/validate';
import { HttpError } from '../../utils/httpError';
import { listBookingsQuerySchema } from './bookings.schema';
import * as bookingsService from './bookings.service';

export const createBooking: AsyncRequestHandler = async (req, res) => {
  const { booking, bookingToken } = await bookingsService.createBooking(
    req.body,
    req.user,
    req.requestId,
  );
  res.status(201).json({
    data: booking,
    meta: { bookingToken },
  });
};

export const lookupBooking: AsyncRequestHandler = async (req, res) => {
  const { booking, bookingToken } = await bookingsService.lookupBooking(req.body);
  res.status(200).json({
    data: booking,
    meta: { bookingToken },
  });
};

export const listMyBookings: AsyncRequestHandler = async (req, res) => {
  if (!req.user) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Authentication is required to access this resource.');
  }
  const bookings = await bookingsService.listMyBookings(req.user);
  res.status(200).json({
    data: bookings,
    meta: { count: bookings.length },
  });
};

export const listAllBookings: AsyncRequestHandler = async (req, res) => {
  const query = parseOrThrow(listBookingsQuerySchema, req.query);
  const { bookings, total, page, limit } = await bookingsService.listAllBookings(query);
  res.status(200).json({
    data: bookings,
    meta: {
      count: bookings.length,
      total,
      ...(limit !== null
        ? {
            page,
            limit,
            totalPages: Math.max(1, Math.ceil(total / limit)),
          }
        : {}),
    },
  });
};

export const getBooking: AsyncRequestHandler = async (req, res) => {
  const booking = await bookingsService.getBookingByIdOrRef(
    req.params.idOrRef ?? '',
    req.user,
    req.bookingToken,
  );
  res.status(200).json({ data: booking });
};

export const modifyBooking: AsyncRequestHandler = async (req, res) => {
  const booking = await bookingsService.modifyBookingByIdOrRef(
    req.params.idOrRef ?? '',
    req.body,
    req.user,
    req.bookingToken,
    req.requestId,
  );
  res.status(200).json({ data: booking });
};

export const checkInBooking: AsyncRequestHandler = async (req, res) => {
  if (!req.user) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Authentication is required to access this resource.');
  }
  const booking = await bookingsService.checkInBooking(
    req.params.idOrRef ?? '',
    req.user,
    req.requestId,
  );
  res.status(200).json({ data: booking });
};

export const checkOutBooking: AsyncRequestHandler = async (req, res) => {
  if (!req.user) {
    throw new HttpError(401, 'UNAUTHORIZED', 'Authentication is required to access this resource.');
  }
  const booking = await bookingsService.checkOutBooking(
    req.params.idOrRef ?? '',
    req.user,
    req.requestId,
  );
  res.status(200).json({ data: booking });
};

export const cancelBooking: AsyncRequestHandler = async (req, res) => {
  const booking = await bookingsService.cancelBookingByIdOrRef(
    req.params.idOrRef ?? '',
    req.user,
    req.bookingToken,
    req.requestId,
  );
  res.status(200).json({ data: booking });
};
