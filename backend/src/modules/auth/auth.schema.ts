import { z } from 'zod';

const passwordRule = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(128, 'Password must be 128 characters or fewer.')
  .refine(
    (val) => Buffer.byteLength(val, 'utf8') <= 72,
    'Password must be 72 UTF-8 bytes or fewer.',
  );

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
  password: passwordRule,
  phone: z
    .string()
    .trim()
    .max(40, 'Phone number must be 40 characters or fewer.')
    .nullable()
    .optional()
    .transform((val) => (val === undefined || val === null || val === '' ? null : val)),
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

export const updateProfileSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(120, 'Full name must be 120 characters or fewer.')
      .optional(),
    phone: z
      .string()
      .trim()
      .max(40, 'Phone number must be 40 characters or fewer.')
      .nullable()
      .optional()
      .transform((val) => (val === '' ? null : val)),
  })
  .refine((data) => data.fullName !== undefined || data.phone !== undefined, {
    message: 'Provide at least one field to update.',
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Current password is required.')
      .max(128)
      .refine(
        (val) => Buffer.byteLength(val, 'utf8') <= 72,
        'Password must be 72 UTF-8 bytes or fewer.',
      ),
    newPassword: passwordRule,
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    path: ['newPassword'],
    message: 'New password must be different from your current password.',
  });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
