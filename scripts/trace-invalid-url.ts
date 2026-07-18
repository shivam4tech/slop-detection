/**
 * Captures chrome-extension://invalid/ network requests with initiator stacks.
 * Also enables CDP Debugger to force sourcemap resolution.
 *
 * Run: npx tsx scripts/trace-invalid-url.ts
 */

import { createServer } from 'node:http';
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
  cpSync,
  existsSync,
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
 * Entry point.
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
    throw new Error('bind failed');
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

  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    enableExtensions: [tempDist],
    args: ['--no-first-run', '--disable-gpu'],
  });

  const page = await browser.newPage();
  const cdp = await page.createCDPSession();
  await cdp.send('Network.enable');
  await cdp.send('Debugger.enable');

  const interesting: Array<Record<string, unknown>> = [];

  cdp.on('Network.requestWillBeSent', (params) => {
    const url = params.request.url;
    const isInvalid = url.includes('chrome-extension://invalid');
    const isExtSrc =
      url.startsWith('chrome-extension://') &&
      (url.includes('/src/') || url.endsWith('.ts') || url.endsWith('.map'));
    if (isInvalid || isExtSrc) {
      interesting.push({
        url,
        type: params.type,
        initiatorType: params.initiator?.type,
        initiatorUrl: params.initiator?.url,
        stack: params.initiator?.stack?.callFrames?.slice(0, 6),
      });
      console.log('HIT', url);
      console.log(
        '  initiator',
        params.initiator?.type,
        params.initiator?.url?.slice(0, 120),
        JSON.stringify(params.initiator?.stack?.callFrames?.slice(0, 3)),
      );
    }
  });

  await page.goto(fixtureUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelectorAll('.slop-badge').length > 0, {
    timeout: 15000,
  });

  console.log('--- mutations ---');
  for (let i = 0; i < 5; i += 1) {
    await page.evaluate((n) => {
      const main = document.querySelector('[data-testid="mainFeed"]') || document.body;
      const el = document.createElement('div');
      el.setAttribute('data-view-name', 'feed-full-update');
      el.setAttribute('componentkey', `expandedSCROLL${n}FeedType_MAIN_FEED_RELEVANCE`);
      el.style.minHeight = '100px';
      el.innerHTML = `<div data-testid="expandable-text-box">Here's the thing. Let's dive in and unlock potential ${n}. ${'x'.repeat(40)}</div>`;
      main.appendChild(el);
    }, i);
    await new Promise((r) => setTimeout(r, 700));
  }

  console.log('interesting count:', interesting.length);
  console.log(JSON.stringify(interesting, null, 2));

  await browser.close();
  server.close();
  rmSync(tempDist, { recursive: true, force: true });
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
