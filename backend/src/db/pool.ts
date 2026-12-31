import { Pool, types } from 'pg';
import { env } from '../config/env';

// Keep PostgreSQL DATE (OID 1082) as raw "YYYY-MM-DD" strings to prevent timezone day shifts.
types.setTypeParser(1082, (value: string) => value);

const connectionString =
  env.NODE_ENV === 'test' && env.TEST_DATABASE_URL
    ? env.TEST_DATABASE_URL
    : env.DATABASE_URL;

export const pool = new Pool({
  connectionString,
  max: 20,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

export async function pingDatabase(): Promise<void> {
  await pool.query('SELECT 1');
}

export async function closePool(): Promise<void> {
  await pool.end();
}
