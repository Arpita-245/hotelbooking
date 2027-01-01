import { z } from 'zod';
import { diffDaysUtc, getTodayUtcDateString, isValidIsoDate, MAX_STAY_NIGHTS } from '../../utils/dates';
import type { RoomType } from '../../types/api';

export const ROOM_TYPES: readonly RoomType[] = [
  'Single',
  'Double',
  'Deluxe',
  'Suite',
  'Family',
] as const;

const emptyToUndefined = (value: unknown): unknown => {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }
  return value;
};

const queryStringOrUndefined = (value: unknown): unknown => {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') return NaN;
  return value.trim() === '' ? undefined : value;
};

const safeImageUrlSchema = z
  .string()
  .trim()
  .min(1, 'Image URL is required.')
  .max(500, 'Image URL is too long.')
  .refine(
    (val) =>
      !/[\u0000-\u001F\u007F\\]/.test(val) &&
      ((val.startsWith('/') && !val.startsWith('//')) || /^https?:\/\//i.test(val)),
    'Image URL must be a relative path starting with / or an http(s) URL without backslashes or control characters.',
  );

const priceSchema = z
  .number()
  .finite('Price must be a valid number.')
  .positive('Price per night must be greater than zero.')
  .max(100_000, 'Price per night exceeds the maximum allowed value.')
  .refine(
    (val) => Math.abs(Math.round(val * 100) - val * 100) < 1e-6,
    'Price per night may have at most 2 decimal places.',
  );

export const listRoomsQuerySchema = z
  .object({
    roomType: z.preprocess(emptyToUndefined, z.enum(['Single', 'Double', 'Deluxe', 'Suite', 'Family']).optional()),
    minPrice: z.preprocess(
      queryStringOrUndefined,
      z.coerce
        .number()
        .finite()
        .min(0, 'minPrice must be 0 or greater.')
        .max(99_999_999.99, 'minPrice exceeds maximum supported amount.')
        .optional(),
    ),
    maxPrice: z.preprocess(
      queryStringOrUndefined,
      z.coerce
        .number()
        .finite()
        .min(0, 'maxPrice must be 0 or greater.')
        .max(99_999_999.99, 'maxPrice exceeds maximum supported amount.')
        .optional(),
    ),
    guests: z.preprocess(
      queryStringOrUndefined,
      z.coerce.number().int().min(1).max(12).optional(),
    ),
    search: z.preprocess(
      emptyToUndefined,
      z.string().trim().max(100, 'search must be 100 characters or fewer.').optional(),
    ),
    checkIn: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .trim()
        .refine(isValidIsoDate, 'checkIn must be a valid YYYY-MM-DD calendar date.')
        .optional(),
    ),
    checkOut: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .trim()
        .refine(isValidIsoDate, 'checkOut must be a valid YYYY-MM-DD calendar date.')
        .optional(),
    ),
    includeUnavailable: z.preprocess(
      emptyToUndefined,
      z.enum(['true', 'false']).optional(),
    ),
  })
  .superRefine((data, ctx) => {
    if (data.minPrice !== undefined && data.maxPrice !== undefined && data.minPrice > data.maxPrice) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['maxPrice'],
        message: 'maxPrice must be greater than or equal to minPrice.',
      });
    }

    if (data.checkIn && !data.checkOut) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['checkOut'],
        message: 'checkOut is required when checkIn is provided.',
      });
    } else if (!data.checkIn && data.checkOut) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['checkIn'],
        message: 'checkIn is required when checkOut is provided.',
      });
    } else if (data.checkIn && data.checkOut && data.checkOut <= data.checkIn) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['checkOut'],
        message: 'checkOut must be after checkIn.',
      });
    } else if (data.checkIn && data.checkOut && isValidIsoDate(data.checkIn) && isValidIsoDate(data.checkOut)) {
      if (data.checkIn < getTodayUtcDateString()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['checkIn'],
          message: 'Check-in cannot be in the past (UTC).',
        });
      }
      if (diffDaysUtc(data.checkIn, data.checkOut) > MAX_STAY_NIGHTS) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['checkOut'],
          message: `Stays cannot exceed ${MAX_STAY_NIGHTS} nights.`,
        });
      }
    }
  });

export const createRoomSchema = z.object({
  name: z.string().trim().min(2, 'Room name must be at least 2 characters.').max(120),
  roomType: z.enum(['Single', 'Double', 'Deluxe', 'Suite', 'Family']),
  pricePerNight: priceSchema,
  description: z.string().trim().min(10, 'Description must be at least 10 characters.').max(2000),
  imageUrl: safeImageUrlSchema,
  maxGuests: z.number().int().min(1).max(12),
  amenities: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  isAvailable: z.boolean().default(true),
});

export const updateRoomSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    roomType: z.enum(['Single', 'Double', 'Deluxe', 'Suite', 'Family']).optional(),
    pricePerNight: priceSchema.optional(),
    description: z.string().trim().min(10).max(2000).optional(),
    imageUrl: safeImageUrlSchema.optional(),
    maxGuests: z.number().int().min(1).max(12).optional(),
    amenities: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
    isAvailable: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update.',
  });

export type ListRoomsQuery = z.infer<typeof listRoomsQuerySchema>;
export type CreateRoomInput = z.infer<typeof createRoomSchema>;
export type UpdateRoomInput = z.infer<typeof updateRoomSchema>;
