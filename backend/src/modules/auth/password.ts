import argon2 from 'argon2';

// Bound CPU/memory consumption as well as accepting long passphrases.
export function isValidPassword(password: string): boolean {
  const length = Array.from(password).length;
  return length >= 15 && length <= 128 && Buffer.byteLength(password, 'utf8') <= 512 && /[A-Z]/.test(password) && /[a-z]/.test(password) && /[0-9]/.test(password);
}

export async function hashPassword(password: string): Promise<string> {
  if (!isValidPassword(password)) throw new Error('Password does not meet policy requirements.');
  return argon2.hash(password, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  if (Buffer.byteLength(password, 'utf8') > 512 || !hash.startsWith('$argon2id$')) return false;
  try { return await argon2.verify(hash, password); } catch { return false; }
}
