export const MAX_PG_INT = 2_147_483_647;

export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}
