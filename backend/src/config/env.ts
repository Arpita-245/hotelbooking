import path from 'path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const parseTrustProxy = (value: unknown): boolean | number | string => {
  if (value === undefined || value === null || value === '') return false;
  if (typeof value === 'boolean' || typeof value === 'number') return value;
  const trimmed = String(value).trim().toLowerCase();
  if (trimmed === 'false' || trimmed === '0') return false;
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  return trimmed;
};

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required')
    .refine(
      (v) => /^postgres(ql)?:\/\//i.test(v),
      'DATABASE_URL must start with postgres:// or postgresql://',
    ),
  TEST_DATABASE_URL: z.string().optional(),
  FRONTEND_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  TRUST_PROXY: z.preprocess(
    parseTrustProxy,
    z.union([z.literal(false), z.number().int().min(1).max(10)]).default(false),
  ),
  PG_POOL_MAX: z.coerce.number().int().min(1).max(100).default(20),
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
  const origins = data.FRONTEND_ORIGIN.split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (origins.length === 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['FRONTEND_ORIGIN'],
      message: 'FRONTEND_ORIGIN must contain at least one valid origin',
    });
  }

  for (const origin of origins) {
    if (origin === '*') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['FRONTEND_ORIGIN'],
        message: 'Wildcard * is not permitted in FRONTEND_ORIGIN when credentials are enabled',
      });
    } else if (!/^https?:\/\/[^/\s]+$/i.test(origin)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['FRONTEND_ORIGIN'],
        message: `Invalid CORS origin "${origin}" in FRONTEND_ORIGIN`,
      });
    }
  }

  if (data.NODE_ENV === 'production' && origins.some((o) => /^http:\/\/localhost\b/i.test(o))) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['FRONTEND_ORIGIN'],
      message: 'FRONTEND_ORIGIN must be set to the production origin when NODE_ENV=production',
    });
  }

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
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);
