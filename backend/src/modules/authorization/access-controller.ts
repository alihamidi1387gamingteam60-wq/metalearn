import type { Request, Response } from 'express';
import Joi from 'joi';
import { principalFrom } from './authorization.js';
import { ADMIN_PERMISSIONS, DEFAULT_ADMIN_PERMISSIONS, normalizeAdminPermissions } from './catalog.js';
import { AccessError, type AccessManagement } from './access-management.js';

const uuid = Joi.string()
  .guid({ version: ['uuidv4', 'uuidv5'] })
  .required();
const reason = Joi.string().trim().max(500).allow('', null).default(null);
const appointSchema = Joi.object({ userId: uuid, reason }).unknown(false);
const updateSchema = Joi.object({
  version: uuid,
  permissions: Joi.array()
    .items(Joi.string().valid(...ADMIN_PERMISSIONS))
    .unique()
    .max(ADMIN_PERMISSIONS.length)
    .required(),
  confirmRemoval: Joi.boolean().default(false),
  reason
}).unknown(false);
const targetSchema = Joi.object({ userId: uuid }).unknown(false);
const candidatesSchema = Joi.object({
  limit: Joi.number().integer().min(1).max(100).default(50),
  after: Joi.string()
    .guid({ version: ['uuidv4', 'uuidv5'] })
    .optional()
}).unknown(false);
const auditSchema = Joi.object({
  limit: Joi.number().integer().min(1).max(100).default(50),
  cursor: Joi.string()
    .max(256)
    .pattern(/^[A-Za-z0-9_-]+$/)
    .optional()
}).unknown(false);
function actor(res: Response) {
  const principal = principalFrom(res);
  return { userId: principal.user.id, sessionId: principal.sessionId };
}
function failure(res: Response, error: unknown) {
  if (!(error instanceof AccessError)) throw error;
  const status =
    error.code === 'BAD_REQUEST'
      ? 400
      : error.code === 'UNAUTHORIZED'
        ? 401
        : error.code === 'NOT_FOUND'
          ? 404
          : 409;
  return res
    .status(status)
    .json({
      error: {
        code: error.code,
        message:
          error.code === 'CONFIRM_REQUIRED'
            ? 'Removing the last permission also removes the admin role; confirmation required.'
            : error.code === 'CONFLICT'
              ? 'Access state changed or action conflicts with current state.'
              : error.code === 'NOT_FOUND'
                ? 'Admin or eligible user not found.'
                : 'Invalid session.'
      }
    });
}
export function createAccessController(access: AccessManagement) {
  return {
    me: async (_req: Request, res: Response) => {
      const principal = principalFrom(res);
      const permissions = await access.effective(actor(res));
      return res.json({ data: { roles: principal.roles, adminPermissions: permissions } });
    },
    catalog: (_req: Request, res: Response) =>
      res.json({ data: { permissions: ADMIN_PERMISSIONS, defaults: DEFAULT_ADMIN_PERMISSIONS } }),
    list: async (req: Request, res: Response) => {
      const { error, value } = candidatesSchema.validate(req.query);
      if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      try {
        return res.json({ data: await access.list(actor(res), value.limit, value.after ?? null) });
      } catch (error) {
        return failure(res, error);
      }
    },
    candidates: async (req: Request, res: Response) => {
      const { error, value } = candidatesSchema.validate(req.query);
      if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      try {
        return res.json({ data: await access.candidates(actor(res), value.after ?? null, value.limit) });
      } catch (err) {
        return failure(res, err);
      }
    },
    audit: async (req: Request, res: Response) => {
      const { error, value } = auditSchema.validate(req.query);
      if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      try {
        return res.json({ data: await access.audit(actor(res), value.limit, value.cursor ?? null) });
      } catch (err) {
        return failure(res, err);
      }
    },
    appoint: async (req: Request, res: Response) => {
      const { error, value } = appointSchema.validate(req.body, { convert: false });
      if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      try {
        return res
          .status(201)
          .json({ data: await access.appoint(actor(res), value.userId, value.reason || null) });
      } catch (err) {
        return failure(res, err);
      }
    },
    update: async (req: Request, res: Response) => {
      const params = targetSchema.validate(req.params, { convert: false });
      const { error, value } = updateSchema.validate(req.body, { convert: false });
      const permissions = !error && normalizeAdminPermissions(value.permissions);
      if (params.error || error || !permissions)
        return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      try {
        return res.json({
          data: await access.update(
            actor(res),
            params.value.userId,
            value.version,
            permissions,
            value.confirmRemoval,
            value.reason || null
          )
        });
      } catch (err) {
        return failure(res, err);
      }
    }
  };
}
