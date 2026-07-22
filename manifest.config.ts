import chromeManifest from './manifests/chrome';
import firefoxManifest from './manifests/firefox';

const target = process.env.VITE_TARGET || 'chrome';
export default target === 'firefox' ? firefoxManifest : chromeManifest;
