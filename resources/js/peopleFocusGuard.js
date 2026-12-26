humhub.module('modernTheme.peopleFocusGuard', function(module, require, $) {

    var FILTER_SELECTOR = '#spacedirectoryfilters-keyword, #peoplefilters-keyword, #modulefilters-keyword';
    var AUTOFOCUS_SELECTOR = '.filter-menu input[autofocus], form.form-search input[autofocus]';
    var userInteracted = false;
    var timers = [];

    function isMobile() {
        return window.innerWidth <= 991;
    }

    function isPeoplePage() {
        var p = window.location.pathname || '';
        return p.indexOf('/user/people') !== -1 || p === '/people';
    }

    var markInteraction = function() {
        userInteracted = true;
    };

    var removeAutofocusAttrs = function() {
        var nodes = document.querySelectorAll(FILTER_SELECTOR + ', ' + AUTOFOCUS_SELECTOR);
        Array.prototype.forEach.call(nodes, function(input) {
            if (input.hasAttribute('autofocus')) {
                input.setAttribute('data-mt2026-autofocus', '1');
                input.removeAttribute('autofocus');
            }
        });
    };

    var blurInitialFilterFocus = function() {
        if (userInteracted) {
            return;
        }
        var active = document.activeElement;
        if (!active || active === document.body || !active.matches) {
            return;
        }
        var isFilterInput = active.matches(FILTER_SELECTOR);
        var isScopedAutofocus = active.matches('.filter-menu input, form.form-search input')
            && (active.getAttribute('data-mt2026-autofocus') === '1' || active.matches(AUTOFOCUS_SELECTOR));
        if (isFilterInput || isScopedAutofocus) {
            active.blur();
        }
    };

    // Blur filter inputs that core autofocuses on load/pjax at every viewport width.
    var suppressInitialFocus = function() {
        removeAutofocusAttrs();
        blurInitialFilterFocus();
        [0, 100, 300].forEach(function(ms) {
            timers.push(window.setTimeout(blurInitialFilterFocus, ms));
        });
    };

    var init = function() {
        userInteracted = false;
        document.removeEventListener('pointerdown', markInteraction, true);
        document.removeEventListener('touchstart', markInteraction, true);
        document.removeEventListener('keydown', markInteraction, true);
        document.addEventListener('pointerdown', markInteraction, true);
        document.addEventListener('touchstart', markInteraction, true);
        document.addEventListener('keydown', markInteraction, true);

        suppressInitialFocus();

        if (!isPeoplePage() || !isMobile()) {
            return;
        }

        // Belt-and-suspenders: blur any search input that cards.js may have focused.
        // Also remove mt2026-keyboard-open — mobileKeyboardFix.js sets it speculatively
        // on focusin (before the viewport actually shrinks), so the nav bar disappears
        // on page load.  Removing it here restores the nav immediately after the blur.
        timers.push(window.setTimeout(function() {
            if (userInteracted) {
                return;
            }
            var a = document.activeElement;
            if (a && $(a).closest('form.form-search').length) { a.blur(); }
            $('body').removeClass('mt2026-keyboard-open');
        }, 200));
    };

    var unload = function() {
        timers.forEach(function(t) { window.clearTimeout(t); });
        timers = [];
        document.removeEventListener('pointerdown', markInteraction, true);
        document.removeEventListener('touchstart', markInteraction, true);
        document.removeEventListener('keydown', markInteraction, true);
    };

    module.initOnPjaxLoad = true;
    module.export({ init: init, unload: unload });
});
