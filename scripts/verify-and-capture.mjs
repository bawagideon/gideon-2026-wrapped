import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire('C:/Users/DELL/Desktop/my-3d-portfolio-main/package.json');
const { chromium } = require('playwright');

const ROOT = 'c:/Users/DELL/Documents/New folder';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};

function startStaticServer(dir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanPath = (req.url || '/').split('?')[0];
      let filePath = path.join(dir, cleanPath === '/' ? 'index.html' : cleanPath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(dir, 'index.html');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function runAudit() {
  const { server, port } = await startStaticServer(ROOT);
  const baseUrl = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch({ headless: true });

  try {
    // 1. Desktop audit + Cover & OG image capture
    const desktopCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const desktopPage = await desktopCtx.newPage();
    const desktopErrors = [];
    desktopPage.on('pageerror', (e) => desktopErrors.push(e.message));
    desktopPage.on('console', (m) => {
      if (m.type() === 'error') desktopErrors.push(m.text());
    });

    await desktopPage.goto(baseUrl, { waitUntil: 'networkidle' });
    const desktopOverflow = await desktopPage.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    const imgStats = await desktopPage.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll('img'));
      const loaded = imgs.filter((img) => img.complete && img.naturalWidth > 0).length;
      return { total: imgs.length, loaded };
    });

    // Capture 1800x1200 (exact 3:2) Handshake Cover Image
    const coverCtx = await browser.newContext({ viewport: { width: 1800, height: 1200 }, deviceScaleFactor: 1 });
    const coverPage = await coverCtx.newPage();
    await coverPage.goto(`${baseUrl}/?cover=1`, { waitUntil: 'networkidle' });
    await coverPage.waitForTimeout(400);
    await coverPage.screenshot({ path: path.join(ROOT, 'submission/handshake-cover-1800x1200.png'), type: 'png' });
    await coverCtx.close();

    // Capture 1200x630 Open Graph Preview Image
    const ogCtx = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    const ogPage = await ogCtx.newPage();
    await ogPage.goto(`${baseUrl}/?cover=1`, { waitUntil: 'networkidle' });
    await ogPage.waitForTimeout(400);
    await ogPage.screenshot({ path: path.join(ROOT, 'assets/og-cover.png'), type: 'png' });
    await ogCtx.close();
    await desktopCtx.close();

    // 2. Mobile Visitor Audit (390x844 touch device)
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const mobilePage = await mobileCtx.newPage();
    const mobileErrors = [];
    mobilePage.on('pageerror', (e) => mobileErrors.push(e.message));
    mobilePage.on('console', (m) => {
      if (m.type() === 'error') mobileErrors.push(m.text());
    });

    await mobilePage.goto(baseUrl, { waitUntil: 'networkidle' });

    // Check overflow at every single section
    let mobileOverflow = false;
    const sectionIds = ['#hero', '#moment-1', '#moment-2', '#moment-3', '#moment-4', '#moment-5', '#moment-6', '#moment-7', '#finale'];
    for (const sel of sectionIds) {
      await mobilePage.locator(sel).scrollIntoViewIfNeeded();
      await mobilePage.waitForTimeout(150);
      const ov = await mobilePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      if (ov) {
        mobileOverflow = true;
        console.error(`Overflow detected on mobile at ${sel}`);
      }
    }

    // Check minimum body font size
    const minFontCheck = await mobilePage.evaluate(() => {
      const p = document.querySelector('.moment-line');
      return p ? parseFloat(getComputedStyle(p).fontSize) : 0;
    });

    // Test interactive Tap-to-Reveal on Moment 1
    await mobilePage.locator('#moment-1').scrollIntoViewIfNeeded();
    await mobilePage.locator('[data-reveal-toggle="moment-1"]').tap();
    await mobilePage.waitForTimeout(200);
    const revealExpanded = await mobilePage.locator('[data-reveal-card="moment-1"]').getAttribute('aria-expanded');
    const drawerVisible = await mobilePage.locator('#drawer-moment-1').isVisible();
    const overflowAfterReveal = await mobilePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);

    // Capture clean mobile hero preview at exact top of page
    await mobilePage.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await mobilePage.waitForTimeout(200);
    await mobilePage.screenshot({ path: path.join(ROOT, 'submission/mobile-preview-390x844.png'), type: 'png' });
    // Also capture Moment 1 expanded on mobile
    await mobilePage.locator('#moment-1').scrollIntoViewIfNeeded();
    await mobilePage.waitForTimeout(200);
    await mobilePage.screenshot({ path: path.join(ROOT, 'submission/mobile-moment1-reveal.png'), type: 'png' });

    // Test Reaction + Poll + 2027 Capsule persistence across page.reload()
    const beforeReactText = await mobilePage.locator('[data-moment-id="moment-1"][data-reaction-key="shipped"] .react-count').innerText();
    await mobilePage.locator('[data-moment-id="moment-1"][data-reaction-key="shipped"]').tap();
    const afterReactText = await mobilePage.locator('[data-moment-id="moment-1"][data-reaction-key="shipped"] .react-count').innerText();

    await mobilePage.locator('#finale').scrollIntoViewIfNeeded();
    await mobilePage.locator('[data-poll-id="deep-roots"]').tap();
    await mobilePage.fill('#capsule-input', 'Ship voice-guided chord ear trainer in 2027');
    await mobilePage.click('#capsule-form button[type="submit"]');

    await mobilePage.reload({ waitUntil: 'networkidle' });
    const reloadedReactText = await mobilePage.locator('[data-moment-id="moment-1"][data-reaction-key="shipped"] .react-count').innerText();
    const reloadedPollChecked = await mobilePage.locator('[data-poll-id="deep-roots"]').getAttribute('aria-checked');
    const capsuleListText = await mobilePage.locator('#capsule-list').innerText();

    const persistenceOk =
      Number(afterReactText) === Number(beforeReactText) + 1 &&
      reloadedReactText === afterReactText &&
      reloadedPollChecked === 'true' &&
      capsuleListText.includes('Ship voice-guided chord ear trainer in 2027');

    // Also test 320px ultra-narrow phone width
    await mobilePage.setViewportSize({ width: 320, height: 640 });
    await mobilePage.waitForTimeout(150);
    const narrowOverflow = await mobilePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);

    await mobileCtx.close();

    console.log(`DESKTOP_OVERFLOW=${desktopOverflow}`);
    console.log(`MOBILE_OVERFLOW=${mobileOverflow || overflowAfterReveal}`);
    console.log(`NARROW_320_OVERFLOW=${narrowOverflow}`);
    console.log(`MIN_BODY_FONT_PX=${minFontCheck}`);
    console.log(`IMAGES_LOADED=${imgStats.loaded}/${imgStats.total}`);
    console.log(`PHOTO_REVEAL_OK=${revealExpanded === 'true' && drawerVisible}`);
    console.log(`PERSISTENCE_AFTER_RELOAD_OK=${persistenceOk}`);
    console.log(`CONSOLE_ERRORS=${desktopErrors.length + mobileErrors.length}`);
    console.log(`COVER_1800x1200_SAVED=${fs.existsSync(path.join(ROOT, 'submission/handshake-cover-1800x1200.png'))}`);
    console.log(`OG_1200x630_SAVED=${fs.existsSync(path.join(ROOT, 'assets/og-cover.png'))}`);

    if (
      desktopOverflow ||
      mobileOverflow ||
      overflowAfterReveal ||
      narrowOverflow ||
      imgStats.loaded !== imgStats.total ||
      revealExpanded !== 'true' ||
      !drawerVisible ||
      !persistenceOk ||
      desktopErrors.length + mobileErrors.length > 0
    ) {
      console.error('Desktop errors:', desktopErrors);
      console.error('Mobile errors:', mobileErrors);
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    server.close();
  }
}

runAudit().catch((err) => {
  console.error(err);
  process.exit(1);
});
