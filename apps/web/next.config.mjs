/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@mailpilot/database", "@mailpilot/shared"],
  eslint: {
    ignoreDuringBuilds: true,
  },
  experimental: {
    serverComponentsExternalPackages: ["imapflow", "mailparser", "nodemailer", "bullmq", "ioredis"],
  },
};

export default nextConfig;
