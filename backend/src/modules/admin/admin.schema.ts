import { z } from 'zod';

const emptyToUndefined = (value: unknown): unknown => {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') return NaN;
  return value.trim() === '' ? undefined : value;
};

export const listCustomersQuerySchema = z.object({
  search: z.preprocess(emptyToUndefined, z.string().trim().max(120).optional()),
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(10_000).default(1)),
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(100).default(20)),
});

export const listAuditLogsQuerySchema = z.object({
  action: z.preprocess(emptyToUndefined, z.string().trim().max(80).optional()),
  entityType: z.preprocess(
    emptyToUndefined,
    z.enum(['booking', 'room', 'user', 'auth']).optional(),
  ),
  search: z.preprocess(emptyToUndefined, z.string().trim().max(120).optional()),
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(10_000).default(1)),
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(100).default(25)),
});

export type ListCustomersQuery = z.infer<typeof listCustomersQuerySchema>;
export type ListAuditLogsQuery = z.infer<typeof listAuditLogsQuerySchema>;
