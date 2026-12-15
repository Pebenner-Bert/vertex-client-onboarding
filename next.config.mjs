/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ["box-node-sdk"]
  }
};
export default nextConfig;
