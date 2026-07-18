import { defineConfig } from 'vite';
import { crx } from '@crxjs/vite-plugin';
import path from 'path';
import { fileURLToPath } from 'url';
import manifest from './manifest.config';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

/**
 * Vite + CRXJS build for Manifest V3.
 *
 * Important production choices:
 * - sourcemap: false — CRXJS publishes *.map into web_accessible_resources.
 *   With DevTools open on LinkedIn, Chrome then tries to fetch map "sources"
 *   (../../src/...), which are not packaged. Denied WAR fetches are rewritten
 *   as GET chrome-extension://invalid/ and spam the console on every scroll
 *   when the content script logs (stack-trace resolution).
 * - modulePreload: false — prevents Vite from emitting absolute /assets/*
 *   <link rel="modulepreload"> tags and the modulepreload polyfill (which
 *   installs a document-wide MutationObserver + fetch). Both are footguns in
 *   Chrome-extension pages.
 */
export default defineConfig({
  plugins: [crx({ manifest })],
  resolve: {
    alias: {
      '@': path.resolve(rootDir, 'src'),
    },
  },
  build: {
    minify: true,
    sourcemap: false,
    modulePreload: false,
  },
});
