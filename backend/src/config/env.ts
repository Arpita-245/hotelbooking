import path from 'path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  TEST_DATABASE_URL: z.string().optional(),
  FRONTEND_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  JWT_SECRET: z
    .string()
    .trim()
    .min(32, 'JWT_SECRET must be at least 32 characters')
    .refine(
      (v) => v !== 'replace-with-at-least-32-char-random-secret',
      'JWT_SECRET must be changed from placeholder value',
    ),
  ADMIN_EMAIL: z.string().trim().email().optional(),
  ADMIN_PASSWORD: z
    .string()
    .min(8)
    .refine(
      (v) => Buffer.byteLength(v, 'utf8') <= 72,
      'ADMIN_PASSWORD must be 72 UTF-8 bytes or fewer',
    )
    .optional(),
  ADMIN_FULL_NAME: z.string().trim().min(2).max(120).default('Aurelia Concierge Admin'),
}).superRefine((data, ctx) => {
  if (data.NODE_ENV === 'test') {
    if (!data.TEST_DATABASE_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['TEST_DATABASE_URL'],
        message: 'TEST_DATABASE_URL is required when NODE_ENV=test',
      });
    } else if (data.TEST_DATABASE_URL === data.DATABASE_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['TEST_DATABASE_URL'],
        message: 'TEST_DATABASE_URL must be isolated from DATABASE_URL',
      });
    }
  }
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid backend environment configuration: ${details}`);
}

export const env = parsed.data;

export const allowedOrigins: string[] = env.FRONTEND_ORIGIN.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
