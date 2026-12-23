'use strict';

const lib = require('./lib');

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
module.exports = [
  {
    id: 'UI-0001',
    route: '/mail/mail/index',
    widths: [320],
    check: async (page) => {
      // The harness opens 320px at 320x844; this finding is about the 320x640 phone viewport.
      await page.setViewportSize({ width: 320, height: 640 });
      await lib.gotoRoute(page, '/mail/mail/index');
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
        ok: r.scrolls && r.footerBottom <= r.contentBottom + 1 && r.sendOk && r.cancelOk && closed === 0 && active === 'mail-conversation-create-button',
        detail: JSON.stringify({ ...r, closed, active }),
      };
    },
  },
];

