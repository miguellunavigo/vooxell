import path from 'node:path';
import type { NextConfig } from 'next';

/**
 * Ambiente de despliegue: local | qa | production.
 * NODE_ENV solo distingue desarrollo de build de producción; QA y producción
 * usan ambos NODE_ENV=production, por eso se usa APP_ENV para diferenciarlos.
 * La configuración en tiempo de ejecución por ambiente vive en src/config/environments.ts.
 */
const appEnv = process.env.APP_ENV ?? 'local';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  // Genera .next/standalone con un server.js y solo las dependencias necesarias
  // (imagen Docker pequeña, sin node_modules completos).
  output: 'standalone',
  // Monorepo: el trazado de archivos parte de la raíz para incluir el ui-kit.
  outputFileTracingRoot: path.join(__dirname, '../../'),
  reactStrictMode: true,
  poweredByHeader: false,
  // Source maps del navegador solo fuera de producción.
  productionBrowserSourceMaps: appEnv !== 'production',
  // mssql (y su driver tedious) solo corre en el servidor; no se empaqueta.
  serverExternalPackages: ['mssql'],
  logging: appEnv === 'local' ? { fetches: { fullUrl: true } } : undefined,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
