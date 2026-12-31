import fs from 'node:fs/promises';
import path from 'node:path';
import { closePool, pool } from './pool';

const SEED_SQL_PATH = path.resolve(__dirname, '../../../database/seed.sql');

async function runSeed(): Promise<void> {
  const seedSql = await fs.readFile(SEED_SQL_PATH, 'utf8');
  const client = await pool.connect();
  try {
    await client.query(seedSql);
    console.log('Database seed data applied idempotently (existing records preserved).');
  } finally {
    client.release();
    await closePool();
  }
}

runSeed().catch((err: unknown) => {
  console.error('Seed failed:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
