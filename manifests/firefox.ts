import { defineManifest } from '@crxjs/vite-plugin';
import { sharedManifest } from './shared';

export default defineManifest({
  ...sharedManifest,
  browser_specific_settings: {
    gecko: {
      id: '{4a2f8e1c-3d5b-4e7f-9c0d-1b2a3c4d5e6f}',
      strict_min_version: '120.0',
    },
  },
});
