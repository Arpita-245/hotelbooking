import { pool } from '../../db/pool';
import type { UserRow } from '../../db/mappers';

const USER_COLUMNS = `id, full_name, email, password_hash, role, created_at, updated_at`;

export async function findUserByEmail(email: string): Promise<UserRow | null> {
  const result = await pool.query<UserRow>(
    `SELECT ${USER_COLUMNS}
     FROM users
     WHERE LOWER(email) = LOWER($1)
     LIMIT 1`,
    [email],
  );
  return result.rows[0] ?? null;
}

export async function findUserById(id: number): Promise<UserRow | null> {
  const result = await pool.query<UserRow>(
    `SELECT ${USER_COLUMNS}
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function createGuestUser(input: {
  fullName: string;
  email: string;
  passwordHash: string;
}): Promise<UserRow> {
  const result = await pool.query<UserRow>(
    `INSERT INTO users (full_name, email, password_hash, role)
     VALUES ($1, $2, $3, 'guest')
     RETURNING ${USER_COLUMNS}`,
    [input.fullName, input.email, input.passwordHash],
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error('User insert did not return a row.');
  }
  return row;
}
