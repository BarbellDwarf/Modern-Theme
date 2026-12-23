(function() {
    'use strict';

    const ModalFocusFix = {
        previouslyFocused: null,
        bound: false,
        focusableSelector: 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',

        init() {
            if (this.bound) return;
            this.bound = true;
            this.bindModalEvents();
        },

        getFocusableElements(modal) {
            return Array.from(modal.querySelectorAll(this.focusableSelector))
                .filter(el => {
                    if (el.disabled || el.getAttribute('aria-hidden') === 'true') return false;
                    if (el.type === 'hidden') return false;
                    const style = window.getComputedStyle(el);
                    if (style.display === 'none' || style.visibility === 'hidden') return false;
                    return el.getClientRects().length > 0;
                });
        },

        trapFocus(e, modal) {
            const focusable = this.getFocusableElements(modal);
            if (focusable.length === 0) return;

            const first = focusable[0];
            const last = focusable[focusable.length - 1];

            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        },

        closeTopModal() {
            const modals = Array.from(document.querySelectorAll('.modal.show'));
            if (!modals.length) return false;
            const modal = modals[modals.length - 1];
            if (window.bootstrap && bootstrap.Modal) {
                bootstrap.Modal.getOrCreateInstance(modal).hide();
            } else {
                const close = modal.querySelector('[data-bs-dismiss="modal"], .close, [data-dismiss="modal"]');
                if (close) close.click();
                else modal.classList.remove('show');
            }
            return true;
        },

        hasFloatingLayer() {
            var layers = document.querySelectorAll('.select2-container--open .select2-dropdown, .dropdown-menu.show, .ui-datepicker, .ProseMirror-menu-dropdown[aria-expanded="true"]');
            for (var i = 0; i < layers.length; i++) {
                var el = layers[i];
                var cs = window.getComputedStyle(el);
                if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') <= 0.02) continue;
                var r = el.getBoundingClientRect();
                if (r.width > 1 && r.height > 1) return true;
            }
            return false;
        },

        bindModalEvents() {
            document.addEventListener('show.bs.modal', (e) => {
                this.previouslyFocused = document.activeElement;
                const modal = e.target;
                setTimeout(() => {
                    const focusable = this.getFocusableElements(modal);
                    if (focusable.length > 0) {
                        focusable[0].focus();
                    } else {
                        if (!modal.hasAttribute('tabindex')) modal.setAttribute('tabindex', '-1');
                        modal.focus();
                    }
                }, 100);
            });

            document.addEventListener('shown.bs.modal', (e) => {
                const modal = e.target;
                const handler = (ev) => this.trapFocus(ev, modal);
                modal.addEventListener('keydown', handler);
                modal._focusTrapHandler = handler;
            });

            document.addEventListener('hide.bs.modal', (e) => {
                const modal = e.target;
                if (modal._focusTrapHandler) {
                    modal.removeEventListener('keydown', modal._focusTrapHandler);
                    delete modal._focusTrapHandler;
                }
            });

            document.addEventListener('hidden.bs.modal', () => {
                if (this.previouslyFocused && this.previouslyFocused.focus) {
                    this.previouslyFocused.focus();
                    this.previouslyFocused = null;
                }
            });

            document.addEventListener('keydown', (e) => {
                if (e.key !== 'Escape') return;
                if (this.hasFloatingLayer()) return;
                if (document.querySelector('.modal.show')) {
                    if (this.closeTopModal()) {
                        e.preventDefault();
                    }
                }
            });
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => ModalFocusFix.init());
    } else {
        ModalFocusFix.init();
    }
})();

// Async modals (e.g. New message) may populate content after Bootstrap's
// show.bs.modal timeout, leaving focus on the modal container. Move focus to
// the first visible form field when content becomes available.
(function () {
    'use strict';
    var selector = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    function focusables(modal) {
        return Array.prototype.slice.call(modal.querySelectorAll(selector)).filter(function (el) {
            var cs = window.getComputedStyle(el);
            return !el.disabled &&
                el.getAttribute('aria-hidden') !== 'true' &&
                el.type !== 'hidden' &&
                cs.display !== 'none' &&
                cs.visibility !== 'hidden' &&
                el.getClientRects().length > 0;
        });
    }
    function focusInitial(modal) {
        if (!modal || !modal.classList.contains('show')) return false;
        var active = document.activeElement;
        var activeControl = active && active !== modal && modal.contains(active) &&
            active.matches(selector) && focusables(modal).indexOf(active) !== -1;
        if (activeControl && !active.classList.contains('btn-close') && !active.hasAttribute('data-bs-dismiss')) {
            return true;
        }
        var list = focusables(modal);
        if (!list.length) return false;
        var field = list.filter(function (el) {
            return /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) &&
                el.type !== 'hidden' && el.type !== 'checkbox' && el.type !== 'radio';
        })[0];
        (field || list[0]).focus();
        return true;
    }
    function stopObserving(modal) {
        if (modal && modal._mtFocusObserver) {
            modal._mtFocusObserver.disconnect();
            modal._mtFocusObserver = null;
        }
    }
    document.addEventListener('shown.bs.modal', function (e) {
        var modal = e.target;
        if (!modal) return;
        stopObserving(modal);
        if (focusInitial(modal)) return;
        if (!window.MutationObserver) return;
        var observer = new MutationObserver(function () {
            if (focusInitial(modal)) stopObserving(modal);
        });
        modal._mtFocusObserver = observer;
        observer.observe(modal, { childList: true, subtree: true });
        window.setTimeout(function () {
            if (modal._mtFocusObserver === observer) {
                focusInitial(modal);
                stopObserving(modal);
            }
        }, 1500);
    });
    document.addEventListener('hide.bs.modal', function (e) {
        stopObserving(e.target);
    });
})();

// Krajee timepicker intercepts Tab to cycle its own hour/minute/meridian
// units and traps focus. Stop only its handler so native Tab moves on.
(function () {
    'use strict';
    document.addEventListener('keydown', function (e) {
        if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey) return;
        var target = e.target;
        if (!target || !target.closest || !target.matches('input[data-krajee-timepicker]')) return;
        e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    }, true);
})();

// Round 7: capture Escape before Select2's focused search field can consume/open it.
(function () {
    'use strict';
    function hasVisibleFloatingLayer() {
        var layers = document.querySelectorAll('.select2-container--open .select2-dropdown, .dropdown-menu.show, .ui-datepicker, .ProseMirror-menu-dropdown[aria-expanded="true"]');
        for (var i = 0; i < layers.length; i++) {
            var el = layers[i];
            var cs = window.getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') <= 0.02) continue;
            var r = el.getBoundingClientRect();
            if (r.width > 1 && r.height > 1) return true;
        }
        return false;
    }
    document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape' && e.key !== 'Esc') return;
        var modal = document.querySelector('.modal.show');
        if (!modal) return;
        if (hasVisibleFloatingLayer()) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (window.bootstrap && window.bootstrap.Modal) {
            var instance = window.bootstrap.Modal.getInstance(modal) || window.bootstrap.Modal.getOrCreateInstance(modal);
            if (instance) {
                instance.hide();
                return;
            }
        }
        modal.classList.remove('show');
        modal.style.display = 'none';
        modal.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('modal-open');
        var backdrop = document.querySelector('.modal-backdrop');
        if (backdrop && backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    }, true);
})();
