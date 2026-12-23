/**
 * Modern Theme – Universal Dropdown Manager
 *
 * Position open Bootstrap dropdown menus as fixed layers so overflow-hidden
 * ancestors, stacking traps and fixed navigation bars cannot clip or cover them.
 */
humhub.module('modernTheme.dropdownManager', function(module, require, $) {
    'use strict';

    var active = null;
    var menuObserver = null;
    var datepickerObserver = null;

    var restoreMenu = function(menu) {
        if (!menu) return;
        var home = menu.__mt2026Home;
        if (home && menu.parentElement === document.body && home.parent) {
            if (home.next && home.next.parentNode === home.parent) {
                home.parent.insertBefore(menu, home.next);
            } else {
                home.parent.appendChild(menu);
            }
        }
        menu.__mt2026Home = null;
    };

    var resetMenu = function(menu) {
        if (!menu) return;
        restoreMenu(menu);
        $(menu).removeClass('mt2026-dropdown-fixed mt2026-dropdown-menu-front mt2026-dropdown-up');
        menu.style.removeProperty('--mt2026-dropdown-x');
        menu.style.removeProperty('--mt2026-dropdown-y');
        menu.style.removeProperty('max-height');
        menu.style.removeProperty('overflow-y');
        menu.style.removeProperty('z-index');
    };

    var findEntryAncestor = function(el) {
        return $(el).closest('.wall-entry, .stream-entry, .panel, .s-wall-entry')[0] || null;
    };

    var resolveMenu = function($target) {
        var $menu = $target.hasClass('dropdown-menu') ? $target : $target.find('.dropdown-menu').first();
        if (!$menu.length) {
            $menu = $target.closest('.dropdown, .btn-group, .nav-item.dropdown, li.dropdown').find('.dropdown-menu').first();
        }
        if (!$menu.length && $target.parent()) {
            $menu = $target.parent().find('.dropdown-menu').first();
        }
        return $menu;
    };

    var fixedOffset = function(el) {
        for (var node = el.parentElement; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
            var cs = getComputedStyle(node);
            if (cs.transform !== 'none' || cs.perspective !== 'none' || cs.filter !== 'none' || cs.backdropFilter !== 'none' || /paint|layout|strict|content/.test(cs.contain) || /transform|perspective|filter/.test(cs.willChange)) {
                var r = node.getBoundingClientRect();
                return { x: r.left, y: r.top };
            }
        }
        return { x: 0, y: 0 };
    };

    var position = function() {
        if (!active) return;
        var menu = active.menu;
        var toggle = active.toggle;
        if (!menu || !toggle) return;

        var vw = window.innerWidth;
        var vh = window.innerHeight;
        var gutter = 8;
        var w = menu.offsetWidth;
        var h = menu.offsetHeight;
        var toggleRect = toggle.getBoundingClientRect();
        var nav = document.querySelector('.mobile-bottom-nav');
        var navVisible = nav && getComputedStyle(nav).display !== 'none'
            && nav.getBoundingClientRect().height > 0
            && nav.getBoundingClientRect().top < vh;
        var bottomLimit = (navVisible ? nav.getBoundingClientRect().top : vh) - gutter;
        var topbar = document.querySelector('#topbar');
        var topLimit = gutter;
        if (topbar && getComputedStyle(topbar).display !== 'none') {
            var topbarRect = topbar.getBoundingClientRect();
            if (topbarRect.height > 0 && topbarRect.bottom < vh / 2) {
                topLimit = Math.max(gutter, topbarRect.bottom + 4);
            }
        }
        var available = Math.max(120, bottomLimit - topLimit);

        menu.style.removeProperty('max-height');
        menu.style.removeProperty('overflow-y');
        if (h > available) {
            menu.style.maxHeight = available + 'px';
            menu.style.overflowY = 'auto';
            h = Math.min(h, available);
        }

        var left = Math.min(Math.max(toggleRect.left, gutter), Math.max(gutter, vw - w - gutter));
        var below = toggleRect.bottom + 4;
        var above = toggleRect.top - h - 4;
        var y;
        if (below + h <= bottomLimit) {
            y = below;
        } else if (above >= topLimit) {
            y = above;
        } else if (bottomLimit - below >= above - topLimit) {
            y = Math.max(topLimit, bottomLimit - h);
        } else {
            y = Math.min(Math.max(topLimit, above), Math.max(topLimit, bottomLimit - h));
        }

        var offset = fixedOffset(menu);
        menu.style.setProperty('--mt2026-dropdown-x', Math.round(left - offset.x) + 'px');
        menu.style.setProperty('--mt2026-dropdown-y', Math.round(y - offset.y) + 'px');
    };

    var activeSelect2 = null;
    var lastDateInput = null;
    var datepickerClass = 'mt2026-datepicker-fixed';
    var select2Class = 'mt2026-select2-fixed';
    var listboxObserver = null;
    var suppressEscapeKeyup = false;

    function fixSelect2Aria(dropdown, container) {
        if (!dropdown) return;
        var combobox = container ? container.querySelector('.select2-selection[role="combobox"]') : null;
        var listbox = dropdown.querySelector('.select2-results__options, [role="listbox"]');
        if (combobox && listbox && listbox.id) {
            combobox.setAttribute('aria-controls', listbox.id);
        }
        if (listbox) {
            Array.prototype.forEach.call(listbox.querySelectorAll(':scope > [role="alert"]'), function(el) {
                el.setAttribute('role', 'option');
                el.setAttribute('aria-disabled', 'true');
            });
        }
    }

    function limits() {
        var vw = window.innerWidth || document.documentElement.clientWidth;
        var vh = window.innerHeight || document.documentElement.clientHeight;
        var topbar = document.getElementById('topbar');
        var nav = document.querySelector('.mobile-bottom-nav');
        var topLimit = 8;
        if (topbar) {
            var tr = topbar.getBoundingClientRect();
            if (tr.height > 0 && tr.bottom < vh * 0.6) topLimit = tr.bottom + 4;
        }
        var bottomLimit = vh - 8;
        if (nav) {
            var nr = nav.getBoundingClientRect();
            var ns = getComputedStyle(nav);
            if (nr.height > 0 && nr.top > vh * 0.4 && ns.display !== 'none' && ns.visibility !== 'hidden') {
                bottomLimit = nr.top - 8;
            }
        }
        return { vw: vw, vh: vh, topLimit: topLimit, bottomLimit: bottomLimit, gutter: 8 };
    }

    function contextZ(el, base) {
        var z = base;
        for (var p = el && el.parentElement; p && p !== document.body; p = p.parentElement) {
            var cz = parseInt(getComputedStyle(p).zIndex, 10);
            if (!isNaN(cz) && cz >= z) z = cz + 1;
        }
        return z;
    }

    function placeFixed(el, anchorRect, width, height, prefix) {
        var l = limits();
        var w = Math.min(width, l.vw - l.gutter * 2);
        var h = height;
        var available = Math.max(120, l.bottomLimit - l.topLimit);
        if (h > available) {
            el.style.maxHeight = available + 'px';
            el.style.overflowY = 'auto';
            h = available;
        }
        var left = Math.min(Math.max(anchorRect.left, l.gutter), Math.max(l.gutter, l.vw - w - l.gutter));
        var below = anchorRect.bottom + 4;
        var above = anchorRect.top - h - 4;
        var y;
        if (below + h <= l.bottomLimit) {
            y = below;
        } else if (above >= l.topLimit) {
            y = above;
        } else if (l.bottomLimit - below >= above - l.topLimit) {
            y = Math.max(l.topLimit, l.bottomLimit - h);
        } else {
            y = Math.min(Math.max(l.topLimit, above), Math.max(l.topLimit, l.bottomLimit - h));
        }
        var off = fixedOffset(el);
        el.style.setProperty('--' + prefix + '-x', Math.round(left - off.x) + 'px');
        el.style.setProperty('--' + prefix + '-y', Math.round(y - off.y) + 'px');
        el.style.setProperty('--' + prefix + '-w', Math.round(w) + 'px');
    }

    function positionSelect2() {
        if (!activeSelect2 || !activeSelect2.dropdown) return;
        var d = activeSelect2.dropdown;
        var c = activeSelect2.container;
        if (!d.isConnected || !c || !c.isConnected) return;
        var cr = c.getBoundingClientRect();
        var w = activeSelect2.width || cr.width;
        d.style.setProperty('--mt2026-select2-w', Math.round(w) + 'px');
        placeFixed(d, cr, w, d.offsetHeight || 240, 'mt2026-select2');
    }

    function cleanupSelect2() {
        if (listboxObserver) {
            listboxObserver.disconnect();
            listboxObserver = null;
        }
        if (!activeSelect2) return;
        var d = activeSelect2.dropdown;
        var combobox = activeSelect2.container ? activeSelect2.container.querySelector('.select2-selection[role="combobox"]') : null;
        if (combobox) combobox.removeAttribute('aria-controls');
        if (d) {
            d.classList.remove(select2Class);
            d.style.removeProperty('--mt2026-select2-x');
            d.style.removeProperty('--mt2026-select2-y');
            d.style.removeProperty('--mt2026-select2-w');
            d.style.removeProperty('--mt2026-select2-z');
            d.style.removeProperty('max-height');
            d.style.removeProperty('overflow-y');
            d.style.removeProperty('z-index');
            if (activeSelect2.home && activeSelect2.home.parent) {
                var home = activeSelect2.home;
                if (home.next && home.next.parentNode === home.parent) home.parent.insertBefore(d, home.next);
                else home.parent.appendChild(d);
            }
        }
        activeSelect2 = null;
    }

    function onSelect2Open(e) {
        var select = e.target;
        window.setTimeout(function() {
            cleanupSelect2();
            var dropdown = document.querySelector('.select2-container--open .select2-dropdown');
            var instance = select && $(select).data('select2');
            var container = instance && instance.$container && instance.$container[0] ? instance.$container[0] : null;
            if ((!container || !container.isConnected) && dropdown) {
                container = dropdown.closest('.select2-container--open');
            }
            if (!container || !dropdown) return;
            var rect = dropdown.getBoundingClientRect();
            var cr = container.getBoundingClientRect();
            var width = Math.min(Math.max(rect.width || 0, cr.width), (window.innerWidth || 0) - 16);
            var z = contextZ(container, 1001);
            activeSelect2 = {
                select: select,
                container: container,
                dropdown: dropdown,
                width: width,
                home: { parent: dropdown.parentNode, next: dropdown.nextSibling }
            };
            dropdown.classList.add(select2Class);
            dropdown.style.setProperty('--mt2026-select2-z', String(z));
            fixSelect2Aria(dropdown, container);
            if (window.MutationObserver) {
                if (listboxObserver) listboxObserver.disconnect();
                listboxObserver = new MutationObserver(function() {
                    if (activeSelect2) fixSelect2Aria(activeSelect2.dropdown, activeSelect2.container);
                });
                listboxObserver.observe(dropdown, { childList: true, subtree: true });
            }
            positionSelect2();
        }, 0);
    }

    function positionDatepicker(input) {
        var dp = document.getElementById('ui-datepicker-div');
        if (!dp) dp = document.querySelector('.ui-datepicker:not(.ui-datepicker-inline)');
        if (!dp || !dp.isConnected) return;
        var cs = getComputedStyle(dp);
        if (cs.display === 'none' || cs.visibility === 'hidden') return;
        var anchor = input || lastDateInput;
        if (!anchor || !anchor.isConnected) anchor = document.activeElement;
        if (!anchor || !anchor.getBoundingClientRect) return;
        var ar = anchor.getBoundingClientRect();
        var dr = dp.getBoundingClientRect();
        var w = dr.width || 241;
        var h = dr.height || 260;
        var z = contextZ(anchor, 1015);
        // Pause the observer while positioning: the style/class mutations below
        // would otherwise re-enter positionDatepicker forever and freeze the page.
        if (datepickerObserver) datepickerObserver.disconnect();
        try {
            dp.classList.add(datepickerClass);
            dp.style.setProperty('--mt2026-datepicker-z', String(z));
            placeFixed(dp, ar, w, h, 'mt2026-datepicker');
        } finally {
            if (datepickerObserver) {
                datepickerObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
            }
        }
    }

    function positionPmMenus() {
        var wrappers = document.querySelectorAll('.ProseMirror-menu-dropdown-wrapper');
        var activeMenus = [];
        for (var i = 0; i < wrappers.length; i++) {
            var btn = wrappers[i].querySelector('.ProseMirror-menu-dropdown[aria-expanded="true"]');
            var menu = wrappers[i].querySelector('.ProseMirror-menu-dropdown-menu');
            if (!menu) continue;
            if (btn && btn.getBoundingClientRect().width > 0) {
                activeMenus.push(menu);
                var tr = btn.getBoundingClientRect();
                menu.classList.add('mt2026-pm-fixed');
                menu.style.setProperty('--mt2026-pm-z', String(contextZ(menu, 1000)));
                placeFixed(menu, tr, menu.offsetWidth || menu.getBoundingClientRect().width, menu.offsetHeight || menu.getBoundingClientRect().height, 'mt2026-pm');
            } else {
                menu.classList.remove('mt2026-pm-fixed');
                menu.style.removeProperty('--mt2026-pm-x');
                menu.style.removeProperty('--mt2026-pm-y');
                menu.style.removeProperty('--mt2026-pm-w');
                menu.style.removeProperty('--mt2026-pm-z');
                menu.style.removeProperty('max-height');
                menu.style.removeProperty('overflow-y');
            }
        }
        var fixedMenus = document.querySelectorAll('.ProseMirror-menu-dropdown-menu.mt2026-pm-fixed');
        for (var j = 0; j < fixedMenus.length; j++) {
            if (activeMenus.indexOf(fixedMenus[j]) === -1) {
                fixedMenus[j].classList.remove('mt2026-pm-fixed');
                fixedMenus[j].style.removeProperty('max-height');
                fixedMenus[j].style.removeProperty('overflow-y');
            }
        }
    }

    function positionFloating() {
        if (activeSelect2) positionSelect2();
        if (lastDateInput) positionDatepicker(lastDateInput);
        positionPmMenus();
    }

    var onKeydownCapture = function(e) {
        if (e.key !== 'Escape' && e.key !== 'Esc') return;
        if (activeSelect2) {
            e.preventDefault();
            e.stopPropagation();
            if (e.stopImmediatePropagation) e.stopImmediatePropagation();
            var sel = activeSelect2.select;
            suppressEscapeKeyup = true;
            if (window.jQuery && window.jQuery(sel).data('select2')) {
                window.jQuery(sel).select2('close');
            }
            cleanupSelect2();
            // Select2's search field reopens on the matching keyup unless it is
            // swallowed too; clear the flag if no keyup arrives.
            window.setTimeout(function() { suppressEscapeKeyup = false; }, 500);
            var dp = document.getElementById('ui-datepicker-div');
            if (dp) dp.classList.remove(datepickerClass);
            return;
        }
        var pmBtn = document.querySelector('.ProseMirror-menu-dropdown[aria-expanded="true"]');
        if (pmBtn && pmBtn.getBoundingClientRect().width > 0) {
            e.preventDefault();
            e.stopPropagation();
            if (e.stopImmediatePropagation) e.stopImmediatePropagation();
            pmBtn.click();
            if (pmBtn.focus) pmBtn.focus();
            window.setTimeout(positionPmMenus, 0);
            return;
        }
        if (active && active.menu) {
            e.preventDefault();
            e.stopPropagation();
            if (e.stopImmediatePropagation) e.stopImmediatePropagation();
            var $toggle = $(active.toggle);
            var trigger = active.toggle;
            $toggle.dropdown('toggle');
            if (trigger && trigger.focus) trigger.focus();
        }
    };

    var onKeyupCapture = function(e) {
        if (!suppressEscapeKeyup) return;
        if (e.key !== 'Escape' && e.key !== 'Esc') return;
        suppressEscapeKeyup = false;
        e.preventDefault();
        e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    };

    var init = function() {
        $(document).on('shown.bs.dropdown.mt2026-dropdown-manager', function(e) {
            var $target = $(e.target);
            var $menu = resolveMenu($target);
            if (!$menu.length) return;

            var $entry = $(findEntryAncestor(e.target));
            if ($entry.length) $entry.addClass('mt2026-dropdown-open');

            var menu = $menu[0];
            var toggle = $target.closest('[data-bs-toggle="dropdown"]')[0] || e.target;
            restoreMenu(menu);
            // Menus outside the topbar are moved to body so overflow-hidden
            // ancestors cannot clip them. Topbar menus already live in their
            // own fixed stacking context and keep their scoped styling.
            if (!menu.closest('#topbar')) {
                var contextZ = 1000;
                for (var el = menu.parentElement; el && el !== document.body; el = el.parentElement) {
                    var z = parseInt(getComputedStyle(el).zIndex, 10);
                    if (!isNaN(z) && z >= contextZ) contextZ = z + 1;
                }
                menu.style.removeProperty('z-index');
                if (contextZ > 1000) {
                    menu.style.setProperty('z-index', String(contextZ), 'important');
                }
            }
            $menu.addClass('mt2026-dropdown-menu-front mt2026-dropdown-fixed');
            $menu.removeClass('mt2026-dropdown-up');
            $(toggle).data('mt2026DropdownMenu', menu);
            if (toggle && toggle.setAttribute) toggle.setAttribute('aria-expanded', 'true');
            active = { menu: menu, toggle: toggle };
            if (menuObserver) menuObserver.disconnect();
            if (window.ResizeObserver) {
                menuObserver = new ResizeObserver(function() {
                    if (active && active.menu) position();
                });
                menuObserver.observe(menu);
            }
            position();
            window.setTimeout(function() { if (active && active.menu) position(); }, 0);
            window.setTimeout(function() { if (active && active.menu) position(); }, 180);
        });

        $(document).on('hidden.bs.dropdown.mt2026-dropdown-manager', function(e) {
            var $target = $(e.target);
            var $entry = $(findEntryAncestor(e.target));
            if ($entry.length) $entry.removeClass('mt2026-dropdown-open');
            var $toggle = $target.closest('[data-bs-toggle="dropdown"]');
            if (!$toggle.length) $toggle = $target;
            var menu = $toggle.data('mt2026DropdownMenu') || (active && active.menu);
            if (menu) resetMenu(menu);
            if ($toggle.length) $toggle.removeData('mt2026DropdownMenu');
            var toggleEl = $toggle[0];
            if (toggleEl && toggleEl.setAttribute && (toggleEl.getAttribute('role') === 'button' || toggleEl.hasAttribute('aria-haspopup'))) toggleEl.setAttribute('aria-expanded', 'false');
            if (menuObserver) { menuObserver.disconnect(); menuObserver = null; }
        if (datepickerObserver) { datepickerObserver.disconnect(); datepickerObserver = null; }
            if (active && active.menu === menu) active = null;
        });

        $(window).on('resize.mt2026-dropdown-manager scroll.mt2026-dropdown-manager', function() {
            if (active) position();
            positionFloating();
        });

        $(document).on('select2:open.mt2026-dropdown-manager', onSelect2Open);
        $(document).on('select2:closing.mt2026-dropdown-manager select2:close.mt2026-dropdown-manager', cleanupSelect2);

        $(document).on('focusin.mt2026-dropdown-manager', 'input', function() {
            lastDateInput = this;
            var self = this;
            [0, 60, 160, 300].forEach(function(delay) {
                window.setTimeout(function() { positionDatepicker(self); }, delay);
            });
        });
        $(document).on('click.mt2026-dropdown-manager', 'input, .datepicker button, [data-toggle="datepicker"], .input-group-addon', function() {
            var self = this;
            [0, 100, 250].forEach(function(delay) {
                window.setTimeout(function() { positionDatepicker(self); }, delay);
            });
        });
        if (window.MutationObserver && document.body && !datepickerObserver) {
            datepickerObserver = new MutationObserver(function() {
                if (!lastDateInput) return;
                var dp = document.getElementById('ui-datepicker-div');
                if (!dp) return;
                var cs = getComputedStyle(dp);
                if (cs.display === 'none' || cs.visibility === 'hidden') return;
                positionDatepicker(lastDateInput);
            });
            datepickerObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
        }

        $(document).on('click.mt2026-pm focusin.mt2026-pm keyup.mt2026-pm', function() {
            window.setTimeout(positionPmMenus, 0);
        });
        document.addEventListener('keydown', onKeydownCapture, true);
        document.addEventListener('keyup', onKeyupCapture, true);
    };

    var unload = function() {
        $(document).off('.mt2026-dropdown-manager');
        $(document).off('.mt2026-pm');
        $(window).off('.mt2026-dropdown-manager');
        document.removeEventListener('keydown', onKeydownCapture, true);
        document.removeEventListener('keyup', onKeyupCapture, true);
        cleanupSelect2();
        if (menuObserver) { menuObserver.disconnect(); menuObserver = null; }
        var dp = document.getElementById('ui-datepicker-div');
        if (dp) dp.classList.remove(datepickerClass);
        active = null;
        lastDateInput = null;
    };

    module.initOnPjaxLoad = true;
    module.export({
        init: init,
        unload: unload
    });
});
