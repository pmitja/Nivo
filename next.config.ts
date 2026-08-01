import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Vercelov output tracing pri native paketu Sharp ni vključil spremljajoče
  // knjižnice libvips. Brez nje so server actions sesule celotno dashboard pot.
  outputFileTracingIncludes: {
    "/*": [
      "./node_modules/sharp/**/*",
      "./node_modules/@img/sharp-linux-x64/**/*",
      "./node_modules/@img/sharp-libvips-linux-x64/**/*",
    ],
  },
  async redirects() {
    return [
      { source: "/sl", destination: "/", permanent: true },
      { source: "/services", destination: "/en/services", permanent: true },
      { source: "/how-it-works", destination: "/en/how-it-works", permanent: true },
      { source: "/pricing", destination: "/en/pricing", permanent: true },
      { source: "/contact", destination: "/en/contact", permanent: true },
      { source: "/contractors", destination: "/en/contractors", permanent: true },
      { source: "/contractors/:trade", destination: "/en/contractors/:trade", permanent: true },
    ];
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "16mb",
    },
  },
};

export default nextConfig;
