import type { NextConfig } from "next";
import { execSync } from "node:child_process";
import pkg from "./package.json";

// Versione e build mostrate in fondo a ogni pagina.
function commit(): string {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA;
  try {
    return execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return "locale";
  }
}

const nextConfig: NextConfig = {
  // L'indicatore di sviluppo copriva la barra di navigazione in basso su telefono (errori e DevTools restano disponibili).
  devIndicators: false,
  env: {
    APP_VERSION: pkg.version,
    APP_COMMIT: commit(),
    APP_BUILT_AT: new Date().toISOString(),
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
