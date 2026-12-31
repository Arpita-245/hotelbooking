import crypto from 'crypto';

// 32 unambiguous uppercase alphanumeric characters (excludes 0, O, 1, I) for modulo-bias-free indexing.
const REFERENCE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;

export function generateReferenceCode(referenceYear?: number): string {
  const year = referenceYear ?? new Date().getUTCFullYear();
  const bytes = crypto.randomBytes(CODE_LENGTH);
  let suffix = '';
  for (let i = 0; i < CODE_LENGTH; i += 1) {
    const byte = bytes[i] ?? 0;
    suffix += REFERENCE_ALPHABET.charAt(byte & 31);
  }
  return `AGH-${year}-${suffix}`;
}
