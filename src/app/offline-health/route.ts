/** Public, side-effect-free reachability probe. It never accesses user data or the database. */
export function GET() {
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store, max-age=0', 'X-Offline-Probe': 'metalearn' } });
}
