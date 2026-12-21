import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import type { Authorization } from '../authorization/authorization.js';
import { principalFrom } from '../authorization/authorization.js';
import {
  InvalidPhotoError,
  MAX_PHOTO_BYTES,
  type AvatarPhotos,
} from './avatar-photo.js';

// Bounded per-process intake: authentication and user rate limiting run before buffering.
let inFlight = 0;
const maxInFlight = 4;
const reserve: RequestHandler = (_req, res, next) => {
  if (inFlight >= maxInFlight) {
    res
      .status(503)
      .json({ error: { code: 'BUSY', message: 'Please try again later.' } });
    return;
  }
  inFlight++;
  let released = false;
  const release = () => {
    if (!released) {
      released = true;
      inFlight--;
    }
  };
  res.locals.releasePhotoSlot = release;
  res.once('finish', release);
  res.once('close', () => {
    if (!res.locals.processingPhoto) release();
  });
  next();
};
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 0, parts: 1 },
}).single('photo');
export function createAvatarPhotoRoutes(
  photos: AvatarPhotos,
  authorization: Authorization,
) {
  const router = Router();
  router.get(
    '/profile/photo',
    authorization.require('profile:read'),
    async (_req, res) => {
      const key = principalFrom(res).user.avatarPhotoKey;
      if (!key) return res.sendStatus(404);
      const file = await photos.read(key);
      if (!file) return res.sendStatus(404);
      res.set({
        'Content-Type': 'image/webp',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      return res.send(file);
    },
  );
  router.post(
    '/profile/photo',
    authorization.require('profile:update'),
    async (_req, res, next) => {
      if (!(await photos.allow(principalFrom(res).user.id)))
        return res
          .status(429)
          .json({
            error: { code: 'RATE_LIMITED', message: 'Too many uploads.' },
          });
      return next();
    },
    reserve,
    (req, res, next) => {
      upload(req, res, (error) => {
        if (error instanceof multer.MulterError) {
          const large = error.code === 'LIMIT_FILE_SIZE';
          res
            .status(large ? 413 : 400)
            .json({
              error: {
                code: large ? 'FILE_TOO_LARGE' : 'INVALID_IMAGE',
                message: 'Invalid image upload.',
              },
            });
        } else if (error) next(error);
        else next();
      });
    },
    async (req, res) => {
      if (!req.file)
        return res
          .status(400)
          .json({
            error: { code: 'INVALID_IMAGE', message: 'Image required.' },
          });
      const principal = principalFrom(res);
      res.locals.processingPhoto = true;
      try {
        if (
          !(await photos.save(
            principal.user.id,
            principal.sessionId,
            req.file.buffer,
          ))
        )
          return res
            .status(401)
            .json({
              error: { code: 'UNAUTHORIZED', message: 'Invalid session.' },
            });
        return res.json({ data: { saved: true } });
      } catch (error) {
        if (error instanceof InvalidPhotoError)
          return res
            .status(400)
            .json({
              error: { code: 'INVALID_IMAGE', message: 'Invalid image.' },
            });
        throw error;
      } finally {
        (res.locals.releasePhotoSlot as () => void)();
      }
    },
  );
  return router;
}
