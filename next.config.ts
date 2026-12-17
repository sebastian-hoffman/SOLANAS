import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Panel de gestión: todo se renderiza por request (datos privados por usuario).
  experimental: {
    // Fotos de celular y facturas en PDF pueden pesar varios MB.
    serverActions: { bodySizeLimit: "20mb" },
    proxyClientMaxBodySize: "20mb",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
