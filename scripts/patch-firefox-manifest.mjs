import { readFileSync, writeFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = resolve(rootDir, 'dist', 'manifest.json');

const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));

if (manifest.background?.service_worker) {
  manifest.background.scripts = [manifest.background.service_worker];
  delete manifest.background.service_worker;
}

if (manifest.author && typeof manifest.author === 'object') {
  manifest.author = manifest.author.email ?? 'developer@example.com';
}

if (manifest.web_accessible_resources) {
  for (const war of manifest.web_accessible_resources) {
    delete war.use_dynamic_url;
  }
}

const id = '{4a2f8e1c-3d5b-4e7f-9c0d-1b2a3c4d5e6f}';
manifest.browser_specific_settings ??= {};
manifest.browser_specific_settings.gecko ??= {};
manifest.browser_specific_settings.gecko.id = id;
manifest.browser_specific_settings.gecko.strict_min_version ??= '120.0';

writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
