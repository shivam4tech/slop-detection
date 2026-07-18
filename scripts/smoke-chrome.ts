/**
 * End-to-end Chrome smoke test with the unpacked extension.
 *
 * Chrome 137+ branded builds removed `--load-extension`. Puppeteer 24+
 * supports `enableExtensions: [path]` which uses CDP Extensions.loadUnpacked.
 *
 * Run: npx tsx scripts/smoke-chrome.ts
 */

import { createServer } from 'node:http';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
  cpSync,
} from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const rootDir = dirname(fileURLToPath(import.meta.url));
const distDir = join(rootDir, '../dist');
const fixturePath = join(rootDir, '../tests/fixtures/linkedin-feed-2026.html');

if (!existsSync(join(distDir, 'manifest.json'))) {
  console.error('dist/ missing — run npm run build first');
  process.exit(1);
}

const fixtureHtml = readFileSync(fixturePath, 'utf8');

/**
 * Runs the Chrome extension E2E smoke test.
 */
async function main(): Promise<void> {
  const server = createServer((req, res) => {
    if (req.url?.startsWith('/feed')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(fixtureHtml);
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ok');
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('failed to bind server');
  }
  const fixtureUrl = `http://127.0.0.1:${address.port}/feed/`;

  const tempDist = mkdtempSync(join(tmpdir(), 'slop-dist-'));
  cpSync(distDir, tempDist, { recursive: true });

  const manifestPath = join(tempDist, 'manifest.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
    content_scripts: Array<{ matches: string[] }>;
    host_permissions?: string[];
    web_accessible_resources?: Array<{ matches: string[]; resources: string[] }>;
  };
  for (const cs of manifest.content_scripts) {
    cs.matches.push('http://127.0.0.1/*');
  }
  manifest.host_permissions = [...(manifest.host_permissions ?? []), 'http://127.0.0.1/*'];
  for (const war of manifest.web_accessible_resources ?? []) {
    if (!war.matches.includes('http://127.0.0.1/*')) {
      war.matches.push('http://127.0.0.1/*');
    }
  }
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

  console.log('Launching Chrome with enableExtensions…');
  console.log('  extension:', tempDist);
  console.log('  fixture:', fixtureUrl);

  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    // Puppeteer CDP path — required on Chrome 137+ branded builds.
    enableExtensions: [tempDist],
    args: ['--no-first-run', '--no-default-browser-check', '--disable-gpu', '--window-size=1280,800'],
  });

  await sleep(2000);

  const targets = browser.targets();
  console.log(
    'browser targets:',
    targets.map((t) => `${t.type()}:${t.url().slice(0, 120)}`),
  );

  const page = await browser.newPage();
  const consoleLines: string[] = [];
  const invalidUrls: string[] = [];
  const cdp = await page.createCDPSession();
  await cdp.send('Network.enable');
  await cdp.send('Debugger.enable');
  cdp.on('Network.requestWillBeSent', (params) => {
    if (params.request.url.includes('chrome-extension://invalid')) {
      invalidUrls.push(params.request.url);
    }
  });
  page.on('console', (msg) => {
    const text = `[${msg.type()}] ${msg.text()}`;
    consoleLines.push(text);
    if (text.includes('SlopDetector') || msg.type() === 'error') {
      console.log('PAGE LOG:', text);
    }
  });
  page.on('pageerror', (err) => {
    console.error('PAGE ERROR:', err.message);
    consoleLines.push(`ERROR ${err.message}`);
  });
  page.on('requestfailed', (req) => {
    const url = req.url();
    if (url.includes('chrome-extension://') || url.includes('assets/')) {
      console.log('REQ FAIL:', url.slice(0, 180), req.failure()?.errorText);
    }
  });

  await page.goto(fixtureUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });

  try {
    await page.waitForFunction(
      () => document.querySelectorAll('.slop-badge, .slop-test-badge').length > 0,
      { timeout: 20000 },
    );
  } catch {
    console.warn('waitForFunction timed out — collecting diagnostics');
  }

  // Simulate infinite-scroll style mutations (same path as LinkedIn feed).
  for (let i = 0; i < 4; i += 1) {
    await page.evaluate((n) => {
      const main = document.querySelector('[data-testid="mainFeed"]') || document.body;
      const el = document.createElement('div');
      el.setAttribute('data-view-name', 'feed-full-update');
      el.setAttribute('componentkey', `expandedSCROLL${n}FeedType_MAIN_FEED_RELEVANCE`);
      el.innerHTML = `<div data-testid="expandable-text-box">Here's the thing unlock elevate ${n}. ${'word '.repeat(20)}</div>`;
      main.appendChild(el);
    }, i);
    await new Promise((r) => setTimeout(r, 500));
  }

  const diagnostics = await page.evaluate(() => ({
    testBadges: document.querySelectorAll('.slop-test-badge').length,
    aiBadges: document.querySelectorAll('.slop-badge').length,
    scanned: document.querySelectorAll('[data-slop-scanned]').length,
    posts: document.querySelectorAll(
      '[data-view-name="feed-full-update"], div[data-id], .feed-shared-update-v2',
    ).length,
    href: location.href,
  }));
  console.log('diagnostics:', diagnostics);
  console.log(
    'slop logs:',
    consoleLines.filter((l) => l.includes('SlopDetector')).slice(0, 40),
  );
  console.log('invalid extension URL count:', invalidUrls.length);

  await browser.close();
  server.close();
  rmSync(tempDist, { recursive: true, force: true });

  if (invalidUrls.length > 0) {
    console.error('FAIL: chrome-extension://invalid/ requests detected', invalidUrls);
    process.exit(1);
  }

  if (diagnostics.aiBadges < 1 && diagnostics.testBadges < 1) {
    console.error('FAIL: no badges injected');
    console.error('all logs:', consoleLines.slice(0, 80));
    process.exit(1);
  }

  if (diagnostics.scanned < 1) {
    console.error('FAIL: no posts marked scanned');
    process.exit(1);
  }

  console.log('OK: extension injected badges; no chrome-extension://invalid/ requests');
  process.exit(0);
}

/**
 * Sleep helper.
 *
 * @param ms - Milliseconds
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
