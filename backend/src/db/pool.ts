import { Pool, types } from 'pg';
import { env } from '../config/env';

// Keep PostgreSQL DATE (OID 1082) as raw "YYYY-MM-DD" strings to prevent timezone day shifts.
types.setTypeParser(1082, (value: string) => value);

const connectionString =
  env.NODE_ENV === 'test'
    ? (() => {
        if (!env.TEST_DATABASE_URL) {
          throw new Error('TEST_DATABASE_URL is required when NODE_ENV=test');
        }
        return env.TEST_DATABASE_URL;
      })()
    : env.DATABASE_URL;

export const pool = new Pool({
  connectionString,
  max: env.PG_POOL_MAX,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  statement_timeout: 10_000,
  query_timeout: 12_000,
  keepAlive: true,
});

pool.on('error', (err) => {
  console.error('Unexpected idle PostgreSQL client error:', err.message);
});

export async function pingDatabase(): Promise<void> {
  await pool.query('SELECT 1');
}

export async function closePool(): Promise<void> {
  await pool.end();
}
