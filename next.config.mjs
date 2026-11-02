import { fileURLToPath } from 'node:url';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.js');

// Host, gift and user images are served by the backend under /storage, so next/image must be allowed to load them.
const backendImagePatterns = [];
if (process.env.NEXT_PUBLIC_BASE_URL) {
  try {
    const { protocol, hostname, port } = new URL(process.env.NEXT_PUBLIC_BASE_URL);
    backendImagePatterns.push({ protocol: protocol.replace(':', ''), hostname, port, pathname: '/**' });
  } catch {
    // invalid URL: leave the list empty
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  turbopack: { root: fileURLToPath(new URL('.', import.meta.url)) },
  reactStrictMode: true,

  experimental: {
    externalDir: true,
  },

  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/firebase-messaging-sw.js",
          destination: "/api/messaging-service-worker",
        },
      ],
    };
  },
  images: {
    remotePatterns: [
      ...backendImagePatterns,
      { protocol: 'https', hostname: 'images.pexels.com', pathname: '/**' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com', pathname: '/**' },
    ],
  },
};

export default withNextIntl(nextConfig);
