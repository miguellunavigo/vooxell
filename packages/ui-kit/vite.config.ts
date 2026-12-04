/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/**
 * Compila el kit en modo librería (ESM + CJS) con React como dependencia externa
 * (peerDependency): la aplicación aporta su propia copia de React.
 */
export default defineConfig({
  plugins: [react()],
  css: {
    modules: {
      // Prefijo "uk-" para evitar choques con las clases de la aplicación.
      generateScopedName: 'uk-[local]-[hash:base64:5]',
      localsConvention: 'camelCaseOnly',
    },
  },
  build: {
    lib: {
      entry: fileURLToPath(new URL('./src/index.ts', import.meta.url)),
      formats: ['es', 'cjs'],
      fileName: (format) => (format === 'es' ? 'ui-kit.js' : 'ui-kit.cjs'),
      cssFileName: 'ui-kit',
    },
    rollupOptions: {
      external: ['react', 'react-dom', 'react/jsx-runtime'],
      output: {
        // Los componentes tienen interactividad (onClick, callbacks): en el App Router
        // de Next.js deben ser Client Components. Rollup elimina las directivas de
        // cada módulo al empaquetar, así que se agrega una sola al inicio del bundle.
        banner: "'use client';",
      },
    },
    sourcemap: true,
    emptyOutDir: true,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
  },
});
