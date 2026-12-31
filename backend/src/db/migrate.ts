import fs from 'node:fs/promises';
import path from 'node:path';
import type { PoolClient } from 'pg';
import { closePool, pool } from './pool';

const MIGRATIONS_DIR = path.resolve(__dirname, '../../../database/migrations');

export async function runMigrations(client?: PoolClient): Promise<string[]> {
  const ownClient = !client;
  const db = client ?? (await pool.connect());
  const applied: string[] = [];

  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version VARCHAR(64) PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const existingRes = await db.query<{ version: string }>(
      'SELECT version FROM schema_migrations ORDER BY version ASC',
    );
    const existing = new Set(existingRes.rows.map((r) => r.version));

    const entries = await fs.readdir(MIGRATIONS_DIR);
    const files = entries.filter((f) => /^\d+.*\.sql$/i.test(f)).sort();

    for (const file of files) {
      if (existing.has(file)) {
        continue;
      }
      const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), 'utf8');
      await db.query(sql);
      await db.query('INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT DO NOTHING', [
        file,
      ]);
      applied.push(file);
    }

    return applied;
  } finally {
    if (ownClient) {
      db.release();
    }
  }
}

if (require.main === module) {
  runMigrations()
    .then((applied) => {
      if (applied.length === 0) {
        console.log('Database migrations are already up to date.');
      } else {
        console.log(`Applied migrations: ${applied.join(', ')}`);
      }
    })
    .catch((err: unknown) => {
      console.error('Migration failed:', err instanceof Error ? err.message : 'Unknown error');
      process.exitCode = 1;
    })
    .finally(async () => {
      await closePool();
    });
}
