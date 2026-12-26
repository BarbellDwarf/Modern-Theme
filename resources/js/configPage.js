humhub.module('modernTheme.configPage', function(module, require, $) {
    'use strict';

    var scrollKey = 'mt2026-config-scroll';

    function setActiveTab(trigger) {
        var list = trigger.closest('[role="tablist"]');
        if (!list) return;
        var triggers = list.querySelectorAll('[data-bs-toggle="tab"]');
        Array.prototype.forEach.call(triggers, function(btn) {
            var targetSelector = btn.getAttribute('data-bs-target');
            var target = targetSelector ? document.querySelector(targetSelector) : null;
            var selected = btn === trigger;
            btn.classList.toggle('active', selected);
            btn.setAttribute('aria-selected', selected ? 'true' : 'false');
            btn.setAttribute('tabindex', selected ? '0' : '-1');
            if (target) {
                target.classList.toggle('active', selected);
                target.classList.toggle('show', selected);
            }
        });
    }

    function getHashPane() {
        var hash = window.location.hash;
        if (!hash || !/^#[A-Za-z0-9_-]+$/.test(hash)) return null;
        var pane = document.getElementById(hash.slice(1));
        return pane && pane.classList.contains('tab-pane') ? pane : null;
    }

    function activateHashTab() {
        var pane = getHashPane();
        if (!pane) return false;
        var trigger = document.querySelector('[data-bs-target="#' + pane.id + '"]');
        if (!trigger) return false;
        if (!pane.classList.contains('active')) {
            setActiveTab(trigger);
        }
        return true;
    }

    function clearSavedScroll() {
        try {
            sessionStorage.removeItem(scrollKey);
        } catch (err) {}
    }

    function restoreSavedScroll(final) {
        var raw = null;
        try {
            raw = sessionStorage.getItem(scrollKey);
        } catch (err) {
            return;
        }
        if (!raw) return;
        var data = null;
        try {
            data = JSON.parse(raw);
        } catch (err) {
            clearSavedScroll();
            return;
        }
        if (!data || typeof data.y !== 'number' || !isFinite(data.y)) {
            clearSavedScroll();
            return;
        }
        var activePane = document.querySelector('.mt2026-config-tab-content .tab-pane.active');
        var hashPane = getHashPane();
        var hashActive = !!(hashPane && hashPane.classList.contains('active'));
        var tabMatches = !!(data.tab && activePane && activePane.id === data.tab);
        if (!hashActive && !tabMatches) {
            if (final) clearSavedScroll();
            return;
        }
        window.scrollTo(0, data.y);
        if (final) clearSavedScroll();
    }

    function scheduleScrollRestore() {
        activateHashTab();
        restoreSavedScroll(false);
        requestAnimationFrame(function() {
            restoreSavedScroll(false);
        });
        setTimeout(function() {
            restoreSavedScroll(true);
        }, 150);
    }

    function onSubmit(event) {
        var form = event.target;
        if (!form || !form.closest || !form.closest('.mt2026-config-tabs')) return;
        var pane = form.closest('.tab-pane');
        try {
            sessionStorage.setItem(scrollKey, JSON.stringify({
                y: window.scrollY,
                tab: pane ? pane.id : ''
            }));
        } catch (err) {}
    }

    function onClick(event) {
        var target = event.target && event.target.closest ? event.target : event.target.parentElement;
        if (!target || !target.closest) return;

        var apply = target.closest('.mt2026-apply-palette-btn');
        if (apply) {
            event.preventDefault();
            var form = apply.closest('form');
            var confirmBox = form ? form.querySelector('.mt2026-palette-confirm-actions') : null;
            if (confirmBox) {
                apply.hidden = true;
                confirmBox.hidden = false;
            }
            return;
        }

        var cancel = target.closest('.mt2026-cancel-palette-btn');
        if (cancel) {
            event.preventDefault();
            var cancelForm = cancel.closest('form');
            var cancelBox = cancelForm ? cancelForm.querySelector('.mt2026-palette-confirm-actions') : null;
            var applyBtn = cancelForm ? cancelForm.querySelector('.mt2026-apply-palette-btn') : null;
            if (cancelBox && applyBtn) {
                cancelBox.hidden = true;
                applyBtn.hidden = false;
            }
        }
    }

    function init() {
        if (!document.querySelector('.mt2026-config-tabs')) return;

        activateHashTab();

        if (document.readyState === 'complete') {
            setTimeout(scheduleScrollRestore, 0);
        } else {
            window.addEventListener('load', scheduleScrollRestore, { once: true });
        }

        window.removeEventListener('submit', onSubmit, true);
        window.addEventListener('submit', onSubmit, true);
        document.removeEventListener('click', onClick);
        document.addEventListener('click', onClick);
    }

    function unload() {
        window.removeEventListener('submit', onSubmit, true);
        document.removeEventListener('click', onClick);
    }

    module.initOnPjaxLoad = true;
    module.export({ init: init, unload: unload });
});
