import { z } from 'zod';
import {
  diffDaysUtc,
  getTodayUtcDateString,
  isValidIsoDate,
  MAX_STAY_NIGHTS,
} from '../../utils/dates';
import { MAX_PG_INT } from '../../utils/sql';

const emptyToUndefined = (value: unknown): unknown => {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') return NaN;
  return value.trim() === '' ? undefined : value;
};

const specialRequestsField = z
  .string()
  .trim()
  .max(500, 'specialRequests must be 500 characters or fewer.')
  .nullable()
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    return val;
  });

export const createBookingSchema = z
  .object({
    roomId: z
      .number()
      .int('roomId must be an integer.')
      .positive('roomId must be a positive integer.')
      .max(MAX_PG_INT, 'roomId is out of range.'),
    customerName: z
      .string()
      .trim()
      .min(2, 'Customer name must be at least 2 characters.')
      .max(120, 'Customer name must be 120 characters or fewer.'),
    customerEmail: z
      .string()
      .trim()
      .email('Please provide a valid email address.')
      .max(255, 'Email address must be 255 characters or fewer.'),
    checkInDate: z
      .string()
      .trim()
      .refine(isValidIsoDate, 'checkInDate must be a valid YYYY-MM-DD calendar date.'),
    checkOutDate: z
      .string()
      .trim()
      .refine(isValidIsoDate, 'checkOutDate must be a valid YYYY-MM-DD calendar date.'),
    guests: z
      .number()
      .int('guests must be an integer.')
      .min(1, 'At least 1 guest is required.')
      .max(32767, 'guests value is out of range.'),
    specialRequests: z
      .string()
      .trim()
      .max(500, 'specialRequests must be 500 characters or fewer.')
      .nullable()
      .optional()
      .transform((val) => {
        if (val === undefined || val === null || val === '') {
          return null;
        }
        return val;
      }),
  })
  .superRefine((data, ctx) => {
    const checkInValid = isValidIsoDate(data.checkInDate);
    const checkOutValid = isValidIsoDate(data.checkOutDate);

    if (checkInValid) {
      const todayUtc = getTodayUtcDateString();
      if (data.checkInDate < todayUtc) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['checkInDate'],
          message: `checkInDate must be on or after ${todayUtc} (UTC).`,
        });
      }
    }

    if (checkInValid && checkOutValid) {
      if (data.checkOutDate <= data.checkInDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['checkOutDate'],
          message: 'checkOutDate must be after checkInDate.',
        });
      } else {
        const nights = diffDaysUtc(data.checkInDate, data.checkOutDate);
        if (nights > MAX_STAY_NIGHTS) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['checkOutDate'],
            message: `Stays cannot exceed ${MAX_STAY_NIGHTS} nights.`,
          });
        }
      }
    }
  });

export const modifyBookingSchema = z
  .object({
    roomId: z
      .number()
      .int('roomId must be an integer.')
      .positive('roomId must be a positive integer.')
      .max(MAX_PG_INT, 'roomId is out of range.')
      .optional(),
    checkInDate: z
      .string()
      .trim()
      .refine(isValidIsoDate, 'checkInDate must be a valid YYYY-MM-DD calendar date.')
      .optional(),
    checkOutDate: z
      .string()
      .trim()
      .refine(isValidIsoDate, 'checkOutDate must be a valid YYYY-MM-DD calendar date.')
      .optional(),
    guests: z
      .number()
      .int('guests must be an integer.')
      .min(1, 'At least 1 guest is required.')
      .max(32767, 'guests value is out of range.')
      .optional(),
    specialRequests: specialRequestsField,
  })
  .refine(
    (data) =>
      data.roomId !== undefined ||
      data.checkInDate !== undefined ||
      data.checkOutDate !== undefined ||
      data.guests !== undefined ||
      data.specialRequests !== undefined,
    { message: 'Provide at least one booking field to modify.' },
  );

export const lookupBookingSchema = z.object({
  referenceCode: z
    .string()
    .trim()
    .min(6, 'Reference code is invalid.')
    .max(24, 'Reference code is invalid.'),
  customerEmail: z
    .string()
    .trim()
    .email('Please provide a valid email address.')
    .max(255),
});

export const listBookingsQuerySchema = z.object({
  search: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(120, 'search must be 120 characters or fewer.').optional(),
  ),
  email: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(255, 'email must be 255 characters or fewer.').optional(),
  ),
  status: z.preprocess(
    (value) => (typeof value === 'string' ? value.trim().toLowerCase() || undefined : emptyToUndefined(value)),
    z.enum(['confirmed', 'checked_in', 'checked_out', 'cancelled']).optional(),
  ),
  sortBy: z.preprocess(
    emptyToUndefined,
    z.enum(['createdAt', 'checkInDate', 'totalAmount', 'status']).optional(),
  ),
  sortDir: z.preprocess(
    (value) => (typeof value === 'string' ? value.trim().toLowerCase() || undefined : emptyToUndefined(value)),
    z.enum(['asc', 'desc']).optional(),
  ),
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(10_000).optional()),
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(5000).optional()),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type ModifyBookingInput = z.infer<typeof modifyBookingSchema>;
export type LookupBookingInput = z.infer<typeof lookupBookingSchema>;
export type ListBookingsQuery = z.infer<typeof listBookingsQuerySchema>;
