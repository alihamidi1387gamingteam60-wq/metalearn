import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import type { Pool, ResultSetHeader } from 'mysql2/promise';
import { consumeRateLimit } from '../../security/mysql-rate-limit.js';

export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
const MAX_PIXELS = 20_000_000;
const KEY =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
// Anchor persistent storage at backend/, independent of src/ versus dist/ execution.
const backendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
export const DEFAULT_AVATAR_DIR = join(backendRoot, 'uploads', 'avatars');
// Refactored versions briefly used these paths; read them without moving or deleting user data.
export const LEGACY_AVATAR_DIRS = [
  join(backendRoot, 'src', 'uploads', 'avatars'),
  join(backendRoot, 'dist', 'uploads', 'avatars'),
] as const;
export class InvalidPhotoError extends Error {}
export interface AvatarPhotos {
  allow(userId: string): Promise<boolean>;
  save(userId: string, sessionId: string, buffer: Buffer): Promise<boolean>;
  read(key: string): Promise<Buffer | null>;
  remove(key: string): Promise<void>;
}

/** Decode only JPEG/PNG/WebP, bound expansion, apply orientation and discard metadata. */
export async function processAvatar(buffer: Buffer): Promise<Buffer> {
  return processImage(buffer, MAX_PHOTO_BYTES);
}

/** Shared image processing; callers must supply their own upload size limit. */
export async function processImage(buffer: Buffer, maxBytes: number, fit: 'cover' | 'inside' = 'cover'): Promise<Buffer> {
  if (!buffer.length || buffer.length > maxBytes)
    throw new InvalidPhotoError('Invalid image size');
  const signature =
    buffer.length >= 12 &&
    buffer
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
      ? 'png'
      : buffer.length >= 3 &&
          buffer[0] === 0xff &&
          buffer[1] === 0xd8 &&
          buffer[2] === 0xff
        ? 'jpeg'
        : buffer.length >= 12 &&
            buffer.toString('ascii', 0, 4) === 'RIFF' &&
            buffer.toString('ascii', 8, 12) === 'WEBP'
          ? 'webp'
          : null;
  if (!signature) throw new InvalidPhotoError('Unsupported image');
  try {
    const image = sharp(buffer, {
      limitInputPixels: MAX_PIXELS,
      animated: false,
      failOn: 'warning',
    });
    const meta = await image.metadata();
    if (
      meta.format !== signature ||
      !meta.width ||
      !meta.height ||
      meta.width > 8000 ||
      meta.height > 8000 ||
      (meta.pages ?? 1) !== 1
    )
      throw new InvalidPhotoError('Unsupported image');
    return await image
      .rotate()
      .resize(512, 512, { fit, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch (error) {
    if (error instanceof InvalidPhotoError) throw error;
    throw new InvalidPhotoError('Invalid image');
  }
}

export function createAvatarPhotos(
  pool: Pool,
  rateKey: Buffer,
  directory = DEFAULT_AVATAR_DIR,
  legacyDirectories: readonly string[] = directory === DEFAULT_AVATAR_DIR ? LEGACY_AVATAR_DIRS : [],
): AvatarPhotos {
  if (rateKey.length < 32) throw new Error('Invalid rate limiting key.');
  return {
    allow: (userId) =>
      consumeRateLimit({
        pool,
        key: rateKey,
        scope: 'avatar-upload-user',
        identifier: userId,
        max: 20,
        windowMs: 60 * 60_000,
        now: new Date(),
      }),
    async save(userId, sessionId, buffer) {
      const processed = await processAvatar(buffer);
      const key = randomUUID();
      await mkdir(directory, { recursive: true, mode: 0o700 });
      const file = join(directory, `${key}.webp`);
      await writeFile(file, processed, { flag: 'wx', mode: 0o600 });
      // The database write is atomic with respect to selecting a built-in avatar.
      // On an ambiguous database error keep the new file: the commit might have succeeded.
      const [result] = await pool.execute<ResultSetHeader>(
        "UPDATE users u JOIN auth_sessions s ON s.user_id=u.id SET u.avatar_id=NULL, u.avatar_photo_key=? WHERE u.id=? AND s.id=? AND s.status='active' AND s.expires_at>CURRENT_TIMESTAMP(3) AND u.account_status='active'",
        [key, userId, sessionId],
      );
      if (result.affectedRows !== 1) {
        await unlink(file).catch(() => {});
        return false;
      }
      return true;
    },
    async remove(key) {
      if (!KEY.test(key)) throw new InvalidPhotoError('Invalid photo key');
      for (const location of [directory, ...legacyDirectories]) {
        try { await unlink(join(location, `${key}.webp`)); }
        catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
      }
    },
    async read(key) {
      if (!KEY.test(key)) return null;
      for (const location of [directory, ...legacyDirectories]) {
        try {
          return await readFile(join(location, `${key}.webp`));
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        }
      }
      return null;
    },
  };
}
