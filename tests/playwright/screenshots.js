#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const {
  AUTH_STATE, ROUTES, ARTIFACTS, requireAuth, launchOptions, gotoRoute, slug,
} = require('./lib');

const args = new Set(process.argv.slice(2));
const useAll = args.has('--all');
const themeArg = [...args].find((a) => a.startsWith('--theme='));
const themes = themeArg ? [themeArg.split('=')[1]] : ['light', 'dark'];
const routes = useAll ? ROUTES.all : ROUTES.quick;
const shots = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
];

(async () => {
  requireAuth();
  const browser = await chromium.launch(launchOptions());
  let count = 0;
  for (const theme of themes) {
    const context = await browser.newContext({
      storageState: AUTH_STATE,
      ignoreHTTPSErrors: true,
      viewport: shots[1],
      colorScheme: theme,
    });
    const page = await context.newPage();
    const dir = path.join(ARTIFACTS, 'screenshots', theme);
    fs.mkdirSync(dir, { recursive: true });
    for (const route of routes) {
      for (const vp of shots) {
        await page.setViewportSize(vp);
        try {
          await gotoRoute(page, route);
          const file = path.join(dir, `${slug(route)}-${vp.width}.png`);
          await page.screenshot({ path: file, fullPage: true });
          console.log(`SHOT ${theme} ${vp.width}px ${route} -> ${file}`);
          count += 1;
        } catch (error) {
          console.log(`FAIL ${theme} ${vp.width}px ${route}: ${String(error.message).slice(0, 160)}`);
        }
      }
    }
    await context.close();
  }
  await browser.close();
  console.log(`\nCaptured ${count} screenshots under ${path.join(ARTIFACTS, 'screenshots')}`);
})().catch((error) => {
  console.error(error.stack || error);
  process.exit(1);
});
