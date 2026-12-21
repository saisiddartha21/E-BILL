/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Keep heavy server-only packages out of the webpack bundle; Vercel
    // traces them into the API functions that actually use them.
    serverComponentsExternalPackages: ['pdfmake', 'pdf-parse'],
    // NOTE: no outputFileTracingIncludes for prisma/dev.db. Production
    // data lives in Turso (DATABASE_URL=libsql://...), so bundling the
    // SQLite file into every API function only bloats function size —
    // that size pressure is what exhausted the old Zoho free tier.
  },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
      };
    }
    return config;
  },
  images: {
    remotePatterns: [],
  },
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'same-origin' },
        { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
      ],
    }];
  },
};

module.exports = nextConfig;
