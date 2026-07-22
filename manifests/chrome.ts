import { defineManifest } from '@crxjs/vite-plugin';
import { sharedManifest } from './shared';

export default defineManifest({
  ...sharedManifest,
});
