'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');

/** Raw HTTP GET that preserves Content-Encoding; used for the asset transfer regression. */
function rawAssetGet(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https:') ? https : http;
    const req = lib.get(url, { headers }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve({
        status: res.statusCode,
        headers: res.headers,
        bytes: Buffer.concat(chunks).length,
      }));
    });
    req.on('error', reject);
    req.setTimeout(15000, () => req.destroy(new Error(`Timeout fetching ${url}`)));
  });
}

/**
 * Permanent rendered regressions for fixed UI findings.
 *
 * Add one entry per finding in docs/ui-findings.md. Each check runs against the
 * real rendered page in a logged-in staging context.
 *
 * Entry shape:
 *   {
 *     id: 'UI-0001',
 *     route: '/mail/mail/index',
 *     widths: [320, 390],            // optional, default [390]
 *     themes: ['light', 'dark'],    // optional, default both
 *     check: async (page) => ({ ok: true, detail: '...' }),
 *   }
 *
 * Rules: deterministic; read-only interactions only (no real posts/comments/messages);
 * fails on the pre-fix code and passes after; return a short, useful detail.
 */

async function openCalendarEventModal(page) {
  await page.waitForSelector('.fc-create-button', { state: 'visible', timeout: 15000 });
  await page.click('.fc-create-button');
  await page.waitForSelector('#globalModal.show', { timeout: 10000 });
  await page.waitForTimeout(350);
  if (await page.locator('#calendarentryform-start_time').count() === 0) {
    const value = await page.evaluate(() => {
      const select = document.querySelector('#globalModal select');
      if (!select) return '';
      const option = Array.from(select.options).find((o) => o.value);
      if (!option) return '';
      select.value = option.value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      return option.value;
    });
    if (!value) throw new Error('No calendar option in modal');
    await page.click('#globalModal button[type=submit]');
    await page.waitForFunction(() => {
      return document.querySelector('#globalModal.show #calendarentryform-start_time') !== null;
    }, null, { timeout: 15000 });
  }
  await page.waitForTimeout(1000);
}

async function openMailComposeModal(page) {
  await page.click('#mail-conversation-create-button');
  await page.waitForSelector('.modal.show .modal-body', { timeout: 10000 });
  await page.waitForTimeout(450);
}

async function setMailFormattingBarPreference(page, enabled) {
  await page.evaluate((on) => {
    const key = 'mt2026-mail-settings';
    let stored = {};
    try {
      const raw = localStorage.getItem(key);
      stored = raw ? JSON.parse(raw) : {};
      if (!stored || typeof stored !== 'object') stored = {};
    } catch (e) {
      stored = {};
    }
    let server = '0';
    try {
      if (window.humhub && humhub.config && typeof humhub.config.get === 'function') {
        const val = humhub.config.get('modernTheme.mailLayout', 'mailFormattingBar', '0');
        if (val !== undefined && val !== null) server = String(val);
      }
    } catch (e) {}
    stored.mailFormattingBar = { value: on ? '1' : '0', server };
    localStorage.setItem(key, JSON.stringify(stored));
    try {
      if (window.humhub && humhub.config && typeof humhub.config.set === 'function') {
        humhub.config.set('modernTheme.mailLayout', 'mailFormattingBar', on ? '1' : '0');
      }
    } catch (e) {}
  }, enabled);
}

async function openMailSettingsDrawer(page) {
  await page.locator('#conversation-settings-button:visible').first().click();
  await page.waitForTimeout(350);
  await page.locator('.dropdown-menu.show .mt2026-mail-settings-item:visible').first().click();
  await page.waitForSelector('.mt2026-drawer-settings .mt2026-setting-formatting-bar', { timeout: 5000 });
}

async function openDashboardComments(page) {
  const toggle = page.locator('.stream-entry-addons a[data-action-click="comment.toggleComment"]:visible').first();
  await toggle.waitFor({ state: 'visible', timeout: 15000 });
  if (await page.locator('.single-comment .wall-entry-controls:visible').count() === 0) {
    await toggle.click();
    await page.waitForTimeout(1200);
  }
  await page.waitForSelector('.single-comment .wall-entry-controls', { state: 'visible', timeout: 10000 });
}

function parseCssColor(value) {
  const s = String(value || '').trim();
  let m = s.match(/^rgba?\(([^)]+)\)$/);
  if (m) {
    const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
    if (p.length >= 3 && p.slice(0, 3).every((n) => !Number.isNaN(n))) {
      return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
    }
  }
  m = s.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)$/);
  if (m) return [Number(m[1]) * 255, Number(m[2]) * 255, Number(m[3]) * 255, m[4] !== undefined ? Number(m[4]) : 1];
  if (s === 'transparent') return [0, 0, 0, 0];
  return null;
}

function cssLuminance(rgb) {
  const c = rgb.slice(0, 3).map((v) => {
    const n = v / 255;
    return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function cssContrast(fg, bg) {
  const l1 = cssLuminance(fg);
  const l2 = cssLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

async function focusStyle(page, selector, targetSelector) {
  await page.evaluate(({ selector }) => {
    const visible = (e) => {
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
    };
    const els = Array.from(document.querySelectorAll(selector));
    const el = els.find(visible) || els[0];
    if (!el) return;
    try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
  }, { selector });
  await page.waitForTimeout(500);
  return page.evaluate(({ selector, targetSelector }) => {
    const parse = (value) => {
      const s = String(value || '').trim();
      let m = s.match(/^rgba?\(([^)]+)\)$/);
      if (m) {
        const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
        return p.length >= 3 ? [p[0], p[1], p[2], p.length > 3 ? p[3] : 1] : null;
      }
      m = s.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)$/);
      if (m) return [Number(m[1]) * 255, Number(m[2]) * 255, Number(m[3]) * 255, m[4] !== undefined ? Number(m[4]) : 1];
      return null;
    };
    const visible = (e) => {
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
    };
    const els = Array.from(document.querySelectorAll(selector));
    const el = els.find(visible) || els[0];
    if (!el) return { missing: true };
    let target = el;
    if (targetSelector) {
      const container = el.closest('.select2-container');
      target = (container && container.querySelector(targetSelector)) || el.closest(targetSelector) || document.querySelector(targetSelector) || el;
    }
    const cs = getComputedStyle(target);
    let bg = null;
    // Outline is offset outside the control, so contrast is measured against the adjacent surface.
    let node = target.parentElement || target;
    while (node) {
      const bgRaw = getComputedStyle(node).backgroundColor;
      const parsed = parse(bgRaw);
      if (parsed && parsed[3] >= 0.99) { bg = bgRaw; break; }
      node = node.parentElement;
    }
    if (!bg) bg = 'rgb(255, 255, 255)';
    return {
      outlineStyle: cs.outlineStyle,
      outlineWidth: cs.outlineWidth,
      outlineColor: cs.outlineColor,
      boxShadow: cs.boxShadow,
      bg,
      focusVisible: el.matches(':focus-visible'),
    };
  }, { selector, targetSelector });
}

function focusRingOk(style) {
  if (!style || style.missing) return { ok: false, contrast: 0 };
  const fg = parseCssColor(style.outlineColor);
  const bg = parseCssColor(style.bg);
  const contrast = fg && bg ? cssContrast(fg, bg) : 0;
  const ok = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2 &&
    style.boxShadow === 'none' && contrast >= 3;
  return { ok, contrast: Number(contrast.toFixed(2)) };
}

async function collectHeadings(page) {
  return page.evaluate(() => {
    const all = Array.from(document.querySelectorAll('#layout-content h1, #layout-content h2, #layout-content h3, #layout-content h4, #layout-content h5, #layout-content h6, .modal.show h1, .modal.show h2, .modal.show h3, .modal.show h4, .modal.show h5, .modal.show h6'));
    const list = all.filter((h) => {
      const s = getComputedStyle(h);
      const r = h.getBoundingClientRect();
      const sr = !!h.closest('.sr-only,.visually-hidden');
      return !h.closest('.d-none,[hidden]') && s.display !== 'none' && s.visibility !== 'hidden' &&
        s.opacity !== '0' && ((r.width > 1 || r.height > 1) || sr);
    }).map((h) => ({
      tag: h.tagName,
      level: parseInt(h.getAttribute('aria-level'), 10) || parseInt(h.tagName.charAt(1), 10),
      text: (h.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40),
      cls: String(h.className || ''),
      id: h.id || '',
    }));
    const levels = list.map((h) => h.level);
    return {
      list,
      levels,
      oneCount: levels.filter((l) => l === 1).length,
      maxJump: levels.reduce((m, l, i) => i ? Math.max(m, l - levels[i - 1]) : m, 0),
      h1Count: document.querySelectorAll('h1').length,
    };
  });
}

async function auditLabeledField(page, selector, opts = {}) {
  return page.evaluate(({ selector, opts }) => {
    const el = document.querySelector(selector);
    if (!el) return { missing: true };
    const visible = (e) => {
      if (!e) return false;
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
    };
    let editor = el;
    if (selector === '#createmessage-message') editor = el.querySelector('.ProseMirror') || el;
    const labelledby = (editor.getAttribute('aria-labelledby') || el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean);
    let label = el.labels && Array.from(el.labels).find((l) => visible(l) && (l.textContent || '').trim());
    if (!label && labelledby.length) {
      const candidate = document.getElementById(labelledby[0]);
      if (visible(candidate) && (candidate.textContent || '').trim()) label = candidate;
    }
    if (!label) {
      const field = el.closest('.field-createmessage-message,.mb-3,.field-emails');
      if (field) {
        const candidate = field.querySelector('label.mt2026-field-label');
        if (visible(candidate)) label = candidate;
      }
    }
    const labelText = label ? (label.textContent || '').replace(/\s+/g, ' ').trim() : '';
    const associated = !!(label && ((el.labels && Array.from(el.labels).includes(label)) || labelledby.includes(label.id)));
    const cue = !!(label && ((label.querySelector('.required,abbr') && visible(label.querySelector('.required,abbr'))) || /\*/.test(labelText)));
    const required = el.getAttribute('aria-required') === 'true' || !!el.required || editor.getAttribute('aria-required') === 'true';
    let control = selector === '#createmessage-message' ? editor : el;
    if (el.classList.contains('select2-hidden-accessible')) {
      const container = (el.nextElementSibling && el.nextElementSibling.classList.contains('select2-container'))
        ? el.nextElementSibling
        : (el.closest('.field-createmessage-recipient,.field-topicsettingsform-pickervisibility,.col-lg-4,.flex-fill,.mb-3') || {}).querySelector?.('.select2-container');
      if (container) control = container;
    }
    const cr = control.getBoundingClientRect();
    const lr = label ? label.getBoundingClientRect() : null;
    const described = (el.getAttribute('aria-describedby') || editor.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean)
      .map((id) => document.getElementById(id)).filter(Boolean)
      .map((e) => (e.textContent || '').trim()).filter(Boolean);
    return {
      labelText,
      labelVisible: !!label && visible(label),
      associated,
      required,
      cue,
      controlVisible: visible(control),
      leftDelta: lr ? Math.abs(lr.left - cr.left) : null,
      described: described.length,
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      ariaLabel: el.getAttribute('aria-label'),
    };
  }, { selector, opts });
}

module.exports = [
  {
    id: 'UI-0001',
    route: '/mail/mail/index',
    widths: [320],
    check: async (page, helpers) => {
      // The gate opens the route at 320x844; reset to the 320x640 viewport named by the finding, then navigate again.
      await page.setViewportSize({ width: 320, height: 640 });
      await helpers.gotoRoute(page, '/mail/mail/index');
      await page.click('#mail-conversation-create-button');
      await page.waitForSelector('.modal.show .modal-dialog');
      await page.waitForTimeout(400);
      const r = await page.evaluate(() => {
        const body = document.querySelector('.modal.show .modal-body');
        const content = document.querySelector('.modal.show .modal-content');
        const footer = document.querySelector('.modal.show .modal-footer');
        const btns = [...document.querySelectorAll('.modal.show .modal-footer button')].filter((b) => b.checkVisibility());
        const send = btns.find((b) => /send/i.test(b.innerText));
        const cancel = btns.find((b) => /cancel/i.test(b.innerText));
        const vh = innerHeight;
        const hit = (el) => {
          const x = el.getBoundingClientRect();
          const h = document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2);
          // Disabled buttons do not receive pointer hit tests in Chrome; treat a hit on their wrapper as unobscured.
          return !!h && (h === el || el.contains(h) || (el.disabled && el.parentElement && el.parentElement.contains(h)));
        };
        return {
          scrolls: body.scrollHeight > body.clientHeight + 2,
          bodyH: body.clientHeight,
          footerBottom: footer.getBoundingClientRect().bottom,
          contentBottom: content.getBoundingClientRect().bottom,
          sendOk: !!send && send.getBoundingClientRect().bottom <= vh && hit(send),
          cancelOk: !!cancel && cancel.getBoundingClientRect().bottom <= vh && hit(cancel),
        };
      });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
      const closed = await page.locator('.modal.show').count();
      const active = await page.evaluate(() => document.activeElement && document.activeElement.id);
      return {
        ok: r.footerBottom <= r.contentBottom + 1 && r.sendOk && r.cancelOk && closed === 0 && active === 'mail-conversation-create-button',
        detail: JSON.stringify({ ...r, closed, active }),
      };
    },
  },
  {
    id: 'UI-0014',
    route: '/calendar',
    widths: [390],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/calendar');
      await openCalendarEventModal(page);
      await page.locator('#calendarentry-title').focus();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      const before = await page.evaluate(() => document.activeElement && document.activeElement.id);
      if (before !== 'calendarentryform-start_time') {
        return { ok: false, detail: `did not reach start time (active=${before})` };
      }
      const step = await Promise.race([
        page.keyboard.press('Tab').then(() => page.evaluate(() => {
          const a = document.activeElement;
          return { active: a && (a.id || a.tagName), responsive: true };
        })),
        new Promise((resolve) => setTimeout(() => resolve({ active: 'timeout', responsive: false }), 1500)),
      ]);
      const responsive = await Promise.race([
        page.evaluate(() => true),
        new Promise((resolve) => setTimeout(() => resolve(false), 1000)),
      ]);
      return {
        ok: step.active !== 'calendarentryform-start_time' && step.active !== 'timeout' && responsive,
        detail: JSON.stringify({ before, ...step, responsive }),
      };
    },
  },
  {
    id: 'UI-0021',
    route: '/mail/mail/index',
    widths: [1440],
    check: async (page) => {
      const posts = [];
      await page.route('**/mail/**', (route) => {
        const request = route.request();
        if (request.method() !== 'POST') return route.continue();
        posts.push({ url: request.url(), body: request.postData() || '' });
        return route.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true}' });
      });
      await page.waitForTimeout(600);
      if (await page.locator('.mail-message-form .ProseMirror:visible').count() === 0) {
        const entry = page.locator('.messagePreviewEntry').first();
        if (await entry.count()) {
          await entry.click();
          await page.waitForTimeout(1500);
        }
      }
      const editor = page.locator('.mail-message-form .ProseMirror:visible').first();
      await editor.waitFor({ state: 'visible', timeout: 10000 });
      const initial = await page.evaluate(() => {
        const form = document.querySelector('.mail-message-form');
        const btn = form && form.querySelector('.reply-button');
        const hidden = form && form.querySelector('[name$="[message]"]');
        return { disabled: btn ? btn.disabled : null, hidden: hidden ? hidden.value : null };
      });
      await editor.click();
      await page.keyboard.press('Enter');
      await page.waitForTimeout(450);
      await page.evaluate(() => {
        const btn = document.querySelector('.mail-message-form .reply-button');
        if (btn) btn.click();
      });
      await page.waitForTimeout(450);
      const empty = await page.evaluate(() => {
        const form = document.querySelector('.mail-message-form');
        const btn = form && form.querySelector('.reply-button');
        const hidden = form && form.querySelector('[name$="[message]"]');
        const editorEl = form && form.querySelector('.ProseMirror');
        return {
          disabled: btn ? btn.disabled : null,
          hidden: hidden ? hidden.value : null,
          editorText: editorEl ? editorEl.textContent : '',
        };
      });
      const emptyPosts = posts.length;
      await editor.click();
      await page.keyboard.type('regression probe text');
      await page.waitForTimeout(200);
      const enabled = await page.evaluate(() => {
        const btn = document.querySelector('.mail-message-form .reply-button');
        return btn ? !btn.disabled : false;
      });
      await page.keyboard.press('Enter');
      await page.waitForTimeout(900);
      const realPosts = posts.slice();
      const last = realPosts[realPosts.length - 1];
      const ok = initial.disabled === true
        && empty.disabled === true
        && !/Write a message/i.test(initial.hidden || '')
        && !/Write a message/i.test(empty.hidden || '')
        && !String(empty.hidden || '').trim()
        && emptyPosts === 0
        && enabled
        && realPosts.length >= 1
        && /regression probe text/.test(last ? last.body : '')
        && !/Write a message/i.test(last ? last.body : '');
      return {
        ok,
        detail: JSON.stringify({ initial, empty, emptyPosts, enabled, postCount: realPosts.length, last: last ? { url: last.url, body: last.body.slice(0, 160) } : null }),
      };
    },
  },
  {
    id: 'UI-0008',
    route: '/mail/mail/index',
    widths: [320],
    check: async (page) => {
      await setMailFormattingBarPreference(page, true);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#mail-conversation-create-button', { timeout: 15000 });
      await openMailComposeModal(page);
      await page.locator('.modal.show .ProseMirror').first().click();
      await page.waitForTimeout(500);
      const r = await page.evaluate(() => {
        const modal = document.querySelector('.modal.show .modal-content');
        const body = modal.querySelector('.modal-body');
        const field = modal.querySelector('.field-createmessage-message');
        const menubar = modal.querySelector('.ProseMirror-menubar');
        const triggers = [...modal.querySelectorAll('.ProseMirror-menubar .ProseMirror-menu-trigger, .ProseMirror-menubar .ProseMirror-menu-dropdown')]
          .filter((e) => {
            const cs = getComputedStyle(e);
            const rect = e.getBoundingClientRect();
            return cs.display !== 'none' && cs.visibility !== 'hidden' && rect.width > 1 && rect.height > 1;
          });
        const rect = (e) => {
          const r = e.getBoundingClientRect();
          return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height), Math.round(r.right)];
        };
        return {
          body: [body.clientWidth, body.scrollWidth, rect(body)],
          field: [field.clientWidth, field.scrollWidth, rect(field)],
          menubar: menubar ? [menubar.clientWidth, menubar.scrollWidth, rect(menubar)] : null,
          menubarDisplay: menubar ? getComputedStyle(menubar).display : null,
          triggerCount: triggers.length,
          hiddenDnoneVisible: [...modal.querySelectorAll('.ProseMirror-menubar .d-none')].filter((e) => getComputedStyle(e).display !== 'none').length,
        };
      });
      const menubarVisible = r.menubar && r.menubarDisplay !== 'none' && r.menubar[2][3] > 0;
      const ok = r.body[1] <= r.body[0] + 1
        && r.field[1] <= r.field[0] + 1
        && menubarVisible
        && r.menubar[2][3] <= 64
        && r.menubar[0] <= r.field[0]
        && r.menubar[2][4] <= r.field[2][4] + 1
        && r.triggerCount > 0
        && r.hiddenDnoneVisible === 0;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0009',
    route: '/admin/setting/design',
    widths: [320, 390],
    check: async (page) => {
      const r = await page.evaluate(() => {
        const trigger = document.querySelector('.palette-trigger');
        if (!trigger) return { missing: true, presetCount: document.querySelectorAll('.moderntheme-preset-btn').length, switcher: !!document.querySelector('#moderntheme-palette-switcher') };
        const tr = trigger.getBoundingClientRect();
        const candidates = [...document.querySelectorAll('input:not([type="hidden"]), select, textarea, .select2-container, .page-link, button')]
          .filter((el) => {
            if (el === trigger || trigger.contains(el) || el.contains(trigger)) return false;
            if (el.closest('#moderntheme-palette-switcher')) return false;
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') <= 0.02) return false;
            const rect = el.getBoundingClientRect();
            return rect.width > 1 && rect.height > 1;
          });
        const overlaps = [];
        const hits = [];
        for (const el of candidates) {
          const r = el.getBoundingClientRect();
          const ix = Math.max(0, Math.min(tr.right, r.right) - Math.max(tr.left, r.left));
          const iy = Math.max(0, Math.min(tr.bottom, r.bottom) - Math.max(tr.top, r.top));
          if (ix > 0 && iy > 0) {
            overlaps.push({ tag: el.tagName, cls: String(el.className).slice(0, 60), ix: Math.round(ix), iy: Math.round(iy) });
          }
          if (r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth) {
            const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            if (h && (h === trigger || trigger.contains(h))) {
              hits.push({ tag: el.tagName, cls: String(el.className).slice(0, 60) });
            }
          }
        }
        return {
          trigger: { x: Math.round(tr.left), y: Math.round(tr.top), w: Math.round(tr.width), h: Math.round(tr.height) },
          visible: tr.width > 1 && tr.height > 1 && tr.bottom > 0 && tr.top < innerHeight,
          candidateCount: candidates.length,
          overlaps,
          hits,
        };
      });
      if (r.missing) {
        // UI-0132: the floating switcher is no longer injected on the Appearance page; the page's own inline presets replace it.
        const ok = r.presetCount > 0 && r.switcher === false;
        return { ok, detail: JSON.stringify(r) };
      }
      const ok = r.visible && r.trigger.w >= 44 && r.trigger.h >= 44 && r.overlaps.length === 0 && r.hits.length === 0;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0002',
    route: '/calendar',
    widths: [390],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/calendar');
      await openCalendarEventModal(page);
      await page.waitForFunction(() => {
        return document.querySelectorAll('#globalModal.show .select2-selection[role="combobox"]').length >= 3;
      }, null, { timeout: 8000 }).catch(() => {});
      const r = await page.evaluate(() => {
        const modal = document.querySelector('#globalModal.show');
        if (!modal) return { modal: false, comboboxes: [] };
        const comboboxes = [...modal.querySelectorAll('.select2-selection[role="combobox"]')]
          .map((el) => ({ name: el.getAttribute('aria-label') || '', outer: el.outerHTML.slice(0, 120) }));
        return { modal: true, comboboxes };
      });
      const bad = r.comboboxes.filter((c) => !c.name.trim() || /[[\]]/.test(c.name));
      const ok = r.modal && r.comboboxes.length > 0 && bad.length === 0;
      return { ok, detail: JSON.stringify({ count: r.comboboxes.length, bad, names: r.comboboxes.map((c) => c.name) }) };
    },
  },
  {
    id: 'UI-0006',
    route: '/mail/mail/index',
    widths: [320],
    check: async (page) => {
      await openMailComposeModal(page);
      await page.locator('.modal.show .select2-selection').first().click();
      await page.waitForSelector('.select2-container--open .select2-dropdown', { timeout: 5000 });
      await page.waitForTimeout(250);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(350);
      const one = await page.evaluate(() => ({
        openDd: !!document.querySelector('.select2-container--open .select2-dropdown'),
        modals: document.querySelectorAll('.modal.show').length,
        active: document.activeElement ? document.activeElement.tagName + '.' + String(document.activeElement.className).slice(0, 40) : null,
      }));
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
      const two = await page.evaluate(() => ({
        openDd: !!document.querySelector('.select2-container--open .select2-dropdown'),
        modals: document.querySelectorAll('.modal.show').length,
        active: document.activeElement ? document.activeElement.tagName + '#' + document.activeElement.id : null,
      }));
      const ok = !one.openDd && one.modals === 1 && two.modals === 0 && two.active === 'BUTTON#mail-conversation-create-button';
      return { ok, detail: JSON.stringify({ one, two }) };
    },
  },
  {
    id: 'UI-0007',
    route: '/mail/mail/index',
    widths: [320],
    check: async (page) => {
      await openMailComposeModal(page);
      await page.locator('.modal.show .select2-selection').first().click();
      await page.waitForSelector('.select2-container--open .select2-dropdown', { timeout: 5000 });
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => {
        const combobox = document.querySelector('.modal.show .select2-selection[role="combobox"]');
        if (!combobox) return { missing: true };
        const controls = combobox.getAttribute('aria-controls') || '';
        const listbox = controls ? document.getElementById(controls) : null;
        const children = listbox ? Array.from(listbox.children).map((el) => ({ role: el.getAttribute('role'), cls: String(el.className).slice(0, 60), text: (el.textContent || '').trim().slice(0, 40) })) : [];
        return {
          name: combobox.getAttribute('aria-label') || '',
          controls,
          listboxFound: !!listbox,
          listboxRole: listbox ? listbox.getAttribute('role') : null,
          children,
        };
      });
      const badChild = r.children ? r.children.some((c) => c.role === 'alert' || (c.role && c.role !== 'option' && c.role !== 'group')) : true;
      const ok = !r.missing
        && !!r.name.trim() && r.name !== 'CreateMessage[recipient][]' && !/[[\]]/.test(r.name)
        && !!r.controls && r.listboxFound && r.listboxRole === 'listbox'
        && !badChild;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0016',
    route: '/calendar',
    widths: [390],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/calendar');
      await openCalendarEventModal(page);
      const r = await page.evaluate(() => {
        const parse = (value) => {
          if (!value) return null;
          let m = value.match(/rgba?\(([^)]+)\)/i);
          if (m) {
            const parts = m[1].split(/[,\s\/]+/).filter(Boolean).map(Number);
            return [parts[0], parts[1], parts[2], parts.length > 3 ? parts[3] : 1];
          }
          m = value.match(/color\(srgb\s+([^)]+)\)/i);
          if (m) {
            const parts = m[1].split(/[,\s\/]+/).filter(Boolean).map(Number);
            return [parts[0] * 255, parts[1] * 255, parts[2] * 255, parts.length > 3 ? parts[3] : 1];
          }
          return null;
        };
        const lum = (rgb) => {
          const a = rgb.slice(0, 3).map((v) => {
            v = v / 255;
            return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
          });
          return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
        };
        const bgFor = (el) => {
          const layers = [];
          for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
            const c = parse(getComputedStyle(n).backgroundColor);
            if (c && c[3] > 0.001) {
              layers.push(c);
              if (c[3] >= 0.999) break;
            }
          }
          let out = [255, 255, 255];
          for (let i = layers.length - 1; i >= 0; i--) {
            const c = layers[i];
            out = [
              c[0] * c[3] + out[0] * (1 - c[3]),
              c[1] * c[3] + out[1] * (1 - c[3]),
              c[2] * c[3] + out[2] * (1 - c[3]),
            ];
          }
          return out;
        };
        const ratioFor = (el) => {
          if (!el) return null;
          const fg = parse(getComputedStyle(el).color) || [0, 0, 0, 1];
          const bg = bgFor(el);
          const text = [
            fg[0] * fg[3] + bg[0] * (1 - fg[3]),
            fg[1] * fg[3] + bg[1] * (1 - fg[3]),
            fg[2] * fg[3] + bg[2] * (1 - fg[3]),
          ];
          const l1 = lum(text);
          const l2 = lum(bg);
          const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
          return { ratio: Math.round(ratio * 100) / 100, color: getComputedStyle(el).color, bg: bg.map((v) => Math.round(v)) };
        };
        const modal = document.querySelector('#globalModal.show');
        const tab = modal ? modal.querySelector('.calendar-entry-form-tabs .nav-link.active, .nav-tabs .nav-link.active') : null;
        const tz = modal ? modal.querySelector('.timeZoneToggle') : null;
        return { tab: ratioFor(tab), tz: ratioFor(tz), theme: document.documentElement.getAttribute('data-bs-theme') || getComputedStyle(document.documentElement).colorScheme };
      });
      const ok = r.tab && r.tz && r.tab.ratio >= 4.5 && r.tz.ratio >= 4.5;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0017',
    route: '/calendar',
    widths: [390],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/calendar');
      await openCalendarEventModal(page);
      const r = await page.evaluate(() => {
        const el = document.querySelector('#calendarentry-color');
        if (!el) return { missing: true };
        let name = el.getAttribute('aria-label') || '';
        const labelledby = el.getAttribute('aria-labelledby') || '';
        if (!name && labelledby) {
          name = labelledby.split(/\s+/).map((id) => {
            const node = document.getElementById(id);
            return node ? (node.textContent || '').trim() : '';
          }).filter(Boolean).join(' ');
        }
        if (!name && el.labels) {
          for (const label of el.labels) {
            const cs = getComputedStyle(label);
            if (cs.display !== 'none' && cs.visibility !== 'hidden') name = (label.textContent || '').trim();
          }
        }
        const label = document.querySelector('label[for="calendarentry-color"]');
        return {
          name: name.trim(),
          ariaLabel: el.getAttribute('aria-label') || '',
          labelText: label ? (label.textContent || '').trim() : '',
          labelDisplay: label ? getComputedStyle(label).display : null,
        };
      });
      const ok = !r.missing && r.name.length > 0 && !/[[\]]/.test(r.name);
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0005',
    route: '/dashboard',
    widths: [390],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/dashboard');
      await openDashboardComments(page);
      const r = await page.evaluate(() => {
        const a = document.querySelector('.comment .nested-comments-root .comment-header-image > span > a');
        if (!a) return { missing: true };
        const rect = a.getBoundingClientRect();
        const cs = getComputedStyle(a);
        const after = getComputedStyle(a, '::after');
        const expanded = { left: rect.left - 8, top: rect.top - 8, right: rect.right + 8, bottom: rect.bottom + 8 };
        const cx = (rect.left + rect.right) / 2;
        const cy = (rect.top + rect.bottom) / 2;
        const pts = [[0, 0], [-20, 0], [20, 0], [0, -20], [0, 20], [-14, -14], [14, -14], [-14, 14], [14, 14]];
        const hits = pts.map(([dx, dy]) => {
          const el = document.elementFromPoint(cx + dx, cy + dy);
          return !!(el && (el === a || a.contains(el)));
        });
        const overlap = [];
        const row = a.closest('.single-comment');
        if (row) {
          row.querySelectorAll('a,button').forEach((el) => {
            if (el === a || a.contains(el) || el.contains(a)) return;
            const s = getComputedStyle(el);
            if (s.display === 'none' || s.visibility === 'hidden') return;
            const b = el.getBoundingClientRect();
            if (b.width <= 0 || b.height <= 0) return;
            const intersects = !(b.right <= expanded.left || b.left >= expanded.right || b.bottom <= expanded.top || b.top >= expanded.bottom);
            if (intersects) overlap.push((el.textContent || '').trim().slice(0, 20));
          });
        }
        return {
          w: rect.width, h: rect.height, pos: cs.position,
          afterContent: after.content, afterInset: after.inset, afterW: after.width, afterH: after.height,
          hitAll: hits.every(Boolean), hits, overlap,
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      const ok = !r.missing && r.w >= 27 && r.w <= 29 && r.h >= 27 && r.h <= 29 &&
        r.pos === 'relative' && r.afterW === '44px' && r.afterH === '44px' && r.afterInset === '-8px' &&
        r.hitAll && r.overlap.length === 0 && !r.overflow;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0010',
    route: '/s/gracebaptist/home',
    widths: [1024],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/s/gracebaptist/home');
      const r = await page.evaluate(() => {
        const el = document.querySelector('#topbar .context-label');
        if (!el) return { missing: true };
        const cs = getComputedStyle(el);
        return {
          text: (el.textContent || '').trim(), scrollW: el.scrollWidth, clientW: el.clientWidth,
          maxW: cs.maxWidth, overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      const ok = !r.missing && r.text.length > 0 && r.scrollW <= r.clientW + 2 && !r.overflow;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0011',
    route: '/s/gracebaptist/space/manage',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/s/gracebaptist/space/manage');
      const r = await page.evaluate(() => {
        const visible = (el) => {
          if (!el) return false;
          const b = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return b.width > 0 && b.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
        };
        const label = [...document.querySelectorAll('label[for="space-name"]')].find(visible);
        const input = document.querySelector('#space-name');
        if (!label || !visible(input)) return { missing: true };
        const lb = label.getBoundingClientRect();
        const ib = input.getBoundingClientRect();
        return {
          labelLeft: lb.left, inputLeft: ib.left, delta: lb.left - ib.left,
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      const ok = !r.missing && Math.abs(r.delta) <= 2 && !r.overflow;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0012',
    route: '/dashboard',
    widths: [390, 320],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/dashboard');
      await openDashboardComments(page);
      const r = await page.evaluate(() => {
        const controls = [...document.querySelectorAll('.single-comment .wall-entry-controls a, .single-comment .wall-entry-controls button')].filter((el) => {
          const b = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return b.width > 0 && b.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
        });
        const items = controls.map((el) => {
          const b = el.getBoundingClientRect();
          return { text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24), w: b.width, h: b.height, react: el.classList.contains('mt2026-reaction-trigger') };
        });
        return {
          items,
          hasReact: controls.some((el) => el.classList.contains('mt2026-reaction-trigger')),
          hasReply: controls.some((el) => /reply/i.test(el.textContent || '')),
          hasThread: controls.some((el) => el.classList.contains('mt2026-thread-open') || /hide.*reply/i.test(el.textContent || '')),
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      const small = r.items.filter((i) => i.w < 44 || i.h < 44);
      const ok = r.items.length >= 3 && small.length === 0 && r.hasReact && r.hasReply && r.hasThread && !r.overflow;
      return { ok, detail: JSON.stringify({ count: r.items.length, small, hasReact: r.hasReact, hasReply: r.hasReply, hasThread: r.hasThread, overflow: r.overflow }) };
    },
  },
  {
    id: 'UI-0013',
    route: '/people',
    widths: [390, 320, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/people');
      const width = page.viewportSize().width;
      if (width <= 991) {
        const btn = page.locator('.mt2026-people-invite-mobile .btn:visible').first();
        await btn.waitFor({ state: 'visible', timeout: 10000 });
        const box = await btn.boundingBox();
        const hit = await page.evaluate(() => {
          const el = document.querySelector('.mt2026-people-invite-mobile .btn');
          if (!el) return false;
          const r = el.getBoundingClientRect();
          const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return !!(t && (t === el || el.contains(t)));
        });
        await btn.click();
        await page.waitForSelector('.modal.show', { timeout: 10000 });
        const shown = await page.locator('.modal.show').first().isVisible();
        await page.keyboard.press('Escape');
        await page.waitForTimeout(300);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        const ok = !!box && box.width >= 44 && box.height >= 44 && hit && shown && !overflow;
        return { ok, detail: JSON.stringify({ width, box, hit, shown, overflow }) };
      }
      const r = await page.evaluate(() => {
        const visible = (el) => {
          if (!el) return false;
          const b = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return b.width > 0 && b.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
        };
        const desktop = [...document.querySelectorAll('.mt2026-people-invite-btn .btn')].find(visible);
        const mobile = document.querySelector('.mt2026-people-invite-mobile');
        const db = desktop ? desktop.getBoundingClientRect() : null;
        return {
          hasDesktop: !!desktop, box: db ? { w: db.width, h: db.height } : null,
          mobileDisplay: mobile ? getComputedStyle(mobile).display : null,
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      const ok = r.hasDesktop && r.box.w >= 120 && r.box.h >= 30 && r.mobileDisplay === 'none' && !r.overflow;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0033',
    route: '/mail/mail/index',
    widths: [1440, 390],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/mail/mail/index');
      await page.waitForSelector('.messagePreviewEntry.selected', { timeout: 10000 });
      const r = await page.evaluate(() => {
        const parse = (str) => {
          str = (str || '').trim();
          let m = str.match(/^rgba?\(([^)]+)\)$/);
          if (m) {
            const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
            return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
          }
          m = str.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)$/);
          if (m) return [Number(m[1]) * 255, Number(m[2]) * 255, Number(m[3]) * 255, m[4] !== undefined ? Number(m[4]) : 1];
          return null;
        };
        const sel = document.querySelector('.messagePreviewEntry.selected');
        const ina = document.querySelector('.messagePreviewEntry:not(.selected):not([aria-current="true"]):not(.active)');
        if (!sel || !ina) return { missing: true };
        const sbg = getComputedStyle(sel).backgroundColor;
        const ibg = getComputedStyle(ina).backgroundColor;
        const sc = parse(sbg);
        const ic = parse(ibg);
        const text = getComputedStyle(sel).color;
        const rgbDiff = sc && ic ? Math.abs(sc[0] - ic[0]) + Math.abs(sc[1] - ic[1]) + Math.abs(sc[2] - ic[2]) : 0;
        const alphaDiff = sc && ic ? Math.abs(sc[3] - ic[3]) : 0;
        return {
          selectedBg: sbg, inactiveBg: ibg, text,
          rgbDiff, alphaDiff, selectedAlpha: sc ? sc[3] : null,
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      const ok = !r.missing && r.selectedAlpha !== null && r.selectedAlpha > 0.01 &&
        (r.rgbDiff > 5 || r.alphaDiff > 0.01) && !!r.text && !r.overflow;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0036',
    route: '/u/rook-qa/about',
    widths: [1440],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/u/rook-qa/about');
      await page.waitForSelector('#user-profile-about .profile-item .field-title', { timeout: 10000 });
      const r = await page.evaluate(() => {
        const pane = document.querySelector('#user-profile-about .tab-pane.container');
        const label = document.querySelector('#user-profile-about .profile-item .field-title');
        if (!pane || !label) return { missing: true };
        const pb = pane.getBoundingClientRect();
        const lb = label.getBoundingClientRect();
        return {
          paneLeft: pb.left, labelLeft: lb.left, delta: lb.left - pb.left,
          textAlign: getComputedStyle(label).textAlign,
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      const align = r.textAlign === 'left' || r.textAlign === 'start';
      const ok = !r.missing && r.delta >= -2 && r.delta <= 16 && align && !r.overflow;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0037',
    route: '/dashboard',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/dashboard');
      const r = await page.evaluate(() => {
        const addon = [...document.querySelectorAll('.stream-entry-addons')].find((a) =>
          a.querySelector('a[data-action-click="comment.toggleComment"]') && a.querySelector('.mt2026-reaction-trigger') && a.querySelector('.mt2026-reaction-count'));
        if (!addon) return { missing: true };
        const comment = addon.querySelector('a[data-action-click="comment.toggleComment"]');
        const react = addon.querySelector('.mt2026-reaction-trigger');
        const count = addon.querySelector('.mt2026-reaction-count');
        if (!comment || !react || !count) return { missingControl: true };
        const cb = comment.getBoundingClientRect();
        const rb = react.getBoundingClientRect();
        const nb = count.getBoundingClientRect();
        const cs = getComputedStyle(comment);
        const before = getComputedStyle(comment, '::before');
        return {
          text: (comment.textContent || '').replace(/\s+/g, ' ').trim(),
          w: cb.width, h: cb.height, radius: cs.borderTopLeftRadius,
          paddingTop: cs.paddingTop, paddingRight: cs.paddingRight, borderTopWidth: cs.borderTopWidth,
          beforeContent: before.content, beforeFamily: before.fontFamily,
          commentReactGap: rb.left - cb.right, countGap: nb.left - rb.right,
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      const hasIcon = !!r.beforeContent && r.beforeContent !== 'none' && /FontAwesome/i.test(r.beforeFamily || '');
      const ok = !r.missing && !r.missingControl && r.h >= 44 && r.radius === '999px' &&
        r.paddingTop === '0px' && r.paddingRight === '10px' && r.borderTopWidth === '1px' &&
        hasIcon && r.commentReactGap >= 0 && r.commentReactGap <= 30 &&
        r.countGap >= 0 && r.countGap <= 30 && !r.overflow;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0003',
    route: '/dashboard',
    widths: [390],
    themes: ['light', 'dark'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/dashboard');
      await page.keyboard.press('Tab');
      const st = await focusStyle(page, '.wall-entry a.nav-link.dropdown-toggle, a[aria-label="Toggle stream entry menu"]');
      const ring = focusRingOk(st);
      const gray = !!st && !st.missing && /rgb\(75,\s*85,\s*99\)/.test(st.outlineColor);
      const ok = !!st && !st.missing && ring.ok && !gray;
      return { ok, detail: JSON.stringify({ ...st, contrast: ring.contrast, gray }) };
    },
  },
  {
    id: 'UI-0015',
    route: '/dashboard',
    widths: [390, 1440],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/dashboard');
      const before = await page.evaluate(() => {
        const skip = document.querySelector('a[href="#main-content"]');
        const skipText = skip ? (skip.textContent || '').replace(/\s+/g, ' ').trim() : '';
        if (skip) skip.focus();
        return { skip: !!skip, skipText, focused: document.activeElement === skip };
      });
      await page.keyboard.press('Enter');
      await page.waitForTimeout(180);
      const r = await page.evaluate(() => {
        const mains = Array.from(document.querySelectorAll('main'));
        const main = document.getElementById('main-content');
        return {
          mainCount: mains.length,
          tag: main ? main.tagName : null,
          tabindex: main ? main.getAttribute('tabindex') : null,
          layoutInMain: !!(main && main.querySelector('#layout-content')),
          topbarInMain: !!(main && main.querySelector('#topbar')),
          activeId: document.activeElement ? document.activeElement.id : null,
          hash: window.location.hash,
        };
      });
      const ok = before.skip && before.focused && r.mainCount === 1 && r.tag === 'MAIN' && r.tabindex === '-1' &&
        r.layoutInMain && !r.topbarInMain && r.activeId === 'main-content' && r.hash === '#main-content';
      return { ok, detail: JSON.stringify({ before, ...r }) };
    },
  },
  {
    id: 'UI-0018',
    route: '/notification/overview',
    widths: [390, 1440],
    themes: ['light', 'dark'],
    check: async (page, helpers) => {
      const failures = [];
      const details = {};
      const verify = async (name, selector, targetSelector) => {
        const st = await focusStyle(page, selector, targetSelector);
        const ring = focusRingOk(st);
        details[name] = { ...st, contrast: ring.contrast };
        if (!ring.ok) failures.push(name);
        return st;
      };
      await helpers.gotoRoute(page, '/notification/overview');
      if (page.viewportSize().width <= 991) {
        const toggle = page.locator('.mt2026-notification-filter-toggle:visible').first();
        if (await toggle.count()) {
          await toggle.click();
          await page.waitForTimeout(250);
        }
      }
      await page.keyboard.press('Tab');
      await verify('checkbox', '#filterform-allfilter, .form-check-input[type=checkbox]');
      await verify('button', '#layout-content button');
      await verify('link', '#layout-content a[href]');

      await helpers.gotoRoute(page, '/admin/setting/basic');
      await page.keyboard.press('Tab');
      await verify('adminInput', '#layout-content input.form-control:not([type="hidden"])');

      await helpers.gotoRoute(page, '/admin/user/list');
      await page.keyboard.press('Tab');
      await verify('select2', '#usersearch-status + .select2-container .select2-selection--single');
      await verify('adminButton', '#layout-content .input-group button[type="submit"]');

      await helpers.gotoRoute(page, '/calendar');
      await openCalendarEventModal(page);
      await page.keyboard.press('Tab');
      await verify('calendarTitle', '#calendarentry-title');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(350);

      await helpers.gotoRoute(page, '/mail/mail/index');
      await openMailComposeModal(page);
      await page.keyboard.press('Tab');
      const multi = await verify('select2Multi', '.field-createmessage-recipient .select2-search__field', '.select2-selection--multiple');
      const inner = await page.evaluate(() => {
        const el = document.querySelector('.field-createmessage-recipient .select2-search__field');
        if (!el) return { missing: true };
        const cs = getComputedStyle(el);
        return { outlineStyle: cs.outlineStyle, boxShadow: cs.boxShadow };
      });
      details.select2MultiInner = inner;
      if (!multi || multi.missing || inner.missing || inner.outlineStyle !== 'none' || inner.boxShadow !== 'none') failures.push('select2MultiInner');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(350);

      await helpers.gotoRoute(page, '/notification/overview');
      await page.keyboard.press('Tab');
      await page.evaluate(() => {
        document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }));
      });
      const mouseStyle = await focusStyle(page, '#filterform-allfilter, .form-check-input[type=checkbox]');
      const mouseSuppressed = !!mouseStyle && !mouseStyle.missing &&
        (mouseStyle.outlineStyle === 'none' || parseFloat(mouseStyle.outlineWidth) === 0);
      await page.keyboard.press('Tab');
      const pointerClassCleared = await page.evaluate(() => !document.documentElement.classList.contains('mt2026-pointer-focus'));
      details.mouseOnly = { suppressed: mouseSuppressed, pointerClassCleared, outlineStatus: mouseStyle && mouseStyle.outlineStyle };
      if (!mouseSuppressed || !pointerClassCleared) failures.push('mouseOnly');
      return { ok: failures.length === 0, detail: JSON.stringify({ failures, details }) };
    },
  },
  {
    id: 'UI-0019',
    route: '/mail/mail/index',
    widths: [1440],
    themes: ['light'],
    check: async (page, helpers) => {
      const failures = [];
      const details = {};
      const checkRoute = async (route) => {
        await helpers.gotoRoute(page, route);
        if (route.indexOf('/mail') === 0) {
          await page.waitForSelector('.messagePreviewEntry.selected', { timeout: 10000 }).catch(() => {});
          await page.waitForTimeout(350);
        }
        const h = await collectHeadings(page);
        const realH1 = await page.evaluate(() => {
          const el = document.querySelector('#layout-content h1:not([data-mt2026-generated-h1])');
          return el ? { level: parseInt(el.getAttribute('aria-level'), 10) || 1, count: document.querySelectorAll('h1').length } : null;
        });
        const ok = h.list.length > 0 && h.oneCount === 1 && h.maxJump <= 1 && h.h1Count <= 1 && (!realH1 || realH1.level === 1);
        details[route] = { ok, oneCount: h.oneCount, maxJump: h.maxJump, h1Count: h.h1Count, realH1, levels: h.levels.slice(0, 12), first: h.list.slice(0, 4) };
        if (!ok) failures.push(route);
      };
      await checkRoute('/dashboard');
      await checkRoute('/spaces');
      await checkRoute('/marketplace/browse');
      await checkRoute('/mail/mail/index');

      const modalCheck = async (name, route, opener) => {
        await helpers.gotoRoute(page, route);
        await opener(page);
        const h = await collectHeadings(page);
        const title = await page.evaluate(() => {
          const el = document.getElementById('globalModal-title');
          if (!el) return null;
          return { level: parseInt(el.getAttribute('aria-level'), 10) || parseInt(el.tagName.charAt(1), 10), aria: el.getAttribute('aria-level') };
        });
        const last = h.levels.length ? h.levels[h.levels.length - 1] : 0;
        const ok = h.list.length > 0 && h.oneCount === 1 && h.maxJump <= 1 && !!title && !!title.aria && title.level === last && title.level <= 4;
        details[name] = { ok, oneCount: h.oneCount, maxJump: h.maxJump, title, last, levels: h.levels };
        if (!ok) failures.push(name);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(350);
      };
      await modalCheck('mailModal', '/mail/mail/index', openMailComposeModal);
      await modalCheck('calendarModal', '/calendar', openCalendarEventModal);
      return { ok: failures.length === 0, detail: JSON.stringify({ failures, details }) };
    },
  },
  {
    id: 'UI-0020',
    route: '/dashboard',
    widths: [390],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/dashboard');
      const results = [];
      const pairs = [['#mobile-spaces-btn', '#mobile-spaces-sheet'], ['#mobile-more-btn', '#mobile-more-sheet']];
      for (const [btn, sheet] of pairs) {
        const before = await page.evaluate((sheet) => {
          const s = document.querySelector(sheet);
          return { exists: !!s, ariaModal: s ? s.getAttribute('aria-modal') : null };
        }, sheet);
        await page.click(btn);
        await page.waitForTimeout(180);
        const open = await page.evaluate(({ sheet }) => {
          const s = document.querySelector(sheet);
          return {
            open: s.classList.contains('open'),
            ariaHidden: s.getAttribute('aria-hidden'),
            sheetInert: s.hasAttribute('inert'),
            inertCount: document.querySelectorAll('[inert]').length,
            mainInert: document.getElementById('main-content')?.hasAttribute('inert') || false,
            topbarInert: document.getElementById('topbar')?.hasAttribute('inert') || false,
            focusInside: s.contains(document.activeElement),
          };
        }, { sheet });
        await page.keyboard.press('Escape');
        await page.waitForTimeout(180);
        const closed = await page.evaluate(({ btn, sheet }) => {
          const s = document.querySelector(sheet);
          return {
            open: s.classList.contains('open'),
            ariaHidden: s.getAttribute('aria-hidden'),
            inertCount: document.querySelectorAll('[inert]').length,
            activeId: document.activeElement ? document.activeElement.id : null,
          };
        }, { btn, sheet });
        const ok = before.exists && before.ariaModal === 'true' && open.open && open.ariaHidden === 'false' &&
          !open.sheetInert && open.inertCount > 0 && open.mainInert && open.topbarInert && open.focusInside &&
          !closed.open && closed.ariaHidden === 'true' && closed.inertCount === 0 && closed.activeId === btn.slice(1);
        results.push({ sheet, ok, before, open, closed });
      }
      return { ok: results.every((r) => r.ok), detail: JSON.stringify(results) };
    },
  },
  {
    id: 'UI-0025',
    route: '/mail/mail/index',
    widths: [320, 390, 1440],
    themes: ['light'],
    check: async (page, helpers) => {
      const failures = [];
      const details = {};
      const verify = async (name, selector, opts = {}) => {
        const r = await auditLabeledField(page, selector, opts);
        const ok = !r.missing && r.labelVisible && r.associated && r.controlVisible &&
          (!opts.required || (r.required && r.cue)) && (!opts.help || r.described >= 1) &&
          !r.overflow && (r.leftDelta === null || r.leftDelta <= 16);
        details[name] = { ok, ...r };
        if (!ok) failures.push(name);
      };

      await helpers.gotoRoute(page, '/mail/mail/index');
      await page.waitForSelector('.messagePreviewEntry.selected', { timeout: 10000 }).catch(() => {});
      await verify('mailSearch', '.mt2026-mail-search-input');
      await openMailComposeModal(page);
      await verify('mailRecipient', '#createmessage-recipient', { required: true });
      await verify('mailSubject', '#createmessage-title');
      await verify('mailMessage', '#createmessage-message', { required: true });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(350);

      await helpers.gotoRoute(page, '/people');
      const inviteBtn = page.locator('.mt2026-people-invite-mobile .btn:visible, .mt2026-people-invite-btn .btn:visible').first();
      if (await inviteBtn.count()) {
        await inviteBtn.click();
        await page.waitForSelector('.modal.show', { timeout: 10000 });
        await page.waitForTimeout(350);
        await verify('inviteEmails', '#emails', { required: true, help: true });
        await page.keyboard.press('Escape');
        await page.waitForTimeout(350);
      } else {
        failures.push('inviteButtonMissing');
      }

      await helpers.gotoRoute(page, '/admin/user/list');
      await verify('adminUserSearch', '#usersearch-freetext');
      await verify('adminUserStatus', '#usersearch-status');

      await helpers.gotoRoute(page, '/admin/space');
      await verify('adminSpaceSearch', '#spacesearch-freetext');
      await verify('adminSpaceVisibility', '#spacesearch-visibility');

      await helpers.gotoRoute(page, '/s/gracebaptist/space/manage/member');
      await verify('memberSearch', '#membershipsearch-freetext');
      await verify('memberGroup', '#membershipsearch-group_id');

      await helpers.gotoRoute(page, '/admin/setting/topics');
      await verify('topicAdd', '#addtopicform-name', { required: true });
      await verify('topicVisibility', '#topicsettingsform-pickervisibility', { help: true });

      await helpers.gotoRoute(page, '/mail/tag/manage');
      await verify('mailTagAdd', '#messagetag-name');
      return { ok: failures.length === 0, detail: JSON.stringify({ failures, details }) };
    },
  },
  {
    id: 'UI-0022',
    route: '/dashboard',
    widths: [1440],
    themes: ['light'],
    check: async (page, helpers) => {
      const tzPattern = /,\s*\d{1,2}:\d{2}\s*[AP]M\s+[A-Z]{2,5}$/;
      const failures = [];
      const collectTimes = (target) => target.evaluate(() => Array.from(document.querySelectorAll('time[datetime]')).map((el) => ({
        datetime: el.getAttribute('datetime'),
        text: (el.textContent || '').trim().replace(/\s+/g, ' '),
        title: el.getAttribute('title') || '',
        aria: el.getAttribute('aria-label') || '',
      })));
      const baseTimes = await collectTimes(page);
      if (!baseTimes.length) failures.push('no dashboard times');
      for (const t of baseTimes) {
        if (!t.title || t.title !== t.aria || !tzPattern.test(t.title)) failures.push('dashboard label ' + t.datetime);
      }

      const state = await page.context().storageState();
      const tokyoContext = await page.context().browser().newContext({
        ignoreHTTPSErrors: true,
        storageState: state,
        viewport: { width: 1440, height: 900 },
        colorScheme: 'light',
        timezoneId: 'Asia/Tokyo',
      });
      let tokyoTimes = [];
      try {
        const tokyoPage = await tokyoContext.newPage();
        await tokyoPage.goto(helpers.baseUrl + '/dashboard', { waitUntil: 'domcontentloaded', timeout: 30000 });
        await tokyoPage.waitForTimeout(900);
        tokyoTimes = await collectTimes(tokyoPage);
      } finally {
        await tokyoContext.close();
      }
      const tokyoMap = new Map(tokyoTimes.map((t) => [t.datetime + '|' + t.text, t]));
      for (const t of baseTimes) {
        const other = tokyoMap.get(t.datetime + '|' + t.text);
        if (!other || other.title !== t.title || other.aria !== t.aria || other.text !== t.text) failures.push('tokyo mismatch ' + t.datetime);
        if (/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/.test(t.text) && !t.title.startsWith(t.text)) failures.push('visible mismatch ' + t.datetime);
      }

      await helpers.gotoRoute(page, '/mail/mail/index');
      await page.waitForSelector('.messagePreviewEntry time[datetime]', { timeout: 10000 }).catch(() => {});
      const mail = await page.evaluate(() => ({
        list: Array.from(document.querySelectorAll('.messagePreviewEntry time')).map((el) => ({
          text: (el.textContent || '').trim(),
          datetime: el.getAttribute('datetime'),
          title: el.getAttribute('title') || '',
          aria: el.getAttribute('aria-label') || '',
        })),
        related: Array.from(document.querySelectorAll('.conversation-date-badge time, .conversation-entry-time time')).map((el) => ({
          text: (el.textContent || '').trim(),
          datetime: el.getAttribute('datetime'),
          title: el.getAttribute('title') || '',
          aria: el.getAttribute('aria-label') || '',
        })),
      }));
      if (!mail.list.length) failures.push('mail list missing');
      for (const t of mail.list) {
        if (!t.datetime || isNaN(Date.parse(t.datetime))) failures.push('mail datetime ' + t.text);
        if (!/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/.test(t.text)) failures.push('mail visible ' + t.text);
        if (!t.title || t.aria !== t.title || !tzPattern.test(t.title) || !t.title.startsWith(t.text)) failures.push('mail label ' + t.text);
      }
      if (!mail.related.length) failures.push('mail related missing');
      for (const t of mail.related) {
        if (!t.datetime || isNaN(Date.parse(t.datetime)) || !t.title || t.aria !== t.title || !tzPattern.test(t.title)) failures.push('mail related ' + t.text);
      }

      await helpers.gotoRoute(page, '/admin/user/list');
      const admin = await page.evaluate(() => Array.from(document.querySelectorAll('table tbody td time')).map((el) => ({
        text: (el.textContent || '').trim(),
        datetime: el.getAttribute('datetime'),
        title: el.getAttribute('title') || '',
        aria: el.getAttribute('aria-label') || '',
      })));
      if (!admin.length) failures.push('admin last login missing');
      for (const t of admin) {
        if (!t.datetime || isNaN(Date.parse(t.datetime)) || !t.title || t.aria !== t.title || !tzPattern.test(t.title)) failures.push('admin label ' + t.text);
      }
      return { ok: failures.length === 0, detail: JSON.stringify({ failures: failures.slice(0, 8), base: baseTimes.length, tokyo: tokyoTimes.length, mail: mail.list.length, admin: admin.length }) };
    },
  },
  {
    id: 'UI-0023',
    route: '/admin/setting/basic',
    widths: [1440],
    themes: ['light'],
    check: async (page, helpers) => {
      const failures = [];
      const details = {};
      const inspectForm = (selector) => page.evaluate((sel) => {
        const el = document.querySelector(sel);
        if (!el) return { missing: true };
        const form = el.closest('form');
        const ev = window.jQuery.Event('beforeunload');
        window.jQuery(window).trigger(ev);
        return {
          addition: form ? form.getAttribute('data-ui-addition') : null,
          state: form && window.jQuery ? window.jQuery(form).data('state') : null,
          result: ev.result || '',
          value: el.value,
        };
      }, selector);
      const testForm = async (name, route, selector, nextValue) => {
        await helpers.gotoRoute(page, route);
        if (selector === '#mobileHeaderTitle') {
          await page.click('#mt2026-tab-navigation-btn');
          await page.waitForTimeout(200);
        }
        await page.waitForSelector(selector, { state: 'visible', timeout: 10000 });
        const before = await inspectForm(selector);
        const input = page.locator(selector);
        await input.fill(nextValue !== undefined ? String(nextValue) : String(before.value) + 'X');
        await input.press('Tab');
        await page.waitForTimeout(300);
        const after = await inspectForm(selector);
        await input.fill(String(before.value));
        await input.press('Tab');
        await page.waitForTimeout(250);
        const reverted = await inspectForm(selector);
        const ok = !before.missing && !!before.addition && before.addition.split(/\s+/).includes('acknowledgeForm') &&
          !before.state && !!after.state && !!after.result && !reverted.state && !reverted.result;
        details[name] = { ok, before, after, reverted };
        if (!ok) failures.push(name);
      };
      await testForm('basicName', '/admin/setting/basic', '#basicsettingsform-name');
      await testForm('spaceName', '/s/gracebaptist/space/manage', '#space-name');
      await testForm('mailConfig', '/mail/config', '#config-userconversationrestriction', '2');
      await testForm('adminAdvanced', '/admin/setting/advanced', '#filesettingsform-allowedextensions', 'txt');
      await testForm('themeConfig', '/modern-theme/config', '#mobileHeaderTitle');
      await helpers.gotoRoute(page, '/people');
      const search = await page.evaluate(() => {
        const form = document.querySelector('form.form-search');
        if (!form) return { missing: true };
        const ev = window.jQuery.Event('beforeunload');
        window.jQuery(window).trigger(ev);
        return { state: window.jQuery(form).data('state'), result: ev.result || '', addition: form.getAttribute('data-ui-addition') };
      });
      details.searchForm = search;
      if (search.missing || search.state || search.result) failures.push('searchForm');
      return { ok: failures.length === 0, detail: JSON.stringify({ failures, details }) };
    },
  },
  {
    id: 'UI-0024',
    route: '/people?keyword=zzzz-nope-987',
    widths: [320, 390, 1440],
    themes: ['light'],
    check: async (page) => {
      const failures = [];
      const width = await page.evaluate(() => window.innerWidth);
      const resetInfo = await page.evaluate(() => {
        const el = document.querySelector('.mt2026-people-empty-reset');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return { visible: r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden', href: el.getAttribute('href'), text: el.textContent.trim() };
      });
      if (width < 992) {
        if (!resetInfo || !resetInfo.visible || !/Reset/.test(resetInfo.text) || resetInfo.href !== '/people') failures.push('mobileReset');
        const inlineSearch = await page.evaluate(() => {
          const input = document.querySelector('#peoplefilters-keyword') || document.querySelector('form.form-search input[name="keyword"]');
          if (!input) return null;
          const r = input.getBoundingClientRect();
          const s = getComputedStyle(input);
          const panel = input.closest('.mt2026-people-panel') || input.closest('.panel');
          const pr = panel ? panel.getBoundingClientRect() : null;
          const ps = panel ? getComputedStyle(panel) : null;
          return {
            value: input.value,
            visible: r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden'
              && !!panel && pr.width > 0 && pr.height > 0 && ps.display !== 'none' && ps.visibility !== 'hidden',
          };
        });
        if (!inlineSearch || !inlineSearch.visible || inlineSearch.value !== 'zzzz-nope-987') failures.push('mobileSearchPrefill');
        await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }), page.click('.mt2026-people-empty-reset')]);
        await page.waitForTimeout(900);
      } else {
        if (resetInfo && resetInfo.visible) failures.push('desktopExtraReset');
        const desktopReset = page.locator('a[aria-label="Reset filters"]:visible').first();
        if (await desktopReset.count() !== 1 || (await desktopReset.getAttribute('href')) !== '/people') failures.push('desktopReset');
        await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }), desktopReset.click()]);
        await page.waitForTimeout(900);
      }
      const after = await page.evaluate(() => ({
        path: location.pathname + location.search,
        noResults: document.body.innerText.includes('No results found!'),
        cards: document.querySelectorAll('#layout-content .card-people').length,
      }));
      if (after.path !== '/people' || after.noResults || after.cards < 1) failures.push('resetResult');
      return { ok: failures.length === 0, detail: JSON.stringify({ failures, width, resetInfo, after }) };
    },
  },
  {
    id: 'UI-0026',
    route: '/calendar',
    widths: [1440, 390, 320],
    themes: ['light'],
    check: async (page, helpers) => {
      const failures = [];
      const details = {};
      const pattern = '**/calendar/global/load-ajax*';
      const width = await page.evaluate(() => window.innerWidth);
      if (width <= 320) await page.setViewportSize({ width: 320, height: 640 });
      let delayed = true;
      await page.route(pattern, async (route) => {
        if (!delayed) return route.continue();
        await new Promise((resolve) => setTimeout(resolve, 2500));
        await route.continue();
      });
      await page.goto(helpers.baseUrl + '/calendar?mt2026_regression=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(400);
      await page.waitForSelector('#calendar-overview-loader .hh-loader', { state: 'visible', timeout: 6000 }).catch(() => {});
      await page.waitForTimeout(200);
      const loading = await page.evaluate(() => ({
        loader: !!document.querySelector('#calendar-overview-loader .hh-loader'),
        empty: !!document.querySelector('.mt2026-calendar-empty'),
      }));
      if (!loading.loader || loading.empty) failures.push('loadingState');
      details.loading = loading;
      await page.waitForFunction(() => !document.querySelector('#calendar-overview-loader .hh-loader'), null, { timeout: 7000 });
      await page.waitForTimeout(350);
      const loaded = await page.evaluate(() => {
        const empty = document.querySelector('.mt2026-calendar-empty');
        const create = document.querySelector('.fc-create-button');
        const r = create ? create.getBoundingClientRect() : null;
        return {
          empty: empty ? empty.textContent.trim() : '',
          error: !!document.querySelector('.mt2026-calendar-load-error'),
          createVisible: !!r && r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= window.innerHeight,
          createTop: r ? Math.round(r.top) : null,
        };
      });
      details.loaded = loaded;
      if (!/Add one with the \+ button/.test(loaded.empty) || loaded.error) failures.push('loadedCopy');
      if (width <= 767 && !loaded.createVisible) failures.push('createOffscreen');
      delayed = false;
      await page.unroute(pattern);

      let abort = true;
      await page.route(pattern, async (route) => {
        if (abort) await route.abort('failed');
        else await route.continue();
      });
      await page.click('.fc-next-button');
      await page.waitForSelector('.mt2026-calendar-load-error', { timeout: 6000 }).catch(() => {});
      await page.waitForTimeout(250);
      const failed = await page.evaluate(() => {
        const loader = document.querySelector('#calendar-overview-loader');
        const retry = document.querySelector('.mt2026-calendar-retry');
        const r = retry ? retry.getBoundingClientRect() : null;
        return {
          loaderEmpty: !!loader && loader.children.length === 0 && !(loader.textContent || '').trim(),
          empty: !!document.querySelector('.mt2026-calendar-empty'),
          error: !!document.querySelector('.mt2026-calendar-load-error[role="alert"]'),
          retryVisible: !!r && r.width > 0 && r.height > 0,
        };
      });
      details.failed = failed;
      if (!failed.loaderEmpty || failed.empty || !failed.error || !failed.retryVisible) failures.push('failureState');
      abort = false;
      await page.unroute(pattern);
      await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }), page.click('.mt2026-calendar-retry')]);
      await page.waitForTimeout(1200);
      const retried = await page.evaluate(() => ({
        error: !!document.querySelector('.mt2026-calendar-load-error'),
        loader: (document.querySelector('#calendar-overview-loader')?.textContent || '').trim(),
        toolbar: !!document.querySelector('.fc-toolbar'),
      }));
      details.retried = retried;
      if (retried.error || retried.loader || !retried.toolbar) failures.push('retry');
      return { ok: failures.length === 0, detail: JSON.stringify({ failures, width, details }) };
    },
  },
  {
    id: 'UI-0027',
    route: '/admin/user/list?UserSearch%5BfreeText%5D=zzzz-nope-987',
    widths: [390, 1440],
    themes: ['light'],
    check: async (page, helpers) => {
      const failures = [];
      const details = {};
      const checkGrid = async (name, route, expectedPath) => {
        await helpers.gotoRoute(page, route);
        const before = await page.evaluate(() => {
          const el = document.querySelector('.mt2026-grid-reset');
          if (!el) return { found: false };
          const r = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return {
            found: true,
            visible: r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden',
            text: el.textContent.trim(),
            href: el.getAttribute('href'),
            empty: (document.querySelector('.grid-view .empty')?.textContent || '').includes('No results found'),
          };
        });
        let after = {};
        if (before.found) {
          await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }), page.click('.mt2026-grid-reset')]);
          await page.waitForTimeout(800);
          after = await page.evaluate(() => ({
            path: location.pathname + location.search,
            rows: document.querySelectorAll('.grid-view tbody tr').length,
            empty: !!document.querySelector('.grid-view .empty'),
          }));
        }
        const ok = before.found && before.visible && /Reset/.test(before.text) && before.empty &&
          after.path === expectedPath && after.rows > 0 && !after.empty;
        details[name] = { ok, before, after };
        if (!ok) failures.push(name);
      };
      await checkGrid('user', '/admin/user/list?UserSearch%5BfreeText%5D=zzzz-nope-987', '/admin/user/list');
      await checkGrid('space', '/admin/space?SpaceSearch%5BfreeText%5D=zzzz-nope-987', '/admin/space');
      return { ok: failures.length === 0, detail: JSON.stringify({ failures, details }) };
    },
  },
  {
    id: 'UI-0028',
    route: '/modern-theme/config',
    widths: [390, 1440],
    themes: ['light'],
    check: async (page) => {
      const info = await page.evaluate(() => {
        const h1s = Array.from(document.querySelectorAll('h1'));
        const visible = h1s.filter((h) => {
          const r = h.getBoundingClientRect();
          const s = getComputedStyle(h);
          return r.width > 1 && r.height > 1 && s.display !== 'none' && s.visibility !== 'hidden' && !h.closest('.sr-only,.visually-hidden');
        });
        return { title: document.title, h1Count: h1s.length, visibleH1: visible.map((h) => h.textContent.trim()) };
      });
      const ok = /Modern Theme/.test(info.title) && info.visibleH1.length === 1 && /Modern Theme/.test(info.visibleH1[0]);
      return { ok, detail: JSON.stringify(info) };
    },
  },
  {
    id: 'UI-0030',
    route: '/modern-theme/config',
    widths: [1440],
    themes: ['light'],
    check: async (page, helpers) => {
      const failures = [];
      const details = {};
      const activeInfo = () => page.evaluate(() => {
        const els = Array.from(document.querySelectorAll('#admin-menu a, .mt2026-admin-sidebar a'));
        return els.filter((a) => {
          const r = a.getBoundingClientRect();
          const s = getComputedStyle(a);
          return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden' &&
            (a.classList.contains('active') || a.getAttribute('aria-current') === 'page');
        }).map((a) => ({
          href: a.getAttribute('href'),
          text: a.textContent.trim().replace(/\s+/g, ' '),
          active: a.classList.contains('active'),
          current: a.getAttribute('aria-current'),
        }));
      });
      for (const route of ['/modern-theme/config', '/mail/config', '/calendar/config']) {
        await helpers.gotoRoute(page, route);
        const info = await activeInfo();
        details[route] = info;
        if (!info.some((i) => i.href === '/admin/module' && i.active && i.current === 'page' && /Modules/.test(i.text))) {
          failures.push(route);
        }
      }
      for (const [route, href] of [['/admin/module/list', '/admin/module'], ['/admin/setting/design', '/admin/setting']]) {
        await helpers.gotoRoute(page, route);
        const info = await activeInfo();
        details[route] = info;
        if (!info.some((i) => i.href === href && i.active)) failures.push(route);
      }
      return { ok: failures.length === 0, detail: JSON.stringify({ failures, details }) };
    },
  },
  {
    id: 'UI-0028-routes',
    route: '/mail/config',
    widths: [390, 1440],
    themes: ['light'],
    check: async (page, helpers) => {
      const expected = {
        '/mail/mail/index': 'Messages',
        '/mail/config': 'Messenger Settings',
        '/mail/tag/manage': 'Manage conversation tags',
        '/notification/overview': 'Notification Overview',
        '/notification/admin/defaults': 'Notifications',
        '/calendar/config': 'Calendar Settings',
        '/usermap/map': 'User Location Map',
        '/usermap/admin/index': 'User Location Map Settings',
        '/sermonaudio/admin': 'SermonAudio Settings',
        '/dark-mode/admin': 'Dark Mode Settings',
        '/admin/setting/topics': 'Topics',
        '/admin/information': 'Information',
        '/cfiles/config': 'Files Settings',
        '/birthday/config': 'Birthday Settings',
        '/family/config': 'Family Settings',
        '/activity/admin/defaults': 'E-Mail Summaries',
        '/marketplace/browse': 'Marketplace',
        '/updater/admin': 'Updater Settings',
        '/modern-theme/config': 'Modern Theme Settings',
      };
      const failures = [];
      for (const [route, label] of Object.entries(expected)) {
        await helpers.gotoRoute(page, route);
        const info = await page.evaluate(() => {
          const siteMeta = document.querySelector('meta[name="application-name"]');
          const h1s = Array.from(document.querySelectorAll('h1')).map((h) => ({
            text: h.textContent.trim().replace(/\s+/g, ' '),
            visible: (() => {
              const r = h.getBoundingClientRect();
              const s = getComputedStyle(h);
              return r.width > 1 && r.height > 1 && s.display !== 'none' && s.visibility !== 'hidden';
            })(),
          }));
          return {
            title: document.title,
            site: siteMeta ? siteMeta.getAttribute('content') : '',
            h1s,
          };
        });
        const rest = info.title.replace(/^\s*\(\d+\)\s*/, '');
        const titleOk = !!info.site &&
          info.title.endsWith(' - ' + info.site) &&
          info.title.includes(label) &&
          rest !== info.site &&
          rest !== 'Administration - ' + info.site;
        const h1 = info.h1s[0];
        const h1Ok = info.h1s.length === 1 &&
          !!h1 &&
          (route === '/mail/mail/index'
            ? h1.text !== 'Administration' && h1.text !== info.site
            : h1.text === label);
        if (!titleOk || !h1Ok) {
          failures.push({ route, label, title: info.title, h1s: info.h1s, titleOk, h1Ok });
        }
      }
      return { ok: failures.length === 0, detail: JSON.stringify({ failures }) };
    },
  },
  {
    id: 'UI-0030-about',
    route: '/s/gracebaptist/about',
    widths: [390, 1440],
    themes: ['light', 'dark'],
    check: async (page) => {
      const info = await page.evaluate(() => {
        const visible = (el) => {
          const r = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return r.width > 1 && r.height > 1 && s.display !== 'none' && s.visibility !== 'hidden';
        };
        const menu = document.getElementById('space-main-menu');
        if (!menu) return { missing: true };
        const links = Array.from(menu.querySelectorAll('a.list-group-item'));
        const byHref = (href) => links.filter((a) => a.getAttribute('href') === href && visible(a));
        const markers = Array.from(menu.querySelectorAll('.active, [aria-current]')).filter(visible).map((el) => ({
          text: el.textContent.trim().replace(/\s+/g, ' '),
          href: el.getAttribute('href'),
          active: el.classList.contains('active'),
          current: el.getAttribute('aria-current'),
        }));
        const about = byHref('/s/gracebaptist/about').map((a) => ({
          text: a.textContent.trim().replace(/\s+/g, ' '),
          active: a.classList.contains('active'),
          current: a.getAttribute('aria-current'),
        }));
        return {
          stream: byHref('/s/gracebaptist/home').length,
          calendar: byHref('/s/gracebaptist/calendar').length,
          about,
          markers,
          overflow: document.documentElement.scrollWidth - window.innerWidth,
        };
      });
      const ok = !info.missing &&
        info.stream === 1 &&
        info.calendar === 1 &&
        info.about.length === 1 &&
        info.about[0].active &&
        info.about[0].current === 'page' &&
        /About/.test(info.about[0].text) &&
        info.markers.length === 1 &&
        info.overflow <= 0;
      return { ok, detail: JSON.stringify(info) };
    },
  },
  {
    id: 'UI-0004',
    route: '/dashboard',
    widths: [1440],
    themes: ['light', 'dark'],
    check: async (page, helpers) => {
      const palettes = [
        'ocean-blue', 'royal-purple', 'forest-green', 'slate-gray',
        'sunset-orange', 'rose-pink', 'teal-cyan', 'midnight-dark',
        'warm-amber', 'cobalt-navy', 'ruby-red', 'lavender',
      ];
      const failures = [];
      const details = {};
      for (const route of ['/dashboard', '/spaces']) {
        await helpers.gotoRoute(page, route);
        await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
        await page.waitForSelector(route === '/dashboard' ? '.wall-entry-header-info' : '.card-space', { state: 'visible', timeout: 15000 });
        for (const palette of palettes) {
          const result = await page.evaluate((pal) => {
            document.documentElement.setAttribute('data-theme', pal);
            const parse = (value) => {
              const s = String(value || '').trim();
              let m = s.match(/^rgba?\(([^)]+)\)$/);
              if (m) {
                const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
                if (p.length >= 3 && p.slice(0, 3).every((n) => !Number.isNaN(n))) return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
              }
              m = s.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)$/);
              if (m) return [Number(m[1]) * 255, Number(m[2]) * 255, Number(m[3]) * 255, m[4] !== undefined ? Number(m[4]) : 1];
              if (s === 'transparent') return [0, 0, 0, 0];
              return null;
            };
            const lum = (rgb) => {
              const c = rgb.slice(0, 3).map((v) => {
                const n = v / 255;
                return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
              });
              return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
            };
            const contrast = (fg, bg) => {
              const l1 = lum(fg); const l2 = lum(bg);
              return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
            };
            const opaqueBg = (el) => {
              let node = el;
              while (node && node.nodeType === 1) {
                const c = parse(getComputedStyle(node).backgroundColor);
                if (c && c[3] >= 0.99) return c;
                node = node.parentElement;
              }
              return parse(getComputedStyle(document.body).backgroundColor) || [255, 255, 255, 1];
            };
            const tokenColor = (token) => {
              const probe = document.createElement('span');
              probe.style.color = `var(${token})`;
              probe.style.position = 'absolute';
              probe.style.visibility = 'hidden';
              document.body.appendChild(probe);
              const value = getComputedStyle(probe).color;
              probe.remove();
              return parse(value);
            };
            const check = (name, el, token) => {
              if (!el) return { name, missing: true };
              const cs = getComputedStyle(el);
              const fg = parse(cs.color);
              const bg = opaqueBg(el);
              const ratio = fg && bg ? contrast(fg, bg) : 0;
              const tokenRgb = token ? tokenColor(token) : null;
              const delta = tokenRgb && fg ? Math.max(Math.abs(fg[0] - tokenRgb[0]), Math.abs(fg[1] - tokenRgb[1]), Math.abs(fg[2] - tokenRgb[2])) : 999;
              return { name, color: cs.color, bg: `rgb(${bg[0]},${bg[1]},${bg[2]})`, ratio: Math.round(ratio * 100) / 100, tokenDelta: Math.round(delta * 10) / 10 };
            };
            const out = [];
            if (location.pathname === '/dashboard') {
              const author = document.querySelector('.wall-entry-header-info > h4 > a:not([class])');
              const powered = document.querySelector('a[href*="www.humhub.com"]');
              out.push(check('author', author, '--color-text-accent'));
              if (powered) out.push(check('powered', powered));
            } else {
              out.push(check('cardTitle', document.querySelector('.card-space .card-title'), '--color-text-accent'));
              out.push(check('cardDetails', document.querySelector('.card-space .card-details')));
            }
            return out;
          }, palette);
          const key = `${route}:${palette}`;
          details[key] = result;
          for (const item of result) {
            if (item.missing || !(item.ratio >= 4.5)) failures.push(`${key}:${item.name}`);
          }
        }
        await page.evaluate(() => document.documentElement.removeAttribute('data-theme'));
      }
      return { ok: failures.length === 0, detail: JSON.stringify({ failures, details }) };
    },
  },
  {
    id: 'UI-0031',
    route: '/spaces',
    widths: [1440],
    themes: ['light', 'dark'],
    check: async (page, helpers) => {
      const failures = [];
      const details = {};
      const readAction = async (route, selector, text) => {
        await helpers.gotoRoute(page, route);
        const info = await page.evaluate(({ selector, text }) => {
          const els = Array.from(document.querySelectorAll(selector));
          const el = text ? els.find((e) => e.textContent.trim().includes(text)) : els[0];
          if (!el) return null;
          const cs = getComputedStyle(el);
          return { bg: cs.backgroundColor, color: cs.color, text: el.textContent.trim().replace(/\s+/g, ' ') };
        }, { selector, text });
        if (!info) failures.push(`${route}:missing`);
        return info;
      };
      const actions = [
        ['/spaces', 'a.btn-accent', 'Create Space'],
        ['/people', 'a.btn-accent', 'Invite new people'],
        ['/mail/mail/index', '.mt2026-mail-new-btn', 'New message'],
        ['/calendar', '.fc-create-button', ''],
        ['/admin/setting/design', 'button.btn-primary', 'Save'],
        ['/dashboard', '.mt2026-dashboard-composer__action', 'Post'],
      ];
      const bgs = [];
      for (const [route, selector, text] of actions) {
        const info = await readAction(route, selector, text);
        details[route] = info;
        if (info) bgs.push(info.bg);
      }
      const codes = bgs.map((b) => {
        const m = String(b).match(/^rgba?\(([^)]+)\)$/);
        return m ? m[1].split(/[\s,\/]+/).slice(0, 3).map((n) => Math.round(Number(n))).join(',') : b;
      });
      const unified = bgs.length === actions.length && new Set(codes).size === 1 && codes[0] !== '0,0,0';
      if (!unified) failures.push('fills-differ');
      await helpers.gotoRoute(page, '/calendar');
      const calendar = await page.evaluate(() => {
        const create = document.querySelector('.fc-create-button');
        const active = document.querySelector('.fc-dayGridMonth-button.active');
        if (!create || !active) return { missing: true };
        const csCreate = getComputedStyle(create);
        const csActive = getComputedStyle(active);
        return {
          createBg: csCreate.backgroundColor,
          activeBg: csActive.backgroundColor,
          activeBorder: csActive.borderTopColor,
          activeColor: csActive.color,
          activePushed: active.getAttribute('aria-pressed'),
          activeText: active.textContent.trim(),
        };
      });
      details.calendar = calendar;
      if (calendar.missing || calendar.createBg === calendar.activeBg || calendar.activePushed !== 'true') {
        failures.push('calendar-toggle');
      }
      return { ok: failures.length === 0, detail: JSON.stringify({ failures, details }) };
    },
  },
  {
    id: 'UI-0032',
    route: '/dashboard',
    widths: [1440],
    themes: ['light', 'dark'],
    check: async (page, helpers) => {
      const failures = [];
      const details = {};
      const read = async (route) => {
        await helpers.gotoRoute(page, route);
        await page.waitForTimeout(300);
        return page.evaluate(() => {
          const parse = (value) => {
            const s = String(value || '').trim();
            let m = s.match(/^rgba?\(([^)]+)\)$/);
            if (m) {
              const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
              if (p.length >= 3 && p.slice(0, 3).every((n) => !Number.isNaN(n))) return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
            }
            m = s.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)$/);
            if (m) return [Number(m[1]) * 255, Number(m[2]) * 255, Number(m[3]) * 255, m[4] !== undefined ? Number(m[4]) : 1];
            if (s === 'transparent') return [0, 0, 0, 0];
            return null;
          };
          const token = (name) => {
            const probe = document.createElement('span');
            probe.style.cssText = `position:absolute;visibility:hidden;background-color:var(${name});color:var(${name})`;
            document.body.appendChild(probe);
            const cs = getComputedStyle(probe);
            const out = { color: parse(cs.color), bg: parse(cs.backgroundColor) };
            probe.remove();
            return out;
          };
          const near = (a, b, tol = 8) => a && b && Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])) <= tol;
          const out = { path: location.pathname, dark: document.documentElement.getAttribute('data-bs-theme') === 'dark' };
          const accent = token('--color-text-accent').color;
          const muted = token('--color-text-muted').color;
          const surfaces = {
            bgPrimary: token('--color-bg-primary').bg,
            bgSecondary: token('--color-bg-secondary').bg,
            bgTertiary: token('--color-bg-tertiary').bg,
          };
          out.tokens = { accent, muted, surfaces };
          const author = document.querySelector('.wall-entry-header-info > h4 > a:not([class])');
          if (author) {
            const c = parse(getComputedStyle(author).color);
            out.author = { color: getComputedStyle(author).color, matchesAccent: near(c, accent, 3), isBlueLink: near(c, [124, 180, 248], 2) };
          }
          const spaceLink = document.querySelector('.wall-entry-container-link.link-accent');
          if (spaceLink) {
            const c = parse(getComputedStyle(spaceLink).color);
            out.spaceLink = { color: getComputedStyle(spaceLink).color, matchesMuted: near(c, muted, 3), matchesAccent: near(c, accent, 6) };
          }
          const card = document.querySelector('.card-space');
          if (card) {
            const cardBg = parse(getComputedStyle(card).backgroundColor);
            const panel = card.querySelector('.card-panel');
            const banner = card.querySelector('.card-bg-image');
            const title = card.querySelector('.card-title');
            out.card = {
              cardBg: getComputedStyle(card).backgroundColor,
              panelBg: panel ? getComputedStyle(panel).backgroundColor : null,
              bannerBg: banner ? getComputedStyle(banner).backgroundColor : null,
              panelNearCard: panel ? near(parse(getComputedStyle(panel).backgroundColor), cardBg, 8) : false,
              bannerNearCard: banner ? near(parse(getComputedStyle(banner).backgroundColor), cardBg, 24) : false,
              bannerIsOldGrey: banner ? near(parse(getComputedStyle(banner).backgroundColor), [207, 207, 207], 2) : false,
              panelIsOldDark: panel ? near(parse(getComputedStyle(panel).backgroundColor), [34, 34, 34], 2) : false,
              titleColor: title ? getComputedStyle(title).color : null,
              titleMatchesAccent: title ? near(parse(getComputedStyle(title).color), accent, 3) : false,
            };
          }
          const profileBanner = document.querySelector('.profile-banner-image-container');
          if (profileBanner) {
            const bannerStyle = getComputedStyle(profileBanner);
            out.profileBanner = {
              bg: bannerStyle.backgroundColor,
              bgImage: bannerStyle.backgroundImage,
              matchesTertiary: near(parse(bannerStyle.backgroundColor), surfaces.bgTertiary, 4),
              hasBrandImage: !!bannerStyle.backgroundImage && bannerStyle.backgroundImage !== 'none',
            };
          }
          return out;
        });
      };
      for (const route of ['/dashboard', '/spaces', '/s/gracebaptist/home', '/s/gracebaptist/about', '/u/rook-qa/']) {
        const info = await read(route);
        details[route] = info;
        if (route === '/dashboard' && info.author) {
          if (!info.author.matchesAccent) failures.push('author-role');
          if (info.dark && info.author.isBlueLink) failures.push('author-blue');
        }
        if (route === '/dashboard' && info.spaceLink) {
          if (!info.spaceLink.matchesMuted || (info.dark && info.spaceLink.matchesAccent)) failures.push('space-link-role');
        }
        if (route === '/spaces' && info.card) {
          if (!info.card.panelNearCard || info.card.panelIsOldDark) failures.push('card-panel');
          if (!info.card.bannerNearCard || info.card.bannerIsOldGrey) failures.push('card-banner');
          if (!info.card.titleMatchesAccent) failures.push('card-title-role');
        }
        if (info.profileBanner && !info.profileBanner.matchesTertiary && !info.profileBanner.hasBrandImage) failures.push(`profile-banner:${route}`);
      }
      return { ok: failures.length === 0, detail: JSON.stringify({ failures, details }) };
    },
  },
  {
    id: 'UI-0034',
    route: '/people',
    widths: [1440, 390],
    themes: ['light', 'dark'],
    check: async (page, helpers) => {
      const failures = [];
      const details = {};
      const routes = [
        ['/people', 'Directory'],
        ['/mail/mail/index', 'Messages'],
        ['/calendar', 'Calendar'],
      ];
      for (const [route, expectedPill] of routes) {
        await helpers.gotoRoute(page, route);
        const r = await page.evaluate((expectedPill) => {
          const vis = (el) => {
            if (!el || !el.isConnected) return false;
            const s = getComputedStyle(el);
            if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity || '1') <= 0.02) return false;
            const b = el.getBoundingClientRect();
            return b.width > 0 && b.height > 0;
          };
          const probeColor = (name) => {
            const el = document.createElement('span');
            el.style.color = `var(${name})`;
            document.body.appendChild(el);
            const c = getComputedStyle(el).color;
            el.remove();
            return c;
          };
          const activeLinks = Array.from(document.querySelectorAll('#top-menu-nav > li > a.active')).filter(vis);
          const ariaLinks = Array.from(document.querySelectorAll('#top-menu-nav > li > a[aria-current="page"]')).filter(vis);
          const topbarActive = Array.from(document.querySelectorAll('#topbar .nav-link.active')).filter(vis);
          const active = activeLinks[0] || null;
          const activeClassAttr = active ? (active.getAttribute('class') || '') : '';
          const pill = document.querySelector('.context-switcher-button .context-label');
          const icons = Array.from(document.querySelectorAll('#topbar i.fa')).filter(vis);
          const activeIcons = icons.filter((i) => i.closest('a.active'));
          const inactiveIcons = icons.filter((i) => !i.closest('a.active'));
          const duplicateMail = Array.from(document.querySelectorAll('#topbar #icon-messages, #topbar .notifications a[href*="/mail"], #topbar .notifications .mt2026-header-mail-extra')).filter(vis);
          return {
            width: window.innerWidth,
            pillText: pill ? (pill.textContent || '').trim() : '',
            expectedPill,
            activeNavCount: activeLinks.length,
            ariaCurrentCount: ariaLinks.length,
            topbarActiveCount: topbarActive.length,
            activeClassAttr,
            activeClassTokens: (activeClassAttr.match(/\bactive\b/g) || []).length,
            activeIsAria: !!(active && ariaLinks[0] === active),
            visibleMailNav: Array.from(document.querySelectorAll('#top-menu-nav a[href*="/mail"]')).some(vis),
            duplicateMailCount: duplicateMail.length,
            mailLinkCount: document.querySelectorAll('#topbar a[href*="/mail"]').length,
            inactiveColors: Array.from(new Set(inactiveIcons.map((i) => getComputedStyle(i).color))),
            activeColors: Array.from(new Set(activeIcons.map((i) => getComputedStyle(i).color))),
            textPrimary: probeColor('--color-text-primary'),
            primaryStrong: probeColor('--color-primary-strong'),
            primaryStrongHover: probeColor('--color-primary-strong-hover'),
            textAccent: probeColor('--color-text-accent'),
            isDark: document.documentElement.getAttribute('data-bs-theme') === 'dark',
            overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
          };
        }, expectedPill);
        details[route] = r;
        if (r.pillText !== expectedPill) failures.push(`${route}:pill:${r.pillText}`);
        if (r.duplicateMailCount !== 0) failures.push(`${route}:duplicateMail`);
        if (r.mailLinkCount < 1) failures.push(`${route}:mailMissing`);
        if (r.overflow) failures.push(`${route}:overflow`);
        if (r.width >= 992) {
          if (r.activeNavCount !== 1 || r.ariaCurrentCount !== 1 || r.topbarActiveCount !== 1 || !r.activeIsAria) failures.push(`${route}:activeMarker`);
          if (r.activeClassTokens !== 1) failures.push(`${route}:duplicateActiveClass`);
          if (!r.visibleMailNav) failures.push(`${route}:mailNavHidden`);
          if (r.inactiveColors.length !== 1 || r.inactiveColors[0] !== r.textPrimary) failures.push(`${route}:inactiveIconColor`);
          const expectedActive = r.isDark ? r.textAccent : r.primaryStrongHover;
          if (!r.activeColors.length || r.activeColors.some((c) => c !== expectedActive)) failures.push(`${route}:activeIconColor`);
        } else if (r.inactiveColors.length && r.inactiveColors.length !== 1) {
          failures.push(`${route}:mobileIconColor`);
        }
      }
      return { ok: failures.length === 0, detail: JSON.stringify({ failures, details }) };
    },
  },
  {
    id: 'UI-0035',
    route: '/mail/mail/index',
    widths: [1440, 390],
    themes: ['light', 'dark'],
    check: async (page, helpers) => {
      const failures = [];
      const details = { source: {}, live: {} };
      const allowed = [12, 14, 16, 18, 20, 24, 30, 36, 48];
      const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        return entry.isDirectory() ? walk(full) : (entry.name.endsWith('.scss') ? [full] : []);
      });
      const scssRoot = path.resolve(__dirname, '../../themes/ModernTheme/scss/humhub');
      const badSource = [];
      for (const file of walk(scssRoot)) {
        const src = fs.readFileSync(file, 'utf8');
        const decl = /(?<![$\w-])font-size\s*:\s*([^;{}]+);/g;
        let m;
        while ((m = decl.exec(src))) {
          const px = /(-?\d*\.?\d+)px/g;
          let p;
          while ((p = px.exec(m[1]))) {
            const value = Number(p[1]);
            if (value !== 0 && (!allowed.includes(value) || value < 12)) {
              badSource.push(`${path.relative(scssRoot, file)}:${value}px`);
            }
          }
        }
      }
      details.source = { bad: badSource };
      if (badSource.length) failures.push('sourceScale');

      await helpers.gotoRoute(page, '/mail/mail/index');
      await page.waitForSelector('.messagePreviewEntry.selected', { timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(350);
      if (await page.locator('.mail-conversation-entry .conversation-entry-time:visible').count() === 0) {
        const entry = page.locator('.messagePreviewEntry.selected, .messagePreviewEntry').first();
        if (await entry.count()) {
          await entry.click();
          await page.waitForSelector('.mail-conversation-entry .conversation-entry-time:visible', { timeout: 8000 }).catch(() => {});
        }
      }
      const mail = await page.evaluate(() => {
        const sizes = (sel) => Array.from(document.querySelectorAll(sel))
          .filter((el) => {
            const s = getComputedStyle(el);
            const b = el.getBoundingClientRect();
            return s.display !== 'none' && s.visibility !== 'hidden' && b.width > 0 && b.height > 0;
          })
          .slice(0, 6)
          .map((el) => parseFloat(getComputedStyle(el).fontSize));
        return {
          timestamps: sizes('.mail-conversation-entry .conversation-entry-time'),
          content: sizes('.mail-conversation-entry .conversation-entry-content'),
          nav: sizes('#top-menu-nav > li > a'),
          body: parseFloat(getComputedStyle(document.body).fontSize),
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      details.live.mail = mail;
      if (!mail.timestamps.length || mail.timestamps.some((v) => v < 12 || !allowed.includes(v))) failures.push('mailTimestamp');
      if (!mail.content.length || mail.content.some((v) => !allowed.includes(v) || v < 14)) failures.push('mailContent');
      if (!allowed.includes(mail.body) || mail.body < 12) failures.push('bodySize');
      if (mail.nav.length && mail.nav.some((v) => v !== 14)) failures.push('navSize');
      if (mail.overflow) failures.push('mailOverflow');

      for (const [route, label] of [['/s/gracebaptist/home', 'home'], ['/dashboard', 'dashboard']]) {
        await helpers.gotoRoute(page, route);
        const r = await page.evaluate(() => {
          const sizes = (sel) => Array.from(document.querySelectorAll(sel))
            .filter((el) => {
              const s = getComputedStyle(el);
              const b = el.getBoundingClientRect();
              return s.display !== 'none' && s.visibility !== 'hidden' && b.width > 0 && b.height > 0;
            })
            .slice(0, 8)
            .map((el) => parseFloat(getComputedStyle(el).fontSize));
          return {
            streamBody: sizes('.wall-entry-body, .wall-entry-content'),
            streamMeta: sizes('.wall-entry-header-info > h5 > a, .wall-entry-header-info > h5 time, .wall-entry-header .timestamp'),
            body: parseFloat(getComputedStyle(document.body).fontSize),
            overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
          };
        });
        details.live[label] = r;
        if (!r.streamBody.length || r.streamBody.some((v) => !allowed.includes(v) || v < 14)) failures.push(`${label}:streamBody`);
        if (!r.streamMeta.length || r.streamMeta.some((v) => !allowed.includes(v) || v < 12)) failures.push(`${label}:streamMeta`);
        if (!allowed.includes(r.body) || r.body < 12) failures.push(`${label}:body`);
        if (r.overflow) failures.push(`${label}:overflow`);
      }
      return { ok: failures.length === 0, detail: JSON.stringify({ failures, details }) };
    },
  },
  {
    id: 'UI-0029',
    route: '/dashboard',
    widths: [1440],
    themes: ['light'],
    check: async (page) => {
      const cssUrl = await page.evaluate(() => {
        const link = document.querySelector('link[href*="theme.css"]');
        return link ? new URL(link.getAttribute('href'), location.href).href : null;
      });
      const failures = [];
      const details = { cssUrl };
      if (!cssUrl) {
        failures.push('themeCssLink');
        return { ok: false, detail: JSON.stringify({ failures, details }) };
      }
      const identity = await rawAssetGet(cssUrl, { 'Accept-Encoding': 'identity' });
      const compressed = await rawAssetGet(cssUrl, { 'Accept-Encoding': 'gzip, br' });
      const encoding = String(compressed.headers['content-encoding'] || 'identity');
      details.identity = {
        status: identity.status,
        bytes: identity.bytes,
        encoding: identity.headers['content-encoding'] || 'identity',
      };
      details.compressed = { status: compressed.status, bytes: compressed.bytes, encoding };
      if (identity.status !== 200) failures.push('identityStatus');
      if (compressed.status !== 200) failures.push('compressedStatus');
      if (!/^(gzip|br)$/i.test(encoding)) failures.push('compressionEncoding');
      if (!(compressed.bytes > 0 && compressed.bytes < identity.bytes * 0.5)) failures.push('compressionRatio');
      return { ok: failures.length === 0, detail: JSON.stringify({ failures, details }) };
    },
  },
  {
    id: 'UI-0038',
    route: '/dashboard',
    widths: [390],
    themes: ['light', 'dark'],
    check: async (page, helpers) => {
      const cdp = await page.context().newCDPSession(page);
      const failures = [];
      const details = {};
      const setSafeAreaBottom = async (bottom) => {
        await cdp.send('Emulation.setSafeAreaInsetsOverride', {
          insets: { top: 0, bottom, left: 0, right: 0 },
        });
      };
      try {
        await setSafeAreaBottom(34);
        await helpers.gotoRoute(page, '/dashboard');
        await page.waitForTimeout(350);
        const m = await page.evaluate(() => {
          const nav = document.querySelector('#mt2026-mobile-nav');
          if (!nav) return { navFound: false };
          const nr = nav.getBoundingClientRect();
          const ns = getComputedStyle(nav);
          const pad = parseFloat(ns.paddingBottom) || 0;
          const after = getComputedStyle(document.body, '::after');
          const labels = Array.from(nav.querySelectorAll('.nav-label')).map((el) => {
            const r = el.getBoundingClientRect();
            const range = document.createRange();
            range.selectNodeContents(el);
            const rr = range.getBoundingClientRect();
            return {
              text: el.textContent.trim(),
              clientH: el.clientHeight,
              scrollH: el.scrollHeight,
              top: r.top,
              bottom: r.bottom,
              rangeBottom: rr.bottom,
              flexShrink: getComputedStyle(el).flexShrink,
            };
          });
          return {
            navFound: true,
            width: innerWidth,
            height: innerHeight,
            nav: { top: nr.top, bottom: nr.bottom, height: nr.height, paddingBottom: pad, zIndex: ns.zIndex },
            after: { zIndex: after.zIndex },
            labels,
          };
        });
        details.dashboard = m;
        if (!m.navFound) failures.push('navMissing');
        if (m.labels && m.labels.length !== 5) failures.push('labelCount');
        if (m.nav) {
          if (m.nav.height < 89) failures.push('navHeight');
          if (m.nav.bottom < m.height - 1) failures.push('navNotFlushBottom');
          if (m.nav.paddingBottom < 33) failures.push('safeAreaPadding');
          if (Number(m.after.zIndex) >= Number(m.nav.zIndex)) failures.push('afterAboveNav');
        }
        for (const l of m.labels || []) {
          if (l.clientH < 15 || l.clientH < l.scrollH - 0.5) failures.push('labelClipped:' + l.text);
          if (l.rangeBottom > l.bottom + 0.75) failures.push('labelRangeClipped:' + l.text);
          if (m.nav && l.bottom > m.nav.bottom - m.nav.paddingBottom + 0.75) failures.push('labelBelowContent:' + l.text);
        }
      } finally {
        await setSafeAreaBottom(0).catch(() => {});
        await cdp.detach().catch(() => {});
      }
      return { ok: failures.length === 0, detail: JSON.stringify({ failures, details }) };
    },
  },
  {
    id: 'UI-0039',
    route: '/mail/mail/index',
    widths: [390],
    check: async (page) => {
      await page.waitForSelector('.messagePreviewEntry', { timeout: 15000 });
      await setMailFormattingBarPreference(page, true);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.messagePreviewEntry', { timeout: 15000 });
      await page.waitForTimeout(800);
      for (let attempt = 0; attempt < 3; attempt++) {
        await page.locator('.messagePreviewEntry').first().click();
        try {
          await page.waitForSelector('.mail-conversation-entry .conversation-entry-content:visible', { timeout: 5000 });
          break;
        } catch (e) {
          await page.waitForTimeout(600);
        }
      }
      await page.waitForSelector('.mail-conversation-entry .conversation-entry-content:visible', { timeout: 15000 });
      const firstEntry = page.locator('.mail-conversation-entry:has(.conversation-entry-content:visible)').first();
      await firstEntry.locator('.conversation-entry-content').click();
      await page.waitForTimeout(300);
      await firstEntry.locator('.conversation-edit-button').click();
      await page.waitForSelector('.modal.show .ProseMirror', { timeout: 10000 });
      await page.waitForTimeout(300);
      const before = await page.evaluate(() => {
        const menubar = document.querySelector('.modal.show .ProseMirror-menubar');
        return menubar ? getComputedStyle(menubar).display : null;
      });
      await page.locator('.modal.show .ProseMirror').first().click();
      await page.waitForTimeout(500);
      const r = await page.evaluate(() => {
        const modal = document.querySelector('.modal.show .modal-content');
        const body = modal.querySelector('.modal-body');
        const menubar = modal.querySelector('.ProseMirror-menubar');
        const br = body.getBoundingClientRect();
        const mr = menubar ? menubar.getBoundingClientRect() : null;
        const triggers = [...modal.querySelectorAll('.ProseMirror-menubar .ProseMirror-menu-trigger, .ProseMirror-menubar .ProseMirror-menu-dropdown')]
          .filter((e) => {
            const cs = getComputedStyle(e);
            const rect = e.getBoundingClientRect();
            return cs.display !== 'none' && cs.visibility !== 'hidden' && rect.width > 1 && rect.height > 1;
          });
        return {
          menubarDisplay: menubar ? getComputedStyle(menubar).display : null,
          menubarHeight: mr ? mr.height : null,
          menubarRight: mr ? mr.right : null,
          bodyRight: br.right,
          bodyScrollWidth: body.scrollWidth,
          bodyClientWidth: body.clientWidth,
          docScrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          hiddenDnoneVisible: [...modal.querySelectorAll('.ProseMirror-menubar .d-none')].filter((e) => getComputedStyle(e).display !== 'none').length,
          triggerCount: triggers.length,
        };
      });
      const ok = before === 'none'
        && r.menubarDisplay !== 'none'
        && r.menubarHeight !== null && r.menubarHeight <= 64
        && r.menubarRight !== null && r.menubarRight <= r.bodyRight + 1
        && r.bodyScrollWidth <= r.bodyClientWidth + 1
        && r.docScrollWidth <= r.innerWidth + 1
        && r.hiddenDnoneVisible === 0
        && r.triggerCount > 0;
      return { ok, detail: JSON.stringify({ beforeDisplay: before, ...r }) };
    },
  },
  {
    id: 'UI-0040',
    route: '/dashboard',
    widths: [390],
    check: async (page) => {
      await openDashboardComments(page);
      const selected = await page.evaluate(() => {
        const links = [...document.querySelectorAll('.single-comment a[data-action-click="comment.toggleComment"]')]
          .filter((a) => {
            const cs = getComputedStyle(a);
            const r = a.getBoundingClientRect();
            return cs.display !== 'none' && cs.visibility !== 'hidden'
              && r.width > 1 && r.height > 1
              && !a.querySelector('.mt2026-thread-chevron');
          });
        if (!links.length) return false;
        links[0].setAttribute('data-ui0040-reply', '1');
        return true;
      });
      if (!selected) return { ok: false, detail: 'no plain Reply link visible' };
      await page.locator('[data-ui0040-reply="1"]').click();
      await page.waitForTimeout(1000);
      const r = await page.evaluate(() => {
        const active = document.activeElement;
        const form = active && active.closest ? active.closest('.comment_create') : null;
        const cs = form ? getComputedStyle(form) : null;
        const rect = form ? form.getBoundingClientRect() : null;
        return {
          hasForm: !!form,
          activeTag: active ? active.tagName : null,
          showOnMobile: form ? form.classList.contains('show-on-mobile') : false,
          height: rect ? rect.height : null,
          opacity: cs ? cs.opacity : null,
          display: cs ? cs.display : null,
          docScrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        };
      });
      const ok = r.hasForm
        && r.showOnMobile
        && r.height !== null && r.height > 20
        && r.opacity !== '0'
        && r.display !== 'none'
        && r.docScrollWidth <= r.innerWidth + 1;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0041',
    route: '/dashboard',
    widths: [360, 375],
    check: async (page) => {
      const marked = await page.evaluate(() => {
        const btn = [...document.querySelectorAll('.wall-entry [aria-label="Toggle stream entry menu"], .stream-entry [aria-label="Toggle stream entry menu"]')]
          .find((e) => {
            const cs = getComputedStyle(e);
            const r = e.getBoundingClientRect();
            return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 1 && r.height > 1;
          });
        if (!btn) return false;
        btn.setAttribute('data-ui0041', '1');
        return true;
      });
      if (!marked) return { ok: false, detail: 'no visible stream entry menu toggle' };
      await page.locator('[data-ui0041="1"]').click();
      await page.waitForTimeout(500);
      const r = await page.evaluate(() => {
        const menu = document.querySelector('.dropdown-menu.show');
        if (!menu) return { open: false };
        const cs = getComputedStyle(menu);
        const rect = menu.getBoundingClientRect();
        const top = Math.round(rect.top);
        const bottom = Math.round(rect.bottom);
        const left = Math.round(rect.left);
        const right = Math.round(rect.right);
        const vh = window.innerHeight;
        const vw = window.innerWidth;
        const x = Math.min(Math.max(rect.left + rect.width / 2, 0), vw);
        const y = Math.min(Math.max(rect.top + 20, 0), vh);
        const at = document.elementFromPoint(x, y);
        return {
          open: true,
          pos: cs.position,
          top,
          bottom,
          left,
          right,
          vh,
          vw,
          inVp: top >= 0 && bottom <= vh + 1 && left >= 0 && right <= vw + 1,
          hit: !!at && (at === menu || menu.contains(at)),
          cls: menu.className,
        };
      });
      const ok = r.open && r.pos === 'fixed' && r.inVp && r.hit;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0042',
    route: '/mail/mail/index',
    widths: [390],
    check: async (page) => {
      await page.waitForSelector('.messagePreviewEntry', { timeout: 15000 });
      await page.locator('.messagePreviewEntry').first().click();
      await page.waitForTimeout(1500);
      const r = await page.evaluate(async () => {
        var html = document.documentElement;
        var measure = () => {
          var rect = (sel) => {
            var el = document.querySelector(sel);
            if (!el) return null;
            var b = el.getBoundingClientRect();
            return [Math.round(b.top), Math.round(b.bottom), Math.round(b.height)];
          };
          return {
            layout: rect('#layout-content'),
            header: rect('#mail-conversation-header'),
            dock: rect('.mt2026-mail-composer-dock'),
            editor: rect('.mt2026-mail-composer-dock .ProseMirror'),
            bodyH: Math.round(document.body.getBoundingClientRect().height),
          };
        };
        var snap = () => {
          var m = measure();
          return {
            vvh: getComputedStyle(html).getPropertyValue('--vvh').trim(),
            layout: m.layout,
            header: m.header,
            dock: m.dock,
            editor: m.editor,
            bodyH: m.bodyH,
          };
        };
        var before = snap();
        html.style.setProperty('--vvh', '520px');
        await new Promise((resolve) => setTimeout(resolve, 350));
        var kb = measure();
        html.style.setProperty('--vvh', before.vvh || (window.innerHeight + 'px'));
        await new Promise((resolve) => setTimeout(resolve, 350));
        var after = measure();
        return { before, kb, after };
      });
      const topbar = r.before.layout[0];
      const expected = 520 - topbar;
      const ok = !!r.kb.layout && Math.abs(r.kb.layout[2] - expected) <= 2 && r.kb.layout[1] <= 521 && !!r.kb.header && r.kb.header[1] <= 521 && !!r.kb.dock && r.kb.dock[1] <= 521 && !!r.kb.editor && r.kb.editor[1] <= 521 && r.kb.bodyH <= 522 && !!r.after.layout && r.after.layout[2] >= r.before.layout[2] - 2 && r.after.layout[1] <= r.before.layout[1] + 2;
      return { ok, detail: JSON.stringify({ topbar, expected, ...r }) };
    },
  },
  {
    id: 'UI-0043',
    route: '/mail/mail/index',
    widths: [390],
    check: async (page) => {
      await page.waitForSelector('.messagePreviewEntry', { timeout: 15000 });
      await page.waitForTimeout(500);
      const before = await page.evaluate(() => {
        const back = document.querySelector('.mt2026-mail-spaces-back');
        const title = document.querySelector('.mt2026-mail-sidebar-title');
        const burger = title ? title.querySelector('.d-sm-none') : null;
        const rect = back ? back.getBoundingClientRect() : null;
        return {
          back: back ? { href: back.getAttribute('href'), aria: back.getAttribute('aria-label'), display: getComputedStyle(back).display, w: Math.round(rect.width), h: Math.round(rect.height) } : null,
          burgerVisible: burger ? getComputedStyle(burger).display !== 'none' : false,
          titleAction: title ? title.getAttribute('data-action-click') : 'no-title',
          entries: [...document.querySelectorAll('.messagePreviewEntry')].filter(e => e.offsetParent !== null).length,
          inboxH: Math.round((document.getElementById('inbox') || { getBoundingClientRect: () => ({ height: 0 }) }).getBoundingClientRect().height),
        };
      });
      await page.locator('.mt2026-mail-sidebar-title').click();
      await page.waitForTimeout(400);
      const afterHeading = await page.evaluate(() => {
        const inbox = document.getElementById('inbox');
        return {
          entries: [...document.querySelectorAll('.messagePreviewEntry')].filter(e => e.offsetParent !== null).length,
          inboxH: inbox ? Math.round(inbox.getBoundingClientRect().height) : 0,
        };
      });
      await page.locator('.mt2026-mail-spaces-back').click();
      await page.waitForURL(/\/spaces$/, { timeout: 8000 }).catch(() => {});
      const landed = new URL(page.url()).pathname;
      const ok = !!before.back
        && before.back.href === '/spaces'
        && before.back.display !== 'none'
        && before.back.w >= 44 && before.back.h >= 44
        && /back to spaces/i.test(before.back.aria || '')
        && !before.burgerVisible
        && before.titleAction === null
        && before.entries > 0 && before.inboxH > 100
        && afterHeading.entries === before.entries && afterHeading.inboxH >= before.inboxH - 2
        && landed === '/spaces';
      return { ok, detail: JSON.stringify({ before, afterHeading, landed }) };
    },
  },
  {
    id: 'UI-0044',
    route: '/mail/mail/index',
    widths: [1440],
    check: async (page) => {
      await page.waitForSelector('#mail-conversation-root .mail-conversation-entry, .mt2026-mail-composer-dock .ProseMirror', { timeout: 15000 });
      await page.waitForTimeout(1000);
      const r = await page.evaluate(() => {
        const dock = document.querySelector('.mt2026-mail-composer-dock');
        const cs = dock ? getComputedStyle(dock) : null;
        const rect = dock ? dock.getBoundingClientRect() : null;
        return {
          hasConv: document.body.classList.contains('mt2026-mail-has-conversation'),
          dock: dock ? { display: cs.display, h: Math.round(rect.height), top: Math.round(rect.top), bottom: Math.round(rect.bottom) } : null,
          vh: window.innerHeight,
        };
      });
      const ok = r.hasConv && !!r.dock && r.dock.display !== 'none' && r.dock.h >= 20 && r.dock.bottom <= r.vh + 1;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0045',
    route: '/mail/mail/index',
    widths: [390],
    check: async (page) => {
      await page.waitForSelector('.messagePreviewEntry', { timeout: 15000 });
      await page.locator('.messagePreviewEntry').first().click();
      await page.waitForTimeout(1500);
      const r = await page.evaluate(() => {
        const e = document.getElementById('conversation-tags-root');
        if (!e) return { found: false };
        const cs = getComputedStyle(e);
        return { found: true, styleAttr: e.getAttribute('style'), display: cs.display, h: Math.round(e.getBoundingClientRect().height), badges: e.querySelectorAll('.badge').length };
      });
      const wantsHidden = r.found && /display\s*:\s*none/i.test(r.styleAttr || '');
      const ok = r.found && (!wantsHidden || (r.display === 'none' || r.h === 0));
      return { ok, detail: JSON.stringify({ wantsHidden, ...r }) };
    },
  },
  {
    id: 'UI-0046',
    route: '/mail/mail/index',
    widths: [390],
    check: async (page) => {
      await page.waitForSelector('#mail-conversation-create-button', { timeout: 15000 });
      await page.click('#mail-conversation-create-button');
      await page.waitForSelector('.modal.show #createmessage-recipient', { timeout: 10000 });
      await page.waitForTimeout(400);
      const r = await page.evaluate(() => {
        const label = document.querySelector('.modal.show label[for="createmessage-recipient"]');
        const after = label ? getComputedStyle(label, '::after').content : null;
        const span = label ? label.querySelector('.required') : null;
        return { after, spanText: span ? span.textContent : null, spanDisplay: span ? getComputedStyle(span).display : null };
      });
      const ok = r.after === 'none' && r.spanText === '*' && r.spanDisplay !== 'none';
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0047',
    route: '/mail/mail/index',
    widths: [390],
    check: async (page) => {
      await page.waitForSelector('.messagePreviewEntry', { timeout: 15000 });
      await page.locator('.messagePreviewEntry').first().click();
      await page.waitForTimeout(1500);
      await page.locator('#conversation-settings-button').click();
      await page.waitForTimeout(400);
      await page.locator('.dropdown-menu.show .mt2026-mail-settings-item').click();
      await page.waitForTimeout(500);
      const r = await page.evaluate(() => {
        const item = document.querySelector('.mt2026-mail-settings-item');
        const d = document.querySelector('.mt2026-drawer-settings');
        const h3 = d ? d.querySelector('h3') : null;
        return {
          itemText: item ? item.textContent.trim() : null,
          drawerAria: d ? d.getAttribute('aria-label') : null,
          h3: h3 ? h3.textContent.trim() : null,
        };
      });
      const ok = r.itemText === 'Message settings' && r.drawerAria === 'Message settings' && r.h3 === 'Message settings';
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0048',
    route: '/mail/mail/index',
    widths: [390],
    check: async (page) => {
      await page.waitForSelector('.messagePreviewEntry', { timeout: 15000 });
      await page.locator('.messagePreviewEntry').first().click();
      await page.waitForTimeout(1500);
      const before = await page.evaluate(() => {
        const el = document.querySelector('.mail-conversation-entry .conversation-entry-content');
        return el ? parseFloat(getComputedStyle(el).fontSize) : null;
      });
      await page.locator('#conversation-settings-button').click();
      await page.waitForTimeout(400);
      await page.locator('.dropdown-menu.show .mt2026-mail-settings-item').click();
      await page.waitForTimeout(500);
      await page.selectOption('.mt2026-setting-font-scale', '130');
      await page.waitForTimeout(500);
      const after = await page.evaluate(() => {
        const el = document.querySelector('.mail-conversation-entry .conversation-entry-content');
        const root = document.getElementById('mail-conversation-root');
        return { font: el ? parseFloat(getComputedStyle(el).fontSize) : null, scale: root ? getComputedStyle(root).getPropertyValue('--mt2026-mail-font-scale').trim() : null };
      });
      await page.selectOption('.mt2026-setting-font-scale', '100');
      const ok = before !== null && after.font !== null && after.scale === '1.3' && after.font >= before * 1.25 && after.font <= before * 1.35;
      return { ok, detail: JSON.stringify({ before, after }) };
    },
  },
  {
    id: 'UI-0049',
    route: '/mail/mail/index',
    widths: [390, 1440],
    check: async (page) => {
      await page.waitForSelector('.messagePreviewEntry', { timeout: 15000 });
      await page.locator('.messagePreviewEntry').first().click();
      await page.waitForTimeout(1500);
      await page.locator('#conversation-settings-button').click();
      await page.waitForTimeout(400);
      await page.locator('.dropdown-menu.show .mt2026-mail-settings-item').click();
      await page.waitForTimeout(500);
      const r = await page.evaluate(() => {
        const input = document.querySelector('.mt2026-drawer-settings .mt2026-setting-enter-to-send');
        const row = input ? input.closest('.setting-item') : null;
        const cs = row ? getComputedStyle(row) : null;
        return { width: window.innerWidth, found: !!input, rowVisible: !!(row && cs && cs.display !== 'none' && row.getBoundingClientRect().height > 0) };
      });
      const ok = r.found && (r.width <= 991 ? !r.rowVisible : r.rowVisible);
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0050',
    route: '/mail/mail/index',
    widths: [390],
    check: async (page) => {
      await page.waitForSelector('.messagePreviewEntry', { timeout: 15000 });
      await page.locator('.messagePreviewEntry').first().click();
      await page.waitForTimeout(1500);
      await page.locator('#conversation-settings-button').click();
      await page.waitForTimeout(400);
      await page.locator('.dropdown-menu.show .mt2026-mail-settings-item').click();
      await page.waitForTimeout(500);
      const r = await page.evaluate(() => {
        const box = document.querySelector('.mt2026-drawer-settings .mt2026-setting-formatting-bar');
        const cs = box ? getComputedStyle(box) : null;
        const isDark = document.documentElement.getAttribute('data-bs-theme') === 'dark';
        return { dark: isDark, border: cs ? cs.borderTopColor : null, checked: box ? box.checked : null };
      });
      const expected = r.dark ? 'rgb(148, 163, 184)' : 'rgb(100, 116, 139)';
      const ok = r.checked === false && r.border === expected;
      return { ok, detail: JSON.stringify({ expected, ...r }) };
    },
  },
  {
    id: 'UI-0051',
    route: '/mail/mail/index',
    widths: [390, 1440],
    check: async (page) => {
      await page.waitForSelector('.messagePreviewEntry', { timeout: 15000 });
      await page.locator('.messagePreviewEntry').first().click();
      await page.waitForTimeout(1600);
      await page.mouse.move(5, 5);
      await page.waitForTimeout(250);
      const measure = () => page.evaluate(() => {
        const e = document.querySelector('.mail-conversation-entry');
        if (!e) return null;
        const menu = e.querySelector('.conversation-menu');
        const btn = e.querySelector('.conversation-edit-button');
        const cs = menu ? getComputedStyle(menu) : null;
        return {
          w: window.innerWidth,
          hasBtn: !!btn,
          opacity: cs ? cs.opacity : null,
          pointer: cs ? cs.pointerEvents : null,
          open: e.classList.contains('mt2026-entry-actions-open'),
        };
      });
      const before = await measure();
      let after;
      let afterOutside;
      if (before && before.w <= 991) {
        await page.locator('.mail-conversation-entry .conversation-entry-content').first().click();
        await page.waitForTimeout(300);
        after = await measure();
        await page.mouse.move(5, 300);
        await page.waitForTimeout(250);
        await page.evaluate(() => {
          const list = document.querySelector('.conversation-entry-list');
          if (list) list.click();
        });
        await page.waitForTimeout(300);
        afterOutside = await measure();
      } else {
        await page.locator('.mail-conversation-entry').first().hover();
        await page.waitForTimeout(350);
        after = await measure();
        await page.mouse.move(5, 300);
        await page.waitForTimeout(350);
        afterOutside = await measure();
      }
      const ok = !!before && before.hasBtn && before.opacity === '0'
        && !!after && after.opacity === '1'
        && (after.w > 991 || after.open === true)
        && !!afterOutside && afterOutside.opacity === '0';
      return { ok, detail: JSON.stringify({ before, after, afterOutside }) };
    },
  },
  {
    id: 'UI-0052',
    route: '/mail/mail/index',
    widths: [390, 1440],
    check: async (page) => {
      await page.waitForSelector('.messagePreviewEntry', { timeout: 15000 });
      await page.locator('.messagePreviewEntry').first().click();
      await page.waitForTimeout(1500);
      const before = await page.evaluate(() => {
        const btn = document.querySelector('.mt2026-mail-settings-btn');
        const toggle = document.querySelector('.mt2026-mail-topbar-toggle');
        const item = document.querySelector('.mt2026-mail-settings-item');
        return {
          settingsBtnVisible: !!(btn && btn.offsetParent !== null),
          togglePresent: !!toggle,
          hasItem: !!item,
          itemText: item ? item.textContent.trim() : null,
        };
      });
      await page.locator('#conversation-settings-button').click();
      await page.waitForTimeout(400);
      const menuOpen = await page.evaluate(() => !!document.querySelector('.dropdown-menu.show .mt2026-mail-settings-item'));
      await page.locator('.dropdown-menu.show .mt2026-mail-settings-item').click();
      await page.waitForTimeout(500);
      const drawer = await page.evaluate(() => {
        const d = document.querySelector('.mt2026-drawer-settings');
        const h = d ? d.querySelector('h3') : null;
        return { open: !!d, h3: h ? h.textContent.trim() : null };
      });
      const ok = !before.settingsBtnVisible && before.togglePresent === false && before.hasItem && before.itemText === 'Message settings' && menuOpen && drawer.open && drawer.h3 === 'Message settings';
      return { ok, detail: JSON.stringify({ before, menuOpen, drawer }) };
    },
  },
  {
    id: 'UI-0053',
    route: '/mail/mail/index',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await page.waitForTimeout(400);
      const scan = () => page.evaluate(() => {
        const els = ['#mt2026-mobile-search', '#search-menu'].map((s) => document.querySelector(s)).filter(Boolean);
        const vis = els.filter((e) => {
          const cs = getComputedStyle(e);
          const r = e.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0;
        });
        return { found: els.length, visible: vis.length };
      });
      const onMail = await scan();
      await helpers.gotoRoute(page, '/dashboard');
      await page.waitForTimeout(500);
      const onDash = await scan();
      const ok = onMail.found > 0 && onMail.visible === 0 && onDash.visible > 0;
      return { ok, detail: JSON.stringify({ onMail, onDash }) };
    },
  },
  {
    id: 'UI-0054',
    route: '/dashboard',
    widths: [390],
    check: async (page) => {
      await page.waitForSelector('#mobile-more-btn', { timeout: 15000 });
      await page.click('#mobile-more-btn');
      await page.waitForTimeout(600);
      const r = await page.evaluate(() => {
        const a = document.querySelector('#mobile-more-sheet a[href^="/mail/"]');
        const lbl = a ? a.querySelector('.mobile-more-label') : null;
        const labels = [...document.querySelectorAll('#mobile-more-sheet .mobile-more-label')].map((e) => e.textContent.trim());
        return { found: !!a, label: lbl ? lbl.textContent.trim() : null, labels: labels.slice(0, 12), anyMessenger: labels.some((t) => /messenger/i.test(t)) };
      });
      const ok = r.found && r.label === 'Messages' && !r.anyMessenger;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0055',
    route: '/mail/mail/index',
    widths: [390],
    check: async (page) => {
      await page.waitForSelector('.messagePreviewEntry', { timeout: 15000 });
      await page.waitForTimeout(400);
      const list = await page.evaluate(() => {
        const label = document.querySelector('.mt2026-mail-filter-form label.mt2026-field-label');
        const input = document.getElementById('mt2026-mail-search');
        const cs = label ? getComputedStyle(label) : null;
        return {
          labelHidden: !!label && cs.position === 'absolute' && label.getBoundingClientRect().width <= 1,
          inputAria: input ? input.getAttribute('aria-label') : null,
          hasSelected: !!document.querySelector('.messagePreviewEntry.selected'),
        };
      });
      await page.locator('.messagePreviewEntry').first().click();
      await page.waitForTimeout(1400);
      await page.locator('.mt2026-mail-back-btn').click().catch(() => {});
      await page.waitForTimeout(700);
      const after = await page.evaluate(() => ({
        hasConv: document.body.classList.contains('mt2026-mail-has-conversation'),
        hasSelected: !!document.querySelector('.messagePreviewEntry.selected'),
      }));
      const ok = list.labelHidden && list.inputAria === 'Search conversations' && list.hasSelected
        && !after.hasConv && after.hasSelected === false;
      return { ok, detail: JSON.stringify({ list, after }) };
    },
  },
  {
    id: 'UI-0056',
    route: '/mail/mail/index',
    widths: [390],
    check: async (page) => {
      await page.waitForSelector('.messagePreviewEntry', { timeout: 15000 });
      await page.locator('.messagePreviewEntry').first().click();
      await page.waitForTimeout(1500);
      const r = await page.evaluate(() => {
        const spans = [...document.querySelectorAll('.mail-message-form .dropdown-toggle > .visually-hidden')];
        return { count: spans.length, texts: spans.map((s) => s.textContent.trim()) };
      });
      const ok = r.count > 0 && r.texts.every((t) => t === 'Attachment options');
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0057',
    route: '/calendar/global/index',
    widths: [390, 1440],
    check: async (page) => {
      await page.waitForTimeout(700);
      const r = await page.evaluate(() => {
        const parse = (str) => {
          str = (str || '').trim();
          let m = str.match(/^rgba?\(([^)]+)\)$/);
          if (m) { const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
          m = str.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)$/);
          if (m) return [Number(m[1]) * 255, Number(m[2]) * 255, Number(m[3]) * 255, m[4] !== undefined ? Number(m[4]) : 1];
          return null;
        };
        const lum = (c) => { const f = (v) => { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
        const btn = [...document.querySelectorAll('button.btn-primary.active')].find((b) => b.offsetParent !== null);
        if (!btn) return { found: false };
        const cs = getComputedStyle(btn);
        const fg = parse(cs.color);
        const bg = parse(cs.backgroundColor);
        if (!fg || !bg) return { found: true, unparsed: cs.color + ' / ' + cs.backgroundColor };
        const l1 = lum(fg), l2 = lum(bg);
        return { found: true, text: (btn.textContent || '').trim(), ratio: +((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2), fg: cs.color, bg: cs.backgroundColor };
      });
      const ok = r.found && !r.unparsed && r.ratio >= 4.5;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0058',
    route: '/mail/tag/manage',
    widths: [1440],
    check: async (page) => {
      await page.waitForTimeout(600);
      const r = await page.evaluate(() => {
        const parse = (str) => {
          str = (str || '').trim();
          let m = str.match(/^rgba?\(([^)]+)\)$/);
          if (m) { const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
          m = str.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)$/);
          if (m) return [Number(m[1]) * 255, Number(m[2]) * 255, Number(m[3]) * 255, m[4] !== undefined ? Number(m[4]) : 1];
          return null;
        };
        const lum = (c) => { const f = (v) => { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
        const el = [...document.querySelectorAll('#top-menu-nav .nav-link.active')].find((a) => a.offsetParent !== null);
        if (!el) return { found: false };
        const cs = getComputedStyle(el);
        const fg = parse(cs.color);
        const layers = [];
        let node = el, solid = null;
        while (node) {
          const c = parse(getComputedStyle(node).backgroundColor);
          if (c && c[3] > 0) { if (c[3] >= 0.999) { solid = c; break; } layers.push(c); }
          node = node.parentElement;
        }
        if (!solid) solid = [255, 255, 255, 1];
        let bg = [solid[0], solid[1], solid[2]];
        for (let i = layers.length - 1; i >= 0; i--) {
          const c = layers[i];
          bg = [c[0] * c[3] + bg[0] * (1 - c[3]), c[1] * c[3] + bg[1] * (1 - c[3]), c[2] * c[3] + bg[2] * (1 - c[3])];
        }
        if (!fg) return { found: true, unparsed: cs.color };
        const l1 = lum(fg), l2 = lum(bg);
        return { found: true, text: (el.textContent || '').trim(), ratio: +((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2), fg: cs.color, bg: 'rgb(' + bg.map((v) => Math.round(v)).join(', ') + ')' };
      });
      const ok = r.found && !r.unparsed && r.ratio >= 4.5;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0059',
    route: '/mail/mail/index',
    widths: [390, 1440],
    check: async (page) => {
      await page.waitForSelector('.messagePreviewEntry', { timeout: 15000 });
      await page.waitForTimeout(300);
      const measure = () => page.evaluate(() => {
        const parse = (str) => {
          str = (str || '').trim();
          let m = str.match(/^rgba?\(([^)]+)\)$/);
          if (m) { const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
          m = str.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)$/);
          if (m) return [Number(m[1]) * 255, Number(m[2]) * 255, Number(m[3]) * 255, m[4] !== undefined ? Number(m[4]) : 1];
          return null;
        };
        const lum = (c) => { const f = (v) => { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
        const el = [...document.querySelectorAll('.author-label')].find((e) => e.offsetParent !== null);
        if (!el) return { found: false };
        const cs = getComputedStyle(el);
        const fg = parse(cs.color);
        const layers = [];
        let node = el, solid = null;
        while (node) {
          const c = parse(getComputedStyle(node).backgroundColor);
          if (c && c[3] > 0) { if (c[3] >= 0.999) { solid = c; break; } layers.push(c); }
          node = node.parentElement;
        }
        if (!solid) solid = [255, 255, 255, 1];
        let bg = [solid[0], solid[1], solid[2]];
        for (let i = layers.length - 1; i >= 0; i--) {
          const c = layers[i];
          bg = [c[0] * c[3] + bg[0] * (1 - c[3]), c[1] * c[3] + bg[1] * (1 - c[3]), c[2] * c[3] + bg[2] * (1 - c[3])];
        }
        let alpha = 1, opNode = el;
        while (opNode && opNode !== document.documentElement) { alpha *= parseFloat(getComputedStyle(opNode).opacity || '1'); opNode = opNode.parentElement; }
        if (!fg) return { found: true, unparsed: cs.color };
        const eff = [fg[0] * alpha + bg[0] * (1 - alpha), fg[1] * alpha + bg[1] * (1 - alpha), fg[2] * alpha + bg[2] * (1 - alpha)];
        const l1 = lum(eff), l2 = lum(bg);
        return { found: true, alpha: +alpha.toFixed(2), ratio: +((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2), fg: cs.color, bg: 'rgb(' + bg.map((v) => Math.round(v)).join(', ') + ')' };
      });
      const list = await measure();
      await page.locator('.messagePreviewEntry').first().click();
      await page.waitForTimeout(1500);
      const conv = await measure();
      const ok = (!list.found || (!list.unparsed && list.ratio >= 4.5)) && conv.found && !conv.unparsed && conv.ratio >= 4.5;
      return { ok, detail: JSON.stringify({ list, conv }) };
    },
  },
  {
    id: 'UI-0060',
    route: '/calendar/global/index',
    widths: [390],
    check: async (page) => {
      await page.waitForTimeout(700);
      const r = await page.evaluate(() => {
        const btn = document.querySelector('.mt2026-calendar-filters__toggle');
        if (!btn) return { found: false };
        return { found: true, ariaLabel: btn.getAttribute('aria-label'), text: (btn.textContent || '').replace(/\s+/g, ' ').trim() };
      });
      const ok = r.found && r.ariaLabel === null && /^Filters(\s\d+)?$/.test(r.text || '');
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0062',
    route: '/calendar/global/index',
    widths: [320],
    check: async (page) => {
      await page.waitForTimeout(800);
      await page.locator('button.fc-create-button').first().click();
      await page.waitForTimeout(700);
      const picked = await page.evaluate(() => {
        const s = document.querySelector('.modal.show select[name="contentContainerId"]');
        if (!s) return false;
        const opt = [...s.options].find((o) => o.value);
        if (!opt) return false;
        s.value = opt.value;
        s.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      });
      if (!picked) return { ok: false, detail: 'no calendar option' };
      await page.waitForTimeout(300);
      await page.locator('.modal.show button:has-text("Next")').first().click({ force: true });
      await page.waitForTimeout(1100);
      await page.locator('#calendarentryform-start_date').click();
      await page.waitForTimeout(500);
      const r = await page.evaluate(() => {
        const dp = document.getElementById('ui-datepicker-div');
        if (!dp) return { found: false };
        const b = dp.getBoundingClientRect();
        return { found: true, display: getComputedStyle(dp).display, l: Math.round(b.left), r: Math.round(b.right), w: Math.round(b.width), vw: innerWidth, inX: b.left >= 0 && b.right <= innerWidth + 1 };
      });
      const ok = r.found && r.display !== 'none' && r.w > 100 && r.inX;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0063',
    route: '/mail/mail/index',
    widths: [390, 1440],
    check: async (page, helpers) => {
      const links = () => page.evaluate(() => [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.getAttribute('href') || '').filter((h) => /(theme|mail|mail-redesign|calendar)\.css/.test(h)));
      await page.waitForTimeout(400);
      const mail = await links();
      const iMail = mail.findIndex((h) => /\/mail\.css/.test(h));
      const iTheme = mail.findIndex((h) => /\/theme\.css/.test(h));
      const iRedesign = mail.findIndex((h) => /\/mail-redesign\.css/.test(h));
      await helpers.gotoRoute(page, '/calendar/global/index');
      await page.waitForTimeout(600);
      const cal = await links();
      const iCal = cal.findIndex((h) => /\/calendar\.css/.test(h));
      const iCalTheme = cal.findIndex((h) => /\/theme\.css/.test(h));
      await helpers.gotoRoute(page, '/dashboard');
      await page.waitForTimeout(600);
      const dash = await links();
      const ok = iMail >= 0 && iTheme >= 0 && iRedesign >= 0 && iTheme < iMail && iMail < iRedesign
        && iCal >= 0 && iCalTheme >= 0 && iCal < iCalTheme
        && dash.some((h) => /\/theme\.css/.test(h)) && !dash.some((h) => /(mail|mail-redesign|calendar)\.css/.test(h));
      return { ok, detail: JSON.stringify({ mail, cal, dash }) };
    },
  },
  {
    id: 'UI-0064',
    route: '/dashboard',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await page.waitForTimeout(300);
      await page.evaluate(() => {
        window.__mtPjaxSentinel = 1;
        setTimeout(() => {
          const link = document.querySelector('a[href="/mail/mail/index"]');
          if (link) link.click();
        }, 60);
      });
      await page.waitForTimeout(2200);
      const after = await page.evaluate(() => ({
        sameDocument: window.__mtPjaxSentinel === 1,
        path: location.pathname,
        hasMailCss: [...document.querySelectorAll('link[rel="stylesheet"]')].some((l) => /\/mail\.css/.test(l.getAttribute('href') || '')),
        hasRedesignCss: [...document.querySelectorAll('link[rel="stylesheet"]')].some((l) => /\/mail-redesign\.css/.test(l.getAttribute('href') || '')),
        bodyMail: document.body.classList.contains('mt2026-mail-page'),
      }));
      const ok = after.path === '/mail/mail/index' && !after.sameDocument && after.hasMailCss && after.hasRedesignCss && after.bodyMail;
      return { ok, detail: JSON.stringify(after) };
    },
  },
  {
    id: 'UI-0065',
    route: '/user/account/edit',
    widths: [390],
    check: async (page, helpers) => {
      const input = page.locator('#profile-firstname').first();
      await input.scrollIntoViewIfNeeded();
      await input.click();
      await page.waitForTimeout(300);
      // Simulate the soft keyboard shrinking the viewport (Android Chrome).
      await page.setViewportSize({ width: 390, height: 470 });
      await page.waitForTimeout(900);
      const state = await page.evaluate(() => {
        const nav = document.querySelector('.mobile-bottom-nav');
        const active = document.activeElement;
        const r = active && active.getBoundingClientRect ? active.getBoundingClientRect() : null;
        const kb = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--mt2026-kb-height') || '0') || 0;
        return {
          kbClass: document.body.classList.contains('mt2026-keyboard-open'),
          navDisplay: nav ? getComputedStyle(nav).display : 'none-el',
          kbVar: Math.round(kb),
          activeBottom: r ? Math.round(r.bottom) : null,
          vh: window.innerHeight,
        };
      });
      await page.setViewportSize({ width: 390, height: 844 });
      const ok = state.kbClass && state.navDisplay === 'none' && state.kbVar > 200
        && state.activeBottom !== null && state.activeBottom <= state.vh;
      return { ok, detail: JSON.stringify(state) };
    },
  },
  {
    id: 'UI-0066',
    route: '/dashboard',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/dashboard');
      const width = page.viewportSize().width;
      if (width <= 991) {
        await page.click('#mt2026-mobile-search');
      } else {
        await page.click('#context-switcher-btn');
      }
      const input = page.locator('#context-search-input');
      await input.waitFor({ state: 'visible', timeout: 10000 });
      await input.fill('grace');
      const link = page.locator('#context-search-all');
      await link.waitFor({ state: 'visible', timeout: 5000 });
      const state = await link.evaluate((el) => ({
        text: (el.textContent || '').trim(),
        href: el.getAttribute('href') || '',
      }));
      const labelOk = /grace/.test(state.text);
      const hrefOk = /\/content\/search\?keyword=grace(?:&|$)/.test(state.href);
      await input.press('Enter');
      await page.waitForURL(/\/content\/search/, { timeout: 15000 });
      const url = page.url();
      const ok = labelOk && hrefOk && /\/content\/search\?/.test(url) && /keyword=grace/.test(url);
      return { ok, detail: JSON.stringify({ width, ...state, url, labelOk, hrefOk }) };
    },
  },
  {
    id: 'UI-0067',
    route: '/content/search',
    widths: [1440],
    check: async (page, helpers) => {
      const readLabel = () => page.evaluate(() => {
        const el = document.querySelector('.context-switcher-button .context-label');
        return el ? (el.textContent || '').trim() : '';
      });
      await helpers.gotoRoute(page, '/content/search');
      await page.waitForTimeout(200);
      const searchLabel = await readLabel();
      await helpers.gotoRoute(page, '/admin/user/list');
      await page.waitForTimeout(200);
      const adminLabel = await readLabel();
      await helpers.gotoRoute(page, '/spaces');
      await page.waitForTimeout(200);
      const spacesLabel = await readLabel();
      await helpers.gotoRoute(page, '/s/gracebaptist/home');
      await page.waitForTimeout(250);
      const currentSpaceLabel = await readLabel();
      await page.click('#context-switcher-btn');
      await page.waitForSelector('#context-switcher-menu .context-item', { state: 'visible', timeout: 5000 });
      const lists = await page.evaluate(() => {
        const names = (sel) => Array.from(document.querySelectorAll(sel + ' .item-name')).map((e) => (e.textContent || '').trim());
        return {
          recent: names('#context-recent-list'),
          spaces: names('#context-spaces-list'),
        };
      });
      const dupRecent = lists.recent.filter((n) => n === currentSpaceLabel);
      const ok = searchLabel === 'Search'
        && adminLabel === 'Administration'
        && spacesLabel === 'Spaces'
        && !!currentSpaceLabel
        && lists.spaces.includes(currentSpaceLabel)
        && dupRecent.length === 0;
      return { ok, detail: JSON.stringify({ searchLabel, adminLabel, spacesLabel, currentSpaceLabel, ...lists, dupRecent }) };
    },
  },
  {
    id: 'UI-0068',
    route: '/dashboard',
    widths: [1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/dashboard');
      await page.click('#context-switcher-btn');
      const menu = page.locator('#context-switcher-menu');
      await menu.waitFor({ state: 'visible', timeout: 5000 });
      const r = await page.evaluate(() => {
        const menuEl = document.querySelector('#context-switcher-menu');
        const mb = menuEl.getBoundingClientRect();
        const items = Array.from(document.querySelectorAll('#context-spaces-list .context-item'));
        const allInside = items.every((el) => {
          const b = el.getBoundingClientRect();
          return b.top >= mb.top - 1 && b.bottom <= mb.bottom + 1;
        });
        const spacesList = document.getElementById('context-spaces-list');
        const recentList = document.getElementById('context-recent-list');
        let order = 'missing';
        if (spacesList && recentList) {
          order = (spacesList.compareDocumentPosition(recentList) & Node.DOCUMENT_POSITION_FOLLOWING) ? 'spaces-first' : 'recent-first';
        }
        return {
          clientHeight: menuEl.clientHeight,
          scrollHeight: menuEl.scrollHeight,
          itemCount: items.length,
          allInside,
          order,
          hasSpaces: !!spacesList,
          hasRecent: !!recentList,
        };
      });
      const noClip = r.clientHeight >= r.scrollHeight - 1 || (r.itemCount > 0 && r.allInside);
      const orderOk = r.order === 'missing' || r.order === 'spaces-first';
      const ok = noClip && orderOk;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0069',
    route: '/dashboard',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/dashboard');
      const width = page.viewportSize().width;
      if (width <= 991) {
        await page.click('#mt2026-mobile-search');
      } else {
        await page.click('#context-switcher-btn');
      }
      await page.waitForSelector('#context-switcher-menu', { state: 'visible', timeout: 5000 });
      const r = await page.evaluate(() => {
        const menu = document.querySelector('#context-switcher-menu');
        if (!menu) return { missing: true };
        let name = (menu.getAttribute('aria-label') || '').trim();
        if (!name) {
          const ids = (menu.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean);
          name = ids.map((id) => {
            const el = document.getElementById(id);
            return el ? (el.textContent || '').trim() : '';
          }).filter(Boolean).join(' ').trim();
        }
        const userImages = Array.from(menu.querySelectorAll('img.context-user-image'));
        return {
          role: menu.getAttribute('role'),
          name,
          optionCount: menu.querySelectorAll('[role="option"]').length,
          userImageCount: userImages.length,
          userAltOk: userImages.every((img) => img.getAttribute('alt') === ''),
          userAlts: userImages.map((img) => img.getAttribute('alt')),
        };
      });
      const ok = !r.missing && r.role === 'dialog' && r.name.length > 0 && r.optionCount === 0 && r.userAltOk;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0087',
    route: '/s/gracebaptist/home',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/s/gracebaptist/home');
      await page.waitForFunction(() => {
        const menu = document.getElementById('space-main-menu');
        if (!menu) return false;
        return Array.from(menu.querySelectorAll('a')).some((a) => /^About$/.test((a.textContent || '').trim()));
      }, null, { timeout: 8000 }).catch(() => {});
      const home = await page.evaluate(() => {
        const menu = document.getElementById('space-main-menu');
        const link = menu ? Array.from(menu.querySelectorAll('a')).find((a) => /^About$/.test((a.textContent || '').trim())) : null;
        return {
          found: !!link,
          active: !!link && link.classList.contains('active'),
          current: link ? link.getAttribute('aria-current') : null,
        };
      });
      await helpers.gotoRoute(page, '/s/gracebaptist/about');
      await page.waitForFunction(() => {
        const names = document.querySelector('.mt2026-role-row .mt2026-role-names');
        return !!names && (names.textContent || '').trim().length > 0;
      }, null, { timeout: 8000 }).catch(() => {});
      const about = await page.evaluate(() => {
        const menu = document.getElementById('space-main-menu');
        const link = menu ? Array.from(menu.querySelectorAll('a')).find((a) => /^About$/.test((a.textContent || '').trim())) : null;
        const rows = Array.from(document.querySelectorAll('h4, h5'))
          .filter((h) => {
            const t = (h.textContent || '').replace(/\s+/g, ' ').trim();
            return t === 'Owner' || t === 'Admin' || t === 'Moderator';
          })
          .map((h) => {
            const row = h.closest('.d-flex');
            const names = row ? row.querySelector('.mt2026-role-names') : null;
            return {
              label: (h.textContent || '').replace(/\s+/g, ' ').trim(),
              names: names ? (names.textContent || '').trim() : '',
            };
          });
        return {
          aboutActive: !!link && link.classList.contains('active'),
          aboutCurrent: link ? link.getAttribute('aria-current') : null,
          rows,
        };
      });
      const roleRowsOk = about.rows.length > 0 && about.rows.every((r) => r.names.length > 0);
      const ok = home.found && !home.active && home.current !== 'page'
        && about.aboutActive && about.aboutCurrent === 'page' && roleRowsOk;
      return { ok, detail: JSON.stringify({ home, ...about, roleRowsOk }) };
    },
  },
  {
    id: 'UI-0088',
    route: '/s/gracebaptist/space/manage/member',
    widths: [390, 320, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/s/gracebaptist/space/manage/member');
      await page.waitForFunction(() => !!document.querySelector('.grid-view.mt2026-member-grid table.mt2026-member-table'), null, { timeout: 8000 }).catch(() => {});
      const width = page.viewportSize().width;
      if (width <= 767) {
        const r = await page.evaluate(() => {
          const grid = document.querySelector('.grid-view.mt2026-member-grid');
          const table = document.querySelector('table.mt2026-member-table');
          const row = table ? table.querySelector('tbody tr') : null;
          const cell = row ? Array.from(row.querySelectorAll('td')).find((td) => /role/i.test(td.getAttribute('data-label') || '')) : null;
          const control = cell ? (cell.querySelector('.select2-container') || cell.querySelector('select')) : null;
          const cb = control ? control.getBoundingClientRect() : null;
          const cs = control ? getComputedStyle(control) : null;
          return {
            grid: !!grid,
            table: !!table,
            cellFound: !!cell,
            dataLabel: cell ? cell.getAttribute('data-label') : null,
            controlVisible: !!cb && cb.width > 0 && cb.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden',
            left: cb ? cb.left : null,
            right: cb ? cb.right : null,
            vw: window.innerWidth,
            scrollWidth: document.documentElement.scrollWidth,
          };
        });
        const inside = r.controlVisible && r.left >= -1 && r.right <= r.vw + 1;
        const ok = r.grid && r.table && r.cellFound && inside && r.scrollWidth <= r.vw + 1;
        return { ok, detail: JSON.stringify(r) };
      }
      const r = await page.evaluate(() => {
        const table = document.querySelector('table.mt2026-member-table');
        return {
          table: !!table,
          display: table ? getComputedStyle(table).display : null,
          width: window.innerWidth,
        };
      });
      const ok = r.table && r.display !== 'block';
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0074',
    route: '/dashboard',
    widths: [390],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/dashboard');
      const toggle = page.locator('.stream-entry-addons a[data-action-click="comment.toggleComment"]:visible').first();
      await toggle.waitFor({ state: 'visible', timeout: 15000 });
      await toggle.click();
      await page.waitForSelector('.comment-container > .comment_create.show-on-mobile', { state: 'visible', timeout: 10000 });
      await page.waitForTimeout(1000);
      // The composer keeps Submit disabled until there is content; type so the hit test targets an enabled button.
      const commentEditor = page.locator('.comment-container > .comment_create.show-on-mobile .ProseMirror').first();
      await commentEditor.click();
      await page.keyboard.type('Test comment');
      await page.waitForTimeout(250);
      const r = await page.evaluate(() => {
        const forms = [...document.querySelectorAll('.comment-container > .comment_create.show-on-mobile')];
        const form = forms.find((f) => {
          const cs = getComputedStyle(f);
          const b = f.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && b.height > 20;
        });
        const submit = form ? form.querySelector('.btn-comment-submit') : null;
        let navRect = null;
        for (const nav of document.querySelectorAll('#mt2026-mobile-nav, .mobile-bottom-nav')) {
          const cs = getComputedStyle(nav);
          const b = nav.getBoundingClientRect();
          if (cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 0 && b.height > 0) {
            navRect = b;
            break;
          }
        }
        const sr = submit ? submit.getBoundingClientRect() : null;
        const x = sr ? sr.left + sr.width / 2 : null;
        const y = sr ? sr.top + sr.height / 2 : null;
        const hit = x !== null && y >= 0 && y <= window.innerHeight && x >= 0 && x <= window.innerWidth
          ? document.elementFromPoint(x, y)
          : null;
        return {
          found: !!form,
          hasSubmit: !!submit,
          submitTop: sr ? sr.top : null,
          submitBottom: sr ? sr.bottom : null,
          submitWidth: sr ? sr.width : null,
          submitHeight: sr ? sr.height : null,
          navVisible: !!navRect,
          navTop: navRect ? navRect.top : null,
          innerHeight: window.innerHeight,
          hitInsideSubmit: !!(hit && submit && (hit === submit || submit.contains(hit))),
          hit: hit ? `${hit.tagName}.${hit.className}` : null,
          clear: !!(sr && (navRect ? sr.bottom <= navRect.top + 1 : sr.bottom <= window.innerHeight)),
        };
      });
      const ok = r.found && r.hasSubmit && r.submitTop >= 0 && r.submitWidth > 0 && r.submitHeight > 0
        && r.clear && r.hitInsideSubmit;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0075',
    route: '/dashboard',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/dashboard');
      const trigger = page.locator('.mt2026-dashboard-composer__trigger:visible').first();
      await trigger.waitFor({ state: 'visible', timeout: 15000 });
      await trigger.click();
      await page.waitForFunction(() => /^\/s\/[^/]+/.test(window.location.pathname), null, { timeout: 15000 });
      await page.waitForSelector('[data-stream-create-content] .ProseMirror', { timeout: 15000 });
      await page.waitForFunction(() => {
        const body = document.getElementById('contentFormBody');
        return !!(body && body.classList.contains('contentForm-expanded'));
      }, null, { timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => {
        const visible = (el) => {
          const cs = getComputedStyle(el);
          const b = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 0 && b.height > 0;
        };
        const body = document.getElementById('contentFormBody');
        const root = document.querySelector('[data-stream-create-content]');
        const menubar = root ? [...root.querySelectorAll('.ProseMirror-menubar')].find(visible) : null;
        const submits = root
          ? [...root.querySelectorAll('button, [type="submit"], .btn-primary')]
            .filter(visible)
            .filter((el) => el.type === 'submit' || /submit|post|save/i.test((el.textContent || '').trim()))
          : [];
        return {
          url: window.location.pathname + window.location.search,
          hasBody: !!body,
          expanded: !!body && body.classList.contains('contentForm-expanded'),
          hasRoot: !!root,
          menubarVisible: !!menubar,
          submitCount: submits.length,
          labels: submits.slice(0, 3).map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim()),
        };
      });
      const ok = r.hasBody && r.expanded && r.hasRoot && (r.menubarVisible || r.submitCount > 0);
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0095',
    route: '/mail/mail/index',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/mail/mail/index');
      await page.waitForSelector('.messagePreviewEntry', { state: 'attached', timeout: 15000 });
      let conversationReady = await page.waitForSelector('.conversation-entry-list .mail-conversation-entry:visible', { state: 'visible', timeout: 2500 }).then(() => true).catch(() => false);
      if (!conversationReady) {
        const firstRow = page.locator('.messagePreviewEntry:visible').first();
        await firstRow.waitFor({ state: 'visible', timeout: 15000 });
        await firstRow.click();
        await page.waitForSelector('.conversation-entry-list .mail-conversation-entry:visible', { state: 'visible', timeout: 15000 });
      }
      await page.waitForTimeout(1600);

      const measure = () => page.evaluate(() => {
        const list = document.querySelector('#mail-conversation-root .conversation-entry-list') || document.querySelector('.conversation-entry-list');
        if (!list) return { found: false };
        const scrollHeight = list.scrollHeight;
        const clientHeight = list.clientHeight;
        const scrollTop = list.scrollTop;
        const gap = scrollHeight - clientHeight - scrollTop;
        return {
          found: true,
          entries: list.querySelectorAll('.mail-conversation-entry').length,
          scrollHeight,
          clientHeight,
          scrollTop: Math.round(scrollTop * 100) / 100,
          gap: Math.round(gap * 100) / 100,
          scrollable: scrollHeight > clientHeight,
          atBottom: Math.abs(gap) <= 2,
          hasConv: document.body.classList.contains('mt2026-mail-has-conversation'),
          url: window.location.pathname + window.location.search,
        };
      });

      const initial = await measure();

      const rows = page.locator('.messagePreviewEntry');
      const count = await rows.count();
      let targetIndex = count > 1 ? 1 : 0;
      if (count > 1 && await rows.nth(1).evaluate((el) => el.classList.contains('selected'))) {
        const unselected = await rows.evaluateAll((els) => els.findIndex((el) => !el.classList.contains('selected')));
        if (unselected >= 0) targetIndex = unselected;
      }
      const targetRow = rows.nth(targetIndex);
      if (!(await targetRow.isVisible())) {
        const back = page.locator('.mt2026-mail-back-btn:visible').first();
        if (await back.count()) {
          await back.click();
          await page.waitForTimeout(350);
        }
      }
      await targetRow.click();
      await page.waitForTimeout(1200);
      const afterSwitch = await measure();

      const ok = initial.found && initial.entries > 0 && initial.scrollable && initial.atBottom
        && afterSwitch.found && afterSwitch.entries > 0 && afterSwitch.atBottom;
      return { ok, detail: JSON.stringify({ targetIndex, initial, afterSwitch }) };
    },
  },
  {
    id: 'UI-0104',
    route: '/s/gracebaptist/calendar',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/s/gracebaptist/calendar');
      await page.waitForSelector('#calendar .fc-toolbar', { timeout: 15000 });
      await page.waitForTimeout(1200);
      const r = await page.evaluate(() => {
        const calendar = document.getElementById('calendar');
        const canCreate = calendar ? calendar.getAttribute('data-can-create') : null;
        const button = calendar ? calendar.querySelector('.fc-create-button') : null;
        const style = button ? getComputedStyle(button) : null;
        const rect = button ? button.getBoundingClientRect() : null;
        const buttonVisible = !!(button && style && style.display !== 'none'
          && style.visibility !== 'hidden' && parseFloat(style.opacity || '1') > 0.02
          && rect.width > 0 && rect.height > 0);
        const empty = !!document.querySelector('.mt2026-calendar-empty');
        let loadingVisible = false;
        const modal = document.getElementById('globalModal');
        if (modal) {
          const walker = document.createTreeWalker(modal, NodeFilter.SHOW_TEXT);
          let node;
          while ((node = walker.nextNode())) {
            if (!/Loading\.\.\./.test(node.nodeValue || '')) continue;
            const el = node.parentElement;
            if (!el) continue;
            const cs = getComputedStyle(el);
            const er = el.getBoundingClientRect();
            if (cs.display !== 'none' && cs.visibility !== 'hidden'
              && parseFloat(cs.opacity || '1') > 0.02 && er.width > 0 && er.height > 0) {
              loadingVisible = true;
              break;
            }
          }
        }
        return {
          canCreate,
          hasButton: !!button,
          buttonVisible,
          buttonClass: button ? button.className : null,
          buttonAriaHidden: button ? button.getAttribute('aria-hidden') : null,
          empty,
          loadingVisible,
          modalOpen: !!(modal && modal.classList.contains('show')),
        };
      });
      const ok = r.hasButton
        && !r.loadingVisible
        && (r.canCreate === '1'
          ? r.buttonVisible
          : (r.canCreate === '0' && !r.buttonVisible && !r.empty));
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0105',
    route: '/s/gracebaptist/calendar',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/s/gracebaptist/calendar');
      await page.waitForSelector('#calendar .fc-toolbar', { timeout: 15000 });
      await page.waitForTimeout(1200);
      const title = () => page.evaluate(() => (document.querySelector('#calendar .fc-toolbar')?.innerText || '').replace(/\s+/g, ' ').trim());
      let reachedFebruary = /February\s+2026/i.test(await title());
      for (let i = 0; !reachedFebruary && i < 24; i++) {
        const prev = page.locator('#calendar .fc-prev-button:visible').first();
        if (!(await prev.count())) break;
        const responseWait = page.waitForResponse((res) => /load-ajax/.test(res.url()), { timeout: 3000 }).catch(() => null);
        await prev.click();
        await responseWait;
        await page.waitForTimeout(300);
        reachedFebruary = /February\s+2026/i.test(await title());
      }
      if (!reachedFebruary) {
        return { ok: true, detail: JSON.stringify({ skipped: 'February 2026 not reached', title: await title() }) };
      }
      await page.waitForSelector('#calendar .fc-event', { state: 'visible', timeout: 10000 }).catch(() => {});
      const events = page.locator('#calendar .fc-event:visible');
      const eventCount = await events.count();
      let opened = false;
      for (let i = 0; i < Math.min(eventCount, 6); i++) {
        await events.nth(i).click();
        await page.waitForSelector('#globalModal.show', { timeout: 5000 }).catch(() => {});
        const hasButtons = await page.waitForSelector('#globalModal.show .event-participation-buttons', { state: 'attached', timeout: 5000 }).then(() => true).catch(() => false);
        if (hasButtons) {
          opened = true;
          break;
        }
        await page.keyboard.press('Escape');
        await page.waitForTimeout(350);
      }
      if (!opened) {
        return { ok: true, detail: JSON.stringify({ skipped: 'no event with participation buttons', eventCount }) };
      }
      await page.waitForTimeout(500);
      const r = await page.evaluate(() => {
        const visible = (el) => {
          const cs = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden'
            && parseFloat(cs.opacity || '1') > 0.02 && rect.width > 1 && rect.height > 1;
        };
        const parseColor = (value) => {
          const s = String(value || '').trim();
          const m = s.match(/^rgba?\(([^)]+)\)$/);
          if (m) {
            const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
            if (p.length >= 3 && p.slice(0, 3).every((n) => !Number.isNaN(n))) {
              return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
            }
          }
          const srgb = s.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)$/);
          if (srgb) {
            return [Number(srgb[1]) * 255, Number(srgb[2]) * 255, Number(srgb[3]) * 255, srgb[4] !== undefined ? Number(srgb[4]) : 1];
          }
          if (s === 'transparent') return [0, 0, 0, 0];
          return null;
        };
        const effectiveBackground = (el) => {
          const layers = [];
          let node = el;
          while (node && node.nodeType === 1) {
            const bg = parseColor(getComputedStyle(node).backgroundColor);
            if (bg && bg[3] > 0) layers.push(bg);
            node = node.parentElement;
          }
          layers.reverse();
          const bodyBg = parseColor(getComputedStyle(document.body).backgroundColor);
          let out = bodyBg && bodyBg[3] > 0 ? bodyBg.slice(0, 3) : [255, 255, 255];
          for (const layer of layers) {
            const a = layer[3];
            out = [0, 1, 2].map((i) => layer[i] * a + out[i] * (1 - a));
          }
          return 'rgb(' + out.map((v) => Math.round(v)).join(', ') + ')';
        };
        const modal = document.querySelector('#globalModal.show');
        const group = modal ? modal.querySelector('.event-participation-buttons') : null;
        if (!group) return { missing: true };
        const buttons = [...group.querySelectorAll('.btn')].filter(visible);
        const outlineActive = group.querySelectorAll('.btn-outline-accent.active').length;
        const allHaveAria = buttons.length > 0 && buttons.every((b) => b.hasAttribute('aria-pressed'));
        const pressed = buttons.filter((b) => b.getAttribute('aria-pressed') === 'true').length;
        const target = buttons.find((b) => b.getAttribute('aria-pressed') === 'true') || buttons[0] || null;
        return {
          missing: false,
          buttonCount: buttons.length,
          outlineActive,
          allHaveAria,
          pressed,
          target: target ? {
            text: (target.textContent || '').trim(),
            color: getComputedStyle(target).color,
            background: effectiveBackground(target),
            ariaPressed: target.getAttribute('aria-pressed'),
            ariaDisabled: target.getAttribute('aria-disabled'),
            class: target.className,
          } : null,
        };
      });
      if (r.missing) {
        return { ok: false, detail: JSON.stringify({ missing: true }) };
      }
      const fg = r.target ? parseCssColor(r.target.color) : null;
      const bg = r.target ? parseCssColor(r.target.background) : null;
      const contrast = fg && bg ? cssContrast(fg, bg) : 0;
      const ok = !r.missing
        && r.buttonCount > 0
        && r.outlineActive === 0
        && r.allHaveAria
        && r.pressed <= 1
        && r.target !== null
        && contrast >= 4.5;
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('#globalModal.show'), null, { timeout: 5000 }).catch(async () => {
        const close = page.locator('#globalModal.show .btn-close, #globalModal.show [data-bs-dismiss="modal"]').first();
        if (await close.count()) await close.click().catch(() => {});
      });
      return { ok, detail: JSON.stringify({ ...r, contrast: Math.round(contrast * 100) / 100 }) };
    },
  },
  {
    id: 'UI-0106',
    route: '/calendar/global/index',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/calendar/global/index');
      await openCalendarEventModal(page);
      const field = page.locator('#globalModal.show .field-calendarentryform-start_time').first();
      const addon = field.locator('.bootstrap-timepicker .input-group-text.picker, .bootstrap-timepicker .input-group-addon, .bootstrap-timepicker .addon, .bootstrap-timepicker .input-group-text').first();
      let clicked = 'addon';
      if (await addon.count()) {
        await addon.click({ timeout: 5000 }).catch(() => {});
      } else {
        clicked = 'input';
        await page.locator('#calendarentryform-start_time').first().click({ timeout: 5000 }).catch(() => {});
      }
      const pickerOpened = await page.waitForSelector('.bootstrap-timepicker-widget.open', { state: 'visible', timeout: 5000 }).then(() => true).catch(() => false);
      if (!pickerOpened) {
        return { ok: false, detail: JSON.stringify({ pickerOpened: false, clicked }) };
      }
      await page.keyboard.press('Escape');
      await page.waitForTimeout(350);
      const afterFirst = await page.evaluate(() => {
        const visible = (el) => {
          const cs = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden'
            && parseFloat(cs.opacity || '1') > 0.02 && rect.width > 1 && rect.height > 1;
        };
        const pickers = [...document.querySelectorAll('.bootstrap-timepicker-widget')];
        return {
          pickerVisible: pickers.some(visible),
          openPickerVisible: [...document.querySelectorAll('.bootstrap-timepicker-widget.open')].some(visible),
          modalStillShow: !!document.querySelector('#globalModal.show'),
        };
      });
      let secondEscapeClosed = false;
      if (afterFirst.modalStillShow) {
        await page.keyboard.press('Escape');
        await page.waitForTimeout(350);
        secondEscapeClosed = await page.evaluate(() => !document.querySelector('#globalModal.show'));
        if (!secondEscapeClosed) {
          const close = page.locator('#globalModal.show .btn-close, #globalModal.show [data-bs-dismiss="modal"]').first();
          if (await close.count()) await close.click().catch(() => {});
          await page.waitForTimeout(200);
        }
      }
      const ok = pickerOpened
        && !afterFirst.pickerVisible
        && !afterFirst.openPickerVisible
        && afterFirst.modalStillShow;
      return { ok, detail: JSON.stringify({ clicked, pickerOpened, afterFirst, secondEscapeClosed }) };
    },
  },
  {
    id: 'UI-0116',
    route: '/u/rook-qa/about',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/u/rook-qa/about');
      await page.waitForSelector('.profile-banner-image-container .fileinput-button', { state: 'attached', timeout: 10000 });
      await page.waitForTimeout(600);
      const isPhone = await page.evaluate(() => window.innerWidth <= 767);
      if (isPhone) {
        await page.locator('button[aria-label="Actions"]:visible').first().click();
        await page.waitForTimeout(350);
      }
      const r = await page.evaluate(() => {
        const isPhone = window.innerWidth <= 767;
        const targets = [
          ['.profile-banner-image-container .fileinput-button', 'Change cover image'],
          ['.profile-user-photo-container .fileinput-button', 'Change profile photo'],
        ];
        const items = targets.map(([selector, expected]) => {
          const el = document.querySelector(selector);
          if (!el) return { selector, missing: true, expected };
          const cs = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return {
            selector,
            expected,
            display: cs.display,
            visibility: cs.visibility,
            w: rect.width,
            h: rect.height,
            ariaLabel: el.getAttribute('aria-label') || '',
            tabIndex: el.tabIndex,
          };
        });
        const fileInputs = document.querySelectorAll('.profile-banner-image-container .image-upload-buttons input[type="file"], .profile-user-photo-container .image-upload-buttons input[type="file"]').length;
        const uploadActions = [...document.querySelectorAll('#user-header-controls-menu .dropdown-menu .mt2026-upload-action')].map((el) => {
          const cs = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return {
            label: (el.textContent || '').replace(/\s+/g, ' ').trim(),
            display: cs.display,
            visibility: cs.visibility,
            w: rect.width,
            h: rect.height,
          };
        });
        return { isPhone, items, fileInputs, uploadActions };
      });
      let ok;
      if (r.isPhone) {
        const hidden = r.items.every((i) => !i.missing && i.display === 'none');
        const cover = r.uploadActions.find((a) => a.label === 'Change cover image');
        const photo = r.uploadActions.find((a) => a.label === 'Change profile photo');
        const visibleAction = (a) => !!a && a.display !== 'none' && a.visibility !== 'hidden' && a.w > 0 && a.h > 0;
        ok = hidden && r.fileInputs >= 2 && visibleAction(cover) && visibleAction(photo);
      } else {
        const bad = r.items.filter((i) => i.missing
          || i.display === 'none'
          || i.visibility === 'hidden'
          || i.w < 24
          || i.h < 24
          || !i.ariaLabel.trim()
          || i.tabIndex < 0
          || i.ariaLabel !== i.expected);
        ok = bad.length === 0;
      }
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0125',
    route: '/admin/user/list',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/admin/user/list');
      await page.waitForTimeout(500);
      const users = await page.evaluate(() => {
        const row = document.querySelector('.grid-view tbody tr .dropdown-toggle');
        const exportToggles = [...document.querySelectorAll('.mt2026-admin-layout .btn-group .btn-icon-only')]
          .filter((el) => !el.closest('.grid-view, table'));
        return {
          rowLabel: row ? (row.getAttribute('aria-label') || '') : null,
          exportLabels: exportToggles.map((el) => el.getAttribute('aria-label') || ''),
        };
      });
      await helpers.gotoRoute(page, '/admin/group');
      await page.waitForTimeout(500);
      const groups = await page.evaluate(() => {
        const row = document.querySelector('.grid-view tbody tr .dropdown-toggle');
        return { rowLabel: row ? (row.getAttribute('aria-label') || '') : null };
      });
      const ok = /^User actions for \S/.test(users.rowLabel || '')
        && (users.exportLabels.length === 0 || users.exportLabels.every((l) => l === 'Export options'))
        && /^Group actions for \S/.test(groups.rowLabel || '');
      return { ok, detail: JSON.stringify({ users, groups }) };
    },
  },
  {
    id: 'UI-0132',
    route: '/admin/setting/design',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/admin/setting/design');
      await page.waitForSelector('.mt2026-admin-layout', { timeout: 10000 });
      await page.waitForTimeout(500);
      const design = await page.evaluate(() => {
        const layout = document.querySelector('.mt2026-admin-layout');
        return {
          switcher: !!document.querySelector('#moderntheme-palette-switcher'),
          top: layout ? layout.getBoundingClientRect().top : null,
        };
      });
      await helpers.gotoRoute(page, '/admin/setting/index');
      await page.waitForSelector('.mt2026-admin-layout', { timeout: 10000 });
      await page.waitForTimeout(300);
      const index = await page.evaluate(() => {
        const layout = document.querySelector('.mt2026-admin-layout');
        return { top: layout ? layout.getBoundingClientRect().top : null };
      });
      const diff = design.top !== null && index.top !== null ? Math.abs(design.top - index.top) : null;
      const ok = !design.switcher && diff !== null && diff <= 2;
      return { ok, detail: JSON.stringify({ design, index, diff }) };
    },
  },
  {
    id: 'UI-0126',
    route: '/admin/setting/design',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/admin/setting/design');
      await page.waitForSelector('.moderntheme-preset-btn[data-palette-id="ocean-blue"]', { state: 'attached', timeout: 10000 });
      // The colour fields + presets live in a collapsible "theme" fieldset, closed by default.
      const collapsed = page.locator('#designsettingsform-themeprimarycolor').locator('xpath=ancestor::*[contains(@class,"form-collapsible-fields")]').locator('.form-collapsible-fields-label').first();
      if (await collapsed.count()) {
        await collapsed.click();
        await page.waitForTimeout(400);
      }
      await page.waitForSelector('.moderntheme-preset-btn[data-palette-id="ocean-blue"]', { state: 'visible', timeout: 10000 });
      await page.waitForTimeout(300);
      const before = await page.evaluate(() => ({
        dataTheme: document.documentElement.getAttribute('data-theme'),
        storage: localStorage.getItem('modernTheme_palette'),
        primary: document.querySelector('#designsettingsform-themeprimarycolor').value,
      }));
      await page.click('.moderntheme-preset-btn[data-palette-id="ocean-blue"]');
      await page.waitForTimeout(250);
      const after = await page.evaluate(() => ({
        dataTheme: document.documentElement.getAttribute('data-theme'),
        storage: localStorage.getItem('modernTheme_palette'),
        primary: document.querySelector('#designsettingsform-themeprimarycolor').value,
        switcher: !!document.querySelector('#moderntheme-palette-switcher'),
      }));
      const ok = after.primary === '#1e6ad6'
        && after.dataTheme === before.dataTheme
        && after.storage === before.storage
        && !after.switcher;
      return { ok, detail: JSON.stringify({ before, after }) };
    },
  },
  {
    id: 'UI-0129',
    route: '/modern-theme/config',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/modern-theme/config');
      await page.waitForSelector('#peopleNavLabel', { state: 'attached', timeout: 10000 });
      const r = await page.evaluate(() => ({
        legacyCount: document.querySelectorAll('input[name="mobileNavLabel_people"]').length,
        peopleCount: document.querySelectorAll('#peopleNavLabel').length,
        peopleValue: (document.querySelector('#peopleNavLabel') || {}).value || '',
      }));
      const ok = r.legacyCount === 0 && r.peopleCount === 1 && r.peopleValue.trim().length > 0;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0128',
    route: '/modern-theme/config',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/modern-theme/config');
      await page.waitForSelector('.mt2026-config-palette-card', { timeout: 10000 });
      const r = await page.evaluate(() => {
        const buttons = [...document.querySelectorAll('button[type="submit"]')]
          .filter((b) => !b.disabled && (b.textContent || '').trim().startsWith('Apply '));
        const names = buttons.map((b) => (b.textContent || '').trim().replace(/\s+/g, ' '));
        return {
          names,
          unique: new Set(names).size === names.length,
          active: !!document.querySelector('.mt2026-config-palette-card[aria-current="true"]')
            || [...document.querySelectorAll('button[disabled]')].some((b) => (b.textContent || '').includes('Currently Active')),
        };
      });
      const ok = r.names.length >= 10
        && r.names.every((n) => /^Apply .+/.test(n))
        && r.unique
        && r.active;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0135',
    route: '/modern-theme/config',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/modern-theme/config');
      await page.waitForSelector('.mt2026-config-active-badge', { state: 'attached', timeout: 10000 });
      const r = await page.evaluate(() => {
        const badge = document.querySelector('.mt2026-config-active-badge');
        return { fontSize: badge ? parseFloat(getComputedStyle(badge).fontSize) : 0 };
      });
      return { ok: r.fontSize >= 12, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0131',
    route: '/modern-theme/config',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/modern-theme/config');
      await page.waitForSelector('[role="tab"]', { timeout: 10000 });
      const r = await page.evaluate(() => {
        const tabs = [...document.querySelectorAll('[role="tab"]')];
        const active = [...document.querySelectorAll('.tab-pane.active')].filter((el) => {
          const cs = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
        });
        const first = tabs[0];
        const firstCs = first ? getComputedStyle(first) : null;
        return {
          tabCount: tabs.length,
          activeCount: active.length,
          activeId: active[0] ? active[0].id : '',
          firstVisible: !!first && firstCs.display !== 'none' && firstCs.visibility !== 'hidden',
          scrollHeight: document.documentElement.scrollHeight,
        };
      });
      const width = page.viewportSize() ? page.viewportSize().width : 1440;
      const scrollOk = width > 767 || r.scrollHeight < 4200;
      const ok = r.tabCount >= 4 && r.activeCount === 1
        && r.activeId === 'mt2026-tab-palettes'
        && r.firstVisible && scrollOk;
      return { ok, detail: JSON.stringify({ ...r, width }) };
    },
  },
  {
    id: 'UI-0127',
    route: '/modern-theme/config',
    widths: [1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/modern-theme/config');
      await page.waitForSelector('.mt2026-apply-palette-btn', { state: 'visible', timeout: 10000 });
      const urlBefore = page.url();
      await page.locator('.mt2026-apply-palette-btn').first().click();
      await page.waitForTimeout(250);
      const afterClick = await page.evaluate(() => {
        const confirm = [...document.querySelectorAll('.mt2026-confirm-palette-btn')]
          .find((b) => !b.hidden && b.offsetParent !== null);
        return {
          url: location.href,
          confirmVisible: !!confirm && getComputedStyle(confirm).visibility !== 'hidden',
          confirmName: confirm ? (confirm.textContent || '').trim().replace(/\s+/g, ' ') : '',
          cancelVisible: [...document.querySelectorAll('.mt2026-cancel-palette-btn')]
            .some((b) => !b.hidden && b.offsetParent !== null),
        };
      });
      const cancel = page.locator('.mt2026-palette-confirm-actions:not([hidden]) .mt2026-cancel-palette-btn').first();
      if (await cancel.count()) {
        await cancel.click();
      }
      await page.waitForTimeout(100);
      const afterCancel = await page.evaluate(() => ({
        applyVisible: [...document.querySelectorAll('.mt2026-apply-palette-btn')]
          .some((b) => !b.hidden && b.offsetParent !== null),
        confirmVisible: [...document.querySelectorAll('.mt2026-confirm-palette-btn')]
          .some((b) => !b.hidden && b.offsetParent !== null),
      }));
      const ok = afterClick.url === urlBefore
        && afterClick.confirmVisible
        && /Confirm/i.test(afterClick.confirmName)
        && afterClick.cancelVisible
        && afterCancel.applyVisible
        && !afterCancel.confirmVisible;
      return { ok, detail: JSON.stringify({ urlBefore, afterClick, afterCancel }) };
    },
  },
  {
    id: 'UI-0130',
    route: '/modern-theme/config',
    widths: [390],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/modern-theme/config');
      await page.waitForSelector('#mt2026-tab-navigation-btn', { timeout: 10000 });
      await page.locator('#mt2026-tab-navigation-btn').click();
      await page.waitForTimeout(300);
      const saveBtn = page.locator('#mt2026-tab-navigation button[type="submit"]', {
        hasText: 'Save Mobile Navigation Settings',
      }).first();
      await saveBtn.scrollIntoViewIfNeeded();
      await page.waitForTimeout(100);
      const scrollBefore = await page.evaluate(() => window.scrollY);
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'load', timeout: 20000 }),
        saveBtn.click(),
      ]);
      await page.waitForTimeout(500);
      const r = await page.evaluate(() => {
        const btn = document.querySelector('#mt2026-tab-navigation-btn');
        const pane = document.querySelector('#mt2026-tab-navigation');
        return {
          url: location.href,
          hash: location.hash,
          navActive: !!btn && btn.classList.contains('active')
            && btn.getAttribute('aria-selected') === 'true'
            && getComputedStyle(btn).display !== 'none',
          paneVisible: !!pane && pane.classList.contains('active')
            && getComputedStyle(pane).display !== 'none',
          scrollY: window.scrollY,
        };
      });
      const ok = r.url.includes('#mt2026-tab-navigation')
        && r.navActive && r.paneVisible && r.scrollY > 120;
      return { ok, detail: JSON.stringify({ scrollBefore, ...r }) };
    },
  },
  {
    id: 'UI-0133',
    route: '/admin/user/list',
    widths: [1440, 390],
    check: async (page, helpers) => {
      const inspect = async (route, textRe) => {
        await helpers.gotoRoute(page, route);
        await page.waitForSelector('.mt2026-admin-layout', { timeout: 10000 });
        await page.waitForTimeout(400);
        const r = await page.evaluate((pattern) => {
          const re = new RegExp(pattern, 'i');
          const layout = document.querySelector('.mt2026-admin-layout');
          if (!layout) return { found: false };
          const probe = document.createElement('span');
          probe.style.color = 'var(--color-primary-strong)';
          probe.style.display = 'none';
          layout.appendChild(probe);
          const expected = getComputedStyle(probe).color;
          probe.remove();
          const btn = [...document.querySelectorAll('.btn')].find((el) => {
            const rect = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            return re.test((el.textContent || '').trim().replace(/\s+/g, ' '))
              && rect.width > 0 && rect.height > 0
              && cs.display !== 'none' && cs.visibility !== 'hidden';
          });
          if (!btn) return { found: false, expected };
          const cs = getComputedStyle(btn);
          return {
            found: true,
            text: (btn.textContent || '').trim().replace(/\s+/g, ' '),
            bg: cs.backgroundColor,
            color: cs.color,
            expected,
          };
        }, textRe.source);
        if (!r.found) return { ...r, route };
        const bg = parseCssColor(r.bg);
        const fg = parseCssColor(r.color);
        const exp = parseCssColor(r.expected);
        const same = !!bg && !!exp
          && Math.abs(bg[0] - exp[0]) <= 1
          && Math.abs(bg[1] - exp[1]) <= 1
          && Math.abs(bg[2] - exp[2]) <= 1;
        const green = !!bg
          && Math.abs(bg[0] - 15) <= 1
          && Math.abs(bg[1] - 114) <= 1
          && Math.abs(bg[2] - 52) <= 1;
        const contrast = bg && fg ? cssContrast(fg, bg) : 0;
        return { ...r, route, same, green, contrast };
      };
      const users = await inspect('/admin/user/list', /Add new user/);
      const groups = await inspect('/admin/group', /Create new group/);
      const checkOne = (x) => x.found && x.same && !x.green && x.contrast >= 4.5;
      const ok = checkOne(users) && checkOne(groups);
      return { ok, detail: JSON.stringify({ users, groups }) };
    },
  },
  {
    id: 'UI-0134',
    route: '/admin/module/list',
    widths: [390],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/admin/module/list');
      await page.waitForSelector('.mt2026-admin-content .modules-group .module-row', { timeout: 10000 });
      await page.waitForTimeout(400);
      const r = await page.evaluate(() => {
        const isVisible = (el) => {
          const rect = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return rect.width > 0 && rect.height > 0
            && cs.display !== 'none' && cs.visibility !== 'hidden';
        };
        const rows = [...document.querySelectorAll('.mt2026-admin-content .modules-group .module-row')];
        const row = rows.find(isVisible);
        if (!row) return { found: false };
        const rowRect = row.getBoundingClientRect();
        const actions = [...row.querySelectorAll('.module-actions .btn')].filter(isVisible);
        let configure = actions.find((el) => /configure/i.test((el.textContent || '').trim()));
        let gear = actions.find((el) => el.classList.contains('dropdown-toggle')
          || /actions/i.test(el.getAttribute('aria-label') || ''));
        if (!configure) configure = actions[0] || null;
        if (!gear) gear = actions.find((el) => el !== configure) || null;
        const rectOf = (el) => (el ? el.getBoundingClientRect() : null);
        const cRect = rectOf(configure);
        const gRect = rectOf(gear);
        return {
          found: true,
          rowHeight: rowRect.height,
          configure: cRect ? { top: cRect.top, height: cRect.height, width: cRect.width } : null,
          gear: gRect ? { top: gRect.top, height: gRect.height, width: gRect.width } : null,
          actionCount: actions.length,
        };
      });
      const both = r.found && r.configure && r.gear;
      const topDiff = both ? Math.abs(r.configure.top - r.gear.top) : null;
      const ok = both && r.rowHeight <= 150 && topDiff <= 2;
      return { ok, detail: JSON.stringify({ ...r, topDiff }) };
    },
  },
  {
    id: 'UI-0139',
    route: '/dashboard',
    widths: [390, 1440],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/dashboard');
      await page.waitForLoadState('domcontentloaded');
      await page.waitForTimeout(500);
      const r = await page.evaluate(() => {
        const allowedRadii = [0, 4, 8, 10, 12, 16, 24];
        const csFor = (el) => getComputedStyle(el);
        const visible = (el) => {
          const cs = csFor(el);
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden';
        };
        const radiusPx = (el) => parseFloat(String(csFor(el).borderRadius || '').split(/\s+/)[0]);
        const pxNum = (value) => Number.parseFloat(String(value || '').replace('px', ''));
        const firstVisible = (selector) => Array.from(document.querySelectorAll(selector)).find(visible) || null;
        const root = csFor(document.documentElement);
        const panel = firstVisible('.panel, .card');
        const panelBody = firstVisible('.panel-body, .card-body');
        let control = firstVisible('.form-control');
        let controlSource = 'visible';
        if (!control) {
          control = document.querySelector('.form-control');
          controlSource = control ? 'attached' : 'synthetic';
        }
        let tempControl = null;
        if (!control) {
          tempControl = document.createElement('input');
          tempControl.className = 'form-control';
          tempControl.type = 'text';
          tempControl.style.position = 'absolute';
          tempControl.style.left = '-9999px';
          document.body.appendChild(tempControl);
          control = tempControl;
        }
        const controlCs = csFor(control);
        const controlInfo = {
          source: controlSource,
          paddingTop: pxNum(controlCs.paddingTop),
          paddingLeft: pxNum(controlCs.paddingLeft),
          radius: radiusPx(control),
        };
        if (tempControl) tempControl.remove();
        const smallButtons = Array.from(document.querySelectorAll('.btn-sm'));
        let btnRadii = smallButtons.map(radiusPx).filter((n) => Number.isFinite(n));
        let btnSource = 'attached';
        if (!btnRadii.length) {
          const tempBtn = document.createElement('button');
          tempBtn.className = 'btn btn-sm';
          tempBtn.style.position = 'absolute';
          tempBtn.style.left = '-9999px';
          document.body.appendChild(tempBtn);
          btnRadii = [radiusPx(tempBtn)];
          tempBtn.remove();
          btnSource = 'synthetic';
        }
        const panelBodyInfo = panelBody ? {
          paddingTop: pxNum(csFor(panelBody).paddingTop),
          paddingLeft: pxNum(csFor(panelBody).paddingLeft),
        } : null;
        return {
          space3: root.getPropertyValue('--space-3').trim(),
          panelRadius: panel ? radiusPx(panel) : null,
          control: controlInfo,
          panelBody: panelBodyInfo,
          btnRadii,
          btnSource,
        };
      });
      const allowed = [0, 4, 8, 10, 12, 16, 24];
      const isAllowed = (n) => Number.isFinite(n) && allowed.includes(n);
      const mult4 = (n) => Number.isFinite(n) && n % 4 === 0;
      const ok = r.space3 === '12px'
        && isAllowed(r.panelRadius)
        && mult4(r.control.paddingTop) && mult4(r.control.paddingLeft) && isAllowed(r.control.radius)
        && !!r.panelBody && mult4(r.panelBody.paddingTop) && mult4(r.panelBody.paddingLeft)
        && r.btnRadii.length > 0 && r.btnRadii.every(isAllowed);
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0140',
    route: '/dashboard',
    widths: [390, 1440],
    themes: ['light'],
    check: async (page, helpers) => {
      const routes = [
        '/dashboard',
        '/spaces',
        '/people',
        '/mail/mail/index',
        '/calendar',
        '/marketplace/browse',
        '/admin/user/list',
        '/modern-theme/config',
      ];
      const perRoute = {};
      const samples = [];
      let total = 0;
      for (const route of routes) {
        await helpers.gotoRoute(page, route);
        await page.waitForTimeout(500);
        const r = await page.evaluate(() => {
          const allowed = [12, 14, 16, 18, 20, 24, 30, 36, 48];
          let count = 0;
          const bad = [];
          const all = document.querySelectorAll('body *');
          for (const el of all) {
            if (el.closest('.fa, .icon, .visually-hidden, .sr-only')) continue;
            if (el.matches('i.fa, i.fas, i.far, i.fab')) continue;
            let ownText = '';
            for (const node of el.childNodes) {
              if (node.nodeType === 3 && node.textContent.trim()) ownText += node.textContent.trim() + ' ';
            }
            if (!ownText.trim()) continue;
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') === 0) continue;
            const rect = el.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) continue;
            const fs = parseFloat(cs.fontSize);
            if (!fs) continue;
            if (allowed.some((a) => Math.abs(a - fs) < 0.05)) continue;
            count += 1;
            if (bad.length < 3) {
              const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
              bad.push({
                tag: el.tagName.toLowerCase(),
                cls,
                fs: Number(fs.toFixed(2)),
                text: ownText.trim().replace(/\s+/g, ' ').slice(0, 40),
              });
            }
          }
          return { count, bad };
        });
        perRoute[route] = r.count;
        total += r.count;
        for (const b of r.bad) {
          if (samples.length < 10) samples.push({ route, ...b });
        }
      }
      return {
        ok: total <= 5,
        detail: JSON.stringify({ total, perRoute, samples }),
      };
    },
  },
  {
    id: 'UI-0141',
    route: '/marketplace/browse',
    widths: [390, 1440],
    themes: ['dark'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/marketplace/browse');
      await page.waitForSelector('.card-module', { state: 'visible', timeout: 15000 });
      await page.waitForTimeout(400);
      const r = await page.evaluate(() => {
        const visible = (el) => {
          const cs = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden';
        };
        const cards = Array.from(document.querySelectorAll('.card-module')).filter(visible);
        const shell = cards[0] ? getComputedStyle(cards[0]).backgroundColor : null;
        const probe = document.createElement('div');
        probe.style.backgroundColor = 'var(--color-bg-secondary)';
        probe.style.display = 'none';
        document.body.appendChild(probe);
        const expected = getComputedStyle(probe).backgroundColor;
        probe.remove();
        const surfaces = Array.from(document.querySelectorAll(
          '.card-module .card-header, .card-module .card-body, .card-module .card-footer'
        )).filter(visible).slice(0, 5).map((el) => getComputedStyle(el).backgroundColor);
        return { shell, expected, surfaces };
      });
      const bad = r.surfaces.filter((color) => color === 'rgb(34, 34, 34)'
        || (color !== r.shell && color !== r.expected));
      const ok = r.surfaces.length >= 1 && bad.length === 0;
      return { ok, detail: JSON.stringify({ ...r, bad }) };
    },
  },
  {
    id: 'UI-0142',
    route: '/marketplace/browse',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/marketplace/browse');
      await page.waitForSelector('.card-module', { state: 'visible', timeout: 15000 });
      await page.waitForSelector('.mt2026-marketplace-more', { timeout: 10000 });
      await page.waitForTimeout(300);
      const readState = () => page.evaluate(() => {
        const visible = (el) => {
          const cs = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden';
        };
        const all = Array.from(document.querySelectorAll('.card-module'));
        const more = document.querySelector('.mt2026-marketplace-more');
        const btn = document.querySelector('.mt2026-marketplace-load-more');
        const count = document.querySelector('.mt2026-marketplace-count');
        return {
          total: all.length,
          visible: all.filter(visible).length,
          scrollHeight: document.documentElement.scrollHeight,
          buttonVisible: btn ? visible(btn) : false,
          buttonText: btn ? btn.textContent.trim().replace(/\s+/g, ' ') : '',
          countText: count ? count.textContent.trim().replace(/\s+/g, ' ') : '',
          moreVisible: more ? visible(more) : false,
        };
      });
      const before = await readState();
      let after = null;
      if (before.buttonVisible) {
        await page.locator('.mt2026-marketplace-load-more').click();
        await page.waitForTimeout(350);
        after = await readState();
      }
      const totalFromText = (before.countText.match(/of (\d+) modules/i) || [])[1];
      const ok = before.visible >= 12 && before.visible <= 24
        && before.buttonVisible && /Show more/i.test(before.buttonText)
        && before.scrollHeight < 20000
        && !!after && after.visible > before.visible && after.visible <= 48
        && /modules/i.test(before.countText)
        && totalFromText === String(before.total);
      return { ok, detail: JSON.stringify({ before, after }) };
    },
  },
  {
    id: 'UI-0143',
    route: '/marketplace/browse',
    widths: [1440],
    check: async (page, helpers) => {
      const dupes = (names, limit = 8) => {
        const counts = new Map();
        for (const name of names) counts.set(name, (counts.get(name) || 0) + 1);
        return Array.from(counts.entries())
          .filter(([, count]) => count > 1)
          .sort((a, b) => b[1] - a[1])
          .slice(0, limit)
          .map(([name, count]) => ({ name, count }));
      };
      await helpers.gotoRoute(page, '/marketplace/browse');
      await page.waitForSelector('.card-module', { state: 'visible', timeout: 15000 });
      await page.waitForTimeout(400);
      const marketNames = await page.evaluate(() => {
        const visible = (el) => {
          const cs = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden';
        };
        const cards = Array.from(document.querySelectorAll('.card-module')).filter(visible);
        const names = [];
        for (const card of cards) {
          for (const el of card.querySelectorAll('a, button, [role="button"]')) {
            if (el.getAttribute('aria-hidden') === 'true') continue;
            if (!visible(el)) continue;
            const name = (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ');
            if (name) names.push(name);
          }
        }
        return { cards: cards.length, names };
      });
      const marketDup = dupes(marketNames.names);
      const market = {
        visibleCards: marketNames.cards,
        nameCount: marketNames.names.length,
        uniqueNames: new Set(marketNames.names).size,
        duplicates: marketDup,
      };

      await helpers.gotoRoute(page, '/admin/user/list');
      await page.waitForTimeout(600);
      const adminNames = await page.evaluate(() => {
        const toggles = Array.from(document.querySelectorAll(
          '.grid-view tbody .dropdown-toggle, .grid-view tbody .btn-group .btn-icon-only'
        ));
        return toggles.map((el) => (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || '')
          .trim().replace(/\s+/g, ' '));
      });
      const admin = {
        count: adminNames.length,
        prefixed: adminNames.length > 0 && adminNames.every((name) => /^User actions for \S/.test(name)),
        unique: new Set(adminNames).size === adminNames.length,
        duplicates: dupes(adminNames),
      };

      await helpers.gotoRoute(page, '/modern-theme/config');
      await page.waitForSelector('.mt2026-config-palette-card', { timeout: 10000 });
      await page.waitForTimeout(300);
      const configNames = await page.evaluate(() => {
        const visible = (el) => {
          const cs = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden';
        };
        return Array.from(document.querySelectorAll('button.mt2026-apply-palette-btn'))
          .filter((el) => !el.disabled && visible(el))
          .map((el) => (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' '));
      });
      const config = {
        count: configNames.length,
        unique: configNames.length > 0 && new Set(configNames).size === configNames.length,
        duplicates: dupes(configNames),
      };

      const ok = market.visibleCards >= 12 && market.nameCount > 0 && market.duplicates.length === 0
        && admin.count > 0 && admin.prefixed && admin.unique
        && config.count >= 10 && config.unique;
      return { ok, detail: JSON.stringify({ market, admin, config }) };
    },
  },
  {
    id: 'UI-0070',
    route: '/people',
    widths: [390, 320],
    themes: ['light', 'dark'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/people');
      await page.waitForSelector('.mt2026-people-panel', { state: 'visible', timeout: 15000 });
      await page.waitForTimeout(350);
      const r = await page.evaluate(() => {
        const visible = (el) => {
          if (!el) return false;
          const b = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return b.width > 0 && b.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
        };
        const panel = document.querySelector('.mt2026-people-panel');
        const heading = panel ? panel.querySelector('.panel-heading') : null;
        const input = document.querySelector('#peoplefilters-keyword');
        const filters = Array.from(document.querySelectorAll(
          '.mt2026-people-panel .select2-selection--single, .mt2026-people-panel .select2-container, .mt2026-people-panel .form-search-action-reset .btn, .mt2026-people-panel .form-search-action-toggle-more'
        )).filter(visible);
        return {
          panelVisible: visible(panel),
          panelDisplay: panel ? getComputedStyle(panel).display : null,
          headingText: heading ? heading.innerText.replace(/\s+/g, ' ').trim() : '',
          inputVisible: visible(input),
          filters: filters.length,
          fab: !!document.querySelector('#mt2026-search-fab'),
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      const ok = r.panelVisible && /People/i.test(r.headingText) && r.inputVisible && r.filters >= 1 && !r.fab && !r.overflow;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0071',
    route: '/dashboard',
    widths: [390],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/dashboard');
      await page.waitForSelector('#mobile-spaces-btn', { state: 'visible', timeout: 15000 });
      await page.click('#mobile-spaces-btn');
      await page.waitForSelector('#mobile-spaces-sheet.open .mobile-sheet-footer a', { state: 'visible', timeout: 10000 });
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => {
        const footer = document.querySelector('#mobile-spaces-sheet .mobile-sheet-footer');
        const link = footer ? footer.querySelector('a') : null;
        if (!footer || !link) return { missing: true };
        const fr = footer.getBoundingClientRect();
        const ar = link.getBoundingClientRect();
        const cs = getComputedStyle(link);
        return {
          text: (link.innerText || '').replace(/\s+/g, ' ').trim(),
          display: cs.display,
          footerWidth: fr.width,
          width: ar.width,
          leftGap: ar.left - fr.left,
          rightGap: fr.right - ar.right,
        };
      });
      const ok = !r.missing && /View All Spaces/i.test(r.text) && r.width >= r.footerWidth - 40
        && r.leftGap >= 0 && r.leftGap <= 20 && r.rightGap >= 0 && r.rightGap <= 20
        && r.leftGap < r.footerWidth / 2;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0072',
    route: '/dashboard',
    widths: [390],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/dashboard');
      await page.waitForSelector('#mobile-spaces-btn', { state: 'visible', timeout: 15000 });
      await page.click('#mobile-spaces-btn');
      await page.waitForSelector('#mobile-spaces-sheet.open .mobile-space-item', { state: 'visible', timeout: 10000 });
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => {
        const visible = (el) => {
          if (!el) return false;
          const b = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return b.width > 0 && b.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
        };
        const items = Array.from(document.querySelectorAll('#mobile-spaces-sheet .mobile-space-item')).map((a) => {
          const name = (a.querySelector('.mobile-space-name') || a).textContent.replace(/\s+/g, ' ').trim();
          const img = a.querySelector('img.mobile-space-img');
          const initialsEl = a.querySelector('.mobile-space-initials');
          const initials = initialsEl ? initialsEl.textContent.trim() : '';
          return {
            name,
            hasImg: !!img,
            imgSrc: img ? img.getAttribute('src') || '' : '',
            imgVisible: visible(img),
            initials,
            initialsVisible: visible(initialsEl),
          };
        });
        return {
          items,
          defaultImgs: document.querySelectorAll('#mobile-spaces-sheet img.mobile-space-img[src*="default_space"]').length,
          emptyImgs: Array.from(document.querySelectorAll('#mobile-spaces-sheet img.mobile-space-img'))
            .filter((img) => !visible(img) || /default_space|default_banner/.test(img.getAttribute('src') || '')).length,
        };
      });
      const failures = [];
      if (!r.items.length) failures.push('noItems');
      for (const item of r.items) {
        if (item.hasImg) {
          if (!item.imgVisible || /default_space|default_banner/.test(item.imgSrc)) failures.push('badImg:' + item.name);
        } else if (!item.initialsVisible || !/^[A-Z0-9]{1,2}$/.test(item.initials)) {
          failures.push('badInitials:' + item.name + ':' + item.initials);
        }
        if (item.name === 'Grace Baptist Church' && item.initials !== 'GB') failures.push('graceInitials:' + item.initials);
        if (item.name === 'Pickleball Club' && item.initials !== 'PC') failures.push('pickleballInitials:' + item.initials);
      }
      if (r.defaultImgs > 0 || r.emptyImgs > 0) failures.push('defaultSpaceImage');
      return { ok: failures.length === 0, detail: JSON.stringify({ failures, items: r.items, defaultImgs: r.defaultImgs }) };
    },
  },
  {
    id: 'UI-0073',
    route: '/dashboard',
    widths: [390, 1440],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/dashboard');
      await page.waitForSelector('#topbar .dropdown.account .dropdown-toggle', { state: 'visible', timeout: 15000 });
      await page.click('#topbar .dropdown.account .dropdown-toggle');
      await page.waitForSelector('#topbar .dropdown.account .dropdown-menu.show', { state: 'visible', timeout: 10000 });
      await page.waitForTimeout(350);
      const width = page.viewportSize().width;
      const r = await page.evaluate(() => {
        const visible = (el) => {
          if (!el) return false;
          const b = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return b.width > 0 && b.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
        };
        const menu = document.querySelector('#topbar .dropdown.account .dropdown-menu');
        const links = Array.from(menu.querySelectorAll('a.dropdown-item')).filter(visible).map((a) => ({
          text: (a.innerText || '').replace(/\s+/g, ' ').trim(),
          role: a.getAttribute('role'),
          ariaChecked: a.getAttribute('aria-checked'),
          mode: a.getAttribute('data-mode'),
        }));
        const children = Array.from(menu.children).filter(visible);
        const headingIdx = children.findIndex((li) => li.classList.contains('mt2026-account-appearance-heading'));
        const afterHeading = headingIdx >= 0 ? children.slice(headingIdx + 1, headingIdx + 4).map((li) => {
          const a = li.querySelector('a.dropdown-item');
          return a ? {
            mode: a.getAttribute('data-mode'),
            role: a.getAttribute('role'),
            ariaChecked: a.getAttribute('aria-checked'),
            visible: visible(a),
          } : null;
        }) : [];
        const logoutLinkIdx = links.findIndex((l) => /^Logout$/i.test(l.text));
        return {
          hasMenu: !!menu,
          links,
          headingText: headingIdx >= 0 ? (children[headingIdx].innerText || '').trim() : '',
          afterHeading,
          logoutLinkIdx,
          hasLogoutLi: logoutLinkIdx >= 0,
          messages: links.filter((l) => /^Messages$/i.test(l.text)),
        };
      });
      const failures = [];
      if (!r.hasMenu) failures.push('noMenu');
      if (!r.links.length) failures.push('noLinks');
      if (r.links.length && !/^Logout$/i.test(r.links[r.links.length - 1].text)) failures.push('logoutNotLast');
      if (r.headingText.trim().toLowerCase() !== 'appearance') failures.push('appearanceHeading');
      if (r.afterHeading.length !== 3 || r.afterHeading.some((m) => !m || !m.visible || m.role !== 'menuitemradio' || !/^(true|false)$/.test(m.ariaChecked || ''))) {
        failures.push('appearanceModes');
      }
      const checked = r.afterHeading.filter((m) => m && m.ariaChecked === 'true');
      if (checked.length !== 1) failures.push('appearanceChecked');
      if (width >= 992) {
        if (r.messages.length !== 1) failures.push('desktopMessages');
        if (r.messages.length && r.logoutLinkIdx >= 0 && r.links.indexOf(r.messages[0]) > r.logoutLinkIdx) failures.push('messagesAfterLogout');
      } else if (r.messages.length !== 0) {
        failures.push('mobileMessages');
      }
      return { ok: failures.length === 0, detail: JSON.stringify({ failures, width, links: r.links.map((l) => l.text), heading: r.headingText, afterHeading: r.afterHeading }) };
    },
  },
  {
    id: 'UI-0091',
    route: '/dashboard',
    widths: [1440, 390],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/dashboard');
      const width = page.viewportSize().width;
      const opener = width < 992 ? '#mt2026-mobile-search' : '#context-switcher-btn';
      await page.waitForSelector(opener, { state: 'visible', timeout: 15000 });
      await page.click(opener);
      await page.waitForSelector('#context-search-input', { state: 'visible', timeout: 10000 });
      await page.fill('#context-search-input', 'Monique');
      await page.waitForSelector('#context-people-section .context-item', { state: 'visible', timeout: 10000 });
      const people = await page.evaluate(() => {
        const visible = (el) => {
          const b = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return b.width > 0 && b.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
        };
        const section = document.querySelector('#context-people-section');
        if (!section) return { missing: true };
        const items = Array.from(section.querySelectorAll('a.context-item')).filter(visible).map((a) => ({
          text: (a.textContent || '').replace(/\s+/g, ' ').trim(),
          href: a.getAttribute('href') || '',
        }));
        return { items, match: items.find((item) => /Monique/i.test(item.text)) || null };
      });
      const peopleOk = !!people.match && /\/(u|user)\//.test(people.match.href);
      await page.fill('#context-search-input', '');
      await page.fill('#context-search-input', 'Pickle');
      const spacesOk = await page.waitForFunction(() => {
        const visible = (el) => {
          const b = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return b.width > 0 && b.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
        };
        return Array.from(document.querySelectorAll('#context-spaces-list .context-item'))
          .some((a) => visible(a) && /Pickle/i.test(a.textContent || ''));
      }, null, { timeout: 6000 }).then(() => true).catch(() => false);
      return { ok: peopleOk && spacesOk, detail: JSON.stringify({ width, people, peopleOk, spacesOk }) };
    },
  },
  {
    id: 'UI-0092',
    route: '/spaces',
    widths: [1440, 390],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/spaces');
      await page.waitForSelector('#spacedirectoryfilters-sort', { state: 'attached', timeout: 15000 });
      await page.waitForTimeout(900);
      const r = await page.evaluate(() => {
        const info = (select) => {
          if (!select) return null;
          let container = select.nextElementSibling && select.nextElementSibling.classList.contains('select2-container')
            ? select.nextElementSibling
            : select.parentElement.querySelector('.select2-container');
          const rendered = container ? container.querySelector('.select2-selection__rendered') : null;
          const choice = container ? container.querySelector('.select2-selection__choice') : null;
          const selected = select.querySelector('option:checked');
          return {
            value: select.value,
            label: rendered ? rendered.textContent.replace(/\s+/g, ' ').trim() : '',
            choice: choice ? choice.textContent.replace(/\s+/g, ' ').trim() : '',
            selectedText: selected ? selected.textContent.replace(/\s+/g, ' ').trim() : '',
          };
        };
        const sortSelect = document.querySelector('#spacedirectoryfilters-sort');
        const statusSelect = document.querySelector('#spacedirectoryfilters-connection') || document.querySelector('#spacedirectoryfilters-status');
        return {
          sort: info(sortSelect),
          status: info(statusSelect),
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      const sortLabel = r.sort ? (r.sort.label || r.sort.choice) : '';
      const statusLabel = r.status ? (r.status.label || r.status.choice) : '';
      const ok = !!r.sort && !!r.status
        && sortLabel !== '' && sortLabel !== 'Select' && /By Name/i.test(sortLabel)
        && statusLabel !== '' && statusLabel !== 'Select'
        && !r.overflow;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0144',
    route: '/dashboard',
    widths: [1440],
    themes: ['light'],
    check: async (page, helpers) => {
      const failures = [];
      const details = {};
      const routes = ['/spaces', '/people', '/marketplace/browse'];
      const filterIds = ['spacedirectoryfilters-keyword', 'peoplefilters-keyword', 'modulefilters-keyword'];
      for (const route of routes) {
        await page.goto(helpers.baseUrl + route, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.waitForTimeout(600);
        const before = await page.evaluate((ids) => {
          const active = document.activeElement;
          return {
            id: active && active.id ? active.id : '',
            isFilter: !!active && ids.includes(active.id),
            autofocusLeft: Array.from(document.querySelectorAll('#' + ids.join(', #')))
              .filter((el) => el.hasAttribute('autofocus')).length,
          };
        }, filterIds);
        if (before.isFilter || before.autofocusLeft > 0) failures.push('beforeTab:' + route);
        await page.keyboard.press('Tab');
        await page.waitForTimeout(120);
        const after = await page.evaluate((ids) => {
          const active = document.activeElement;
          return {
            id: active && active.id ? active.id : '',
            isFilter: !!active && (ids.includes(active.id) || !!(active.closest && active.closest(ids.map((id) => '#' + id).join(', ')))),
          };
        }, filterIds);
        if (after.isFilter) failures.push('afterTab:' + route);
        details[route] = { before, after };
      }
      return { ok: failures.length === 0, detail: JSON.stringify({ failures, details }) };
    },
  },
  {
    id: 'UI-0090',
    route: '/s/gracebaptist/home',
    widths: [1440, 390],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/s/gracebaptist/home');
      await page.waitForSelector('#space-header-controls-menu > button', { state: 'visible', timeout: 15000 });
      await page.waitForTimeout(400);
      const r = await page.evaluate(() => {
        const btn = document.querySelector('#space-header-controls-menu > button');
        if (!btn) return { missing: true };
        const b = btn.getBoundingClientRect();
        const cs = getComputedStyle(btn);
        return {
          label: btn.getAttribute('aria-label') || '',
          haspopup: btn.getAttribute('aria-haspopup') || '',
          visible: b.width > 0 && b.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden',
        };
      });
      const ok = !r.missing && r.visible && r.label === 'Space actions' && r.label !== 'Actions' && !!r.haspopup;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0089',
    route: '/s/gracebaptist/space/manage/member',
    widths: [1440, 390],
    themes: ['light'],
    check: async (page, helpers) => {
      const inspect = async () => page.evaluate(() => {
        const visible = (el) => {
          if (!el) return false;
          const b = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return b.width > 0 && b.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
        };
        const nav = document.querySelector('.mt2026-space-settings-nav');
        const title = document.querySelector('.mt2026-space-settings-title');
        const links = nav ? Array.from(nav.querySelectorAll('a')).map((a) => ({
          text: (a.textContent || '').replace(/\s+/g, ' ').trim(),
          href: a.getAttribute('href') || '',
          active: a.classList.contains('active'),
          current: a.getAttribute('aria-current') || '',
        })) : [];
        return {
          hasNav: visible(nav),
          linkCount: links.length,
          links,
          title: title ? (title.textContent || '').replace(/\s+/g, ' ').trim() : '',
          titleVisible: visible(title),
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      await helpers.gotoRoute(page, '/s/gracebaptist/space/manage/member');
      await page.waitForTimeout(900);
      const member = await inspect();
      const memberLink = member.links.find((l) => /^Members$/i.test(l.text));
      const memberOk = member.hasNav && member.linkCount === 4
        && !!memberLink && memberLink.active && memberLink.current === 'page'
        && member.title === 'Members' && member.titleVisible && !member.overflow;
      let module = null;
      let moduleOk = true;
      if ((page.viewportSize() || {}).width >= 1000) {
        await helpers.gotoRoute(page, '/s/gracebaptist/space/manage/module');
        await page.waitForTimeout(900);
        module = await inspect();
        const moduleLink = module.links.find((l) => /^Modules$/i.test(l.text));
        moduleOk = module.hasNav && module.linkCount === 4
          && !!moduleLink && moduleLink.active && moduleLink.current === 'page'
          && module.title === 'Modules' && module.titleVisible && !module.overflow;
      }
      return { ok: memberOk && moduleOk, detail: JSON.stringify({ width: (page.viewportSize() || {}).width, member, module }) };
    },
  },
  {
    id: 'UI-0093',
    route: '/spaces',
    widths: [1440],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/spaces');
      await page.waitForSelector('.card.card-space', { state: 'visible', timeout: 15000 });
      await page.waitForTimeout(900);
      const cardInfo = await page.evaluate(() => {
        const cards = Array.from(document.querySelectorAll('.card.card-space'));
        const card = cards.find((c) => c.querySelector('.mt2026-space-member-badge')) || null;
        if (!card) return { missing: true, cards: cards.length };
        const badge = card.querySelector('.mt2026-space-member-badge');
        const btn = card.querySelector('.mt2026-space-actions-btn');
        const oldMember = Array.from(card.querySelectorAll('a.btn')).some((a) => (a.textContent || '').replace(/\s+/g, ' ').trim() === 'Member');
        const b = btn ? btn.getBoundingClientRect() : null;
        const cs = btn ? getComputedStyle(btn) : null;
        return {
          badgeText: badge ? (badge.textContent || '').replace(/\s+/g, ' ').trim() : '',
          oldMember,
          hasActionsBtn: !!btn,
          label: btn ? btn.getAttribute('aria-label') || '' : '',
          haspopup: btn ? btn.getAttribute('aria-haspopup') || '' : '',
          expanded: btn ? btn.getAttribute('aria-expanded') || '' : '',
          visible: !!btn && b.width > 0 && b.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden',
        };
      });
      if (cardInfo.missing) return { ok: false, detail: JSON.stringify(cardInfo) };
      await page.locator('.mt2026-space-actions-btn:visible').first().click();
      await page.waitForTimeout(250);
      const menuOpen = await page.evaluate(() => {
        const item = Array.from(document.querySelectorAll('.mt2026-space-card-menu-item')).find((el) => {
          const r = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return /Leave space/i.test(el.textContent || '') && r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
        });
        const btn = document.querySelector('.mt2026-space-actions-btn[aria-expanded="true"]');
        return { hasItem: !!item, expanded: !!btn };
      });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(200);
      const menuClosed = await page.evaluate(() => Array.from(document.querySelectorAll('.mt2026-space-card-menu')).every((el) => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return el.hasAttribute('hidden') || r.width === 0 || r.height === 0 || s.display === 'none' || s.visibility === 'hidden';
      }) && !document.querySelector('.mt2026-space-actions-btn[aria-expanded="true"]'));
      const ok = cardInfo.badgeText === 'Member' && !cardInfo.oldMember
        && cardInfo.hasActionsBtn && /Actions for /.test(cardInfo.label)
        && cardInfo.haspopup === 'menu' && cardInfo.visible && cardInfo.expanded === 'false'
        && menuOpen.hasItem && menuOpen.expanded && menuClosed;
      return { ok, detail: JSON.stringify({ cardInfo, menuOpen, menuClosed }) };
    },
  },
  {
    id: 'UI-0076',
    route: '/dashboard',
    widths: [390, 1440],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/dashboard');
      await page.waitForSelector('.btn-comment-submit', { state: 'attached', timeout: 15000 });
      await page.waitForTimeout(700);
      const r = await page.evaluate(() => {
        const btns = Array.from(document.querySelectorAll('.btn-comment-submit'));
        const info = btns.map((b) => {
          const label = b.querySelector('.mt2026-comment-submit-label');
          return {
            text: label ? (label.textContent || '').trim() : '',
            aria: b.getAttribute('aria-label') || '',
          };
        });
        const bad = info.filter((i) => !/^(Comment|Save)$/.test(i.text) || !/^(Comment|Save)$/.test(i.aria));
        return { total: btns.length, badCount: bad.length, bad: bad.slice(0, 5), sample: info.slice(0, 4) };
      });
      const ok = r.total > 0 && r.badCount === 0;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0077',
    route: '/dashboard',
    widths: [390, 1440],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/dashboard');
      await page.waitForTimeout(1400);
      if (await page.locator('.single-comment:visible').count() === 0) {
        const toggle = page.locator('.stream-entry-addons a[data-action-click="comment.toggleComment"]:visible').first();
        if (await toggle.count()) {
          await toggle.click();
          await page.waitForTimeout(1200);
        }
      }
      const menuToggle = page.locator('.single-comment .preferences .dropdown-toggle:visible').first();
      await menuToggle.waitFor({ state: 'visible', timeout: 10000 });
      await menuToggle.click();
      await page.waitForTimeout(300);
      const editLink = page.locator('.single-comment .comment-edit-link:visible').first();
      await editLink.waitFor({ state: 'visible', timeout: 5000 });
      await editLink.click();
      await page.waitForSelector('.single-comment .content_edit form', { state: 'visible', timeout: 10000 });
      await page.waitForTimeout(700);
      const before = await page.evaluate(() => {
        const form = document.querySelector('.single-comment .content_edit form');
        if (!form) return { missing: true };
        const visible = (el) => {
          if (!el) return false;
          const b = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return b.width > 0 && b.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
        };
        const save = form.querySelector('[data-action-click="editSubmit"]');
        const cancel = form.querySelector('.mt2026-edit-cancel');
        return {
          hasSave: visible(save),
          hasCancel: visible(cancel),
          cancelText: cancel ? (cancel.textContent || '').trim() : '',
          sameRow: !!save && !!cancel && save.parentElement === cancel.parentElement,
        };
      });
      if (before.missing) return { ok: false, detail: JSON.stringify(before) };
      await page.locator('.single-comment .content_edit .mt2026-edit-cancel:visible').first().click();
      await page.waitForTimeout(1200);
      const after = await page.evaluate(() => {
        const comment = document.querySelector('.single-comment');
        if (!comment) return { commentMissing: true };
        const visible = (el) => {
          if (!el) return false;
          const b = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return b.width > 0 && b.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
        };
        return {
          editVisible: visible(comment.querySelector('.content_edit form, .content_edit')),
          bodyVisible: visible(comment.querySelector('.comment-message, .comment_edit_content')),
        };
      });
      const ok = before.hasSave && before.hasCancel && /^Cancel$/i.test(before.cancelText)
        && before.sameRow && !after.editVisible && after.bodyVisible;
      return { ok, detail: JSON.stringify({ before, after }) };
    },
  },
  {
    id: 'UI-0078',
    route: '/dashboard',
    widths: [390, 1440],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/dashboard');
      await page.waitForTimeout(1800);
      const r = await page.evaluate(() => {
        const visible = (el) => {
          if (!el) return false;
          const b = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return b.width > 0 && b.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
        };
        const posts = Array.from(document.querySelectorAll('.wall-entry'));
        let post = null;
        for (const p of posts) {
          const pills = Array.from(p.querySelectorAll('.mt2026-reaction-count'))
            .filter((el) => visible(el) && /👍\s*\d+/.test((el.textContent || '').trim()));
          if (pills.length) {
            post = p;
            break;
          }
        }
        if (!post) return { missing: true, posts: posts.length };
        const allEls = Array.from(post.querySelectorAll('*')).filter(visible);
        const leafEmoji = allEls.filter((el) => /👍/.test(el.textContent || '')
          && !Array.from(el.children).some((c) => /👍/.test(c.textContent || '')));
        const trigger = Array.from(post.querySelectorAll('.mt2026-reaction-trigger')).filter(visible)[0] || null;
        const triggerText = trigger ? (trigger.textContent || '').replace(/\s+/g, ' ').trim() : '';
        const triggerFontAwesome = trigger ? !!trigger.querySelector('.fa-smile-o, .fa-smile') : false;
        const pills = Array.from(post.querySelectorAll('.mt2026-reaction-count'))
          .filter(visible)
          .map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim());
        const reactedEls = allEls.filter((el) => /Reacted/i.test(el.textContent || '')
          && !Array.from(el.children).some((c) => /Reacted/i.test(c.textContent || '')));
        return {
          pillCount: pills.length,
          pills,
          leafEmojiCount: leafEmoji.length,
          leafEmojiTexts: leafEmoji.map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40)),
          trigger: trigger ? {
            label: trigger.getAttribute('aria-label') || '',
            haspopup: trigger.getAttribute('aria-haspopup') || '',
            expanded: trigger.getAttribute('aria-expanded') || '',
            text: triggerText,
            fa: triggerFontAwesome,
          } : null,
          reactedCount: reactedEls.length,
        };
      });
      if (r.missing) return { ok: false, detail: JSON.stringify(r) };
      const triggerOk = !r.trigger || (
        /^(React|Add reaction)$/.test(r.trigger.label)
        && r.trigger.fa
        && !/[👍❤😂😮😢🙏]/.test(r.trigger.text)
        && !/Reacted/i.test(r.trigger.text)
      );
      const ok = r.pillCount >= 1 && r.leafEmojiCount === 1 && r.reactedCount === 0 && triggerOk;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0079',
    route: '/dashboard',
    widths: [390],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/dashboard');
      await page.waitForTimeout(1500);
      let usedRoute = '/dashboard';
      if (await page.locator('.wall-stream-filter-toggle:visible').count() === 0) {
        usedRoute = '/s/gracebaptist/home';
        await page.goto(helpers.baseUrl + usedRoute, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.waitForTimeout(1800);
      }
      const toggle = page.locator('.wall-stream-filter-toggle:visible').first();
      await toggle.waitFor({ state: 'visible', timeout: 10000 });
      await toggle.click();
      await page.waitForTimeout(500);
      const r = await page.evaluate(() => {
        const panel = document.querySelector('.wallFilterPanel');
        if (!panel) return { missing: true };
        const b = panel.getBoundingClientRect();
        const cs = getComputedStyle(panel);
        const option = Array.from(panel.querySelectorAll('.filterInput'))
          .find((el) => /I'm involved/i.test(el.textContent || ''))
          || panel.querySelector('.filterInput');
        const ob = option ? option.getBoundingClientRect() : null;
        const row = option ? (option.closest('li') || option) : null;
        const rb = row ? row.getBoundingClientRect() : null;
        return {
          rect: { x: b.x, y: b.y, width: b.width, height: b.height, right: b.right, bottom: b.bottom },
          viewport: { width: innerWidth, height: innerHeight },
          maxHeight: cs.maxHeight,
          overflowY: cs.overflowY,
          scrollHeight: panel.scrollHeight,
          clientHeight: panel.clientHeight,
          optionHeight: ob ? ob.height : 0,
          rowHeight: rb ? rb.height : 0,
          overflowX: document.documentElement.scrollWidth > innerWidth + 1,
        };
      });
      if (r.missing) return { ok: false, detail: JSON.stringify({ usedRoute, r }) };
      const withinHorizontal = r.rect.x >= -1 && r.rect.right <= r.viewport.width + 1;
      const bounded = r.rect.bottom <= r.viewport.height + 1
        && r.maxHeight !== 'none' && /auto|scroll/.test(r.overflowY);
      const optionsOk = r.optionHeight >= 40 && r.rowHeight >= 40;
      const ok = withinHorizontal && bounded && optionsOk && !r.overflowX;
      return { ok, detail: JSON.stringify({ usedRoute, r }) };
    },
  },
  {
    id: 'UI-0080',
    route: '/dashboard',
    widths: [320],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/dashboard');
      await page.waitForSelector('.wall-entry-header', { state: 'visible', timeout: 15000 });
      await page.waitForTimeout(1300);
      const r = await page.evaluate(() => {
        const header = Array.from(document.querySelectorAll('.wall-entry-header')).find((el) => {
          const b = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return el.querySelector('.wall-entry-header-info') && b.width > 0 && b.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
        });
        if (!header) return { missing: true };
        const info = header.querySelector('.wall-entry-header-info');
        const author = info.querySelector('h4 a[href^="/u/"], h4 a');
        const time = info.querySelector('time, .time');
        const dateLink = time ? (time.closest('a') || time) : null;
        const infoEl = (el) => {
          if (!el) return null;
          const cs = getComputedStyle(el);
          const b = el.getBoundingClientRect();
          return {
            text: (el.textContent || '').replace(/\s+/g, ' ').trim(),
            sw: el.scrollWidth,
            cw: el.clientWidth,
            overflow: cs.overflow,
            overflowX: cs.overflowX,
            textOverflow: cs.textOverflow,
            title: el.getAttribute('title') || '',
            fontSize: cs.fontSize,
            visible: b.width > 0 && b.height > 0,
          };
        };
        return {
          author: infoEl(author),
          time: infoEl(time),
          dateLink: infoEl(dateLink),
          headerOverflow: header.scrollWidth > header.clientWidth + 1,
          infoOverflow: info.scrollWidth > info.clientWidth + 1,
          pageOverflow: document.documentElement.scrollWidth > innerWidth + 1,
        };
      });
      if (r.missing) return { ok: false, detail: JSON.stringify(r) };
      const fits = (el) => !!el && el.visible && (
        el.sw <= el.cw + 1
        || (/ellipsis/.test(el.textOverflow) && /hidden|clip/.test(el.overflow + ' ' + el.overflowX))
      );
      const authorOk = fits(r.author) && !!r.author
        && r.author.text.length > 0
        && !/…/.test(r.author.text)
        && r.author.fontSize === '16px';
      const timeOk = fits(r.time) && fits(r.dateLink) && !!r.time && /2026/.test(r.time.text);
      const ok = authorOk && timeOk && !r.headerOverflow && !r.pageOverflow;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0096',
    route: '/mail/mail/index?id=99999999',
    widths: [390, 1440],
    themes: ['light'],
    check: async (page) => {
      await page.waitForSelector('.mt2026-mail-main-col', { timeout: 15000 });
      await page.waitForTimeout(700);
      const r = await page.evaluate(() => {
        const visible = (el) => {
          if (!el) return false;
          const cs = getComputedStyle(el);
          const b = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 1 && b.height > 1;
        };
        const main = document.querySelector('.mt2026-mail-main-col');
        const mainText = main ? (main.innerText || '') : '';
        const textHit = [...document.querySelectorAll('#layout-content h1, #layout-content h2, #layout-content h3, #layout-content .mt2026-mail-empty-state__title, #layout-content .mt2026-mail-empty-state__text, #layout-content .mt2026-mail-conversation-not-found')]
          .some((el) => visible(el) && !el.closest('.mt2026-toast') && /Conversation not found|could not be found|not be found/i.test(el.textContent || ''));
        const links = [...document.querySelectorAll('a[href="/mail/mail/index"], a[href$="/mail/mail/index"]')]
          .filter(visible)
          .map((a) => {
            const b = a.getBoundingClientRect();
            return { href: a.getAttribute('href'), w: Math.round(b.width), h: Math.round(b.height), text: (a.textContent || '').trim() };
          });
        const listVisible = [...document.querySelectorAll('.messagePreviewEntry, #inbox, .mt2026-mail-sidebar')].some(visible);
        return {
          bodyHasConversation: document.body.classList.contains('mt2026-mail-has-conversation'),
          bodyClasses: document.body.className,
          mainVisible: visible(main),
          mainText: mainText.slice(0, 200),
          textHit,
          links,
          listVisible,
        };
      });
      const back = r.links.find((l) => /back to messages/i.test(l.text) && l.w >= 44 && l.h >= 44);
      const ok = !r.bodyHasConversation
        && r.textHit
        && /Conversation not found/i.test(r.mainText)
        && r.links.length > 0
        && !!back
        && (r.listVisible || !!back);
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0097',
    route: '/mail/mail/index',
    widths: [390, 1440],
    themes: ['light'],
    check: async (page) => {
      const input = page.locator('#mt2026-mail-search:visible, .mt2026-mail-search-input:visible').first();
      await input.waitFor({ state: 'visible', timeout: 15000 });
      await input.click();
      await input.pressSequentially('zzzz-no-match', { delay: 20 });
      await page.waitForSelector('.mt2026-mail-search-empty-state', { state: 'visible', timeout: 8000 });
      await page.waitForTimeout(250);
      const r = await page.evaluate(() => {
        const inputEl = document.querySelector('#mt2026-mail-search') || document.querySelector('.mt2026-mail-search-input');
        const empty = document.querySelector('.mt2026-mail-search-empty-state');
        const visible = (el) => {
          if (!el) return false;
          const cs = getComputedStyle(el);
          const b = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 1 && b.height > 1;
        };
        const ir = inputEl ? inputEl.getBoundingClientRect() : null;
        const er = empty ? empty.getBoundingClientRect() : null;
        return {
          query: inputEl ? inputEl.value : '',
          inputBottom: ir ? ir.bottom : null,
          emptyTop: er ? er.top : null,
          delta: ir && er ? er.top - ir.bottom : null,
          emptyVisible: visible(empty),
        };
      });
      await input.fill('');
      await page.waitForTimeout(700);
      const cleared = await page.evaluate(() => !document.querySelector('.mt2026-mail-search-empty-state'));
      const ok = r.emptyVisible
        && r.delta !== null
        && r.delta <= 90
        && r.delta > -20
        && cleared;
      return { ok, detail: JSON.stringify({ ...r, cleared }) };
    },
  },
  {
    id: 'UI-0098',
    route: '/mail/mail/index',
    widths: [1440],
    themes: ['light'],
    check: async (page) => {
      await page.waitForSelector('.messagePreviewEntry', { timeout: 15000 });
      if (await page.locator('.mt2026-mail-composer-dock .ProseMirror:visible').count() === 0) {
        await page.locator('.messagePreviewEntry').first().click();
        await page.waitForSelector('.mt2026-mail-composer-dock .ProseMirror', { state: 'visible', timeout: 15000 });
        await page.waitForTimeout(900);
      }
      const replyEditor = page.locator('.mt2026-mail-composer-dock .ProseMirror:visible').first();
      await replyEditor.click();
      await page.waitForTimeout(250);
      const measure = () => page.evaluate(() => {
        const visible = (el) => {
          if (!el) return false;
          const cs = getComputedStyle(el);
          const b = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 1 && b.height > 1;
        };
        const info = (el) => el ? {
          display: getComputedStyle(el).display,
          visible: visible(el),
          height: Math.round(el.getBoundingClientRect().height),
          cls: el.className,
        } : null;
        return {
          reply: info(document.querySelector('.mt2026-mail-composer-dock .ProseMirror-menubar')),
          modal: info(document.querySelector('.modal.show .ProseMirror-menubar')),
        };
      });
      const openModalAndFocus = async () => {
        await page.locator('#mail-conversation-create-button:visible').first().click();
        await page.waitForSelector('.modal.show .ProseMirror', { timeout: 10000 });
        await page.waitForTimeout(300);
        await page.locator('.modal.show .ProseMirror').first().click();
        await page.waitForTimeout(500);
      };
      const closeModal = async () => {
        await page.locator('.modal.show .btn-close').first().click();
        await page.waitForTimeout(500);
      };
      const toggleInDrawer = async (wantOn) => {
        await openMailSettingsDrawer(page);
        const box = page.locator('.mt2026-drawer-settings .mt2026-setting-formatting-bar');
        const checked = await box.isChecked();
        if (checked !== wantOn) await box.click();
        await page.waitForTimeout(250);
        await page.locator('.mt2026-drawer-close').click();
        await page.waitForTimeout(250);
      };

      await openMailSettingsDrawer(page);
      const firstBox = page.locator('.mt2026-drawer-settings .mt2026-setting-formatting-bar');
      const previousOn = await firstBox.isChecked();
      if (!previousOn) await firstBox.click();
      await page.waitForTimeout(250);
      await page.locator('.mt2026-drawer-close').click();
      await page.waitForTimeout(250);

      await replyEditor.focus();
      await page.waitForTimeout(200);
      const onReply = await measure();
      await openModalAndFocus();
      const onBoth = await measure();
      await closeModal();

      await toggleInDrawer(false);
      await replyEditor.focus();
      await page.waitForTimeout(200);
      const offReply = await measure();
      await openModalAndFocus();
      const offBoth = await measure();
      await closeModal();

      if (previousOn) await toggleInDrawer(true);

      const replyOn = onReply.reply && onReply.reply.display !== 'none' && onReply.reply.visible;
      const modalOn = onBoth.reply && onBoth.reply.display !== 'none' && onBoth.reply.visible
        && onBoth.modal && onBoth.modal.display !== 'none' && onBoth.modal.visible;
      const replyOff = offReply.reply && offReply.reply.display === 'none' && !offReply.reply.visible;
      const modalOff = offBoth.reply && offBoth.reply.display === 'none' && !offBoth.reply.visible
        && offBoth.modal && offBoth.modal.display === 'none' && !offBoth.modal.visible;
      const ok = !!replyOn && !!modalOn && !!replyOff && !!modalOff;
      return { ok, detail: JSON.stringify({ previousOn, onReply, onBoth, offReply, offBoth }) };
    },
  },
  {
    id: 'UI-0145',
    route: '/mail/mail/index',
    widths: [1440],
    themes: ['light'],
    check: async (page) => {
      await page.waitForSelector('.messagePreviewEntry', { timeout: 15000 });
      await page.locator('.messagePreviewEntry').first().click();
      await page.waitForSelector('#mail-conversation-header', { timeout: 10000 });
      await page.waitForTimeout(1000);
      const r = await page.evaluate(() => {
        const visible = (el) => {
          const cs = getComputedStyle(el);
          const b = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 0 && b.height > 0;
        };
        const headings = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]')]
          .filter((el) => visible(el))
          .map((el) => {
            const tagLevel = /^H[1-6]$/.test(el.tagName) ? parseInt(el.tagName.slice(1), 10) : null;
            const aria = parseInt(el.getAttribute('aria-level') || '', 10);
            return {
              tag: el.tagName,
              level: !Number.isNaN(aria) ? aria : tagLevel,
              text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60),
              inPreview: !!el.closest('.messagePreviewEntry'),
              cls: String(el.className || '').slice(0, 80),
            };
          });
        const jumps = [];
        for (let i = 1; i < headings.length; i++) {
          if (Math.abs(headings[i].level - headings[i - 1].level) > 1) {
            jumps.push({ from: headings[i - 1], to: headings[i] });
          }
        }
        return {
          total: headings.length,
          previewHeadings: headings.filter((h) => h.inPreview).length,
          first: headings[0] || null,
          jumps,
          first10: headings.slice(0, 10),
        };
      });
      const ok = r.total > 0
        && r.first && r.first.level === 1
        && r.previewHeadings === 0
        && r.jumps.length === 0;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0107',
    route: '/calendar/global/index',
    widths: [1440, 390],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/calendar/global/index');
      await openCalendarEventModal(page);
      const input = page.locator('#calendarentryform-start_time').first();
      await input.waitFor({ state: 'visible', timeout: 10000 });
      await input.click();
      const opened = await page.waitForSelector('.bootstrap-timepicker-widget.open', { state: 'visible', timeout: 5000 })
        .then(() => true)
        .catch(() => false);
      if (!opened) {
        return { ok: false, detail: JSON.stringify({ opened: false }) };
      }
      await page.waitForTimeout(150);
      const r = await page.evaluate(() => {
        const inputEl = document.querySelector('#calendarentryform-start_time');
        const widget = [...document.querySelectorAll('.bootstrap-timepicker-widget.open')]
          .find((el) => el.getBoundingClientRect().width > 0);
        if (!inputEl || !widget) return { missing: true };
        const ir = inputEl.getBoundingClientRect();
        const wr = widget.getBoundingClientRect();
        const overlap = !(wr.right <= ir.left || wr.left >= ir.right || wr.bottom <= ir.top || wr.top >= ir.bottom);
        const within = wr.left >= -1 && wr.right <= window.innerWidth + 1;
        const overflowTargets = [];
        const targets = [
          ...widget.querySelectorAll('.meridian-column'),
          ...(widget.querySelector('.bootstrap-timepicker-meridian') ? [widget.querySelector('.bootstrap-timepicker-meridian')] : []),
        ];
        for (const el of targets) {
          if (el.getBoundingClientRect().width === 0) continue;
          if (el.scrollWidth > el.clientWidth + 1) {
            overflowTargets.push({ cls: String(el.className), sw: el.scrollWidth, cw: el.clientWidth });
          }
        }
        return {
          overlap,
          within,
          left: wr.left,
          right: wr.right,
          width: wr.width,
          innerWidth: window.innerWidth,
          overflowTargets,
        };
      });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      if (await page.locator('#globalModal.show').count()) {
        await page.keyboard.press('Escape');
        await page.waitForTimeout(300);
      }
      if (await page.locator('#globalModal.show').count()) {
        const close = page.locator('#globalModal.show .btn-close, #globalModal.show [data-bs-dismiss="modal"]').first();
        if (await close.count()) await close.click().catch(() => {});
      }
      const ok = !r.missing && r.overlap === false && r.within === true && r.overflowTargets.length === 0;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0108',
    route: '/s/gracebaptist/calendar',
    widths: [390, 320],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/s/gracebaptist/calendar');
      await page.waitForSelector('#calendar .fc-toolbar', { timeout: 15000 });
      await page.waitForTimeout(1500);
      const r = await page.evaluate(() => {
        const buttons = [...document.querySelectorAll(
          '#calendar .fc-dayGridMonth-button, #calendar .fc-timeGridWeek-button, #calendar .fc-timeGridDay-button, #calendar .fc-listWeek-button'
        )];
        const grid = document.querySelector('#calendar .fc-view-container, #calendar .fc-view-harness, #calendar .fc-scrollgrid, #calendar table');
        const gridRect = grid ? grid.getBoundingClientRect() : null;
        const items = buttons.map((b) => {
          const rect = b.getBoundingClientRect();
          const cs = getComputedStyle(b);
          return {
            text: (b.textContent || '').trim(),
            visible: cs.display !== 'none' && cs.visibility !== 'hidden' && rect.width > 0 && rect.height > 0,
            left: rect.left,
            right: rect.right,
            bottom: rect.bottom,
            width: rect.width,
            height: rect.height,
          };
        });
        return {
          items,
          gridTop: gridRect ? gridRect.top : null,
          innerWidth: window.innerWidth,
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      const allVisibleAbove = r.gridTop !== null
        && r.items.length >= 4
        && r.items.every((i) => i.visible && i.text && i.bottom <= r.gridTop + 1);
      const sized = r.items.every((i) => i.width >= 36 && i.height >= 36);
      const inside = r.items.every((i) => i.left >= -1 && i.right <= r.innerWidth + 1);
      const ok = allVisibleAbove && sized && inside && !r.overflow;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0109',
    route: '/calendar/global/index',
    widths: [1440, 390],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/calendar/global/index');
      await openCalendarEventModal(page);
      const r = await page.evaluate(() => {
        const modal = document.querySelector('#globalModal.show');
        if (!modal) return { missing: true };
        const visible = (el) => {
          if (!el) return false;
          const cs = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
        };
        const accessibleName = (el) => {
          const aria = (el.getAttribute('aria-label') || '').trim();
          if (aria) return aria;
          const labelledby = el.getAttribute('aria-labelledby');
          if (labelledby) {
            const text = labelledby.split(/\s+/).map((id) => {
              const ref = document.getElementById(id);
              return ref ? (ref.textContent || '').trim() : '';
            }).filter(Boolean).join(' ').trim();
            if (text) return text;
          }
          if (el.labels && el.labels.length) {
            for (const label of el.labels) {
              if (visible(label) && (label.textContent || '').trim()) return label.textContent.trim();
            }
          }
          const wrapping = el.closest('label');
          if (wrapping && (wrapping.textContent || '').trim()) return wrapping.textContent.trim();
          return '';
        };
        const title = modal.querySelector('#calendarentry-title');
        const titleLabel = modal.querySelector('label[for="calendarentry-title"]');
        const color = modal.querySelector('#calendarentry-color');
        const colorLabel = modal.querySelector('label[for="calendarentry-color"]');
        const controls = [...modal.querySelectorAll('input, select, textarea')].filter((el) => {
          if (el.type === 'hidden') return false;
          if (!visible(el)) return false;
          if (el.closest('.d-none, [hidden]')) return false;
          return true;
        });
        const missing = controls.filter((el) => !accessibleName(el)).map((el) => ({
          id: el.id,
          name: el.name,
          type: el.type,
          cls: String(el.className).slice(0, 60),
        }));
        const textInputs = controls.filter((el) => el.tagName === 'INPUT'
          && ['text', 'search', 'email', 'number', 'date'].includes(el.type));
        const placeholderOnly = textInputs.filter((el) => !accessibleName(el)).map((el) => ({ id: el.id, name: el.name }));
        return {
          labelsVisible: { title: visible(titleLabel), color: visible(colorLabel) },
          associated: {
            title: !!(title && titleLabel && titleLabel.htmlFor === title.id),
            color: !!(color && colorLabel && colorLabel.htmlFor === color.id),
          },
          colorAria: color ? color.getAttribute('aria-label') : null,
          missing,
          placeholderOnly,
          controlCount: controls.length,
        };
      });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      if (await page.locator('#globalModal.show').count()) {
        const close = page.locator('#globalModal.show .btn-close, #globalModal.show [data-bs-dismiss="modal"]').first();
        if (await close.count()) await close.click().catch(() => {});
      }
      const ok = Array.isArray(r.missing)
        && r.labelsVisible.title === true
        && r.labelsVisible.color === true
        && r.associated.title === true
        && r.associated.color === true
        && !!r.colorAria
        && r.missing.length === 0
        && r.placeholderOnly.length === 0;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0110',
    route: '/calendar/global/index',
    widths: [1440, 390],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/calendar/global/index');
      await page.waitForSelector('#calendar .fc-toolbar', { timeout: 15000 });
      await page.waitForTimeout(1200);
      const toggle = page.locator('.mt2026-calendar-filters__toggle:visible').first();
      if (await toggle.count()) {
        if ((await toggle.getAttribute('aria-expanded')) !== 'true') {
          await toggle.click();
          await page.waitForTimeout(250);
        }
      }
      const reset = page.locator('.calendar-filter-reset:visible').first();
      if (await reset.count()) {
        await reset.click();
        await page.waitForTimeout(700);
      }
      const viewSelection = page.locator('.calendar-filter-view-mode .select2-selection--single:visible').first();
      if (await viewSelection.count()) {
        await viewSelection.click();
        await page.waitForTimeout(250);
        const networkOption = page.locator('.select2-container--open .select2-results__option', { hasText: 'Entire Network' }).first();
        if (await networkOption.count()) {
          await networkOption.click();
          await page.waitForTimeout(900);
        } else {
          await page.keyboard.press('Escape');
        }
      }
      const r = await page.evaluate(() => {
        const visible = (el) => {
          if (!el) return false;
          const cs = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
        };
        const toggleEl = document.querySelector('.mt2026-calendar-filters__toggle');
        const countEl = document.querySelector('.mt2026-calendar-filters__count');
        const resetEl = document.querySelector('.calendar-filter-reset');
        const resetRect = resetEl ? resetEl.getBoundingClientRect() : null;
        const resetVisible = !!(resetEl && visible(resetEl)
          && !resetEl.disabled
          && !resetEl.closest('.d-none, [hidden]')
          && resetRect.width > 0 && resetRect.height > 0);
        const resetStyle = resetEl ? getComputedStyle(resetEl) : null;
        const toggleText = toggleEl ? (toggleEl.textContent || '').replace(/\s+/g, ' ').trim() : '';
        const countVisible = visible(countEl) && /[1-9]/.test((countEl.textContent || '').trim());
        const badgeVisible = countVisible && /Filters?\s*[1-9]/.test(toggleText);
        return {
          viewMode: (document.querySelector('.calendar-select-view-mode') || {}).value || '',
          toggleText,
          countText: countEl ? (countEl.textContent || '').trim() : '',
          toggleDisplay: toggleEl ? getComputedStyle(toggleEl).display : null,
          badgeVisible,
          resetVisible,
          resetDisabled: resetEl ? resetEl.disabled : null,
          resetClass: resetEl ? resetEl.className : null,
          resetBg: resetStyle ? resetStyle.backgroundColor : null,
        };
      });
      const ok = r.viewMode === 'network'
        && !r.badgeVisible
        && !(r.resetVisible && (/btn-danger/.test(r.resetClass || '') || r.resetBg === 'rgb(148, 22, 22)'));
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0111',
    route: '/calendar/global/index',
    widths: [390, 1440],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/calendar/global/index');
      await page.waitForSelector('#calendar .fc-toolbar', { timeout: 15000 });
      await page.waitForTimeout(1200);
      const toggle = page.locator('.mt2026-calendar-filters__toggle:visible').first();
      if (await toggle.count()) {
        if ((await toggle.getAttribute('aria-expanded')) !== 'true') {
          await toggle.click();
          await page.waitForTimeout(250);
        }
      }
      const filterLabels = await page.evaluate(() => {
        const visible = (el) => {
          const cs = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
        };
        const viewSelection = document.querySelector('.calendar-filter-view-mode .select2-selection[role="combobox"]');
        return {
          viewLabel: viewSelection ? viewSelection.getAttribute('aria-label') : null,
          items: [...document.querySelectorAll('.calendar-filter-bar .select2-selection[role="combobox"], .calendar-filter-bar .select2-search__field')]
            .filter(visible)
            .map((el) => ({ cls: String(el.className), label: el.getAttribute('aria-label') || '' })),
        };
      });
      const typesSelection = page.locator('.calendar-filter-types .select2-selection').first();
      let dropdown = { text: '', optionCount: 0 };
      if (await typesSelection.count()) {
        await typesSelection.click();
        await page.waitForFunction(() => {
          const opens = [...document.querySelectorAll('.select2-container--open')];
          return opens.some((open) => [...open.querySelectorAll('.select2-results__option')]
            .some((o) => o.getAttribute('role') === 'option'
              && !o.classList.contains('select2-results__message')
              && !o.classList.contains('loading-results')
              && (o.textContent || '').trim()));
        }, null, { timeout: 8000 }).catch(() => {});
        await page.waitForTimeout(250);
        dropdown = await page.evaluate(() => {
          const opens = [...document.querySelectorAll('.select2-container--open')];
          const dropdownEl = opens.map((el) => el.querySelector('.select2-dropdown')).find(Boolean);
          const results = dropdownEl ? dropdownEl.querySelector('.select2-results') : null;
          const options = dropdownEl ? [...dropdownEl.querySelectorAll('.select2-results__option')]
            .filter((o) => o.getAttribute('role') === 'option'
              && !o.classList.contains('select2-results__message')
              && !o.classList.contains('loading-results')) : [];
          return {
            text: results ? (results.innerText || results.textContent || '').trim() : '',
            optionCount: options.length,
          };
        });
        await page.keyboard.press('Escape');
        await page.waitForTimeout(250);
      }
      await page.locator('.fc-create-button').first().click();
      await page.waitForSelector('#globalModal.show', { timeout: 10000 });
      await page.waitForTimeout(400);
      const targetLabels = await page.evaluate(() => [...document.querySelectorAll('#globalModal.show .select2-selection[role="combobox"]')]
        .map((el) => el.getAttribute('aria-label') || ''));
      const selectedValue = await page.evaluate(() => {
        const select = document.querySelector('#globalModal select');
        if (!select) return '';
        const option = Array.from(select.options).find((o) => o.value);
        if (!option) return '';
        select.value = option.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        return option.value;
      });
      if (!selectedValue) {
        return { ok: false, detail: JSON.stringify({ error: 'No calendar option in modal', filterLabels, dropdown }) };
      }
      await page.waitForTimeout(250);
      await page.click('#globalModal button[type=submit]');
      await page.waitForFunction(() => document.querySelector('#globalModal.show #calendarentryform-start_time') !== null, null, { timeout: 15000 });
      await page.waitForTimeout(900);
      const modalLabels = await page.evaluate(() => {
        const visible = (el) => {
          const cs = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
        };
        return [...document.querySelectorAll('#globalModal.show .select2-selection[role="combobox"], #globalModal.show .select2-search__field')]
          .filter(visible)
          .map((el) => el.getAttribute('aria-label') || '');
      });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      if (await page.locator('#globalModal.show').count()) {
        const close = page.locator('#globalModal.show .btn-close, #globalModal.show [data-bs-dismiss="modal"]').first();
        if (await close.count()) await close.click().catch(() => {});
      }
      const forbidden = /View Mode|^Show$|Select items|Content Container Id/;
      const labels = [...filterLabels.items.map((i) => i.label), ...targetLabels, ...modalLabels];
      const bad = labels.filter((label) => forbidden.test(label));
      const noWarning = !/Please enter at least 2 character/i.test(dropdown.text);
      const ok = filterLabels.viewLabel === 'Calendar view'
        && bad.length === 0
        && noWarning
        && dropdown.optionCount > 0;
      return {
        ok,
        detail: JSON.stringify({ viewLabel: filterLabels.viewLabel, bad, dropdown, targetLabels, modalLabels }),
      };
    },
  },
  {
    id: 'UI-0112',
    route: '/s/gracebaptist/calendar',
    widths: [1440, 390],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/s/gracebaptist/calendar');
      await page.waitForSelector('#calendar .fc-toolbar', { timeout: 15000 });
      await page.waitForTimeout(1300);
      const title = () => page.evaluate(() => (document.querySelector('#calendar .fc-toolbar')?.innerText || '').replace(/\s+/g, ' ').trim());
      let reachedFebruary = /February\s+2026/i.test(await title());
      for (let i = 0; !reachedFebruary && i < 24; i++) {
        const prev = page.locator('#calendar .fc-prev-button:visible').first();
        if (!(await prev.count())) break;
        const responseWait = page.waitForResponse((res) => /load-ajax/.test(res.url()), { timeout: 3000 }).catch(() => null);
        await prev.click();
        await responseWait;
        await page.waitForTimeout(300);
        reachedFebruary = /February\s+2026/i.test(await title());
      }
      if (!reachedFebruary) {
        return { ok: true, detail: JSON.stringify({ skipped: 'February 2026 not reached', title: await title() }) };
      }
      await page.waitForSelector('#calendar .fc-event', { state: 'visible', timeout: 10000 }).catch(() => {});
      const event = page.locator('#calendar .fc-event:visible').first();
      if (!(await event.count())) {
        return { ok: false, detail: JSON.stringify({ error: 'No event in February 2026' }) };
      }
      await event.click();
      const opened = await page.waitForSelector('#globalModal.show[role="dialog"], .modal.show[role="dialog"]', { timeout: 5000 })
        .then(() => true)
        .catch(() => false);
      if (!opened) {
        return { ok: false, detail: JSON.stringify({ error: 'Event detail modal did not open' }) };
      }
      await page.waitForTimeout(900);
      const r = await page.evaluate(() => {
        const dialog = document.querySelector('#globalModal.show[role="dialog"]')
          || document.querySelector('.modal.show[role="dialog"]');
        if (!dialog) return { missing: true };
        const ariaLabel = (dialog.getAttribute('aria-label') || '').trim();
        const labelledby = dialog.getAttribute('aria-labelledby') || '';
        const labelledText = labelledby.split(/\s+/).map((id) => {
          const ref = document.getElementById(id);
          return ref ? (ref.textContent || '').trim() : '';
        }).filter(Boolean).join(' ').trim();
        return {
          ariaLabel,
          labelledby,
          labelledText,
          name: ariaLabel || labelledText,
          title: (dialog.querySelector('.wall-entry-header-info h4')?.textContent || '').trim(),
        };
      });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(350);
      const ok = !r.missing && /Event details/i.test(r.name || '') && r.name.length > 'Event details'.length;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0113',
    route: '/calendar/global/index',
    widths: [1440, 390],
    themes: ['dark'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/calendar/global/index');
      await page.waitForSelector('#calendar .fc-toolbar', { timeout: 15000 });
      await page.waitForTimeout(1200);
      const r = await page.evaluate(() => {
        const parse = (value) => {
          const s = String(value || '').trim();
          let m = s.match(/^rgba?\(([^)]+)\)$/);
          if (m) {
            const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
            if (p.length >= 3 && p.slice(0, 3).every((n) => !Number.isNaN(n))) {
              return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
            }
          }
          m = s.match(/^#([0-9a-f]{6})$/i);
          if (m) {
            return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16), 1];
          }
          m = s.match(/^#([0-9a-f]{3})$/i);
          if (m) {
            return [parseInt(m[1][0] + m[1][0], 16), parseInt(m[1][1] + m[1][1], 16), parseInt(m[1][2] + m[1][2], 16), 1];
          }
          return null;
        };
        const tokenRaw = getComputedStyle(document.documentElement).getPropertyValue('--color-border').trim();
        const probe = document.createElement('span');
        probe.style.color = tokenRaw || 'var(--color-border)';
        document.body.appendChild(probe);
        const tokenColor = getComputedStyle(probe).color;
        probe.remove();
        const cells = [...document.querySelectorAll('#calendar .fc-day, #calendar .fc-day-header')];
        const items = cells.slice(0, 28).map((el) => {
          const cs = getComputedStyle(el);
          return {
            cls: String(el.className),
            border: cs.borderTopColor,
            borderRight: cs.borderRightColor,
            borderBottom: cs.borderBottomColor,
            borderLeft: cs.borderLeftColor,
          };
        });
        return {
          theme: document.documentElement.getAttribute('data-bs-theme'),
          tokenRaw,
          tokenColor,
          tokenRgb: parse(tokenColor),
          items: items.map((i) => ({ ...i, rgb: parse(i.border) })),
        };
      });
      const isNearWhite = (rgb) => {
        if (!rgb) return true;
        const lum = cssLuminance(rgb);
        return lum > 0.5;
      };
      const allDark = r.items.length > 0 && r.items.every((i) => i.border !== 'rgb(238, 238, 238)'
        && !isNearWhite(i.rgb)
        && i.borderRight === i.border && i.borderBottom === i.border && i.borderLeft === i.border);
      const matchesToken = r.items.length > 0 && r.items.every((i) => {
        if (i.border === r.tokenColor) return true;
        if (!i.rgb || !r.tokenRgb) return false;
        return Math.abs(i.rgb[0] - r.tokenRgb[0]) <= 1
          && Math.abs(i.rgb[1] - r.tokenRgb[1]) <= 1
          && Math.abs(i.rgb[2] - r.tokenRgb[2]) <= 1;
      });
      const ok = r.theme === 'dark' && allDark && matchesToken;
      return { ok, detail: JSON.stringify({ theme: r.theme, tokenRaw: r.tokenRaw, tokenColor: r.tokenColor, first: r.items[0], count: r.items.length }) };
    },
  },
  {
    id: 'UI-0114',
    route: '/calendar/global/index',
    widths: [1440, 390],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/calendar/global/index');
      await page.waitForSelector('#calendar .fc-toolbar', { timeout: 15000 });
      await page.waitForTimeout(1300);
      const title = () => page.evaluate(() => (document.querySelector('#calendar .fc-toolbar')?.innerText || '').replace(/\s+/g, ' ').trim());
      let reachedFebruary = /February\s+2026/i.test(await title());
      for (let i = 0; !reachedFebruary && i < 24; i++) {
        const prev = page.locator('#calendar .fc-prev-button:visible').first();
        if (!(await prev.count())) break;
        const responseWait = page.waitForResponse((res) => /load-ajax/.test(res.url()), { timeout: 3000 }).catch(() => null);
        await prev.click();
        await responseWait;
        await page.waitForTimeout(300);
        reachedFebruary = /February\s+2026/i.test(await title());
      }
      if (!reachedFebruary) {
        return { ok: true, detail: JSON.stringify({ skipped: 'February 2026 not reached', title: await title() }) };
      }
      await page.waitForSelector('#calendar .fc-event', { state: 'visible', timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(500);
      const r = await page.evaluate(() => {
        const visible = (el) => {
          if (!el) return false;
          const cs = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
        };
        const legend = [...document.querySelectorAll('.calendar-type-legend .calendar-type-item')].map((row) => {
          const swatch = row.querySelector('.calendar-type-color');
          return {
            label: (row.textContent || '').replace(/\s+/g, ' ').trim(),
            color: swatch ? getComputedStyle(swatch).backgroundColor : null,
            inline: swatch ? swatch.getAttribute('style') : null,
          };
        });
        const events = [...document.querySelectorAll('#calendar .fc-event')].filter(visible).map((el) => ({
          text: (el.textContent || '').trim().slice(0, 80),
          color: getComputedStyle(el).backgroundColor,
          inline: el.getAttribute('style'),
        }));
        return { legend, events };
      });
      const eventColors = [...new Set(r.events.map((e) => e.color))];
      const legendColors = [...new Set(r.legend.map((l) => l.color))];
      const eventMatched = eventColors.length > 0 && eventColors.every((color) => legendColors.includes(color));
      const staleBd = r.legend.some((l) => l.color === 'rgb(189, 85, 0)') && eventColors.includes('rgb(163, 73, 0)');
      const byColor = {};
      for (const item of r.legend) {
        if (!byColor[item.color]) byColor[item.color] = [];
        byColor[item.color].push(item.label);
      }
      const badDuplicates = Object.entries(byColor)
        .filter(([, labels]) => new Set(labels).size > 1)
        .map(([color, labels]) => ({ color, labels }))
        .filter((entry) => !eventColors.includes(entry.color));
      const ok = eventColors.length > 0 && eventMatched && !staleBd && badDuplicates.length === 0;
      return { ok, detail: JSON.stringify({ eventColors, legend: r.legend.map((l) => ({ label: l.label, color: l.color })), staleBd, badDuplicates }) };
    },
  },
  {
    id: 'UI-0117',
    route: '/u/rook-qa/about',
    widths: [390, 320],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/u/rook-qa/about');
      await page.waitForSelector('.profile-user-photo-container.mt2026-has-initials .mt2026-profile-initials', { timeout: 10000 });
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => {
        const avatar = document.querySelector('.profile-user-photo-container.mt2026-has-initials');
        const initials = avatar ? avatar.querySelector('.mt2026-profile-initials') : null;
        if (!avatar || !initials) return { missing: true };
        const ar = avatar.getBoundingClientRect();
        const ir = initials.getBoundingClientRect();
        const cs = getComputedStyle(initials);
        return {
          text: (initials.textContent || '').trim(),
          avatar: { left: ar.left, right: ar.right, top: ar.top, bottom: ar.bottom, width: ar.width, height: ar.height },
          initials: { left: ir.left, right: ir.right, top: ir.top, bottom: ir.bottom, width: ir.width, height: ir.height },
          fontSize: parseFloat(cs.fontSize),
          whiteSpace: cs.whiteSpace,
          scrollWidth: initials.scrollWidth,
          clientWidth: initials.clientWidth,
        };
      });
      const scale = [12, 14, 16, 18, 20, 24, 30, 36, 48];
      const ok = !r.missing
        && r.initials.height <= r.fontSize * 1.3 + 0.5
        && r.scrollWidth <= r.clientWidth + 1
        && r.whiteSpace === 'nowrap'
        && r.initials.left >= r.avatar.left - 1
        && r.initials.right <= r.avatar.right + 1
        && scale.includes(Math.round(r.fontSize));
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0118',
    route: '/user/account/edit-modules',
    widths: [390, 320],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/user/account/edit-modules');
      await page.waitForSelector('.modules-group .module-row', { timeout: 10000 });
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('.modules-group .module-row')];
        const calendar = rows.find((row) => /calendar/i.test(row.textContent || ''));
        if (!calendar) return { missing: true };
        const buttons = [...calendar.querySelectorAll('button, a.btn')];
        const status = buttons.find((el) => /^(enabled|disabled)$/i.test((el.textContent || '').trim()));
        if (!status) return { missingStatus: true, texts: buttons.map((el) => (el.textContent || '').trim()) };
        const cs = getComputedStyle(status);
        const rect = status.getBoundingClientRect();
        return {
          text: (status.textContent || '').trim(),
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height,
          innerWidth: window.innerWidth,
          innerHeight: window.innerHeight,
          scrollWidth: status.scrollWidth,
          clientWidth: status.clientWidth,
          display: cs.display,
          visibility: cs.visibility,
          opacity: cs.opacity,
        };
      });
      const ok = !r.missing && !r.missingStatus
        && r.left >= 0
        && r.right <= r.innerWidth
        && r.width > 0
        && r.height >= 44
        && r.scrollWidth <= r.clientWidth + 1
        && r.display !== 'none'
        && r.visibility !== 'hidden'
        && r.opacity !== '0';
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0119',
    route: '/u/brady.clark/about',
    widths: [1440, 390],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/u/brady.clark/about');
      await page.waitForSelector('#user-header-controls-menu', { timeout: 10000 });
      await page.waitForTimeout(300);
      const message = await page.evaluate(() => {
        const controls = document.querySelector('.panel-profile .controls.controls-header');
        if (!controls) return { missing: true };
        const btn = controls.querySelector('.mt2026-profile-message-btn');
        if (!btn) return { missingBtn: true, html: controls.innerHTML.slice(0, 400) };
        const cs = getComputedStyle(btn);
        const rect = btn.getBoundingClientRect();
        return {
          tag: btn.tagName,
          text: (btn.textContent || '').replace(/\s+/g, ' ').trim(),
          ariaLabel: btn.getAttribute('aria-label') || '',
          href: btn.getAttribute('href') || '',
          visible: rect.width > 0 && rect.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden',
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
          innerWidth: window.innerWidth,
          innerHeight: window.innerHeight,
        };
      });
      let gear = { opened: false, items: [] };
      if (!message.missing && !message.missingBtn) {
        await page.locator('#user-header-controls-menu .dropdown-toggle').first().click();
        await page.waitForTimeout(350);
        gear = await page.evaluate(() => {
          const menu = document.querySelector('#user-header-controls-menu');
          const dropdown = menu ? menu.querySelector('.dropdown-menu') : null;
          const cs = dropdown ? getComputedStyle(dropdown) : null;
          const rect = dropdown ? dropdown.getBoundingClientRect() : null;
          return {
            opened: !!dropdown && cs.display !== 'none' && cs.visibility !== 'hidden'
              && rect.width > 0 && rect.height > 0 && dropdown.classList.contains('show'),
            items: dropdown ? [...dropdown.querySelectorAll('.dropdown-item')].map((a) => (a.textContent || '').replace(/\s+/g, ' ').trim()) : [],
          };
        });
        await page.keyboard.press('Escape');
      }
      await helpers.gotoRoute(page, '/u/rook-qa/about');
      await page.waitForTimeout(300);
      const own = await page.evaluate(() => {
        const btn = document.querySelector('.panel-profile .mt2026-profile-message-btn');
        if (!btn) return { absent: true };
        const rect = btn.getBoundingClientRect();
        const cs = getComputedStyle(btn);
        return { absent: rect.width === 0 || rect.height === 0 || cs.display === 'none' || cs.visibility === 'hidden' };
      });
      const hasName = message.text === 'Message' || message.ariaLabel === 'Message';
      const ok = !message.missing
        && !message.missingBtn
        && message.tag === 'A'
        && hasName
        && /\/mail\/mail\/create/.test(message.href || '')
        && message.visible
        && message.left >= 0
        && message.right <= message.innerWidth + 1
        && message.top >= 0
        && message.bottom <= message.innerHeight + 1
        && gear.opened
        && gear.items.length > 0
        && !gear.items.some((text) => /^send message$/i.test(text))
        && own.absent;
      return { ok, detail: JSON.stringify({ message, gear, own }) };
    },
  },
  {
    id: 'UI-0120',
    route: '/user/account/edit',
    widths: [390, 320],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/user/account/edit');
      await page.waitForSelector('.tab-menu a[href^="/user/account/"]', { timeout: 10000 });
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => {
        const links = [...document.querySelectorAll('.tab-menu a[href^="/user/account/"]')];
        const strip = links.length ? links[0].closest('.tab-menu') : null;
        if (!strip) return { missing: true };
        const sr = strip.getBoundingClientRect();
        const tabs = links.map((a) => {
          const rect = a.getBoundingClientRect();
          const cs = getComputedStyle(a);
          return {
            text: (a.textContent || '').replace(/\s+/g, ' ').trim(),
            href: a.getAttribute('href') || '',
            left: rect.left,
            right: rect.right,
            top: rect.top,
            bottom: rect.bottom,
            width: rect.width,
            height: rect.height,
            display: cs.display,
            visibility: cs.visibility,
          };
        });
        return {
          innerWidth: window.innerWidth,
          strip: { left: sr.left, right: sr.right, top: sr.top, bottom: sr.bottom, width: sr.width, height: sr.height },
          stripClientWidth: strip.clientWidth,
          stripScrollWidth: strip.scrollWidth,
          stripOverflowX: getComputedStyle(strip).overflowX,
          tabs,
        };
      });
      const expected = ['Edit account', 'Change Username', 'Change Email', 'Change Password', 'Delete Account'];
      const labels = (r.tabs || []).map((t) => t.text);
      const allInside = (r.tabs || []).length > 0 && r.tabs.every((t) => t.width > 0
        && t.height >= 44
        && t.display !== 'none'
        && t.visibility !== 'hidden'
        && t.left >= 0
        && t.right <= r.innerWidth + 1
        && t.left >= r.strip.left - 1
        && t.right <= r.strip.right + 1
        && t.top >= r.strip.top - 1
        && t.bottom <= r.strip.bottom + 1);
      const ok = !r.missing
        && expected.every((label) => labels.includes(label))
        && allInside
        && r.stripScrollWidth <= r.stripClientWidth + 1
        && r.stripOverflowX !== 'hidden';
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0121',
    route: '/user/account/edit',
    widths: [390, 1440],
    themes: ['light'],
    check: async (page, helpers) => {
      const routes = ['/user/account/edit', '/activity/user', '/notification/user'];
      const results = [];
      for (const route of routes) {
        await helpers.gotoRoute(page, route);
        await page.waitForTimeout(500);
        const top = await page.evaluate(() => {
          const isVisible = (el) => {
            if (!el) return false;
            const cs = getComputedStyle(el);
            const rect = el.getBoundingClientRect();
            return cs.display !== 'none' && cs.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
          };
          const nav = document.querySelector('.mobile-bottom-nav');
          const navVisible = isVisible(nav);
          const navRect = navVisible ? nav.getBoundingClientRect() : null;
          const bars = [...document.querySelectorAll('.mt2026-sticky-save')].filter(isVisible);
          const bar = bars[0] || null;
          const button = bar ? bar.querySelector('button') : null;
          const br = button ? button.getBoundingClientRect() : null;
          const orig = document.querySelector('#layout-content form button[type="submit"], #layout-content form input[type="submit"]');
          const origRect = orig ? orig.getBoundingClientRect() : null;
          return {
            scrollY: window.scrollY,
            pageHeight: document.documentElement.scrollHeight,
            innerHeight: window.innerHeight,
            innerWidth: window.innerWidth,
            barCount: bars.length,
            barHidden: bar ? bar.hidden : null,
            buttonText: button ? (button.textContent || '').replace(/\s+/g, ' ').trim() : '',
            buttonRect: br ? { left: br.left, right: br.right, top: br.top, bottom: br.bottom, width: br.width, height: br.height } : null,
            navVisible,
            navTop: navRect ? navRect.top : null,
            formExists: !!document.querySelector('#layout-content form'),
            originalSubmitExists: !!orig,
            originalBelowFold: origRect ? origRect.top > window.innerHeight : false,
          };
        });
        const b = top.buttonRect;
        const barOk = top.barCount > 0
          && top.barHidden === false
          && top.buttonText === 'Save'
          && top.formExists
          && top.originalSubmitExists
          && top.pageHeight > top.innerHeight
          && top.scrollY === 0
          && !!b
          && b.left >= 0
          && b.right <= top.innerWidth + 1
          && b.top >= 0
          && b.bottom <= top.innerHeight + 1
          && (!top.navVisible || b.bottom <= top.navTop + 1)
          && b.width >= 44
          && b.height >= 44;
        let hiddenAtBottom = null;
        if (barOk) {
          await page.evaluate(() => {
            document.documentElement.style.scrollBehavior = 'auto';
            const orig = document.querySelector('#layout-content form button[type="submit"], #layout-content form input[type="submit"]');
            if (orig) orig.scrollIntoView({ block: 'center' });
          });
          await page.waitForTimeout(350);
          hiddenAtBottom = await page.evaluate(() => {
            const orig = document.querySelector('#layout-content form button[type="submit"], #layout-content form input[type="submit"]');
            const rect = orig ? orig.getBoundingClientRect() : null;
            const stickyVisible = [...document.querySelectorAll('.mt2026-sticky-save')].some((bar) => {
              if (bar.hidden) return false;
              const cs = getComputedStyle(bar);
              const r = bar.getBoundingClientRect();
              return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0;
            });
            return {
              originalVisible: !!rect && rect.top < window.innerHeight && rect.bottom > 0,
              stickyVisible,
            };
          });
        }
        results.push({ route, top, barOk, hiddenAtBottom, hiddenOk: hiddenAtBottom ? (!hiddenAtBottom.stickyVisible && hiddenAtBottom.originalVisible) : true });
      }
      const ok = results.every((r) => r.barOk && r.hiddenOk);
      return { ok, detail: JSON.stringify(results) };
    },
  },
  {
    id: 'UI-0122',
    route: '/activity/user',
    widths: [1440, 390],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/activity/user');
      await page.waitForSelector('select[name="MailSummaryForm[interval]"]', { state: 'attached', timeout: 10000 });
      await page.waitForTimeout(400);
      const r = await page.evaluate(() => {
        const select = document.querySelector('select[name="MailSummaryForm[interval]"]');
        if (!select) return { missing: true };
        const checks = [...document.querySelectorAll('input[type="checkbox"][name="MailSummaryForm[activities][]"]')];
        const radios = [...document.querySelectorAll('input[type="radio"][name="MailSummaryForm[limitSpacesMode]"]')];
        if (!checks.length || !radios.length) {
          return { missingControls: true, checks: checks.length, radios: radios.length };
        }
        const snapshot = checks.map((c) => c.checked);

        if (select.value !== '0') {
          select.value = '0';
          select.dispatchEvent(new Event('change', { bubbles: true }));
        }
        const checkWrappers = checks.map((c) => c.closest('.form-check')).filter(Boolean);
        const atZero = {
          value: select.value,
          checksDisabled: checks.every((c) => c.disabled && c.matches(':disabled')),
          radiosDisabled: radios.every((c) => c.disabled && c.matches(':disabled')),
          dimmed: checkWrappers.length === checks.length && checkWrappers.every((w) => w.classList.contains('mt2026-disabled') && getComputedStyle(w).opacity !== '1'),
          ariaDisabled: checks.concat(radios).every((c) => c.getAttribute('aria-disabled') === 'true'),
        };

        const nonZero = [...select.options].find((o) => o.value !== '0');
        if (!nonZero) return { missingOption: true };
        select.value = nonZero.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        const enabled = {
          value: select.value,
          checksEnabled: checks.every((c) => !c.disabled && !c.matches(':disabled')),
          radiosEnabled: radios.every((c) => !c.disabled && !c.matches(':disabled')),
          radioChecked: radios.some((c) => c.checked),
          checksPreserved: checks.every((c, i) => c.checked === snapshot[i]),
          ariaCleared: checks.concat(radios).every((c) => !c.hasAttribute('aria-disabled')),
          undimmed: checkWrappers.every((w) => !w.classList.contains('mt2026-disabled')),
        };

        select.value = '0';
        select.dispatchEvent(new Event('change', { bubbles: true }));
        const restored = {
          value: select.value,
          checksDisabled: checks.every((c) => c.disabled),
          radiosDisabled: radios.every((c) => c.disabled),
          checksPreserved: checks.every((c, i) => c.checked === snapshot[i]),
        };
        return { count: { checks: checks.length, radios: radios.length }, atZero, enabled, restored };
      });
      const ok = !r.missing
        && !r.missingControls
        && !r.missingOption
        && r.atZero.value === '0'
        && r.atZero.checksDisabled
        && r.atZero.radiosDisabled
        && r.atZero.dimmed
        && r.atZero.ariaDisabled
        && r.enabled.checksEnabled
        && r.enabled.radiosEnabled
        && r.enabled.radioChecked
        && r.enabled.checksPreserved
        && r.enabled.ariaCleared
        && r.enabled.undimmed
        && r.restored.value === '0'
        && r.restored.checksDisabled
        && r.restored.radiosDisabled
        && r.restored.checksPreserved;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0123',
    route: '/u/rook-qa/about',
    widths: [390, 320],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/u/rook-qa/about');
      await page.waitForSelector('#user-profile-about .profile-item', { timeout: 10000 });
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => {
        const isVisible = (el) => {
          if (!el) return false;
          const rect = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return rect.width > 0 && rect.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden';
        };
        const panel = document.querySelector('#user-profile-about');
        const body = panel ? panel.querySelector('.panel-body') : null;
        if (!panel || !body) return { missing: true };
        const bodyRect = body.getBoundingClientRect();
        const bodyStyle = getComputedStyle(body);
        const panelContentLeft = bodyRect.left + parseFloat(bodyStyle.paddingLeft || '0');
        const items = [...panel.querySelectorAll('.profile-item')].filter(isVisible).map((item) => {
          const ir = item.getBoundingClientRect();
          const title = item.querySelector('.field-title');
          const value = item.querySelector('.field-value');
          const tr = title ? title.getBoundingClientRect() : null;
          const vr = value ? value.getBoundingClientRect() : null;
          const width = Math.max(tr ? tr.width : 0, vr ? vr.width : 0);
          return {
            item: { left: ir.left, right: ir.right, width: ir.width, paddingLeft: getComputedStyle(item).paddingLeft },
            panelContentLeft,
            title: tr ? { left: tr.left, width: tr.width, paddingLeft: getComputedStyle(title).paddingLeft } : null,
            value: vr ? { left: vr.left, width: vr.width, paddingLeft: getComputedStyle(value).paddingLeft } : null,
            width,
          };
        });
        return {
          innerWidth: window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          items,
        };
      });
      const minContent = r.innerWidth >= 390 ? 240 : 200;
      const itemsOk = (r.items || []).length > 0 && r.items.every((it) => {
        const titleOk = !it.title || it.title.left <= it.item.left + 12;
        const valueOk = !it.value || it.value.left <= it.item.left + 12;
        return it.item.left <= it.panelContentLeft + 16
          && titleOk
          && valueOk
          && it.width >= minContent;
      });
      const ok = !r.missing
        && itemsOk
        && r.scrollWidth <= r.innerWidth + 1;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0124',
    route: '/user/account/edit',
    widths: [1440, 390],
    themes: ['light'],
    check: async (page, helpers) => {
      const expected = {
        '/user/account/edit': 'Edit account',
        '/user/account/change-username': 'Change Username',
        '/user/account/change-email': 'Change Email',
        '/user/account/change-password': 'Change Password',
        '/user/account/delete': 'Delete Account',
        '/user/account/edit-settings': 'Basic Settings',
        '/user/account/edit-modules': 'Modules',
        '/activity/user': 'E-Mail Summaries',
        '/notification/user': 'Notifications',
      };
      const routes = Object.keys(expected);
      const pages = [];
      for (const route of routes) {
        await helpers.gotoRoute(page, route);
        await page.waitForTimeout(450);
        const snapshot = await page.evaluate((expectedLabel) => {
          const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
          const path = window.location.pathname.replace(/\/+$/, '') || '/';
          const title = document.title;
          const titleLabel = clean(title.replace(/^\s*\(\d+\)\s*/, '').split(' - ')[0]);
          const h1 = document.querySelector('#layout-content h1, h1');
          const heads = [...document.querySelectorAll('#layout-content .panel-heading')]
            .filter((h) => !h.closest('.left-navigation, .layout-nav-container'));
          const headingText = heads.length ? clean(heads[0].textContent) : '';
          const activeTab = document.querySelector('#layout-content .tab-menu a.nav-link.active');
          const tabLinks = [...document.querySelectorAll('#layout-content .tab-menu a.nav-link[href]')];
          const leftLinks = [...document.querySelectorAll('#layout-content .left-navigation a.list-group-item')];
          const activeLeft = leftLinks.filter((a) => a.classList.contains('active') || a.getAttribute('aria-current') === 'page');
          const top = document.querySelector('#topbar .dropdown.account a.dropdown-item[href="/user/account/edit"]');
          return {
            path,
            title,
            titleLabel,
            h1: h1 ? clean(h1.textContent) : null,
            headingText,
            headingStartsWith: headingText.indexOf(expectedLabel) === 0,
            activeTab: activeTab ? {
              text: clean(activeTab.textContent),
              href: activeTab.getAttribute('href') || '',
              ariaCurrent: activeTab.getAttribute('aria-current'),
            } : null,
            tabInfo: tabLinks.map((a) => ({
              text: clean(a.textContent),
              href: a.getAttribute('href') || '',
              active: a.classList.contains('active'),
              ariaCurrent: a.getAttribute('aria-current'),
            })),
            activeLeft: activeLeft.map((a) => ({
              text: clean(a.textContent),
              href: a.getAttribute('href') || '',
              ariaCurrent: a.getAttribute('aria-current'),
            })),
            leftProfile: (() => {
              const a = leftLinks.find((el) => (el.getAttribute('href') || '').replace(/\/+$/, '') === '/user/account/edit');
              return a ? { text: clean(a.textContent), active: a.classList.contains('active'), ariaCurrent: a.getAttribute('aria-current') } : null;
            })(),
            topEdit: top ? {
              text: clean(top.textContent),
              ariaCurrent: top.getAttribute('aria-current'),
            } : null,
          };
        }, expected[route]);
        const tabRoute = snapshot.tabInfo.length > 0;
        const pageOk = snapshot.titleLabel === expected[route]
          && snapshot.h1 === expected[route]
          && (snapshot.headingText === expected[route] || (route === '/user/account/edit-modules' && snapshot.headingStartsWith))
          && !/my account/i.test(snapshot.title)
          && snapshot.activeLeft.every((a) => (a.href || '').replace(/\/+$/, '') === snapshot.path)
          && snapshot.leftProfile && snapshot.leftProfile.text === 'Edit account'
          && snapshot.topEdit && snapshot.topEdit.text === 'Edit account'
          && (route === '/user/account/edit' ? snapshot.topEdit.ariaCurrent === 'page' : snapshot.topEdit.ariaCurrent !== 'page')
          && (!tabRoute || (snapshot.activeTab
            && (snapshot.activeTab.href || '').replace(/\/+$/, '') === snapshot.path
            && snapshot.activeTab.ariaCurrent === 'page'
            && snapshot.activeTab.text === expected[route]));
        const profileTab = snapshot.tabInfo.find((t) => (t.href || '').replace(/\/+$/, '') === '/user/account/edit');
        const profileTabOk = route === '/user/account/change-password'
          ? (!!snapshot.leftProfile
            && !snapshot.leftProfile.active
            && snapshot.leftProfile.ariaCurrent !== 'page'
            && !!profileTab && !profileTab.active && profileTab.ariaCurrent !== 'page')
          : true;
        pages.push({ route, snapshot, pageOk, profileTabOk });
      }
      const titleLabels = pages.map((p) => p.snapshot.titleLabel);
      const h1s = pages.map((p) => p.snapshot.h1);
      const headings = pages.map((p) => p.snapshot.headingText);
      const unique = (list) => new Set(list).size;
      const allUnique = unique(titleLabels) === routes.length
        && unique(h1s) === routes.length
        && unique(headings) === routes.length;

      await helpers.gotoRoute(page, '/dark-mode/user');
      await page.waitForTimeout(450);
      const dark = await page.evaluate(() => {
        const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
        const path = window.location.pathname.replace(/\/+$/, '') || '/';
        const h1 = document.querySelector('#layout-content h1, h1');
        const heads = [...document.querySelectorAll('#layout-content .panel-heading')]
          .filter((h) => !h.closest('.left-navigation, .layout-nav-container'));
        const headingText = heads.length ? clean(heads[0].textContent) : '';
        const activeTab = document.querySelector('#layout-content .tab-menu a.nav-link.active');
        const activeLeft = [...document.querySelectorAll('#layout-content .left-navigation a.list-group-item')]
          .filter((a) => a.classList.contains('active') || a.getAttribute('aria-current') === 'page')
          .map((a) => (a.getAttribute('href') || '').replace(/\/+$/, ''));
        const intro = [...document.querySelectorAll('#layout-content .panel-body')]
          .map((b) => clean(b.textContent))
          .find((text) => /choose between light and dark mode|define basic settings/i.test(text)) || '';
        const titleLabel = clean(document.title.replace(/^\s*\(\d+\)\s*/, '').split(' - ')[0]);
        return {
          path,
          title: document.title,
          titleLabel,
          h1: h1 ? clean(h1.textContent) : null,
          headingText,
          intro,
          activeTab: activeTab ? {
            text: clean(activeTab.textContent),
            href: (activeTab.getAttribute('href') || '').replace(/\/+$/, ''),
            ariaCurrent: activeTab.getAttribute('aria-current'),
          } : null,
          activeLeft,
        };
      });
      const darkOk = dark.titleLabel === 'Dark Mode'
        && !/account settings|my account/i.test(dark.title)
        && dark.h1 === 'Dark Mode'
        && dark.headingText === 'Dark Mode'
        && !/account settings|basic settings|define basic settings/i.test(dark.headingText)
        && !/basic settings|define basic settings/i.test(dark.intro)
        && dark.activeTab
        && dark.activeTab.text === 'Dark Mode'
        && dark.activeTab.href === dark.path
        && dark.activeTab.ariaCurrent === 'page'
        && dark.activeLeft.every((href) => href === dark.path);

      const ok = allUnique
        && pages.every((p) => p.pageOk && p.profileTabOk)
        && darkOk;
      return {
        ok,
        detail: JSON.stringify({
          allUnique,
          pages: pages.map((p) => ({ route: p.route, pageOk: p.pageOk, profileTabOk: p.profileTabOk, snapshot: p.snapshot })),
          dark,
          darkOk,
        }),
      };
    },
  },
  {
    id: 'UI-0081',
    route: '/dashboard',
    widths: [390],
    themes: ['light', 'dark'],
    check: async (page) => {
      await page.waitForSelector('.s2_streamContent > .wall-entry .wall-entry-header-info > h5', { timeout: 15000 });
      await page.waitForTimeout(400);
      const res = await page.evaluate(() => {
        const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
        const visible = (el) => {
          if (!el) return false;
          const cs = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity || '1') > 0 && r.width > 1 && r.height > 1;
        };
        const metas = [...document.querySelectorAll('.s2_streamContent > .wall-entry')].slice(0, 8)
          .map((post) => ({ post, h5: post.querySelector('.wall-entry-header-info > h5') }))
          .filter((entry) => entry.h5);
        if (!metas.length) return { error: 'no post meta' };
        const first = metas[0].h5;
        const firstIcons = [...first.querySelectorAll('i.fa, i[role="img"], .wall-entry-icons i')].filter(visible);
        const iconProblems = firstIcons.filter((icon) => {
          const hidden = icon.getAttribute('aria-hidden') === 'true';
          const sib = icon.nextElementSibling;
          const hasSibling = !!(sib && /(visually-hidden|sr-only)/.test(sib.className || '') && clean(sib.textContent) && getComputedStyle(sib).display !== 'none');
          const name = clean(icon.getAttribute('aria-label') || icon.getAttribute('title') || icon.getAttribute('data-bs-title') || '');
          return !(hidden && (hasSibling || name)) && !(!hidden && name);
        }).map((icon) => clean(icon.outerHTML).slice(0, 120));
        const metaEls = [...first.children].filter(visible);
        const emptyMeta = metaEls.filter((el) => {
          const text = clean(el.innerText);
          const sr = [...el.querySelectorAll('.visually-hidden, .sr-only')].some((s) => visible(s) && clean(s.textContent));
          const name = clean(el.getAttribute('aria-label') || el.getAttribute('title') || '');
          return !(text || sr || name);
        }).map((el) => `${el.tagName}.${el.className}`);
        const iconBox = first.querySelector('.wall-entry-icons');
        const iconBoxHasVisibleLabel = iconBox
          ? [...iconBox.querySelectorAll('span')].some((s) => !/visually-hidden|sr-only/.test(s.className || '') && visible(s) && clean(s.textContent))
          : false;
        // On phones an icon-only privacy row must be removed or carry a visible label.
        const phoneIconOnly = window.innerWidth <= 767 && iconBox && visible(iconBox) && !iconBoxHasVisibleLabel
          && ![...iconBox.querySelectorAll('span')].some((s) => /(^|\s)(visually-hidden|sr-only)(\s|$)/.test(s.className || '') && clean(s.textContent) && getComputedStyle(s).clipPath === 'auto' && s.getBoundingClientRect().width > 8);
        const duplicateLastUpdated = [];
        metas.forEach(({ h5 }) => {
          const dateText = clean(h5.querySelector('time[datetime]')?.textContent);
          const text = clean(h5.innerText);
          if (dateText && /last updated/i.test(text) && text.includes(dateText)) duplicateLastUpdated.push(dateText);
        });
        const firstDate = clean(first.querySelector('time[datetime]')?.textContent);
        const firstText = clean(first.innerText);
        const firstDateRepeats = firstDate ? firstText.split(firstDate).length - 1 > 1 : false;
        return { firstIcons: firstIcons.length, iconProblems, emptyMeta, phoneIconOnly: !!phoneIconOnly, duplicateLastUpdated, firstDateRepeats, firstText };
      });
      const ok = !res.error
        && res.iconProblems.length === 0
        && res.emptyMeta.length === 0
        && !res.phoneIconOnly
        && res.duplicateLastUpdated.length === 0
        && !res.firstDateRepeats;
      return { ok, detail: JSON.stringify(res) };
    },
  },
  {
    id: 'UI-0082',
    route: '/dashboard',
    widths: [390, 320, 1440],
    themes: ['light'],
    check: async (page, helpers) => {
      const trigger = page.locator('.mt2026-dashboard-composer__trigger:visible').first();
      if (await trigger.count() > 0) {
        await trigger.click();
        await page.waitForTimeout(1200);
      } else {
        await helpers.gotoRoute(page, '/s/gracebaptist/home?compose=1');
      }
      await page.waitForSelector('#contentFormBody', { state: 'visible', timeout: 15000 });
      await page.waitForFunction(() => {
        const body = document.getElementById('contentFormBody');
        return !!(body && body.classList.contains('contentForm-expanded'));
      }, null, { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(600);
      const empty = await page.evaluate(() => {
        const body = document.getElementById('contentFormBody');
        const submit = document.querySelector('#post_submit_button');
        const upload = body?.querySelector('.contentForm_options .fileinput-button');
        const toggles = body ? [...body.querySelectorAll('.contentForm_options .dropdown-toggle')].filter((el) => el.getBoundingClientRect().width > 0) : [];
        const nameOf = (el) => {
          if (!el) return '';
          const label = (el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
          const text = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
          return label || text || '';
        };
        return {
          hasBody: !!body,
          hasSubmit: !!submit,
          disabled: submit ? !!submit.disabled : null,
          editorEmpty: body ? (body.querySelector('.ProseMirror')?.innerText || '').trim() === '' : false,
          uploadRole: upload ? upload.getAttribute('role') : null,
          uploadName: nameOf(upload),
          toggles: toggles.map((el) => ({ name: nameOf(el), label: el.getAttribute('aria-label'), title: el.getAttribute('title') })),
          formRect: submit ? submit.getBoundingClientRect().toJSON() : null,
        };
      });
      const editor = page.locator('#contentFormBody .ProseMirror').first();
      await editor.click();
      await page.keyboard.type('a');
      await page.waitForTimeout(250);
      const enabledAfterType = await page.locator('#post_submit_button').isEnabled();
      await page.keyboard.press('Control+A');
      await page.keyboard.press('Backspace');
      await page.waitForTimeout(250);

      const width = page.viewportSize().width;
      const layout = await page.evaluate(() => {
        const body = document.getElementById('contentFormBody');
        const container = body?.querySelector('.contentForm_options .btn_container');
        const submit = document.querySelector('#post_submit_button');
        const upload = body?.querySelector('.contentForm_options .fileinput-button');
        const group = upload?.closest('.btn-group');
        const toggles = body ? [...body.querySelectorAll('.contentForm_options .dropdown-toggle')].filter((el) => el.getBoundingClientRect().width > 0) : [];
        const items = [submit, upload, ...(group ? [...group.querySelectorAll('.dropdown-toggle')] : []), ...toggles.filter((t) => !(group && group.contains(t)))].filter(Boolean);
        const rects = items.map((el) => {
          const r = el.getBoundingClientRect();
          return { tag: el.tagName, id: el.id, cls: String(el.className || '').slice(0, 60), top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
        });
        const tops = rects.map((r) => r.top);
        const rowSpread = tops.length ? Math.max(...tops) - Math.min(...tops) : 999;
        const rs = submit ? submit.getBoundingClientRect() : null;
        return {
          containerDisplay: container ? getComputedStyle(container).display : null,
          flexWrap: container ? getComputedStyle(container).flexWrap : null,
          rowSpread,
          rects,
          submitDisabledAfterClear: submit ? !!submit.disabled : null,
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          submitRight: rs ? rs.right : null,
        };
      });
      const togglesOk = empty.toggles.length > 0 && empty.toggles.every((t) => t.name && !/^toggle dropdown$/i.test(t.name));
      const ok = empty.hasBody && empty.hasSubmit && empty.disabled === true && empty.editorEmpty
        && empty.uploadRole === 'button' && /attach/i.test(empty.uploadName)
        && togglesOk
        && enabledAfterType === true
        && layout.submitDisabledAfterClear === true
        && layout.containerDisplay === 'flex'
        && layout.flexWrap === 'nowrap'
        && layout.rowSpread <= 2
        && layout.scrollWidth <= layout.innerWidth + 1
        && layout.rects.every((r) => r.right <= layout.innerWidth + 1 && r.height >= 43);
      return { ok, detail: JSON.stringify({ empty, enabledAfterType, layout, togglesOk }) };
    },
  },
  {
    id: 'UI-0083',
    route: '/dashboard',
    widths: [390, 1440],
    themes: ['light'],
    check: async (page) => {
      await page.waitForSelector('.stream-entry-addons a[data-action-click="comment.toggleComment"] .comment-count', { state: 'visible', timeout: 15000 });
      await page.waitForTimeout(350);
      const r = await page.evaluate(() => {
        const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
        const links = [...document.querySelectorAll('.stream-entry-addons a[data-action-click="comment.toggleComment"], .stream-entry-addons a.comment-link')];
        for (const link of links) {
          const count = link.querySelector('.comment-count');
          if (!count) continue;
          const cs = getComputedStyle(count);
          const cr = count.getBoundingClientRect();
          if (cs.display === 'none' || cr.width <= 0) continue;
          let rangeRight = null;
          const range = document.createRange();
          const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT, null);
          let node;
          while ((node = walker.nextNode())) {
            if (count.contains(node)) continue;
            if (!clean(node.nodeValue)) continue;
            if (node.compareDocumentPosition(count) & Node.DOCUMENT_POSITION_FOLLOWING) {
              range.selectNodeContents(node);
              const rr = range.getBoundingClientRect();
              if (rr.width > 0) rangeRight = rr.right;
            }
          }
          const gap = rangeRight === null ? null : Math.round((cr.left - rangeRight) * 10) / 10;
          const text = clean(link.innerText || link.textContent);
          return { found: true, gap, text, countText: clean(count.textContent), label: clean([...link.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join(' ')) };
        }
        return { found: false };
      });
      const textOk = /\S\s+\(\d+\)/.test(r.text || '') || (r.gap !== null && r.gap >= 3);
      const noTouching = !/\S\(\d+\)/.test(r.text || '');
      const ok = r.found && r.gap !== null && r.gap >= 3 && textOk && noTouching;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0084',
    route: '/dashboard',
    widths: [390, 1440],
    themes: ['dark'],
    check: async (page) => {
      await openDashboardComments(page);
      await page.waitForTimeout(500);
      const r = await page.evaluate(() => {
        const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
        const visible = (el) => {
          if (!el) return false;
          const cs = getComputedStyle(el);
          const b = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 0 && b.height > 0;
        };
        const single = [...document.querySelectorAll('.single-comment')].find((el) => visible(el) && !el.closest('.nested-comments-root'));
        if (!single) return { error: 'no visible top-level comment' };
        const panel = single.closest('.panel, .card, .wall-entry');
        const cs = getComputedStyle(single);
        const ps = panel ? getComputedStyle(panel) : null;
        const content = single.querySelector('.content');
        const composer = document.querySelector('.comment_create .ProseMirror, .comment_create.show-on-mobile .ProseMirror');
        return {
          commentBg: cs.backgroundColor,
          commentBorder: cs.borderTopColor,
          commentColor: cs.color,
          contentColor: content ? getComputedStyle(content).color : cs.color,
          parentBg: ps ? ps.backgroundColor : null,
          composerBg: composer ? getComputedStyle(composer).backgroundColor : null,
          composerColor: composer ? getComputedStyle(composer).color : null,
          text: clean(single.innerText).slice(0, 80),
        };
      });
      if (r.error) return { ok: false, detail: JSON.stringify(r) };
      const cbg = parseCssColor(r.commentBg);
      const pbg = parseCssColor(r.parentBg);
      const border = parseCssColor(r.commentBorder);
      const ccolor = parseCssColor(r.commentColor);
      const contentColor = parseCssColor(r.contentColor);
      const isOldPit = cbg && Math.round(cbg[0]) === 15 && Math.round(cbg[1]) === 23 && Math.round(cbg[2]) === 42;
      const lumDelta = cbg && pbg ? Math.abs(cssLuminance(cbg) - cssLuminance(pbg)) : 99;
      const borderContrast = border && cbg ? cssContrast(border, cbg) : 0;
      const textContrast = ccolor && cbg ? Math.min(cssContrast(ccolor, cbg), contentColor && cbg ? cssContrast(contentColor, cbg) : 99) : 0;
      const ok = !!cbg && !!pbg && !isOldPit
        && cbg[3] > 0.99 && pbg[3] > 0.99
        && lumDelta <= 0.08
        && borderContrast > 1.1
        && textContrast >= 4.5;
      return { ok, detail: JSON.stringify({ ...r, isOldPit, lumDelta: Number(lumDelta.toFixed(4)), borderContrast: Number(borderContrast.toFixed(2)), textContrast: Number(textContrast.toFixed(2)) }) };
    },
  },
  {
    id: 'UI-0085',
    route: '/dashboard',
    widths: [390, 1440],
    themes: ['light'],
    check: async (page) => {
      await page.waitForSelector('.mt2026-reaction-trigger:visible', { timeout: 15000 });
      await page.waitForTimeout(600);
      const trigger = page.locator('.wall-entry .mt2026-reaction-trigger:visible').first();
      await trigger.scrollIntoViewIfNeeded();
      await trigger.click();
      await page.waitForTimeout(350);
      const opened = await page.evaluate(() => {
        const trigger = [...document.querySelectorAll('.mt2026-reaction-trigger')].find((el) => {
          const cs = getComputedStyle(el);
          const b = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 0 && b.height > 0;
        }) || document.querySelector('.mt2026-reaction-trigger');
        const picker = document.querySelector('.mt2026-reaction-picker.visible');
        const active = document.activeElement;
        const activeInside = !!(picker && active && picker.contains(active));
        const roleOk = !!(picker && (picker.getAttribute('role') === 'menu' || picker.getAttribute('role') === 'listbox'));
        const activeRoleOk = !!(active && (active.getAttribute('role') === 'menuitemradio' || active.getAttribute('role') === 'menuitem' || active.getAttribute('role') === 'option' || active.classList.contains('mt2026-reaction-btn')));
        return {
          triggerFound: !!trigger,
          expanded: trigger ? trigger.getAttribute('aria-expanded') : null,
          haspopup: trigger ? trigger.getAttribute('aria-haspopup') : null,
          pickerVisible: !!(picker && getComputedStyle(picker).display !== 'none' && picker.getBoundingClientRect().width > 0),
          pickerRole: picker ? picker.getAttribute('role') : null,
          activeInside,
          activeRole: active ? active.getAttribute('role') : null,
          activeLabel: active ? (active.getAttribute('aria-label') || active.getAttribute('title') || active.innerText || '').trim() : '',
          activeIndex: picker && active ? [...picker.querySelectorAll('.mt2026-reaction-btn')].indexOf(active) : -1,
          roleOk,
          activeRoleOk,
        };
      });
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(150);
      const moved = await page.evaluate(() => {
        const picker = document.querySelector('.mt2026-reaction-picker.visible');
        const active = document.activeElement;
        const btns = picker ? [...picker.querySelectorAll('.mt2026-reaction-btn')] : [];
        return {
          activeIndex: active ? btns.indexOf(active) : -1,
          activeLabel: active ? (active.getAttribute('aria-label') || active.getAttribute('title') || active.innerText || '').trim() : '',
          activeInside: !!(picker && active && picker.contains(active)),
          count: btns.length,
        };
      });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(250);
      const closed = await page.evaluate(() => {
        const picker = document.querySelector('.mt2026-reaction-picker');
        const active = document.activeElement;
        const triggers = [...document.querySelectorAll('.mt2026-reaction-trigger')];
        const trigger = triggers.find((el) => el.classList.contains('active')) || triggers.find((el) => getComputedStyle(el).display !== 'none') || triggers[0];
        return {
          pickerVisible: !!(picker && getComputedStyle(picker).display !== 'none' && picker.getBoundingClientRect().width > 0),
          activeIsTrigger: !!(trigger && active === trigger),
          activeClass: active ? String(active.className || '').slice(0, 80) : null,
          expanded: trigger ? trigger.getAttribute('aria-expanded') : null,
          expandedAllFalse: triggers.every((el) => el.getAttribute('aria-expanded') !== 'true'),
        };
      });
      const ok = opened.triggerFound
        && opened.expanded === 'true'
        && /menu|listbox/.test(opened.haspopup || '')
        && opened.pickerVisible
        && opened.roleOk
        && opened.activeInside
        && opened.activeRoleOk
        && moved.activeInside
        && moved.count > 1
        && moved.activeIndex !== opened.activeIndex
        && moved.activeLabel !== opened.activeLabel
        && !closed.pickerVisible
        && closed.activeIsTrigger
        && closed.expandedAllFalse;
      return { ok, detail: JSON.stringify({ opened, moved, closed }) };
    },
  },
  {
    id: 'UI-0086',
    route: '/dashboard',
    widths: [390],
    themes: ['light'],
    check: async (page) => {
      await openDashboardComments(page);
      await page.waitForTimeout(500);
      const r = await page.evaluate(() => {
        const visible = (el) => {
          if (!el) return false;
          const cs = getComputedStyle(el);
          const b = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 0 && b.height > 0;
        };
        const rect = (el) => {
          if (!el) return null;
          const b = el.getBoundingClientRect();
          return { left: b.left, right: b.right, top: b.top, width: b.width, height: b.height };
        };
        const parents = [...document.querySelectorAll('.single-comment')].filter((el) => visible(el) && !el.closest('.nested-comments-root'));
        const parent = parents.find((el) => [...el.querySelectorAll('.nested-comments-root .single-comment')].some(visible));
        if (!parent) {
          const first = parents[0];
          return { noThread: true, firstAvatar: first?.querySelector('.comment-header-image img')?.getBoundingClientRect().width || null };
        }
        const reply = [...parent.querySelectorAll('.nested-comments-root .single-comment')].find(visible);
        const parentAvatar = parent.querySelector('.comment-header-image img');
        const replyAvatar = reply.querySelector('.comment-header-image img');
        const menuOf = (el) => el.querySelector(':scope > .nav-pills.preferences .dropdown-toggle, :scope > .nav-pills.preferences > .dropdown > .dropdown-toggle, :scope > .nav-pills.preferences');
        const controlsOf = (el) => el.querySelector(':scope .flex-grow-1 > .wall-entry-controls, :scope > .flex-grow-1 > .wall-entry-controls');
        const pr = rect(parent);
        const rr = rect(reply);
        const pMenu = menuOf(parent);
        const rMenu = menuOf(reply);
        const pControls = controlsOf(parent);
        const rControls = controlsOf(reply);
        const pMenuRect = rect(pMenu);
        const rMenuRect = rect(rMenu);
        const pControlsRect = rect(pControls);
        const rControlsRect = rect(rControls);
        const parentMenuTopDelta = pMenuRect && pr ? pMenuRect.top - pr.top : null;
        const replyMenuTopDelta = rMenuRect && rr ? rMenuRect.top - rr.top : null;
        const parentMenuControlsDelta = pMenuRect && pControlsRect ? Math.abs(pMenuRect.top - pControlsRect.top) : null;
        const replyMenuControlsDelta = rMenuRect && rControlsRect ? Math.abs(rMenuRect.top - rControlsRect.top) : null;
        return {
          noThread: false,
          parentAvatarWidth: parentAvatar ? parentAvatar.getBoundingClientRect().width : null,
          replyAvatarWidth: replyAvatar ? replyAvatar.getBoundingClientRect().width : null,
          parentRect: pr,
          replyRect: rr,
          parentMenuRect: pMenuRect,
          replyMenuRect: rMenuRect,
          parentMenuTopDelta,
          replyMenuTopDelta,
          parentMenuControlsDelta,
          replyMenuControlsDelta,
          menuHitOk: !!pMenuRect && !!rMenuRect && pMenuRect.width >= 43 && pMenuRect.height >= 43 && rMenuRect.width >= 43 && rMenuRect.height >= 43,
          indent: pr && rr ? rr.left - pr.left : null,
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        };
      });
      if (r.noThread) return { ok: true, detail: JSON.stringify({ ...r, note: 'no visible nested reply' }) };
      const topAligned = r.parentMenuTopDelta !== null && r.replyMenuTopDelta !== null
        && Math.abs(r.parentMenuTopDelta) <= 8 && Math.abs(r.replyMenuTopDelta) <= 8;
      const inlineRow = r.parentMenuControlsDelta !== null && r.replyMenuControlsDelta !== null
        && r.parentMenuControlsDelta <= 8 && r.replyMenuControlsDelta <= 8;
      const ok = r.parentAvatarWidth !== null && r.replyAvatarWidth !== null
        && r.parentAvatarWidth >= r.replyAvatarWidth
        && (topAligned || inlineRow)
        && r.menuHitOk
        && r.indent !== null && r.indent > 0
        && r.scrollWidth <= r.innerWidth + 1
        && r.parentRect && r.parentRect.right <= r.innerWidth + 1
        && r.replyRect && r.replyRect.right <= r.innerWidth + 1;
      return { ok, detail: JSON.stringify({ ...r, topAligned, inlineRow }) };
    },
  },
  {
    id: 'UI-0094',
    route: '/s/gracebaptist/home',
    widths: [1440],
    themes: ['light', 'dark'],
    check: async (page) => {
      await page.waitForSelector('.panel-profile-header .profile-banner-image-container', { timeout: 15000 });
      await page.waitForTimeout(700);
      const r = await page.evaluate(() => {
        const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
        const container = document.querySelector('.panel-profile-header .profile-banner-image-container');
        const img = container ? container.querySelector('img.img-profile-header-background') : null;
        const header = document.querySelector('.panel-profile-header');
        const title = document.querySelector('.panel-profile-header .img-profile-data');
        if (!container) return { error: 'no banner container' };
        const cs = getComputedStyle(container);
        const hr = header ? header.getBoundingClientRect() : null;
        const tr = title ? title.getBoundingClientRect() : null;
        return {
          hasDefaultCoverClass: container.classList.contains('mt2026-default-cover'),
          imgSrc: img ? img.getAttribute('src') : null,
          imgOpacity: img ? getComputedStyle(img).opacity : null,
          bgImage: cs.backgroundImage,
          bgColor: cs.backgroundColor,
          headerHeight: hr ? hr.height : null,
          titleHeight: tr ? tr.height : null,
          titleText: title ? clean(title.innerText).slice(0, 80) : '',
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        };
      });
      if (r.error) return { ok: false, detail: JSON.stringify(r) };
      const hasGradient = /gradient\(/.test(r.bgImage || '');
      const flat = /^rgb\(237, 235, 232\)$/.test((r.bgColor || '').trim());
      const ok = r.hasDefaultCoverClass
        && hasGradient
        && !flat
        && r.headerHeight >= 120 && r.headerHeight <= 320
        && r.titleHeight > 20
        && /Grace Baptist Church/i.test(r.titleText)
        && r.scrollWidth <= r.innerWidth + 1;
      return { ok, detail: JSON.stringify({ ...r, hasGradient, flat }) };
    },
  },
  {
    id: 'UI-0099',
    route: '/mail/mail/index',
    widths: [1440],
    themes: ['light'],
    check: async (page) => {
      await openMailComposeModal(page);
      await page.waitForSelector('.modal.show .modal-dialog', { timeout: 10000 });
      await page.waitForTimeout(350);
      const r = await page.evaluate(() => {
        const dialog = document.querySelector('.modal.show .modal-dialog');
        const content = document.querySelector('.modal.show .modal-content');
        if (!dialog || !content) return { missing: true };
        const d = dialog.getBoundingClientRect();
        const c = content.getBoundingClientRect();
        return {
          top: d.top,
          bottom: d.bottom,
          height: d.height,
          contentHeight: c.height,
          innerHeight: window.innerHeight,
          margin: getComputedStyle(dialog).marginTop,
          maxHeight: getComputedStyle(content).maxHeight,
        };
      });
      await page.locator('.modal.show .btn-close').first().click().catch(() => {});
      await page.waitForTimeout(350);
      if (r.missing) return { ok: false, detail: JSON.stringify(r) };
      const centerDelta = Math.abs((r.top - (r.innerHeight - r.bottom)) / 2);
      const topDelta = Math.abs(r.top - (r.innerHeight - r.height) / 2);
      const ok = r.top >= 60
        && r.bottom <= r.innerHeight - 8
        && (centerDelta <= 140 || topDelta <= 80);
      return { ok, detail: JSON.stringify({ ...r, centerDelta, topDelta }) };
    },
  },
  {
    id: 'UI-0100',
    route: '/mail/mail/index',
    widths: [1440, 390],
    themes: ['light'],
    check: async (page) => {
      await openMailComposeModal(page);
      await page.waitForSelector('.modal.show .btn-group .dropdown-toggle', { state: 'attached', timeout: 10000 });
      await page.waitForTimeout(700);
      const r = await page.evaluate(() => {
        const toggles = [...document.querySelectorAll('.modal.show .btn-group .dropdown-toggle')].map((el) => {
          const rect = el.getBoundingClientRect();
          return {
            visible: rect.width > 1 && rect.height > 1,
            ariaLabel: el.getAttribute('aria-label') || '',
            title: el.getAttribute('title') || '',
            text: (el.textContent || '').replace(/\s+/g, ' ').trim(),
          };
        });
        return { toggles };
      });
      await page.locator('.modal.show .btn-close').first().click().catch(() => {});
      await page.waitForTimeout(350);
      const visible = r.toggles.filter((t) => t.visible);
      const ok = visible.length > 0 && visible.every((t) => {
        const name = (t.ariaLabel || t.title || t.text).trim();
        return name.length > 0 && !/Toggle Dropdown/i.test(name) && /option/i.test(name);
      }) && r.toggles.every((t) => !/^Toggle Dropdown$/i.test((t.ariaLabel || t.text).trim()));
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0101',
    route: '/mail/mail/index',
    widths: [1440, 390],
    themes: ['light'],
    check: async (page) => {
      await openMailComposeModal(page);
      await page.waitForSelector('.modal.show form[action*="/mail/mail/create"]', { timeout: 10000 });
      await page.waitForTimeout(500);
      const sendState = () => page.evaluate(() => {
        const modal = document.querySelector('.modal.show');
        const form = modal ? modal.querySelector('form[action*="/mail/mail/create"]') : null;
        const send = form ? [...form.querySelectorAll('button[type="submit"]')].find((b) => /send/i.test(b.textContent || '')) : null;
        const recipientInput = form ? form.querySelector('input[name="CreateMessage[recipient]"]') : null;
        const choices = form ? form.querySelectorAll('.select2-selection__choice').length : 0;
        return {
          hasForm: !!form,
          hasSend: !!send,
          disabled: send ? !!send.disabled : null,
          recipientValue: recipientInput ? recipientInput.value : null,
          choices,
        };
      });
      const initial = await sendState();
      const search = page.locator('.modal.show .select2-search__field').first();
      await search.click({ timeout: 5000 }).catch(() => {});
      await search.fill('rook').catch(async () => {
        await page.locator('.modal.show .select2-selection').first().click();
        await search.fill('rook');
      });
      await page.waitForSelector('.select2-results__option', { state: 'visible', timeout: 10000 });
      const option = page.locator('.select2-results__option').filter({ hasNotText: /searching|no users|loading|please enter/i }).first();
      await option.click({ timeout: 5000 });
      await page.waitForTimeout(500);
      const afterRecipient = await sendState();
      const editor = page.locator('.modal.show .ProseMirror').first();
      await editor.click();
      await page.keyboard.type('Hello there');
      await page.waitForTimeout(600);
      const afterMessage = await sendState();
      await page.locator('.modal.show .btn-close').first().click().catch(() => {});
      await page.waitForTimeout(350);
      const ok = initial.hasForm && initial.hasSend && initial.disabled === true
        && afterRecipient.disabled === true
        && afterMessage.hasForm && afterMessage.hasSend && afterMessage.disabled === false;
      return { ok, detail: JSON.stringify({ initial, afterRecipient, afterMessage }) };
    },
  },
  {
    id: 'UI-0102',
    route: '/mail/mail/index',
    widths: [390, 1440],
    themes: ['light'],
    check: async (page) => {
      await page.waitForSelector('.messagePreviewEntry', { timeout: 15000 });
      await page.waitForTimeout(500);
      const hasHeader = await page.locator('#mail-conversation-header h1:visible').count();
      if (!hasHeader) {
        await page.locator('.messagePreviewEntry').first().click();
        await page.waitForSelector('#mail-conversation-header h1', { state: 'visible', timeout: 15000 });
      }
      await page.waitForTimeout(700);
      const r = await page.evaluate(() => {
        const h1 = document.querySelector('#mail-conversation-header h1');
        const sidebarTitle = document.querySelector('.mt2026-mail-sidebar-title');
        if (!h1) return { missing: true };
        const hCs = getComputedStyle(h1);
        const sCs = sidebarTitle ? getComputedStyle(sidebarTitle) : null;
        const hr = h1.getBoundingClientRect();
        return {
          h1Size: parseFloat(hCs.fontSize),
          sidebarSize: sCs ? parseFloat(sCs.fontSize) : null,
          h1Font: hCs.fontSize,
          sidebarFont: sCs ? sCs.fontSize : null,
          h1Text: (h1.textContent || '').trim().slice(0, 80),
          h1Rect: { left: hr.left, right: hr.right, width: hr.width },
          innerWidth: window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
        };
      });
      if (r.missing) return { ok: false, detail: JSON.stringify(r) };
      const ok = r.h1Size >= 20
        && (r.sidebarSize === null || r.h1Size >= r.sidebarSize)
        && r.h1Rect.width > 0
        && r.h1Rect.right <= r.innerWidth + 1
        && r.scrollWidth <= r.innerWidth + 1;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0103',
    route: '/mail/mail/index',
    widths: [390, 1440],
    themes: ['light'],
    check: async (page) => {
      await page.waitForSelector('.messagePreviewEntry', { timeout: 15000 });
      await page.waitForTimeout(500);
      if (await page.locator('.mt2026-mail-composer-dock .richtext-create-buttons .dropdown-toggle:visible').count() === 0) {
        await page.locator('.messagePreviewEntry').first().click();
        await page.waitForSelector('.mt2026-mail-composer-dock .richtext-create-buttons .dropdown-toggle', { state: 'visible', timeout: 15000 });
      }
      await page.waitForTimeout(800);
      const r = await page.evaluate(() => {
        const toggle = [...document.querySelectorAll('.richtext-create-buttons .dropdown-toggle')].find((el) => {
          const cs = getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && rect.width > 1 && rect.height > 1;
        });
        if (!toggle) return { missing: true };
        const rect = toggle.getBoundingClientRect();
        const row = toggle.closest('.richtext-create-buttons');
        const rr = row ? row.getBoundingClientRect() : null;
        return {
          width: rect.width,
          height: rect.height,
          left: rect.left,
          right: rect.right,
          rowRight: rr ? rr.right : null,
          ariaLabel: toggle.getAttribute('aria-label') || '',
          title: toggle.getAttribute('title') || '',
          innerWidth: window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
        };
      });
      if (r.missing) return { ok: false, detail: JSON.stringify(r) };
      const name = (r.ariaLabel || r.title).trim();
      const ok = r.width >= 44 && r.height >= 44
        && r.right <= r.innerWidth + 1
        && r.scrollWidth <= r.innerWidth + 1
        && name.length > 0 && !/Toggle Dropdown/i.test(name) && /option/i.test(name);
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0115',
    route: '/u/rook-qa/calendar/container-config/calendars',
    widths: [1440, 390],
    themes: ['light'],
    check: async (page) => {
      const edit = page.locator('button[data-action-click-url*="edit-calendars"]:visible').first();
      await edit.waitFor({ state: 'visible', timeout: 15000 });
      await edit.click();
      await page.waitForSelector('.modal.show #calendarentrytypesetting-color', { state: 'attached', timeout: 10000 });
      await page.waitForTimeout(800);
      const r = await page.evaluate(() => {
        const modal = document.querySelector('.modal.show');
        if (!modal) return { missing: true };
        const color = modal.querySelector('#calendarentrytypesetting-color');
        const title = modal.querySelector('#calendarentrytypesetting-title');
        const colorLabel = modal.querySelector('label[for="calendarentrytypesetting-color"]');
        const titleLabel = modal.querySelector('label[for="calendarentrytypesetting-title"]');
        const info = (label) => {
          if (!label) return null;
          const cs = getComputedStyle(label);
          const rect = label.getBoundingClientRect();
          return {
            text: (label.textContent || '').trim(),
            display: cs.display,
            visibility: cs.visibility,
            width: rect.width,
            height: rect.height,
            offsetParent: !!label.offsetParent,
          };
        };
        let note = null;
        const described = title ? (title.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean) : [];
        for (const id of described) {
          const el = document.getElementById(id);
          if (el) {
            const cs = getComputedStyle(el);
            const rect = el.getBoundingClientRect();
            note = {
              id,
              text: (el.textContent || '').trim(),
              visible: cs.display !== 'none' && cs.visibility !== 'hidden' && rect.width > 0 && rect.height > 0,
            };
            break;
          }
        }
        if (!note) {
          const candidate = modal.querySelector('.mt2026-calendar-title-note');
          if (candidate) {
            const cs = getComputedStyle(candidate);
            const rect = candidate.getBoundingClientRect();
            note = {
              id: candidate.id,
              text: (candidate.textContent || '').trim(),
              visible: cs.display !== 'none' && cs.visibility !== 'hidden' && rect.width > 0 && rect.height > 0,
            };
          }
        }
        const colorName = color
          ? (color.getAttribute('aria-label') || color.getAttribute('aria-labelledby') || (color.labels && color.labels[0] ? color.labels[0].textContent : '') || '').trim()
          : '';
        const mRect = modal.querySelector('.modal-content') ? modal.querySelector('.modal-content').getBoundingClientRect() : null;
        return {
          color: info(colorLabel),
          title: info(titleLabel),
          titleDisabled: title ? !!title.disabled : null,
          titleAria: title ? (title.getAttribute('aria-label') || '') : '',
          described,
          note,
          colorAria: color ? (color.getAttribute('aria-label') || '') : '',
          colorName,
          modalClass: modal.querySelector('.modal-dialog') ? modal.querySelector('.modal-dialog').className : '',
          modalRect: mRect ? { left: mRect.left, right: mRect.right, width: mRect.width } : null,
          innerWidth: window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
        };
      });
      await page.locator('.modal.show .btn-close').first().click().catch(() => {});
      await page.waitForTimeout(400);
      if (r.missing) return { ok: false, detail: JSON.stringify(r) };
      const visibleLabel = (l) => !!l && l.display !== 'none' && l.visibility !== 'hidden' && l.width > 1 && l.height > 1 && l.offsetParent;
      const titleNoteOk = !r.titleDisabled || (r.note && r.note.visible && /can't|cannot|default/i.test(r.note.text));
      const ok = visibleLabel(r.color)
        && visibleLabel(r.title)
        && /color/i.test(r.color.text)
        && /title/i.test(r.title.text)
        && titleNoteOk
        && /color/i.test(r.colorName)
        && r.scrollWidth <= r.innerWidth + 1
        && (!r.modalRect || (r.modalRect.left >= -1 && r.modalRect.right <= r.innerWidth + 1));
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0136',
    route: '/modern-theme/config',
    widths: [390, 1440],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/modern-theme/config');
      await page.waitForSelector('.mt2026-config-current-well .mt2026-config-swatch', { timeout: 10000 });
      const r = await page.evaluate(() => {
        const well = document.querySelector('.mt2026-config-current-well');
        if (!well) return { missing: true };
        const swatches = [...well.querySelectorAll('.mt2026-config-swatch')];
        const names = swatches.map((el) => (el.getAttribute('aria-label') || '').trim());
        const wellText = (well.innerText || well.textContent || '').replace(/\s+/g, ' ').trim();
        const activeHead = well.querySelector('.mt2026-config-active-palette');
        const headCs = activeHead ? getComputedStyle(activeHead) : null;
        const headRect = activeHead ? activeHead.getBoundingClientRect() : null;
        const cards = [...document.querySelectorAll('.mt2026-config-palette-card')];
        const activeIndex = cards.findIndex((c) => c.classList.contains('active') || c.getAttribute('aria-current') === 'true');
        const activeCard = activeIndex >= 0 ? cards[activeIndex] : null;
        const activeLabel = activeCard
          ? (activeCard.querySelector('.mt2026-config-palette-header-title') || activeCard).textContent.trim()
          : '';
        return {
          swatchCount: swatches.length,
          names,
          namesOk: names.length === 5 && names.every((name) => /Primary|Accent|Secondary|Success|Danger/i.test(name) && /#[0-9a-f]{3,8}/i.test(name)),
          activeText: activeHead ? (activeHead.innerText || activeHead.textContent || '').trim() : '',
          activeVisible: !!activeHead && headCs.display !== 'none' && headCs.visibility !== 'hidden'
            && headRect.width > 0 && headRect.height > 0 && wellText.includes((activeHead.innerText || '').trim()),
          namedOk: activeLabel ? wellText.includes(activeLabel) : /Custom colours/i.test(wellText),
          activeIndex,
          activeLabel,
          cardCount: cards.length,
        };
      });
      if (r.missing) return { ok: false, detail: JSON.stringify(r) };
      const ok = r.namesOk
        && /^Active palette:\s*\S+/i.test(r.activeText)
        && r.activeVisible
        && r.namedOk
        && r.activeIndex >= 0 && r.activeIndex <= 1;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0137',
    route: '/modern-theme/config',
    widths: [390, 1440],
    themes: ['light'],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/modern-theme/config');
      await page.waitForSelector('.mt2026-config-section-title', { timeout: 10000 });
      const r = await page.evaluate(() => {
        const root = document.querySelector('#layout-content .mt2026-admin-content');
        if (!root) return { missing: true };
        const headings = [...root.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]')].map((el) => {
          const tagLevel = /^H[1-6]$/.test(el.tagName) ? parseInt(el.tagName.charAt(1), 10) : null;
          const ariaLevel = parseInt(el.getAttribute('aria-level') || '', 10);
          return {
            tag: el.tagName,
            level: !Number.isNaN(ariaLevel) ? ariaLevel : tagLevel,
            text: (el.textContent || '').replace(/\s+/g, ' ').trim(),
            cls: String(el.className || ''),
          };
        });
        const levels = headings.map((h) => h.level);
        const sectionH2 = headings.filter((h) => h.level === 2 && h.text.length > 0);
        const strongTitles = [...root.querySelectorAll('.panel-heading > strong')]
          .map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim())
          .filter(Boolean);
        return {
          headings,
          levels,
          first: headings[0] || null,
          h1Count: headings.filter((h) => h.level === 1).length,
          sectionH2: sectionH2.map((h) => h.text),
          strongTitles,
          maxJump: levels.reduce((m, l, i) => (i ? Math.max(m, l - levels[i - 1]) : m), 0),
        };
      });
      if (r.missing) return { ok: false, detail: JSON.stringify(r) };
      const ok = r.h1Count >= 1
        && r.first && r.first.level === 1
        && r.maxJump <= 1
        && r.sectionH2.length >= 4
        && r.sectionH2.every((t) => t.length > 0)
        && r.strongTitles.length === 0;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0138',
    route: '/admin/user/list',
    widths: [1440, 390],
    themes: ['light'],
    check: async (page, helpers) => {
      const routes = ['/admin/user/list', '/admin/setting/design', '/admin/module/list'];
      const details = {};
      const failures = [];
      for (const route of routes) {
        await helpers.gotoRoute(page, route);
        await page.waitForSelector('.mt2026-admin-layout', { timeout: 10000 });
        await page.waitForTimeout(500);
        const r = await page.evaluate(() => {
          const links = [...document.querySelectorAll('#admin-menu a[href]')];
          const active = links.filter((a) => a.classList.contains('active') || !!a.closest('.active'));
          const current = links.filter((a) => a.getAttribute('aria-current') === 'page');
          const activeLink = active[0] || null;
          return {
            total: links.length,
            activeCount: active.length,
            activeText: activeLink ? (activeLink.textContent || '').replace(/\s+/g, ' ').trim() : '',
            activeAria: activeLink ? activeLink.getAttribute('aria-current') : null,
            currentCount: current.length,
            currentIsActive: !!activeLink && current.length === 1 && current[0] === activeLink,
            inactiveAria: links.filter((a) => a.getAttribute('aria-current') === 'page' && !(a.classList.contains('active') || a.closest('.active'))).length,
          };
        });
        const ok = r.activeCount >= 1
          && r.activeAria === 'page'
          && r.currentCount === 1
          && r.currentIsActive
          && r.inactiveAria === 0;
        details[route] = { ok, ...r };
        if (!ok) failures.push(route);
      }
      return { ok: failures.length === 0, detail: JSON.stringify({ failures, details }) };
    },
  },
  {
    id: 'UI-0146',
    route: '/activity/user',
    widths: [390],
    themes: ['light', 'dark'],
    check: async (page, helpers) => {
      const checkRoute = async (route) => {
        await helpers.gotoRoute(page, route);
        await page.waitForSelector('input[type="checkbox"]', { timeout: 10000 });
        await page.waitForTimeout(400);
        return page.evaluate(async () => {
          const boxes = [...document.querySelectorAll('input[type="checkbox"]')].filter((input) => {
            if (input.offsetParent === null || input.disabled && !input.labels.length) return false;
            const rect = input.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
          });
          const bad = [];
          for (const input of boxes) {
            input.scrollIntoView({ block: 'center', behavior: 'instant' });
            await new Promise((resolve) => setTimeout(resolve, 30));
            const rect = input.getBoundingClientRect();
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            const misses = [];
            for (const dx of [-20, -14, 0, 14, 20]) {
              const el = document.elementFromPoint(cx + dx, cy);
              const label = el && el.closest ? el.closest('label') : null;
              const allowed = el === input
                || (label && (label.control === input || label.htmlFor === input.id || label.contains(input)));
              if (!allowed) {
                misses.push({ dx, tag: el ? el.tagName : null, cls: el ? String(el.className || '').slice(0, 40) : null });
              }
            }
            if (misses.length) bad.push({ id: input.id, name: input.name, misses });
          }
          return {
            count: boxes.length,
            bad,
            overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
          };
        });
      };
      const activity = await checkRoute('/activity/user');
      const advanced = await checkRoute('/admin/setting/advanced');
      const ok = activity.count > 0 && activity.bad.length === 0 && !activity.overflow
        && advanced.count > 0 && advanced.bad.length === 0 && !advanced.overflow;
      return { ok, detail: JSON.stringify({ activity, advanced }) };
    },
  },
  {
    id: 'UI-0147',
    route: '/dashboard',
    widths: [390, 1440],
    themes: ['light'],
    check: async (page) => {
      await openDashboardComments(page);
      await page.waitForTimeout(450);
      const r = await page.evaluate(() => {
        const visible = (el) => {
          if (!el) return false;
          const b = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return b.width > 0 && b.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
        };
        const rect = (el) => {
          if (!el) return null;
          const b = el.getBoundingClientRect();
          return { left: +b.left.toFixed(2), right: +b.right.toFixed(2), top: +b.top.toFixed(2), bottom: +b.bottom.toFixed(2), width: +b.width.toFixed(2), height: +b.height.toFixed(2) };
        };
        const gapBetween = (img, body) => (img && body ? +(body.getBoundingClientRect().left - img.getBoundingClientRect().right).toFixed(2) : null);
        const sample = (sc) => {
          const cont = sc.querySelector('.comment-header-image');
          const a = cont ? cont.querySelector('a') : null;
          const img = cont ? cont.querySelector('img') : null;
          const body = sc.querySelector(':scope > .flex-grow-1');
          return {
            nested: !!sc.closest('.nested-comments-root'),
            gap: gapBetween(img, body),
            cont: rect(cont),
            anchor: rect(a),
            img: rect(img),
            body: rect(body),
            overlapsName: !!(a && body && a.getBoundingClientRect().right > body.getBoundingClientRect().left + 0.5),
          };
        };
        const posts = [...document.querySelectorAll('.wall-entry')]
          .filter((p) => visible(p.querySelector('.wall-entry-header')))
          .slice(0, 3)
          .map((p) => ({ gap: gapBetween(p.querySelector('.wall-entry-header img'), p.querySelector('.wall-entry-header-info')) }));
        const all = [...document.querySelectorAll('.comment .single-comment')].filter(visible);
        const top = all.filter((sc) => !sc.closest('.nested-comments-root')).map(sample).filter((x) => x.gap !== null);
        const nested = all.filter((sc) => sc.closest('.nested-comments-root')).map(sample).filter((x) => x.gap !== null);
        return { posts: posts.filter((p) => p.gap !== null), top, nested };
      });
      if (!r.posts.length || !r.top.length || !r.nested.length) {
        return { ok: false, detail: JSON.stringify({ missing: true, posts: r.posts.length, top: r.top.length, nested: r.nested.length }) };
      }
      const minPost = Math.min(...r.posts.map((x) => x.gap));
      const minTop = Math.min(...r.top.map((x) => x.gap));
      const minNested = Math.min(...r.nested.map((x) => x.gap));
      const overlaps = [...r.top, ...r.nested].some((x) => x.overlapsName);
      const ok = !overlaps && minPost >= 26 && minTop >= 12 && minNested >= 8;
      return { ok, detail: JSON.stringify({ minPost, minTop, minNested, overlaps, top: r.top.slice(0, 2), nested: r.nested.slice(0, 2) }) };
    },
  },
  {
    id: 'UI-0155',
    route: '/mail/mail/index?id=6',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/mail/mail/index?id=6');
      await page.waitForSelector('.mt2026-mail-main-col', { timeout: 15000 });
      await page.waitForSelector('.mt2026-mail-composer-dock .ProseMirror', { state: 'visible', timeout: 15000 });
      await page.waitForTimeout(800);
      const r = await page.evaluate(() => {
        const visible = (el) => {
          if (!el) return false;
          const cs = getComputedStyle(el);
          const b = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 1 && b.height > 1;
        };
        const rect = (el) => {
          if (!el) return null;
          const b = el.getBoundingClientRect();
          return { left: +b.left.toFixed(2), right: +b.right.toFixed(2), top: +b.top.toFixed(2), bottom: +b.bottom.toFixed(2), width: +b.width.toFixed(2), height: +b.height.toFixed(2) };
        };
        const dock = document.querySelector('.mt2026-mail-composer-dock');
        const editor = dock ? dock.querySelector('.ProseMirror') : null;
        const composer = visible(dock) ? dock : (visible(editor) ? editor : null);
        const composerRect = rect(composer);
        const nav = document.querySelector('.mobile-bottom-nav');
        const navVisible = visible(nav);
        const navRect = rect(nav);
        const navOverlap = !!(navVisible && composerRect && navRect
          && navRect.left < composerRect.right && navRect.right > composerRect.left
          && navRect.top < composerRect.bottom && navRect.bottom > composerRect.top);
        return {
          fullscreen: document.body.classList.contains('mt2026-mail-fullscreen'),
          navVisible,
          navOverlap,
          composerRect,
          composerBottom: composerRect ? composerRect.bottom : null,
          innerHeight: window.innerHeight,
          bodyClasses: document.body.className,
        };
      });
      const ok = r.fullscreen && !r.navOverlap && r.composerBottom !== null && r.composerBottom <= r.innerHeight + 1;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0162',
    route: '/mail/mail/index',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/mail/mail/index');
      await page.waitForSelector('.messagePreviewEntry', { timeout: 15000 });
      await page.locator('.messagePreviewEntry:visible').first().click();
      await page.waitForTimeout(1500);
      await page.locator('#conversation-settings-button:visible').first().click();
      await page.waitForTimeout(400);
      await page.locator('.dropdown-menu.show .mt2026-mail-settings-item:visible').first().click();
      await page.waitForSelector('.mt2026-drawer-settings', { timeout: 5000 });
      await page.waitForTimeout(300);
      const openState = await page.evaluate(() => {
        const drawer = document.querySelector('.mt2026-drawer-settings');
        const active = document.activeElement;
        return {
          drawerExists: !!drawer,
          activeTag: active ? active.tagName : null,
          activeClass: active ? active.className : null,
          insideDrawer: !!(drawer && active && drawer.contains(active)),
          isBody: !active || active === document.body || active === document.documentElement,
        };
      });
      await page.keyboard.press('Escape');
      await page.waitForSelector('.mt2026-drawer-settings', { state: 'detached', timeout: 5000 });
      await page.waitForTimeout(200);
      const closeState = await page.evaluate(() => {
        const trigger = document.getElementById('conversation-settings-button');
        const triggerBtn = trigger ? (trigger.tagName === 'BUTTON' ? trigger : (trigger.closest('button') || trigger)) : null;
        const active = document.activeElement;
        return {
          triggerFound: !!triggerBtn,
          activeTag: active ? active.tagName : null,
          activeId: active ? active.id : null,
          activeClass: active ? active.className : null,
          isTrigger: !!(triggerBtn && active === triggerBtn),
          insideTrigger: !!(triggerBtn && active && triggerBtn.contains(active)),
          isBody: !active || active === document.body || active === document.documentElement,
        };
      });
      const ok = openState.drawerExists
        && openState.insideDrawer
        && !openState.isBody
        && closeState.triggerFound
        && (closeState.isTrigger || closeState.insideTrigger)
        && !closeState.isBody;
      return { ok, detail: JSON.stringify({ openState, closeState }) };
    },
  },
  {
    id: 'UI-0180',
    route: '/u/rook-qa/about',
    widths: [320, 390],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/u/rook-qa/about');
      await page.waitForSelector('.panel-profile', { timeout: 10000 });
      await page.waitForSelector('#user-header-controls-menu', { timeout: 10000 });
      await page.waitForTimeout(600);
      const header = await page.evaluate(() => {
        const visible = (el) => {
          if (!el) return false;
          const cs = getComputedStyle(el);
          const b = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 0 && b.height > 0;
        };
        const floating = [...document.querySelectorAll('.panel-profile .image-upload-buttons .fileinput-button')]
          .filter(visible)
          .map((el) => {
            const b = el.getBoundingClientRect();
            return { left: +b.left.toFixed(2), right: +b.right.toFixed(2), top: +b.top.toFixed(2), bottom: +b.bottom.toFixed(2) };
          });
        const controls = document.querySelector('.panel-profile .controls.controls-header');
        const buttons = controls
          ? [...new Set([...controls.querySelectorAll('button, a.btn, .btn')])]
            .filter((el) => visible(el) && !el.closest('.dropdown-menu'))
          : [];
        const rects = buttons.map((el) => {
          const b = el.getBoundingClientRect();
          return {
            text: (el.textContent || '').replace(/\s+/g, ' ').trim(),
            aria: el.getAttribute('aria-label') || '',
            left: +b.left.toFixed(2),
            right: +b.right.toFixed(2),
            top: +b.top.toFixed(2),
            bottom: +b.bottom.toFixed(2),
          };
        });
        const overlaps = [];
        for (let i = 0; i < rects.length; i += 1) {
          for (let j = i + 1; j < rects.length; j += 1) {
            const a = rects[i];
            const b = rects[j];
            const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            if (ox > 0.5 && oy > 0.5) overlaps.push({ a, b, ox: +ox.toFixed(2), oy: +oy.toFixed(2) });
          }
        }
        return { floating, buttons: rects, overlaps };
      });
      await page.locator('button[aria-label="Actions"]:visible').first().click();
      await page.waitForTimeout(350);
      const menu = await page.evaluate(() => {
        const visible = (el) => {
          if (!el) return false;
          const cs = getComputedStyle(el);
          const b = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 0 && b.height > 0;
        };
        const actions = [...document.querySelectorAll('#user-header-controls-menu .dropdown-menu .mt2026-upload-action')].map((el) => {
          const b = el.getBoundingClientRect();
          return {
            label: (el.textContent || '').replace(/\s+/g, ' ').trim(),
            visible: visible(el),
            left: +b.left.toFixed(2),
            right: +b.right.toFixed(2),
            top: +b.top.toFixed(2),
            bottom: +b.bottom.toFixed(2),
            inViewport: b.left >= -1 && b.right <= window.innerWidth + 1 && b.top >= -1 && b.bottom <= window.innerHeight + 1,
          };
        });
        return { actions, innerWidth: window.innerWidth, innerHeight: window.innerHeight };
      });
      const cover = menu.actions.find((a) => a.label === 'Change cover image');
      const photo = menu.actions.find((a) => a.label === 'Change profile photo');
      const ok = header.floating.length === 0
        && header.overlaps.length === 0
        && !!cover && cover.visible && cover.inViewport
        && !!photo && photo.visible && photo.inViewport;
      return { ok, detail: JSON.stringify({ header, menu }) };
    },
  },
  {
    id: 'UI-0181',
    route: '/u/rook-qa/',
    widths: [320, 390],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/u/rook-qa/');
      await page.waitForSelector('.panel-profile', { timeout: 10000 });
      await page.waitForSelector('.profile-content .layout-nav-container', { timeout: 10000 });
      await page.waitForTimeout(600);
      const r = await page.evaluate(() => {
        const card = document.querySelector('.panel-profile');
        const nav = document.querySelector('.profile-content .layout-nav-container');
        if (!card || !nav) return { missing: true, card: !!card, nav: !!nav };
        const c = card.getBoundingClientRect();
        const n = nav.getBoundingClientRect();
        return {
          card: { left: +c.left.toFixed(2), right: +c.right.toFixed(2), top: +c.top.toFixed(2), bottom: +c.bottom.toFixed(2) },
          nav: { left: +n.left.toFixed(2), right: +n.right.toFixed(2), top: +n.top.toFixed(2), bottom: +n.bottom.toFixed(2) },
          gap: +(n.top - c.bottom).toFixed(2),
          leftDiff: +Math.abs(n.left - c.left).toFixed(2),
          rightDiff: +Math.abs(n.right - c.right).toFixed(2),
        };
      });
      const ok = !r.missing && r.gap >= 8 && r.gap <= 16 && r.leftDiff <= 2 && r.rightDiff <= 2;
      return { ok, detail: JSON.stringify(r) };
    },
  },
  {
    id: 'UI-0182',
    route: '/u/river.mora/about',
    widths: [390, 1440],
    check: async (page, helpers) => {
      await helpers.gotoRoute(page, '/u/river.mora/about');
      await page.waitForSelector('#user-profile-about #tabs .nav-link', { timeout: 15000 });
      await page.waitForTimeout(300);
      const inspect = async () => page.evaluate(() => {
        const parse = (value) => {
          const s = String(value || '').trim();
          let m = s.match(/^rgba?\(([^)]+)\)$/);
          if (m) {
            const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
            return p.length >= 3 ? [p[0], p[1], p[2], p.length > 3 ? p[3] : 1] : null;
          }
          m = s.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)$/);
          if (m) return [Number(m[1]) * 255, Number(m[2]) * 255, Number(m[3]) * 255, m[4] !== undefined ? Number(m[4]) : 1];
          if (s === 'transparent') return [0, 0, 0, 0];
          return null;
        };
        const blend = (top, bottom) => {
          const a = top[3];
          return [0, 1, 2].map((i) => top[i] * a + bottom[i] * (1 - a));
        };
        const opaqueBg = (el) => {
          const layers = [];
          let node = el;
          while (node && node !== document.documentElement) {
            const bg = parse(getComputedStyle(node).backgroundColor);
            if (bg && bg[3] > 0) layers.push(bg);
            node = node.parentElement;
          }
          const bodyBg = parse(getComputedStyle(document.body).backgroundColor);
          let out = bodyBg && bodyBg[3] > 0 ? bodyBg.slice(0, 3) : [255, 255, 255];
          for (let i = layers.length - 1; i >= 0; i -= 1) {
            const layer = layers[i];
            if (layer[3] >= 0.99) out = layer.slice(0, 3);
            else out = blend(layer, out);
          }
          return 'rgb(' + out.map((v) => Math.round(v)).join(', ') + ')';
        };
        const tab = document.querySelector('#user-profile-about #tabs .nav-link.active');
        if (!tab) return { missing: true };
        const cs = getComputedStyle(tab);
        const rect = tab.getBoundingClientRect();
        return {
          text: (tab.textContent || '').replace(/\s+/g, ' ').trim(),
          color: cs.color,
          background: opaqueBg(tab),
          visible: cs.display !== 'none' && cs.visibility !== 'hidden' && rect.width > 0 && rect.height > 0,
        };
      });
      const ratio = (x) => {
        const fg = x && !x.missing ? parseCssColor(x.color) : null;
        const bg = x && !x.missing ? parseCssColor(x.background) : null;
        return fg && bg ? Math.round(cssContrast(fg, bg) * 100) / 100 : 0;
      };
      const first = await inspect();
      const firstContrast = ratio(first);
      const firstOk = !first.missing && first.visible && firstContrast >= 4.5;
      await page.locator('#user-profile-about #tabs .nav-link').filter({ hasText: 'Communication' }).first().click();
      await page.waitForTimeout(300);
      const second = await inspect();
      const secondContrast = ratio(second);
      const secondOk = !second.missing && second.visible
        && /Communication/i.test(second.text || '')
        && (second.text || '').trim().length > 0
        && secondContrast >= 4.5;
      const ok = firstOk && secondOk;
      return { ok, detail: JSON.stringify({ first: { ...first, contrast: firstContrast }, second: { ...second, contrast: secondContrast } }) };
    },
  },
  {
    id: 'UI-0151',
    route: '/s/gracebaptist/space/manage',
    widths: [390, 1440],
    check: async (page, helpers) => {
      const routes = [
        '/s/gracebaptist/space/manage',
        '/s/gracebaptist/space/manage/member',
        '/s/gracebaptist/space/manage/module',
        '/s/gracebaptist/space/manage/security',
      ];
      const results = {};
      let ok = true;
      for (const route of routes) {
        await helpers.gotoRoute(page, route);
        await page.waitForSelector('.mt2026-space-settings-nav a.active', { timeout: 15000 });
        await page.waitForTimeout(250);
        const r = await page.evaluate(() => {
          const parse = (value) => {
            const s = String(value || '').trim();
            let m = s.match(/^rgba?\(([^)]+)\)$/);
            if (m) {
              const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
              return p.length >= 3 ? [p[0], p[1], p[2], p.length > 3 ? p[3] : 1] : null;
            }
            m = s.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)$/);
            if (m) return [Number(m[1]) * 255, Number(m[2]) * 255, Number(m[3]) * 255, m[4] !== undefined ? Number(m[4]) : 1];
            if (s === 'transparent') return [0, 0, 0, 0];
            return null;
          };
          const blend = (top, bottom) => {
            const a = top[3];
            return [0, 1, 2].map((i) => top[i] * a + bottom[i] * (1 - a));
          };
          const opaqueBg = (el) => {
            const layers = [];
            let node = el;
            while (node && node !== document.documentElement) {
              const bg = parse(getComputedStyle(node).backgroundColor);
              if (bg && bg[3] > 0) layers.push(bg);
              node = node.parentElement;
            }
            const bodyBg = parse(getComputedStyle(document.body).backgroundColor);
            let out = bodyBg && bodyBg[3] > 0 ? bodyBg.slice(0, 3) : [255, 255, 255];
            for (let i = layers.length - 1; i >= 0; i -= 1) {
              const layer = layers[i];
              if (layer[3] >= 0.99) out = layer.slice(0, 3);
              else out = blend(layer, out);
            }
            return 'rgb(' + out.map((v) => Math.round(v)).join(', ') + ')';
          };
          const active = document.querySelector('.mt2026-space-settings-nav a.active');
          if (!active) return { missing: true };
          const cs = getComputedStyle(active);
          return {
            label: (active.textContent || '').replace(/\s+/g, ' ').trim(),
            color: cs.color,
            background: opaqueBg(active),
          };
        });
        const fg = r && !r.missing ? parseCssColor(r.color) : null;
        const bg = r && !r.missing ? parseCssColor(r.background) : null;
        const contrast = fg && bg ? Math.round(cssContrast(fg, bg) * 100) / 100 : 0;
        const label = r && !r.missing ? (r.label || '').trim() : '';
        results[route] = { ...r, contrast };
        if (!r || r.missing || !label || contrast < 4.5) ok = false;
      }
      return { ok, detail: JSON.stringify(results) };
    },
  },
];
