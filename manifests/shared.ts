import packageJson from '../package.json';

export const sharedManifest = {
  manifest_version: 3,
  name: 'LinkedIn AI Slop Detector',
  version: packageJson.version,
  description:
    'Detect AI-generated writing patterns on LinkedIn posts. Runs entirely locally — no APIs, no telemetry.',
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
};
