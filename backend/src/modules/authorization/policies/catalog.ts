/** Catalog entries are capabilities, not endpoints. Future domain services must enforce
 * their own object, privacy and workflow policies before using any granted capability. */
export const ADMIN_PERMISSIONS = [
  'users:read', 'teachers:read', 'courses:read', 'articles:read',
  'website:read', 'media:read', 'tickets:read', 'roadmaps:read', 'reports:read',
  'admins:read', 'access-audit:read',
  'users:contacts:read', 'orders:read', 'payments:read', 'wallets:read',
  'users:update', 'users:suspend', 'users:sessions:revoke', 'users:delete',
  'comments:podcasts:moderate', 'comments:articles:moderate', 'teachers:review', 'courses:update', 'courses:approve',
  'articles:update', 'articles:approve', 'articles:delete', 'articles:edit-others', 'podcasts:update', 'podcasts:approve', 'podcasts:delete', 'podcasts:edit-others',
  'website:update', 'media:manage', 'tickets:reply', 'notifications:send', 'notifications:delete',
  'teacher-content:delegate'
] as const;
export type AdminPermission = typeof ADMIN_PERMISSIONS[number];
export const DEFAULT_ADMIN_PERMISSIONS: readonly AdminPermission[] = [
  'users:read', 'teachers:read', 'courses:read', 'articles:read',
  'website:read', 'media:read', 'tickets:read', 'roadmaps:read', 'reports:read'
];
const known = new Set<string>(ADMIN_PERMISSIONS);
export function isAdminPermission(value: unknown): value is AdminPermission {
  return typeof value === 'string' && known.has(value);
}
/** Unknown and duplicate keys fail closed. Ordering is canonical for reproducible audit. */
export function normalizeAdminPermissions(value: unknown): AdminPermission[] | null {
  if (!Array.isArray(value) || value.length > ADMIN_PERMISSIONS.length || value.some(p => !isAdminPermission(p))) return null;
  const set = new Set(value as AdminPermission[]);
  if (set.size !== value.length) return null;
  return ADMIN_PERMISSIONS.filter(p => set.has(p));
}
