humhub.module('modernTheme.stickySave', function(module, require, $) {

    'use strict';

    var ACCOUNT_FORM_PAGE = /^\/(?:user\/account(?:\/|$)|activity\/user(?:\/|$)|notification\/user(?:\/|$))/;
    var state = [];
    var updateTimer = null;
    var retryTimer = null;
    var initRetries = 0;

    var labelFor = function(el) {
        var text = el.tagName === 'INPUT' ? (el.value || '') : (el.textContent || '');
        return text.replace(/\s+/g, ' ').trim();
    };

    var isDisplayed = function(el) {
        if (!el || el.disabled) {
            return false;
        }
        var rect = el.getBoundingClientRect();
        var cs = window.getComputedStyle(el);
        return rect.width > 0 && rect.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden';
    };

    var update = function() {
        for (var i = 0; i < state.length; i++) {
            var item = state[i];
            if (!document.body.contains(item.form)) {
                continue;
            }
            var rect = item.button.getBoundingClientRect();
            item.bar.hidden = !(isDisplayed(item.button) && rect.top > window.innerHeight);
        }
    };

    var schedule = function() {
        if (updateTimer) {
            return;
        }
        updateTimer = window.setTimeout(function() {
            updateTimer = null;
            update();
        }, 30);
    };

    var teardown = function() {
        window.removeEventListener('scroll', schedule);
        window.removeEventListener('resize', schedule);
        window.removeEventListener('load', schedule);
        window.clearTimeout(updateTimer);
        window.clearTimeout(retryTimer);
        retryTimer = null;
        for (var i = 0; i < state.length; i++) {
            if (state[i].bar.parentNode) {
                state[i].bar.parentNode.removeChild(state[i].bar);
            }
        }
        state = [];
    };

    var init = function() {
        teardown();
        if (!ACCOUNT_FORM_PAGE.test(window.location.pathname || '')) {
            return;
        }

        $('#layout-content form').each(function() {
            var form = this;
            var buttons = Array.prototype.slice.call(
                form.querySelectorAll('button[type="submit"], input[type="submit"], button:not([type])')
            ).filter(function(el) {
                return /^save\b/i.test(labelFor(el));
            });
            var original = buttons.filter(isDisplayed)[0];
            if (!original) {
                return;
            }

            var bar = document.createElement('div');
            bar.className = 'mt2026-sticky-save';
            bar.hidden = true;
            var button = document.createElement('button');
            button.type = 'button';
            button.className = 'btn btn-primary mt2026-sticky-save-btn';
            button.textContent = 'Save';

            var submitting = false;
            button.addEventListener('click', function(e) {
                e.preventDefault();
                if (submitting) {
                    return;
                }
                submitting = true;
                window.setTimeout(function() { submitting = false; }, 1000);
                if (typeof form.requestSubmit === 'function') {
                    form.requestSubmit(original);
                } else {
                    original.click();
                }
            });
            bar.appendChild(button);
            document.body.appendChild(bar);
            state.push({ form: form, button: original, bar: bar });
        });

        if (!state.length) {
            if (!retryTimer && initRetries < 15) {
                initRetries++;
                retryTimer = window.setTimeout(function() {
                    retryTimer = null;
                    init();
                }, 250);
            }
            return;
        }
        initRetries = 0;
        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule);
        window.addEventListener('load', schedule);
        update();
        window.setTimeout(update, 300);
    };

    module.initOnPjaxLoad = true;
    module.export({ init: init, unload: teardown });
});
