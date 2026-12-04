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

/**
 * SVGR: los .svg se importan como componentes React. Se agregan aria-hidden y
 * focusable=false (iconos decorativos) y se conserva el viewBox para escalar con `1em`.
 */
const svgrOptions = {
  icon: true,
  svgProps: { 'aria-hidden': 'true', focusable: 'false' },
  svgoConfig: {
    plugins: [{ name: 'preset-default', params: { overrides: { removeViewBox: false } } }],
  },
};

interface WebpackRule {
  test?: RegExp;
  issuer?: unknown;
  resourceQuery?: RegExp | { not?: RegExp[] };
  exclude?: RegExp;
  use?: unknown;
}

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
  // Webpack (next dev / next build). Patrón recomendado por SVGR para Next: la regla de
  // imágenes de Next también toma los .svg, así que se excluyen de ella y se manejan con SVGR
  // (con `?url` se puede seguir importando un .svg como URL).
  webpack(config: { module: { rules: WebpackRule[] } }) {
    const fileLoaderRule = config.module.rules.find((rule) => rule.test?.test?.('.svg'));
    if (fileLoaderRule) {
      const { resourceQuery } = fileLoaderRule;
      const queriesExcluidas = resourceQuery instanceof RegExp ? [] : (resourceQuery?.not ?? []);
      config.module.rules.push(
        {
          ...fileLoaderRule,
          test: /\.svg$/i,
          resourceQuery: /url/,
        },
        {
          test: /\.svg$/i,
          issuer: fileLoaderRule.issuer,
          resourceQuery: { not: [...queriesExcluidas, /url/] },
          use: [{ loader: '@svgr/webpack', options: svgrOptions }],
        },
      );
      fileLoaderRule.exclude = /\.svg$/i;
    }
    return config;
  },
  // Turbopack (next dev --turbopack), por si se activa.
  turbopack: {
    rules: {
      '*.svg': { loaders: [{ loader: '@svgr/webpack', options: svgrOptions }], as: '*.js' },
    },
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
