/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['three'],
  experimental: {
    serverComponentsExternalPackages: ['pdf-parse']
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'i.ytimg.com',
        pathname: '/**'
      }
    ]
  },
  webpack(config, { dev }) {
    config.resolve = config.resolve || {};
    config.resolve.alias = {
      ...config.resolve.alias,
      canvas: false,
    };
    if (dev) {
      config.output = config.output || {};
      config.output.chunkLoadTimeout = 120000;
      config.watchOptions = {
        ...config.watchOptions,
        ignored: [
          '**/node_modules/**',
          '**/.git/**',
          '**/.next/**',
          '**/.tmp-voice-repo/**',
        ],
      };
    }
    return config;
  },
};

export default nextConfig;
