/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The sales site is fully static: no server runtime, no login, no data
  // (docs/architecture/site-cabinet-console-plan.md §2).
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  eslint: { ignoreDuringBuilds: true },
  transpilePackages: ['@line-os/tokens'],
};

export default nextConfig;
