import type { RequestHandler, Response } from 'express';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import type { AccessTokens } from '../../auth/support/access-token.js';
import { readAccessSession } from '../../auth/repositories/session-store.js';
import type { AuthUser } from '../../auth/services/password-login.js';
import { isAdminPermission, type AdminPermission } from '../policies/catalog.js';

export type Role = 'user' | 'teacher' | 'admin' | 'owner';
export type Permission = 'profile:read' | 'profile:update' | 'email:manage' | 'contact:manage';
export interface Principal { user: AuthUser; sessionId: string; expiresAt: Date; roles: Role[]; }
export type PrincipalResolver = (token: string) => Promise<Principal | null>;
interface RoleRow extends RowDataPacket { role_id: string; }

/** Explicit minimum grants only. Admin/owner do not imply teacher or other roles. */
const rolePermissions: Readonly<Record<Role, readonly Permission[]>> = {
  user: ['profile:read', 'profile:update', 'email:manage', 'contact:manage'],
  teacher: ['profile:read', 'profile:update', 'email:manage', 'contact:manage'],
  admin: [],
  owner: []
};
const knownRoles = new Set<string>(Object.keys(rolePermissions));
export function hasPermission(roles: readonly string[], permission: string): boolean {
  return roles.some(role => knownRoles.has(role) && rolePermissions[role as Role].some(grant => grant === permission));
}

/** Claims establish subject/session only. Roles come from the database for every protected request. */
export function createPrincipalResolver(pool: Pool, tokens: AccessTokens): PrincipalResolver {
  return async token => {
    const claims = await tokens.verify(token);
    if (!claims) return null;
    const user = await readAccessSession(pool, claims.sessionId, claims.userId, new Date());
    if (!user) return null;
    const [rows] = await pool.execute<RoleRow[]>("SELECT a.role_id FROM user_role_assignments a JOIN users u ON u.id = a.user_id JOIN auth_sessions s ON s.user_id = u.id WHERE u.id = ? AND s.id = ? AND s.status = 'active' AND s.expires_at > ? AND u.account_status = 'active' AND a.role_id <> 'owner' UNION ALL SELECT 'owner' AS role_id FROM platform_owner p JOIN users u ON u.id = p.user_id JOIN auth_sessions s ON s.user_id = u.id WHERE p.singleton = 1 AND u.id = ? AND s.id = ? AND s.status = 'active' AND s.expires_at > ? AND u.account_status = 'active'", [claims.userId, claims.sessionId, new Date(), claims.userId, claims.sessionId, new Date()]);
    const roles = [...new Set(rows.map(row => row.role_id).filter((role): role is Role => knownRoles.has(role)))];
    return { user, sessionId: claims.sessionId, expiresAt: claims.expiresAt, roles };
  };
}

export function principalFrom(res: Response): Principal {
  const principal = res.locals.principal as Principal | undefined;
  if (!principal) throw new Error('Authenticated principal missing.');
  return principal;
}
export interface Authorization { requireAuthenticated(): RequestHandler; require(permission: Permission): RequestHandler; requireOwner(): RequestHandler; requireAdmin(permission: AdminPermission): RequestHandler; }
export function createAuthorization(resolve: PrincipalResolver, secure: boolean, checkAdmin?: (userId: string, permission: AdminPermission) => Promise<boolean>): Authorization {
  const cookieName = secure ? '__Host-metalearn-access' : 'metalearn-access';
  return {
    requireAuthenticated() {
      return async (req, res, next) => {
        res.setHeader('Cache-Control', 'no-store');
        const token = typeof req.cookies?.[cookieName] === 'string' ? req.cookies[cookieName] as string : '';
        const principal = await resolve(token);
        if (!principal) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
        res.locals.principal = principal;
        return next();
      };
    },
    requireAdmin(permission) {
      if (!isAdminPermission(permission)) throw new Error('Unknown admin permission.');
      return async (req, res, next) => {
        res.setHeader('Cache-Control', 'no-store');
        const token = typeof req.cookies?.[cookieName] === 'string' ? req.cookies[cookieName] as string : '';
        const principal = await resolve(token);
        if (!principal) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
        if (!principal.roles.includes('admin') || !checkAdmin || !await checkAdmin(principal.user.id, permission))
          return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Forbidden.' } });
        res.locals.principal = principal;
        return next();
      };
    },
    requireOwner() {
      return async (req, res, next) => {
        res.setHeader('Cache-Control', 'no-store');
        const token = typeof req.cookies?.[cookieName] === 'string' ? req.cookies[cookieName] as string : '';
        const principal = await resolve(token);
        if (!principal) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
        if (!principal.roles.includes('owner')) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Forbidden.' } });
        res.locals.principal = principal;
        return next();
      };
    },
    require(permission) {
      return async (req, res, next) => {
        res.setHeader('Cache-Control', 'no-store');
        const token = typeof req.cookies?.[cookieName] === 'string' ? req.cookies[cookieName] as string : '';
        const principal = await resolve(token);
        if (!principal) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
        if (!hasPermission(principal.roles, permission)) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Forbidden.' } });
        res.locals.principal = principal;
        return next();
      };
    }
  };
}

/** For future domain endpoints: membership and grants are read on each request.
 * The domain MUST additionally enforce resource scope, workflow, privacy and concurrency. */
export function createAdminPermissionCheck(pool: Pool) {
  return async (userId: string, permission: AdminPermission): Promise<boolean> => {
    if (!isAdminPermission(permission)) return false;
    const [rows] = await pool.execute<RowDataPacket[]>("SELECT 1 FROM admin_permission_grants g JOIN user_role_assignments r ON r.user_id=g.user_id AND r.role_id='admin' JOIN users u ON u.id=g.user_id AND u.account_status='active' WHERE g.user_id=? AND g.permission=? LIMIT 1", [userId, permission]);
    return rows.length === 1;
  };
}
