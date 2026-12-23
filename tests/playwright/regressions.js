'use strict';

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

async function openDashboardComments(page) {
  const toggle = page.locator('.stream-entry-addons a[data-action-click="comment.toggleComment"]:visible').first();
  await toggle.waitFor({ state: 'visible', timeout: 15000 });
  if (await page.locator('.single-comment .wall-entry-controls:visible').count() === 0) {
    await toggle.click();
    await page.waitForTimeout(1200);
  }
  await page.waitForSelector('.single-comment .wall-entry-controls', { state: 'visible', timeout: 10000 });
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
          return !!h && (h === el || el.contains(h));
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
      await openMailComposeModal(page);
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
        const last = triggers[triggers.length - 1];
        let hit = false;
        if (last) {
          const lr = last.getBoundingClientRect();
          const h = document.elementFromPoint(lr.left + lr.width / 2, lr.top + lr.height / 2);
          hit = !!h && (h === last || last.contains(h) || (h.closest && h.closest('.ProseMirror-menu-trigger') === last));
        }
        return {
          body: [body.clientWidth, body.scrollWidth, rect(body)],
          field: [field.clientWidth, field.scrollWidth, rect(field)],
          menubar: menubar ? [menubar.clientWidth, menubar.scrollWidth, rect(menubar)] : null,
          triggerCount: triggers.length,
          last: last ? { rect: rect(last), cls: last.className } : null,
          hiddenDnoneVisible: [...modal.querySelectorAll('.ProseMirror-menubar .d-none')].filter((e) => getComputedStyle(e).display !== 'none').length,
          hit,
        };
      });
      const ok = r.body[1] <= r.body[0] + 1
        && r.field[1] <= r.field[0] + 1
        && r.triggerCount > 0
        && r.last && r.last.rect[4] <= r.field[2][4]
        && r.hiddenDnoneVisible === 0
        && r.hit;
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
        if (!trigger) return { missing: true };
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
      const ok = !r.missing && r.visible && r.trigger.w >= 44 && r.trigger.h >= 44 && r.overlaps.length === 0 && r.hits.length === 0;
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
          a.querySelector('a[data-action-click="comment.toggleComment"]') && a.querySelector('.mt2026-reaction-trigger'));
        if (!addon) return { missing: true };
        const comment = addon.querySelector('a[data-action-click="comment.toggleComment"]');
        const react = addon.querySelector('.mt2026-reaction-trigger');
        const count = addon.querySelector('.mt2026-reaction-count') || addon.querySelector('.mt2026-summary-link');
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
];
