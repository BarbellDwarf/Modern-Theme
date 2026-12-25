humhub.module('modernTheme.mobileKeyboardFix', function(module, require, $) {
    var initialized = false;

    // HumHub uses ProseMirror for rich-text editing (.ProseMirror[contenteditable="true"]).
    // The legacy .ql-editor (Quill) selector is replaced with the correct ProseMirror class.
    var SELECTORS = [
        'input[type="text"]',
        'input[type="email"]',
        'input[type="search"]',
        'input[type="url"]',
        'input[type="password"]',
        'input[type="number"]',
        'input[type="tel"]',
        'input[type="date"]',
        'input[type="time"]',
        'textarea',
        '.ProseMirror',
        '[contenteditable="true"]'
    ].join(', ');

    function getViewportState() {
        if (window.visualViewport) {
            var vv = window.visualViewport;
            return {
                top: vv.offsetTop,
                bottom: vv.offsetTop + vv.height,
                height: vv.height,
                offsetTop: vv.offsetTop
            };
        }
        return {
            top: 0,
            bottom: window.innerHeight,
            height: window.innerHeight,
            offsetTop: 0
        };
    }

    // The keyboard height is measured against the tallest recent non-editing
    // viewport height. Android Chrome shrinks window.innerHeight when the
    // keyboard opens; iOS Safari keeps innerHeight and shrinks
    // visualViewport.height only, so the smaller of the two is used.
    var baselineHeight = 0;

    function effectiveVisibleHeight() {
        var h = window.innerHeight;
        if (window.visualViewport) {
            h = Math.min(h, window.visualViewport.height);
        }
        return h;
    }

    function refreshBaselineHeight() {
        var active = document.activeElement;
        var editing = !!(active && active.matches && active.matches(SELECTORS));
        if (editing) {
            return;
        }
        var h = effectiveVisibleHeight();
        if (h > baselineHeight) {
            baselineHeight = h;
        }
    }

    function isKeyboardHeight() {
        return !!baselineHeight && (baselineHeight - effectiveVisibleHeight()) > 100;
    }

    function updateKbHeightVar(open) {
        var kb = 0;
        if (open && baselineHeight) {
            kb = Math.max(0, baselineHeight - effectiveVisibleHeight());
        }
        document.documentElement.style.setProperty('--mt2026-kb-height', kb + 'px');
    }

    function isMobile() {
        return window.innerWidth <= 991;
    }

    function isMailComposerElement(el) {
        return !!(el && el.closest && el.closest('#mail-conversation-root .mail-message-form, #mail-conversation-root .mt2026-mail-composer-dock'));
    }

    // Set --vvh CSS variable on :root so CSS can react to visual viewport height
    // (e.g. modal max-height when keyboard is open on iOS).
    function updateVvhVar() {
        var h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
        document.documentElement.style.setProperty('--vvh', h + 'px');
    }

    function isScrollableNode(node) {
        if (!node || node === document.body || node === document.documentElement) {
            return false;
        }
        var style = window.getComputedStyle(node);
        var overflowY = style.overflowY;
        return (overflowY === 'auto' || overflowY === 'scroll') && (node.scrollHeight > node.clientHeight + 1);
    }

    // Walk up the DOM looking for a scrollable container.
    // Prefer .modal-content on mobile (modals scroll their own body).
    function findScrollContainer(el) {
        var node = el.parentElement;
        while (node && node !== document.body && node !== document.documentElement) {
            // Prefer modal content container — it's the right scroll parent on mobile
            if (node.classList && node.classList.contains('modal-content')) {
                return node;
            }
            if (isScrollableNode(node)) {
                return node;
            }
            node = node.parentElement;
        }
        return window;
    }

    function scrollIntoSafeView(el) {
        if (!el || !isMobile()) {
            return;
        }

        // Mail fullscreen manages its own chat/composer layout. Extra smooth-scroll
        // corrections here fight the OS keyboard animation and make the composer stutter.
        if (isMailComposerElement(el)) {
            return;
        }

        // Only act when this element (or one of its children for contenteditable) is still active
        var active = document.activeElement;
        var stillActive = active === el || (el.contains && el.contains(active));
        if (!stillActive) {
            return;
        }

        var viewport = getViewportState();
        // Visual viewport bounds in layout-viewport coordinates. iOS moves
        // visualViewport.offsetTop when the page pans with the keyboard open,
        // so comparing against height alone puts the safe area in the wrong place.
        var safeBottom = viewport.bottom - 28;
        var safeTop = viewport.top + 12;

        // For contenteditable elements (ProseMirror), prefer scrolling the cursor
        // into view using the browser-native method first, then do manual correction.
        if (el.isContentEditable) {
            try {
                var sel = window.getSelection();
                if (sel && sel.rangeCount > 0) {
                    var range = sel.getRangeAt(0);
                    var cursorRect = range.getBoundingClientRect();
                    if (cursorRect.height > 0) {
                        // Use cursor position for scroll target
                        if (cursorRect.bottom > safeBottom) {
                            window.scrollBy({ top: cursorRect.bottom - safeBottom + 12, behavior: 'smooth' });
                        } else if (cursorRect.top < safeTop) {
                            window.scrollBy({ top: cursorRect.top - safeTop - 12, behavior: 'smooth' });
                        }
                        return;
                    }
                }
            } catch (e) { /* selection API not available */ }
        }

        var targetRect = el.getBoundingClientRect();
        var container = findScrollContainer(el);

        if (container !== window) {
            // Scroll within the container (e.g. .modal-content)
            var containerRect = container.getBoundingClientRect();
            var visibleTop = Math.max(containerRect.top, safeTop);
            var visibleBottom = Math.min(containerRect.bottom, safeBottom);

            if (targetRect.bottom > visibleBottom) {
                container.scrollBy({ top: targetRect.bottom - visibleBottom + 12, behavior: 'smooth' });
                return;
            }
            if (targetRect.top < visibleTop) {
                container.scrollBy({ top: targetRect.top - visibleTop - 12, behavior: 'smooth' });
            }
            return;
        }

        // Fallback: scroll the page
        if (targetRect.bottom > safeBottom) {
            window.scrollBy({ top: targetRect.bottom - safeBottom + 12, behavior: 'smooth' });
            return;
        }
        if (targetRect.top < safeTop) {
            window.scrollBy({ top: targetRect.top - safeTop - 12, behavior: 'smooth' });
        }
    }

    function bindKeyboardSafeScroll() {
        if (initialized) {
            return;
        }

        initialized = true;

        // Initialise viewport state immediately
        baselineHeight = effectiveVisibleHeight();
        updateVvhVar();

        var setKeyboardState = function(forceOpen) {
            var active = document.activeElement;
            var hasEditableFocus = !!(active && active.matches && active.matches(SELECTORS));
            var isMailComposerFocus = isMailComposerElement(active);
            var isMailFullscreen = document.body.classList.contains('mt2026-mail-fullscreen');

            // Mail fullscreen has its own fixed composer/nav layout. Toggling the
            // global keyboard-open class during visualViewport animation causes
            // bottom-edge jitter on some Android devices.
            if (isMailFullscreen && isMailComposerFocus) {
                $('body').removeClass('mt2026-keyboard-open');
                updateKbHeightVar(false);
                return;
            }

            var open = typeof forceOpen === 'boolean'
                ? forceOpen
                : (hasEditableFocus && isKeyboardHeight());

            $('body').toggleClass('mt2026-keyboard-open', open);
            updateKbHeightVar(open);
        };

        $(document).on('focusin.mt2026Keyboard', SELECTORS, function() {
            var el = this;
            // Prefer viewport-driven detection when available to avoid sticky
            // keyboard-open state on mobile browsers that keep contenteditable focused.
            if (window.visualViewport) {
                setKeyboardState();
                setTimeout(setKeyboardState, 120);
            } else {
                setKeyboardState(true);
            }
            // Scroll after keyboard animation: 300ms (Android), 400ms (iOS), 600ms (safety)
            setTimeout(function() { scrollIntoSafeView(el); }, 300);
            setTimeout(function() { scrollIntoSafeView(el); }, 600);
        });

        $(document).on('input.mt2026Keyboard', SELECTORS, function() {
            var el = this;
            setTimeout(function() { scrollIntoSafeView(el); }, 0);
        });

        $(document).on('focusout.mt2026Keyboard', SELECTORS, function() {
            setTimeout(function() {
                var active = document.activeElement;
                var stillTyping = active && active.matches && active.matches(SELECTORS);
                if (!stillTyping) {
                    setKeyboardState();
                }
            }, 50);
        });

        // Some mobile browsers keep contenteditable focused after tapping outside,
        // which can leave .mt2026-keyboard-open stuck and hide the bottom nav.
        // Re-evaluate keyboard state shortly after outside taps.
        $(document).on('touchstart.mt2026Keyboard mousedown.mt2026Keyboard', function(evt) {
            var target = evt.target;
            if (!target || !target.closest) {
                return;
            }

            if (target.closest(SELECTORS)) {
                return;
            }

            setTimeout(function() {
                var active = document.activeElement;
                var stillTyping = active && active.matches && active.matches(SELECTORS);
                if (!stillTyping) {
                    setKeyboardState(false);
                } else {
                    setKeyboardState();
                }
            }, 120);
        });

        // Extra safety: keep keyboard/nav state in sync across viewport/layout changes.
        window.addEventListener('resize', function() {
            refreshBaselineHeight();
            setKeyboardState();
        });
        window.addEventListener('orientationchange', function() {
            setTimeout(function() {
                baselineHeight = effectiveVisibleHeight();
                setKeyboardState();
            }, 250);
        });

        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', function() {
                updateVvhVar();
                refreshBaselineHeight();

                if (document.body.classList.contains('mt2026-mail-fullscreen') && window.scrollY) {
                    window.scrollTo(0, 0);
                }

                if (window.innerWidth > 991) {
                    setKeyboardState(false);
                    return;
                }

                setKeyboardState();

                var el = document.activeElement;
                if (el && el.matches && el.matches(SELECTORS)) {
                    setTimeout(function() { scrollIntoSafeView(el); }, 80);
                    setTimeout(function() { scrollIntoSafeView(el); }, 320);
                }
            });

            // Also update on scroll (iOS Safari can fire scroll on visualViewport)
            window.visualViewport.addEventListener('scroll', function() {
                updateVvhVar();
            });
        }
    }

    function init() {
        bindKeyboardSafeScroll();
    }

    module.initOnPjaxLoad = true;
    module.export({
        init: init
    });
});
