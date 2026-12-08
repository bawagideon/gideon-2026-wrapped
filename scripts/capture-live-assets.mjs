import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire('C:/Users/DELL/Desktop/my-3d-portfolio-main/package.json');
const { chromium } = require('playwright');

const WORKSPACE = 'c:/Users/DELL/Documents/New folder';
const PORTFOLIO_ASSETS = 'c:/Users/DELL/Desktop/my-3d-portfolio-main/public/assets';
const ASSETS_DIR = path.join(WORKSPACE, 'assets');

const targets = [
  {
    name: 'moment-02-storefronts.png',
    urls: ['https://lamss-luxe.vercel.app'],
    fallback: path.join(PORTFOLIO_ASSETS, 'vibey-commerce.png'),
  },
  {
    name: 'moment-06-jibor-cutline.png',
    urls: ['https://jibor-savings.vercel.app', 'https://cutline-rho-umber.vercel.app'],
    fallback: path.join(PORTFOLIO_ASSETS, 'aura-b2b.png'),
  },
  {
    name: 'moment-07-deep-roots.png',
    urls: ['https://deep-roots-neon.vercel.app', 'https://bible-rhema-ai.vercel.app'],
    fallback: path.join(PORTFOLIO_ASSETS, 'bible-rhema.png'),
  },
];

async function capture() {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
    });

    for (const item of targets) {
      const outPath = path.join(ASSETS_DIR, item.name);
      let captured = false;

      for (const url of item.urls) {
        const page = await context.newPage();
        try {
          console.log(`Attempting live capture: ${url}`);
          const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 12000 });
          if (resp && resp.status() < 400) {
            await page.waitForTimeout(1800);
            const title = await page.title();
            const bodyTextLen = await page.evaluate(() => (document.body?.innerText || '').trim().length);
            if (bodyTextLen > 40) {
              await page.screenshot({ path: outPath, type: 'png' });
              console.log(`Captured ${item.name} from ${url} (title="${title}")`);
              captured = true;
              await page.close();
              break;
            }
          }
        } catch (err) {
          console.warn(`Live capture failed for ${url}: ${err.message}`);
        }
        await page.close();
      }

      if (!captured) {
        if (fs.existsSync(item.fallback)) {
          fs.copyFileSync(item.fallback, outPath);
          console.log(`Used fallback asset for ${item.name}: ${item.fallback}`);
        } else {
          throw new Error(`No fallback found for ${item.name}`);
        }
      }
    }
  } finally {
    await browser.close();
  }
}

capture().catch((err) => {
  console.error(err);
  process.exit(1);
});
