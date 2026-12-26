import { appointSchema, updateSchema, targetSchema, candidatesSchema, adminListSchema, auditSchema, auditDetailSchema } from '../validators/access-validators.js';
import type { Request, Response } from 'express';
import { principalFrom } from '../middleware/authorization.js';
import { ADMIN_PERMISSIONS, DEFAULT_ADMIN_PERMISSIONS, normalizeAdminPermissions } from '../policies/catalog.js';
import { AccessError, type AccessManagement } from '../services/access-management.js';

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
    count: (kind:'admins'|'audit', staff:boolean) => async (_req:Request, res:Response) => {
      try { return res.json({data:{total:await access.count(actor(res),kind,staff)}}); }
      catch (err) { return failure(res,err); }
    },
    me: async (_req: Request, res: Response) => {
      const principal = principalFrom(res);
      const permissions = await access.effective(actor(res));
      return res.json({ data: { roles: principal.roles, adminPermissions: permissions } });
    },
    catalog: (_req: Request, res: Response) =>
      res.json({ data: { permissions: ADMIN_PERMISSIONS, defaults: DEFAULT_ADMIN_PERMISSIONS } }),
    list: async (req: Request, res: Response) => {
      const { error, value } = adminListSchema.validate(req.query);
      if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      try {
        return res.json({ data: await access.list(actor(res), value.limit, value.after ?? null) });
      } catch (error) {
        return failure(res, error);
      }
    },
    detail: async (req: Request, res: Response) => {
      const { error, value } = targetSchema.validate(req.params, { convert: false });
      if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      try { return res.json({ data: await access.detail(actor(res), value.userId) }); }
      catch (error) { return failure(res, error); }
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
    auditDetail: async (req: Request, res: Response) => {
      const { error, value } = auditDetailSchema.validate(req.params, { convert: false });
      if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      try { return res.json({ data: await access.auditDetail(actor(res), value.id) }); }
      catch (error) { return failure(res, error); }
    },
    staffList: async (req: Request, res: Response) => {
      const { error, value } = adminListSchema.validate(req.query);
      if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      try { return res.json({data: await access.staffList(actor(res), value.limit, value.after ?? null)}); }
      catch (err) { return failure(res, err); }
    },
    staffDetail: async (req: Request, res: Response) => {
      const { error, value } = targetSchema.validate(req.params, {convert:false});
      if (error) return res.status(400).json({error: {code:'BAD_REQUEST', message:'Invalid request.'}});
      try { return res.json({data: await access.staffDetail(actor(res), value.userId)}); }
      catch (err) { return failure(res, err); }
    },
    staffAudit: async (req: Request, res: Response) => {
      const { error, value } = auditSchema.validate(req.query);
      if (error) return res.status(400).json({error: {code:'BAD_REQUEST', message:'Invalid request.'}});
      try { return res.json({data: await access.audit(actor(res), value.limit, value.cursor ?? null, true)}); }
      catch (err) { return failure(res, err); }
    },
    staffAuditDetail: async (req: Request, res: Response) => {
      const { error, value } = auditDetailSchema.validate(req.params, {convert:false});
      if (error) return res.status(400).json({error: {code:'BAD_REQUEST', message:'Invalid request.'}});
      try { return res.json({data: await access.auditDetail(actor(res), value.id, true)}); }
      catch (err) { return failure(res, err); }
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
