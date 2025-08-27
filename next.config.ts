import type { NextConfig } from 'next';
import path from 'path'; // Import the 'path' module

const nextConfig: NextConfig = {
  webpack: (config) => {
    // Point the alias to our new empty module
    config.resolve.alias.canvas = path.resolve(__dirname, 'lib/mocks/empty-module.ts');
    return config;
  },
  experimental: {
    turbo: {
      resolveAlias: {
        // Point the alias to our new empty module
        canvas: path.resolve(__dirname, 'lib/mocks/empty-module.ts'),
      },
    },
  },
};

export default nextConfig;