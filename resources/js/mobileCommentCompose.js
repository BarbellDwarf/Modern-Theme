humhub.module('modernTheme.mobileCommentCompose', function(module, require, $) {

    var submittingForms = new Map();
    var submitTimers = new Map();
    var transitionTimers = new Map();
    var SHOW_TRANSITION_MS = 400;
    var HIDE_TRANSITION_MS = 300;

    var isHidden = function(el) {
        return el.classList.contains('d-none') || window.getComputedStyle(el).display === 'none';
    };

    var closestElement = function(node, selector) {
        if (!node) return null;
        var el = (node.nodeType === 1) ? node : node.parentElement;
        if (!el || typeof el.closest !== 'function') return null;
        return el.closest(selector);
    };

    var getComposeForm = function(container) {
        if (!container) return null;
        for (var i = 0; i < container.children.length; i++) {
            var child = container.children[i];
            if (child.classList && child.classList.contains('comment_create')) {
                return child;
            }
        }
        return null;
    };

    var getEntryContainer = function(triggerEl) {
        if (!triggerEl) return null;
        var actionTarget = triggerEl.getAttribute('data-action-target');
        if (actionTarget && actionTarget.charAt(0) === '#') {
            var targeted = document.querySelector(actionTarget);
            if (targeted) return targeted;
        }
        var entry = triggerEl.closest('.wall-entry, .stream-entry');
        if (!entry) return null;
        var containers = entry.querySelectorAll('.comment-container');
        for (var i = 0; i < containers.length; i++) {
            var container = containers[i];
            if (!container.closest('.nested-comments-root')) return container;
        }
        return containers.length ? containers[0] : null;
    };

    var focusCompose = function(form) {
        if (!form) return;
        var target = form.querySelector('.ProseMirror[contenteditable="true"], [contenteditable="true"], textarea, input[type="text"]');
        if (!target) return;
        try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
    };

    var bringComposerAboveNav = function(form) {
        if (!form || !form.isConnected) return;
        var obstruction = 0;
        document.querySelectorAll('#mt2026-mobile-nav, .mobile-bottom-nav').forEach(function(nav) {
            var cs = window.getComputedStyle(nav);
            if (cs.display === 'none' || cs.visibility === 'hidden') return;
            var navRect = nav.getBoundingClientRect();
            if (navRect.height <= 0 || navRect.width <= 0) return;
            obstruction = Math.max(obstruction, window.innerHeight - navRect.top);
        });
        var rect = form.getBoundingClientRect();
        if (rect.height <= 0) return;
        var delta = rect.bottom - (window.innerHeight - obstruction - 8);
        if (delta > 0) window.scrollBy(0, delta);
    };

    var showCompose = function(form) {
        if (!form) return;
        if (transitionTimers.has(form)) {
            clearTimeout(transitionTimers.get(form));
            transitionTimers.delete(form);
        }
        var isAlreadyVisible = form.classList.contains('show-on-mobile')
            && form.style.maxHeight !== '0px'
            && form.style.maxHeight !== '0';
        if (isAlreadyVisible) {
            focusCompose(form);
            bringComposerAboveNav(form);
            return;
        }
        form.classList.remove('d-none');
        form.classList.add('show-on-mobile');
        form.style.display = '';
        form.style.opacity = '0';
        form.style.maxHeight = '0';
        form.style.overflow = 'hidden';
        form.style.transition = 'opacity 0.25s ease, max-height 0.35s ease';
        void form.offsetHeight;
        form.style.opacity = '1';
        form.style.maxHeight = '300px';
        bringComposerAboveNav(form);
        setTimeout(function() {
            form.style.transition = '';
            focusCompose(form);
            bringComposerAboveNav(form);
        }, SHOW_TRANSITION_MS);
    };

    var hideCompose = function(form) {
        if (!form) return;
        if (transitionTimers.has(form)) {
            clearTimeout(transitionTimers.get(form));
            transitionTimers.delete(form);
        }
        form.style.transition = 'opacity 0.15s ease, max-height 0.25s ease';
        form.style.opacity = '0';
        form.style.maxHeight = '0';
        form.style.overflow = 'hidden';
        var timer = setTimeout(function() {
            form.classList.remove('show-on-mobile');
            form.classList.add('d-none');
            form.style.transition = '';
            form.style.opacity = '';
            form.style.maxHeight = '';
            form.style.overflow = '';
            transitionTimers.delete(form);
        }, HIDE_TRANSITION_MS);
        transitionTimers.set(form, timer);
    };

    var recentlyShownForms = new Set();

    var _mq;
    var _mqHandler;
    var _initialized = false;

    var syncContainers = function() {
        document.querySelectorAll('.comment-container').forEach(function(container) {
            var form = getComposeForm(container);
            if (!form) return;
            var isContainerHidden = isHidden(container);
            var isSubmitting = submittingForms.has(form);
            var wasRecentlyShown = recentlyShownForms.has(form);
            if (isContainerHidden && !isSubmitting && !wasRecentlyShown) {
                hideCompose(form);
            }
        });
    };

    var nestedRootCount = function(el) {
        var count = 0;
        var p = el && el.parentElement;
        while (p) {
            if (p.classList && p.classList.contains('nested-comments-root')) count++;
            p = p.parentElement;
        }
        return count;
    };

    var showForTrigger = function(triggerEl, collapsing) {
        var actionClick = triggerEl && triggerEl.getAttribute && triggerEl.getAttribute('data-action-click');
        if (actionClick && actionClick.indexOf('comment.reply') !== -1) return;
        if (triggerEl && (triggerEl.classList.contains('comment-reply-link') || triggerEl.classList.contains('reply-comment-link'))) return;
        if (collapsing) {
            setTimeout(syncContainers, 450);
            return;
        }

        var clickTarget = triggerEl && triggerEl.getAttribute && triggerEl.getAttribute('data-action-click-target');
        var expanded = clickTarget && document.querySelector(clickTarget);
        var container;
        if (expanded) {
            // HumHub allows one nested reply level: deeper reply links open the
            // parent comment's composer instead of the hidden child container.
            container = nestedRootCount(expanded) >= 2
                ? (expanded.closest('.comment') && expanded.closest('.comment').closest('.comment-container'))
                : expanded;
        } else {
            container = getEntryContainer(triggerEl);
        }
        if (!container) return;
        if (container.classList && container.classList.contains('d-none')) {
            // Core normally removes this; keep the reply container reachable.
            container.classList.remove('d-none');
        }
        var form = getComposeForm(container);
        if (!form) return;
        recentlyShownForms.add(form);
        setTimeout(function() { recentlyShownForms.delete(form); }, 2000);
        showCompose(form);
    };

    var clickHandler = function(ev) {
        var trigger = closestElement(ev.target,
            '[data-action-click*="comment.toggleComment"], '
            + '[data-action-click="ui.modal.load"][data-action-url*="/comment/comment/show"], '
            + '.comment-link'
        );
        if (!trigger) return;
        var collapsing = false;
        try {
            var targetSelector = trigger.getAttribute('data-action-click-target');
            var target = targetSelector && document.querySelector(targetSelector);
            if (target && !target.classList.contains('d-none')) {
                var form = getComposeForm(target);
                if (form) {
                    var rect = form.getBoundingClientRect();
                    collapsing = rect.height > 0 && window.getComputedStyle(form).display !== 'none';
                }
            }
        } catch (e) {
            collapsing = false;
        }
        setTimeout(function() {
            showForTrigger(trigger, collapsing);
            syncContainers();
        }, 220);
    };

    var modalHandler = function(ev) {
        if (!ev.target || ev.target.id !== 'globalModal') return;
        setTimeout(syncContainers, 120);
        setTimeout(syncContainers, 320);
    };

    var submitHandler = function(ev) {
        var form = ev.target;
        if (!form.classList.contains('comment_create')) return;
        submittingForms.set(form, true);
        var timer = setTimeout(function() {
            submittingForms.delete(form);
            submitTimers.delete(form);
            var editor = form.querySelector('.ProseMirror');
            var text = editor ? String(editor.textContent || '').replace(/\u200B/g, '').trim() : '';
            if (!text && !form.querySelector('.loading, .mt2026-comment-submitting')) {
                hideCompose(form);
            }
        }, 900);
        submitTimers.set(form, timer);
    };

    var initCore = function() {
        if (window.innerWidth >= 992) { return; }
        if (_initialized) { return; }
        _initialized = true;
        document.addEventListener('click', clickHandler, true);
        document.addEventListener('shown.bs.modal', modalHandler);
        document.addEventListener('submit', submitHandler, true);
        syncContainers();
    };

    var unloadCore = function() {
        _initialized = false;
        document.removeEventListener('click', clickHandler, true);
        document.removeEventListener('shown.bs.modal', modalHandler);
        document.removeEventListener('submit', submitHandler, true);
        submitTimers.forEach(function(timer) { clearTimeout(timer); });
        transitionTimers.forEach(function(timer) { clearTimeout(timer); });
        submitTimers.clear();
        transitionTimers.clear();
        submittingForms.clear();
        recentlyShownForms.clear();
    };

    var ensureMq = function() {
        if (_mq || typeof window.matchMedia !== 'function') return;
        _mq = window.matchMedia('(min-width: 992px)');
        _mqHandler = function(e) {
            if (e.matches) {
                unloadCore();
            } else {
                initCore();
            }
        };
        if (_mq.addEventListener) {
            _mq.addEventListener('change', _mqHandler);
        } else if (_mq.addListener) {
            _mq.addListener(_mqHandler);
        }
    };

    var init = function() {
        ensureMq();
        initCore();
    };

    var unload = function() {
        unloadCore();
    };

    ensureMq();

    module.initOnPjaxLoad = true;
    module.export({ init: init, unload: unload });
});
