humhub.module('modernTheme.peopleFocusGuard', function(module, require, $) {

    function isMobile() {
        return window.innerWidth <= 991;
    }

    function isPeoplePage() {
        var p = window.location.pathname || '';
        return p.indexOf('/user/people') !== -1 || p === '/people';
    }

    // ─── Autofocus suppression (MutationObserver) ─

    var suppressAutofocus = function(container) {
        if (!container) return;
        var input = container.querySelector('input[type="text"], input[type="search"], input:not([type])');
        if (input) {
            input.blur();
            return;
        }
        var observer = new MutationObserver(function() {
            var found = container.querySelector('input[type="text"], input[type="search"], input:not([type])');
            if (found) {
                found.blur();
                observer.disconnect();
            }
        });
        observer.observe(container, { childList: true, subtree: true });
        // Safety timeout
        setTimeout(function() { observer.disconnect(); }, 3000);
    };

    // ─── Module init ────────────────────────────────────────────────────────────

    var init = function() {
        var searchPanel = document.querySelector('.mt2026-people-panel .mt2026-people-search-panel')
            || document.querySelector('.mt2026-people-search-panel')
            || (function() { var f = document.querySelector('form.form-search'); return f ? f.closest('.panel-body') : null; })();
        if (searchPanel) {
            suppressAutofocus(searchPanel);
        }

        if (!isPeoplePage() || !isMobile()) {
            return;
        }

        // Belt-and-suspenders: blur any search input that cards.js may have focused.
        // Also remove mt2026-keyboard-open — mobileKeyboardFix.js sets it speculatively
        // on focusin (before the viewport actually shrinks), so the nav bar disappears
        // on page load.  Removing it here restores the nav immediately after the blur.
        setTimeout(function() {
            var a = document.activeElement;
            if (a && $(a).closest('form.form-search').length) { a.blur(); }
            $('body').removeClass('mt2026-keyboard-open');
        }, 200);
    };

    module.initOnPjaxLoad = true;
    module.export({ init: init });
});
