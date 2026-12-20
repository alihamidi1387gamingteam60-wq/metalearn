// Server-side proxy only. Browser code always uses same-origin /api/v1 URLs.
const backendUrl = new URL(process.env.BACKEND_INTERNAL_URL || 'http://127.0.0.1:4000');
if (!['http:', 'https:'].includes(backendUrl.protocol) || backendUrl.username || backendUrl.password || backendUrl.pathname !== '/' || backendUrl.search || backendUrl.hash) {
  throw new Error('BACKEND_INTERNAL_URL must be an HTTP(S) origin without credentials or a path.');
}
/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  allowedDevOrigins: ['localhost', '127.0.0.1', '*.e2b.app'],
  // The development badge of Next.js sits in a bottom corner, on top of the settings gear; errors still show in the terminal and the browser console.
  devIndicators: false,
  images: {
    formats: ['image/avif', 'image/webp']
  },
  async rewrites() {
    return [{ source: '/api/v1/:path*', destination: `${backendUrl.origin}/api/v1/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }
        ]
      }
    ];
  }
};

export default nextConfig;
