import { defineManifest } from '@crxjs/vite-plugin';
import packageJson from './package.json';

/**
 * Manifest V3 definition for LinkedIn AI Slop Detector.
 * Kept as TypeScript so version stays in sync with package.json.
 *
 * TODO(v2): Add Firefox/Edge browser_specific_settings when multi-browser support lands.
 */
export default defineManifest({
  manifest_version: 3,
  name: 'LinkedIn AI Slop Detector',
  version: packageJson.version,
  description:
    'Detect AI-generated writing patterns on LinkedIn posts. Runs entirely locally — no APIs, no telemetry.',
  // Author placeholder — replace before publishing.
  author: {
    email: 'you@example.com',
  },
  icons: {
    '16': 'public/icons/icon16.png',
    '48': 'public/icons/icon48.png',
    '128': 'public/icons/icon128.png',
  },
  action: {
    default_popup: 'src/popup/index.html',
    default_icon: {
      '16': 'public/icons/icon16.png',
      '48': 'public/icons/icon48.png',
      '128': 'public/icons/icon128.png',
    },
    default_title: 'LinkedIn AI Slop Detector',
  },
  options_ui: {
    page: 'src/options/index.html',
    open_in_tab: true,
  },
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },
  content_scripts: [
    {
      matches: ['https://www.linkedin.com/*', 'https://linkedin.com/*'],
      js: ['src/content/index.ts'],
      css: ['src/styles/badge.css', 'src/styles/panel.css'],
      run_at: 'document_idle',
    },
  ],
  permissions: ['storage', 'activeTab'],
  host_permissions: ['https://www.linkedin.com/*', 'https://linkedin.com/*'],
  browser_specific_settings: {
    gecko: {
      id: '{4a2f8e1c-3d5b-4e7f-9c0d-1b2a3c4d5e6f}',
      strict_min_version: '120.0',
    },
  },
});
