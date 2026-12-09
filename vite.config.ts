/**
 * Vite and Vitest config: dev proxies to the gateway, chunking, the version stamp and test
 * settings.
 */

/// <reference types="vitest/config" />
// Vitest reads this same config, so test setup lives here too (no separate vitest.config.ts).
import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';
import { readFileSync, writeFileSync } from 'fs';

// Read the package version at build time so it can be baked into the bundle (surfaced in the site
// footer via the __APP_VERSION__ global defined below).
// Source of truth: ./version.json (semver); package.json mirrors it.
const versionInfo = JSON.parse(readFileSync(path.resolve(__dirname, 'version.json'), 'utf-8')) as {
  name: string;
  version: string;
};

/** Emit public+dist version.json (adds built_at) for machine-readable health probes. */
function emitVersionJson(): Plugin {
  const payload = () =>
    JSON.stringify(
      {
        name: versionInfo.name,
        version: versionInfo.version,
        built_at: new Date().toISOString(),
      },
      null,
      2,
    );

  return {
    name: 'emit-version-json',
    buildStart() {
      writeFileSync(path.resolve(__dirname, 'public/version.json'), payload() + '\n');
    },
    writeBundle(options) {
      const outDir = options.dir || path.resolve(__dirname, 'dist');
      writeFileSync(path.join(outDir, 'version.json'), payload() + '\n');
    },
  };
}

/**
 * Manual salt baked into every built asset filename. Bump it to force ALL asset URLs to change on
 * the next build, which is the escape hatch for cache poisoning: if a browser or CDN edge cached
 * HTML under a `.js` URL (the SPA fallback served for a missing chunk hash during a deploy — see
 * public/_headers and src/lib/chunkReload.ts), the old URL is simply never referenced again, so a
 * fresh copy must be fetched. Normal content-hashing still handles day-to-day cache busting; only
 * bump this when you need to guarantee no client can reuse a previously-cached asset URL.
 */
const ASSET_BUILD = 'b2';

const stagingAccessHeaders: Record<string, string> =
  process.env.CF_ACCESS_CLIENT_ID && process.env.CF_ACCESS_CLIENT_SECRET
    ? {
        'CF-Access-Client-Id': process.env.CF_ACCESS_CLIENT_ID,
        'CF-Access-Client-Secret': process.env.CF_ACCESS_CLIENT_SECRET,
      }
    : {};

export default defineConfig({
  plugins: [react(), emitVersionJson()],
  // Compile-time constant replaced by Rollup; shown in the footer so the deployed version is visible.
  define: {
    __APP_VERSION__: JSON.stringify(versionInfo.version),
    // Staging-only preview panel: compiled out of production (`main`) Cloudflare builds.
    __PREVIEW_PANEL__: JSON.stringify(process.env.CF_PAGES_BRANCH !== 'main'),
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    exclude: ['**/node_modules/**', '**/dist/**', '**/e2e/**', '**/.claude/**', 'archive/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'html', 'lcov'],
      reportsDirectory: './coverage',
      // Unit-tested surface only. Page/view shells (~23k lines) are exercised by
      // Playwright smoke, which does not feed this Vitest report — including them
      // makes "5% coverage" look like a regression when it's just untested UI weight.
      include: [
        'src/lib/**/*.{ts,tsx}',
        'src/hooks/**/*.{ts,tsx}',
        'src/contexts/**/*.{ts,tsx}',
        'src/App.tsx',
      ],
      exclude: ['src/main.tsx', 'src/vite-env.d.ts', 'src/**/*.test.{ts,tsx}', 'src/test/**'],
    },
  },
  build: {
    // Route-level code splitting keeps most chunks small; the largest remaining
    // chunk is Three.js, which only loads on the 3D forge pages.
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        // ASSET_BUILD is a manual salt in every filename so poisoned cache URLs can't be reused
        // (see the ASSET_BUILD comment above). [hash] still provides normal content-based busting.
        entryFileNames: `assets/[name]-${ASSET_BUILD}-[hash].js`,
        chunkFileNames: `assets/[name]-${ASSET_BUILD}-[hash].js`,
        assetFileNames: `assets/[name]-${ASSET_BUILD}-[hash][extname]`,
        // Split large, independently-cacheable vendor libraries into their own
        // chunks so a change in app code doesn't bust the whole vendor cache and
        // heavy libs load only where they're used.
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-three': ['three'],
          'vendor-r3f': ['@react-three/fiber'],
          'vendor-chart': ['chart.js'],
          'vendor-query': ['@tanstack/react-query'],
        },
      },
    },
  },
  server: {
    port: 3001,
    // Staging sits behind Cloudflare Access; `npm run dev:doppler` supplies its service token.
    proxy: {
      // Every API base goes to the staging API (ironforged-services).
      // Local/dev always talks to the isolated development API (not production).
      '/auth-proxy': {
        target: 'https://api.ironforged.dev',
        changeOrigin: true,
        secure: true,
        headers: stagingAccessHeaders,
        rewrite: (requestPath) => requestPath.replace(/^\/auth-proxy/, ''),
      },
      '/api-proxy': {
        target: 'https://api.ironforged.dev',
        changeOrigin: true,
        secure: true,
        headers: stagingAccessHeaders,
        rewrite: (requestPath) => requestPath.replace(/^\/api-proxy/, ''),
      },
      '/attendance-proxy': {
        target: 'https://api.ironforged.dev',
        changeOrigin: true,
        secure: true,
        headers: stagingAccessHeaders,
        rewrite: (requestPath) => requestPath.replace(/^\/attendance-proxy/, ''),
      },
    },
  },
});
