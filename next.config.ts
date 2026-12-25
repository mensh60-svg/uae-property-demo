import type { NextConfig } from 'next';
const config: NextConfig = {
  poweredByHeader: false,
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  distDir: process.env.NEXT_PUBLIC_STATIC_DEMO === '1' ? '.next-static' : '.next',
  experimental: { serverActions: { bodySizeLimit: '60mb',
    // Codespaces forwards the app through its own address; nothing extra is trusted elsewhere.
    allowedOrigins: process.env.CODESPACES ? ['localhost:3000', '*.app.github.dev'] : undefined } },
  async redirects() { return [{ source: '/', destination: '/en', permanent: false }]; },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
    ] }];
  },
};
export default config;
