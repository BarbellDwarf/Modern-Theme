'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const BASE = (process.env.MT_BASE_URL || 'https://social.gracebaptistvan.net').replace(/\/+$/, '');
const AUTH_STATE = process.env.MT_AUTH_STATE || path.join(os.homedir(), '.config/modern-theme-qa/auth.json');
const CHROME = process.env.MT_CHROME || '/usr/bin/google-chrome';
const ARTIFACTS = path.join(__dirname, 'artifacts');
const ROUTES = JSON.parse(fs.readFileSync(path.join(__dirname, 'routes.json'), 'utf8'));
const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];

function requireAuth() {
  if (!fs.existsSync(AUTH_STATE)) {
    throw new Error(`Missing Playwright auth state at ${AUTH_STATE}. See tests/playwright/README.md.`);
  }
}

function launchOptions() {
  const opts = { args: ['--no-sandbox'] };
  if (fs.existsSync(CHROME)) opts.executablePath = CHROME;
  return opts;
}

async function gotoRoute(page, route) {
  const response = await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(700);
  return response;
}

async function measure(page) {
  return page.evaluate(() => {
    const visible = (el) => {
      if (!el || !el.isConnected) return false;
      if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      return parseFloat(cs.opacity || '1') > 0.02;
    };
    const selector = (el) => {
      let s = el.tagName.toLowerCase();
      if (el.id) s += '#' + el.id;
      if (el.className && typeof el.className === 'string') {
        s += '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.');
      }
      return s.slice(0, 100);
    };
    const inHorizontalScroller = (el) => {
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && a.scrollWidth > a.clientWidth + 2) return true;
      }
      return false;
    };
    const controlSelector = 'a[href],button,input:not([type="hidden"]),select,textarea,summary,[role="button"],[role="tab"],[role="link"],[tabindex]:not([tabindex="-1"])';
    const controls = [...document.querySelectorAll(controlSelector)]
      .filter(visible)
      .filter((el) => !el.disabled && el.getAttribute('aria-hidden') !== 'true');

    const offRight = [];
    let offRightCount = 0;
    for (const el of controls) {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      if (r.right <= innerWidth + 2) continue;
      if (getComputedStyle(el).position === 'fixed') continue;
      if (inHorizontalScroller(el)) continue;
      offRightCount += 1;
      if (offRight.length < 6) {
        offRight.push({
          selector: selector(el),
          right: Math.round(r.right),
          width: Math.round(r.width),
          text: (el.innerText || el.getAttribute('aria-label') || el.getAttribute('name') || '').trim().slice(0, 50),
        });
      }
    }

    const smallTargets = [];
    if (innerWidth <= 768) {
      for (const el of controls) {
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) continue;
        const cs = getComputedStyle(el);
        if (el.matches('a[href]') && cs.display === 'inline' && r.width < 200) continue;
        if (r.width < 43.5 || r.height < 43.5) {
          if (smallTargets.length < 10) {
            smallTargets.push({
              selector: selector(el),
              box: [Math.round(r.width), Math.round(r.height)],
              text: (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 40),
            });
          }
        }
      }
    }

    return {
      width: innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth),
      controlCount: controls.length,
      offRight,
      offRightCount,
      smallTargetCount: smallTargets.length,
      smallTargets,
    };
  });
}

function slug(route) {
  return route.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'root';
}

module.exports = {
  BASE,
  AUTH_STATE,
  ARTIFACTS,
  ROUTES,
  VIEWPORTS,
  requireAuth,
  launchOptions,
  gotoRoute,
  measure,
  slug,
};
