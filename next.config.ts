import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Panel de gestión: todo se renderiza por request (datos privados por usuario).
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
