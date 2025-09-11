/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  images: {
    formats: ['image/webp', 'image/avif'],
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  eslint: {
    ignoreDuringBuilds: false,
  },
  webpack: (config, { isServer }) => {
    // Exclude ExcelJS from server-side bundling to avoid vendor-chunks issues
    if (isServer) {
      config.externals = config.externals || [];
      config.externals.push('exceljs');
    }
    return config;
  },
}

module.exports = nextConfig