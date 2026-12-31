import { z } from 'zod';

export const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(120, 'Full name must be 120 characters or fewer.'),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address.')
    .max(255, 'Email address must be 255 characters or fewer.')
    .transform((val) => val.toLowerCase()),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be 128 characters or fewer.')
    .refine(
      (val) => Buffer.byteLength(val, 'utf8') <= 72,
      'Password must be 72 UTF-8 bytes or fewer.',
    ),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address.')
    .max(255)
    .transform((val) => val.toLowerCase()),
  password: z
    .string()
    .min(1, 'Password is required.')
    .max(128)
    .refine(
      (val) => Buffer.byteLength(val, 'utf8') <= 72,
      'Password must be 72 UTF-8 bytes or fewer.',
    ),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
