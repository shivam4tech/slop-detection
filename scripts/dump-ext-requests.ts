/**
 * Dump all chrome-extension requests and DOM link/script hrefs after injection.
 */
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, writeFileSync, cpSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const rootDir = dirname(fileURLToPath(import.meta.url));
const distDir = join(rootDir, '../dist');
const fixtureHtml = readFileSync(join(rootDir, '../tests/fixtures/linkedin-feed-2026.html'), 'utf8');

async function main(): Promise<void> {
  const server = createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(fixtureHtml);
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as { port: number }).port;

  const tempDist = mkdtempSync(join(tmpdir(), 'slop-dist-'));
  cpSync(distDir, tempDist, { recursive: true });
  const mp = join(tempDist, 'manifest.json');
  const m = JSON.parse(readFileSync(mp, 'utf8')) as {
    content_scripts: Array<{ matches: string[] }>;
    host_permissions: string[];
    web_accessible_resources: Array<{ matches: string[]; resources: string[] }>;
  };
  for (const cs of m.content_scripts) cs.matches.push('http://127.0.0.1/*');
  m.host_permissions.push('http://127.0.0.1/*');
  for (const w of m.web_accessible_resources) w.matches.push('http://127.0.0.1/*');
  writeFileSync(mp, JSON.stringify(m, null, 2));

  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    enableExtensions: [tempDist],
    args: ['--no-first-run', '--disable-gpu'],
  });
  const page = await browser.newPage();
  const cdp = await page.createCDPSession();
  await cdp.send('Network.enable');
  const allExt: string[] = [];
  cdp.on('Network.requestWillBeSent', (p) => {
    if (p.request.url.startsWith('chrome-extension://')) {
      allExt.push(p.request.url);
    }
  });

  await page.goto(`http://127.0.0.1:${port}/feed/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelectorAll('.slop-badge').length > 0, {
    timeout: 15000,
  });

  const domLinks = await page.evaluate(() => ({
    links: [...document.querySelectorAll('link')].map((l) => ({ rel: l.rel, href: l.href })),
    scripts: [...document.querySelectorAll('script')].map((s) => s.src).filter(Boolean),
    stylesheets: [...document.styleSheets].map((s) => s.href),
  }));

  console.log('ext requests:\n', allExt.join('\n'));
  console.log('dom:', JSON.stringify(domLinks, null, 2));

  await browser.close();
  server.close();
  rmSync(tempDist, { recursive: true, force: true });
}

void main();
