import fs from 'node:fs/promises';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { runMigrations } from './migrate';
import { closePool, pool } from './pool';

const BCRYPT_COST = 12;
const DATABASE_DIR = path.resolve(__dirname, '../../../database');

async function runSetup(): Promise<void> {
  const adminEmail = env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = env.ADMIN_PASSWORD;
  const adminFullName = env.ADMIN_FULL_NAME.trim();

  if (!adminEmail || !adminPassword) {
    throw new Error(
      'ADMIN_EMAIL and ADMIN_PASSWORD must be configured in environment before running db:setup.',
    );
  }

  if (adminPassword === 'replace-with-strong-admin-password') {
    throw new Error('ADMIN_PASSWORD must be set to a non-placeholder value.');
  }

  const seedSql = await fs.readFile(path.join(DATABASE_DIR, 'seed.sql'), 'utf8');
  const passwordHash = await bcrypt.hash(adminPassword, BCRYPT_COST);

  const client = await pool.connect();
  try {
    const applied = await runMigrations(client);
    await client.query(seedSql);
    await client.query(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ($1, $2, $3, 'admin')
       ON CONFLICT (LOWER(email))
       DO UPDATE SET
         full_name = EXCLUDED.full_name,
         password_hash = EXCLUDED.password_hash,
         role = 'admin'`,
      [adminFullName, adminEmail, passwordHash],
    );
    console.log(
      `Database setup complete (migrations applied: ${applied.length === 0 ? 'up to date' : applied.join(', ')}). Existing data preserved.`,
    );
  } finally {
    client.release();
    await closePool();
  }
}

runSetup().catch((err: unknown) => {
  console.error('Database setup failed:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
