#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const {
  BASE, AUTH_STATE, ARTIFACTS, ROUTES, VIEWPORTS, requireAuth, launchOptions, gotoRoute, measure,
} = require('./lib');

const args = new Set(process.argv.slice(2));
const useAll = args.has('--all');
const themeArg = [...args].find((a) => a.startsWith('--theme='));
const themes = themeArg ? [themeArg.split('=')[1]] : ['light', 'dark'];
const routes = useAll ? ROUTES.all : ROUTES.quick;
let failures = 0;
let checks = 0;

(async () => {
  requireAuth();
  const browser = await chromium.launch(launchOptions());
  const report = {
    base: BASE, started: new Date().toISOString(), mode: useAll ? 'all' : 'quick', themes, routes: [],
  };

  for (const theme of themes) {
    const context = await browser.newContext({
      storageState: AUTH_STATE,
      ignoreHTTPSErrors: true,
      viewport: { width: 1440, height: 900 },
      colorScheme: theme,
    });
    const page = await context.newPage();
    let consoleErrors = [];
    let pageErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !/favicon\.ico/i.test(msg.text())) consoleErrors.push(msg.text().slice(0, 180));
    });
    page.on('pageerror', (err) => pageErrors.push(String(err.message).slice(0, 180)));

    for (const route of routes) {
      consoleErrors = [];
      pageErrors = [];
      let status = 0;
      let finalUrl = '';
      let navError = '';
      await page.setViewportSize({ width: 1440, height: 900 });
      try {
        const response = await gotoRoute(page, route);
        status = response ? response.status() : 0;
        finalUrl = page.url();
      } catch (error) {
        navError = String(error.message).slice(0, 180);
        finalUrl = page.url();
      }

      const issues = [];
      if (navError) issues.push(`nav: ${navError}`);
      if (status >= 400) issues.push(`HTTP ${status}`);
      if (finalUrl.includes('/user/auth/login')) issues.push('auth redirect to login');
      if (pageErrors.length) issues.push(`pageerror: ${pageErrors[0]}`);
      if (consoleErrors.length) issues.push(`console.error: ${consoleErrors[0]}`);

      const viewports = [];
      for (const vp of VIEWPORTS) {
        try {
          await page.setViewportSize(vp);
          await page.waitForTimeout(180);
          const metrics = await measure(page);
          viewports.push({ ...vp, ...metrics });
          checks += 1;
          if (metrics.overflow > 2) issues.push(`${vp.width}px: page overflow ${metrics.overflow}px`);
          if (metrics.offRightCount > 0) {
            issues.push(`${vp.width}px: ${metrics.offRightCount} control(s) past right edge (${metrics.offRight[0].selector})`);
          }
        } catch (error) {
          viewports.push({ ...vp, error: String(error.message).slice(0, 180) });
          issues.push(`${vp.width}px: ${String(error.message).slice(0, 80)}`);
        }
      }

      if (issues.length) failures += 1;
      report.routes.push({ theme, route, status, finalUrl, issues, viewports });
      console.log(`${issues.length ? 'FAIL' : 'PASS'} ${theme.padEnd(5)} ${route}${issues.length ? '  ' + issues.slice(0, 4).join(' | ') : ''}`);
    }
    await context.close();
  }

  let regressions = [];
  try {
    regressions = require('./regressions');
  } catch (error) {
    console.error('Cannot load regressions.js:', error.message);
    failures += 1;
  }
  if (Array.isArray(regressions) && regressions.length) {
    for (const reg of regressions) {
      const regThemes = reg.themes || themes;
      const widths = reg.widths || [390];
      for (const theme of regThemes) {
        for (const width of widths) {
          const height = width <= 480 ? 844 : width <= 800 ? 1024 : 900;
          const context = await browser.newContext({
            storageState: AUTH_STATE,
            ignoreHTTPSErrors: true,
            viewport: { width, height },
            colorScheme: theme,
          });
          const page = await context.newPage();
          const errors = [];
          page.on('pageerror', (err) => errors.push(String(err.message).slice(0, 180)));
          let ok = false;
          let detail = '';
          try {
            await gotoRoute(page, reg.route);
            const result = await reg.check(page);
            ok = typeof result === 'boolean' ? result : !!(result && result.ok);
            detail = result && result.detail ? String(result.detail) : '';
          } catch (error) {
            detail = String(error.message || error).slice(0, 240);
          }
          if (errors.length) {
            ok = false;
            detail = `pageerror: ${errors[0]}`;
          }
          checks += 1;
          if (!ok) failures += 1;
          console.log(`${ok ? 'PASS' : 'FAIL'} reg ${theme.padEnd(5)} ${width}px ${reg.id} ${reg.route}${detail ? '  ' + detail : ''}`);
          report.routes.push({ regression: reg.id, theme, route: reg.route, width, ok, detail });
          await context.close();
        }
      }
    }
  }

  await browser.close();
  report.finished = new Date().toISOString();
  report.checks = checks;
  report.failures = failures;
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  const out = path.join(ARTIFACTS, 'smoke.json');
  fs.writeFileSync(out, JSON.stringify(report, null, 2));
  console.log(`\n${failures ? 'FAILED' : 'PASSED'} — ${checks} checks, ${failures} problem rows; report ${out}`);
  process.exit(failures ? 1 : 0);
})().catch((error) => {
  console.error(error.stack || error);
  process.exit(1);
});
