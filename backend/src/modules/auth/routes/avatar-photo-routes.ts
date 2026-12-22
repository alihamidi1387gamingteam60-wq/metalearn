import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import type { Authorization } from '../../authorization/middleware/authorization.js';
import { MAX_PHOTO_BYTES, type AvatarPhotos } from '../services/avatar-photo.js';
import { createAvatarPhotoController } from '../controllers/avatar-photo-controller.js';

// Bounded per-process intake: authentication and user rate limiting run before buffering.
let inFlight = 0;
const maxInFlight = 4;
const reserve: RequestHandler = (_req, res, next) => {
  if (inFlight >= maxInFlight) {
    res.status(503).json({ error: { code: 'BUSY', message: 'Please try again later.' } });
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
  limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 0, parts: 1 }
}).single('photo');
export function createAvatarPhotoRoutes(photos: AvatarPhotos, authorization: Authorization) {
  const router = Router();
  const controller = createAvatarPhotoController(photos);
  router.get('/profile/photo', authorization.require('profile:read'), controller.read);
  router.post(
    '/profile/photo',
    authorization.require('profile:update'),
    controller.allow,
    reserve,
    (req, res, next) => {
      upload(req, res, (error) => {
        if (error instanceof multer.MulterError) {
          const large = error.code === 'LIMIT_FILE_SIZE';
          res.status(large ? 413 : 400).json({
            error: {
              code: large ? 'FILE_TOO_LARGE' : 'INVALID_IMAGE',
              message: 'Invalid image upload.'
            }
          });
        } else if (error) next(error);
        else next();
      });
    },
    controller.save
  );
  return router;
}
