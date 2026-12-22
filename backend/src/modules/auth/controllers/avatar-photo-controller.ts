import type { Request, Response, NextFunction } from 'express';
import { principalFrom } from '../../authorization/middleware/authorization.js';
import { InvalidPhotoError, type AvatarPhotos } from '../services/avatar-photo.js';

export function createAvatarPhotoController(photos: AvatarPhotos) {
  return {
    read: async (_req: Request, res: Response) => {
      const key = principalFrom(res).user.avatarPhotoKey;
      if (!key) return res.sendStatus(404);
      const file = await photos.read(key);
      if (!file) return res.sendStatus(404);
      res.set({
        'Content-Type': 'image/webp',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff'
      });
      return res.send(file);
    },
    allow: async (_req: Request, res: Response, next: NextFunction) => {
      if (!(await photos.allow(principalFrom(res).user.id)))
        return res.status(429).json({
          error: { code: 'RATE_LIMITED', message: 'Too many uploads.' }
        });
      return next();
    },
    save: async (req: Request, res: Response) => {
      if (!req.file)
        return res.status(400).json({
          error: { code: 'INVALID_IMAGE', message: 'Image required.' }
        });
      const principal = principalFrom(res);
      res.locals.processingPhoto = true;
      try {
        if (!(await photos.save(principal.user.id, principal.sessionId, req.file.buffer)))
          return res.status(401).json({
            error: { code: 'UNAUTHORIZED', message: 'Invalid session.' }
          });
        return res.json({ data: { saved: true } });
      } catch (error) {
        if (error instanceof InvalidPhotoError)
          return res.status(400).json({
            error: { code: 'INVALID_IMAGE', message: 'Invalid image.' }
          });
        throw error;
      } finally {
        (res.locals.releasePhotoSlot as () => void)();
      }
    }
  };
}
