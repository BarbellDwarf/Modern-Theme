humhub.module('modernTheme.ariaPolish', function(module, require, $) {

    var observer = null;
    var timer = null;
    var toastTimer = null;

    var showToast = function(message) {
        var $toast = $('.mt2026-toast');
        if (!$toast.length) {
            $toast = $('<div class="mt2026-toast" role="status" aria-live="polite"></div>').appendTo('body');
        }
        $toast.text(message).addClass('is-visible');
        window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(function() {
            $toast.removeClass('is-visible');
        }, 2000);
    };

    var copyText = function(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            return navigator.clipboard.writeText(text).then(function() {
                return true;
            }).catch(function() {
                return false;
            });
        }
        try {
            var ta = document.createElement('textarea');
            ta.value = text;
            ta.setAttribute('readonly', '');
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            var ok = document.execCommand('copy');
            document.body.removeChild(ta);
            return Promise.resolve(ok);
        } catch (e) {
            return Promise.resolve(false);
        }
    };

    var permalinkFor = function($btn) {
        var $entry = $btn.closest('.wall-entry, .post-view, .stream-entry, .panel, .comment-container');
        var $a = $entry.find('a[href*="/content/perma"], a[href*="/post/view"]').first();
        if ($a.length) {
            var href = $a.attr('href');
            if (href && href !== '#') return href;
        }
        return window.location.href;
    };

    var fixSemantics = function() {
        $('[tabindex]').each(function() {
            var t = parseInt($(this).attr('tabindex'), 10);
            if (!isNaN(t) && t > 0) {
                $(this).attr('tabindex', '0');
            }
        });
        var $brand = $('#topbar .topbar-brand');
        if ($brand.length && !$brand.attr('title')) {
            var $visibleBrand = $brand.find('#text-logo, .navbar-brand-text').first();
            var brandTitle = $.trim($visibleBrand.length ? $visibleBrand.text() : $brand.text());
            $brand.attr('title', brandTitle);
        }
        var $closeSearch = $('#dropdown-search-close');
        if ($closeSearch.length) {
            $closeSearch.removeAttr('aria-hidden').attr({role: 'button', tabindex: '0', 'aria-label': 'Close search', title: 'Close search'});
            $closeSearch.off('keydown.mt2026SearchClose').on('keydown.mt2026SearchClose', function(e) {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    $(this).trigger('click');
                    window.setTimeout(function() {
                        var $toggle = $('#search-menu');
                        if ($toggle.length && $toggle.is(':visible')) $toggle.trigger('focus');
                    }, 0);
                }
            });
            $closeSearch.off('click.mt2026SearchClose').on('click.mt2026SearchClose', function() {
                window.setTimeout(function() {
                    var $toggle = $('#search-menu');
                    if ($toggle.length && $toggle.is(':visible')) $toggle.trigger('focus');
                }, 0);
            });
        }
        var $searchInput = $('.dropdown-search-keyword');
        if ($searchInput.length) {
            if (!$searchInput.attr('aria-label')) $searchInput.attr('aria-label', 'Search');
            if (!$searchInput.attr('placeholder')) $searchInput.attr('placeholder', 'Search');
        }
        // Normalize invalid search autocomplete tokens and missing icon-button names.
        document.querySelectorAll('input[autocomplete="search"]').forEach(function(el) {
            el.setAttribute('autocomplete', 'off');
        });
        document.querySelectorAll('.form-button-search').forEach(function(el) {
            if (!el.getAttribute('aria-label') && !el.getAttribute('title')) {
                el.setAttribute('aria-label', 'Search');
                el.setAttribute('title', 'Search');
            }
        });
        // A visible card title + details is already the accessible name.
        document.querySelectorAll('.card-space-link[aria-label]').forEach(function(el) {
            if ((el.innerText || '').trim()) el.removeAttribute('aria-label');
        });
        // Marketplace card image links are intentionally removed from the tab order.
        document.querySelectorAll('.container-modules a[tabindex="-1"][aria-hidden]').forEach(function(el) {
            el.setAttribute('aria-hidden', 'true');
        });
        // Color inputs with visually hidden labels still need an explicit name.
        document.querySelectorAll('input[type="color"]').forEach(function(el) {
            if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')) return;
            var label = el.labels && el.labels[0] ? (el.labels[0].textContent || '').trim() : '';
            if (!label && el.closest('.field-space-color')) label = 'Color';
            if (label) el.setAttribute('aria-label', label);
        });
        // Select2 rendered boxes have no accessible name when core hides their labels.
        if (window.jQuery) {
            window.jQuery('select.select2-hidden-accessible').each(function() {
                var select = this;
                var instance = window.jQuery(select).data('select2');
                var container = instance && instance.$container ? instance.$container[0] : null;
                if (!container) return;
                var label = (select.labels && select.labels[0] ? select.labels[0].textContent : '');
                if (!label) {
                    var wrapper = select.closest('.form-group, .mb-3, [class*="field-"]');
                    var wrapperLabel = wrapper ? wrapper.querySelector('label') : null;
                    if (wrapperLabel) label = wrapperLabel.textContent || '';
                }
                if (!label) {
                    label = select.getAttribute('title') || select.getAttribute('data-placeholder')
                        || select.getAttribute('aria-label') || select.getAttribute('placeholder') || '';
                }
                if (!label) {
                    var nm = (select.getAttribute('name') || '').replace(/\[\s*\]$/, '');
                    var match = nm.match(/\[([^\]]+)\]$/);
                    var raw = match ? match[1] : nm;
                    raw = raw.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();
                    if (raw) label = raw.charAt(0).toUpperCase() + raw.slice(1);
                }
                label = String(label || '').replace(/\s+/g, ' ').trim() || 'Select';
                var selection = container.querySelector('.select2-selection[role="combobox"]');
                if (selection) {
                    selection.removeAttribute('aria-labelledby');
                    selection.setAttribute('aria-label', label);
                }
                var rendered = container.querySelector('.select2-selection__rendered');
                if (rendered) {
                    if (rendered.getAttribute('role') === 'textbox') {
                        rendered.removeAttribute('role');
                        rendered.removeAttribute('aria-readonly');
                    }
                    if (rendered.tagName === 'UL') {
                        var clears = rendered.querySelectorAll(':scope > .select2-selection__clear');
                        for (var ci = 0; ci < clears.length; ci++) {
                            if (rendered.parentElement) rendered.parentElement.appendChild(clears[ci]);
                        }
                    }
                }
            });
        }
        if (document.querySelectorAll('h1').length === 0) {
            var title = (document.title || '').replace(/^\s*\(\d+\)\s*/, '').split(' - ')[0].trim();
            if (title) {
                $('<h1 class="sr-only"></h1>').text(title).prependTo('#layout-content');
            }
        } else if (window.location.pathname.indexOf('/content/search') === 0) {
            $('h1').first().text('Search');
        }
    };

    var injectShareAndAria = function() {
        fixSemantics();
        fixInteractiveControls();
        ensureNotificationFilters();
        $('.wall-entry, .post-view').each(function() {
            var $entry = $(this);
            if ($entry.find('.mt2026-share-btn').length) return;
            var $target = $entry.find('.wall-entry-controls').first();
            if (!$target.length) $target = $entry.find('.wall-entry-footer').first();
            if (!$target.length) return;
            $target.append(
                '<button type="button" class="mt2026-share-btn" aria-label="Share link" title="Share link">'
                + '<i class="fa fa-external-link-square" aria-hidden="true"></i>'
                + '</button>'
            );
        });

        // Icon-only controls that otherwise have no accessible name.
        $('#mail-conversation-create-button').attr('aria-label', 'New message').attr('title', 'New message');
        $('#mail-conversation-create-button, #mail-conversation-header .mt2026-mail-settings-btn, #mail-conversation-header .mt2026-mail-topbar-toggle').each(function() {
            var $el = $(this);
            if ($el.attr('aria-label')) return;
            if ($el.is('.mt2026-mail-settings-btn')) $el.attr('aria-label', 'Mail settings').attr('title', 'Mail settings');
            if ($el.is('.mt2026-mail-topbar-toggle')) $el.attr('aria-label', 'Show conversations').attr('title', 'Show conversations');
        });
        $('[data-action-click="editSubmit"]').attr('aria-label', 'Save').attr('title', 'Save');
        $('#layout-content button.btn').each(function() {
            var $el = $(this);
            if ($.trim($el.text()) || $el.attr('aria-label') || $el.attr('title')) return;
            var cls = $el.find('i.fa, i.fa-solid, i.fas, i.far').first().attr('class') || '';
            if (/fa-search/.test(cls)) $el.attr('aria-label', 'Search').attr('title', 'Search');
        });

        if (!$('#topbar a[href*="/mail"]').attr('aria-label')) {
            $('#topbar a[href*="/mail"]').attr('aria-label', 'Messages').attr('title', 'Messages');
        $('#topbar #create-message-button, #create-message-button').attr('aria-label', 'New message').attr('title', 'New message');
        $('#topbar #icon-messages').attr('aria-label', 'Messages').attr('title', 'Messages');
        // Visible text is "Show all messages"; the core aria-label of "Messages" does not match it.
        $('#dropdown-messages a[aria-label="Messages"]').removeAttr('aria-label');
        }
        $('#topbar a, #topbar button').each(function() {
            var $el = $(this);
            if ($.trim($el.text()) || $el.attr('aria-label') || $el.attr('title')) return;
            var cls = $el.find('i.fa, i.fa-solid').first().attr('class') || '';
            var label = '';
            if (/envelope|mail/.test(cls)) label = 'Messages';
            else if (/moon|sun|adjust/.test(cls)) label = 'Dark mode';
            if (label) $el.attr('aria-label', label).attr('title', label);
        });
        var $settingsBtn = $('#mail-conversation-header .mt2026-mail-settings-btn');
        if ($settingsBtn.length && !$settingsBtn.attr('aria-label')) {
            $settingsBtn.attr('aria-label', 'Mail settings').attr('title', 'Mail settings');
        }


    };

    function fixInteractiveControls() {
        var convBtn = document.getElementById('conversation-settings-button');
        if (convBtn) {
            convBtn.setAttribute('role', 'button');
            convBtn.setAttribute('tabindex', '0');
            if (!convBtn.getAttribute('aria-label')) convBtn.setAttribute('aria-label', 'Conversation actions');
            convBtn.setAttribute('aria-haspopup', 'menu');
            if (!convBtn.hasAttribute('aria-expanded')) convBtn.setAttribute('aria-expanded', 'false');
        convBtn.removeAttribute('aria-hidden');
        }

        var reveals = document.querySelectorAll('.humhub-pw-show');
        for (var r = 0; r < reveals.length; r++) {
            var el = reveals[r];
            if (!el.getAttribute('role')) el.setAttribute('role', 'button');
            if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
            if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', 'Show password');
        }


        // Remove dangling aria-labelledby references and restore tab ids when a matching tab exists.
        var labelled = document.querySelectorAll('[aria-labelledby]');
        for (var li = 0; li < labelled.length; li++) {
            var labelledEl = labelled[li];
            var tokens = (labelledEl.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean);
            var valid = [];
            for (var ti = 0; ti < tokens.length; ti++) {
                var tid = tokens[ti];
                if (document.getElementById(tid)) { valid.push(tid); continue; }
                var tabEl = document.querySelector('[role="tab"][aria-controls="' + tid + '"], [data-bs-target="#' + tid + '"], a[href="#' + tid + '"]');
                if (tabEl) {
                    if (!tabEl.id) tabEl.id = tid + '-tab';
                    valid.push(tabEl.id);
                }
            }
            if (valid.length) labelledEl.setAttribute('aria-labelledby', valid.join(' '));
            else labelledEl.removeAttribute('aria-labelledby');
        }
        if (/^\/notification\/overview/.test(window.location.pathname)) document.body.classList.add('mt2026-notification-overview-page');
        else document.body.classList.remove('mt2026-notification-overview-page');

        var fields = document.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]):not([type="file"]), textarea');
        for (var u = 0; u < fields.length; u++) {
            var fld = fields[u];
            if (fld.closest('.select2-hidden-accessible, [hidden], .d-none')) continue;
            if (fld.getAttribute('aria-label') || fld.getAttribute('aria-labelledby')) continue;
            if (fld.labels && fld.labels.length) continue;
            var lbl = (fld.getAttribute('placeholder') || '').replace(/[:.]+$/, '').trim();
            if (!lbl && fld.name) {
                var nm = fld.name;
                var last = nm.match(/\[([^\]]+)\]$/);
                var stem = nm.replace(/\[.*$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_\-]+/g, ' ');
                if (last) stem += ' ' + last[1].replace(/[_\-]+/g, ' ');
                lbl = stem.trim().toLowerCase().replace(/^\w/, function(c) { return c.toUpperCase(); });
            }
            if (lbl) fld.setAttribute('aria-label', lbl);
        }

        var boxes = document.querySelectorAll('#layout-content table td > input[type="checkbox"]:not(.form-check-input)');
        for (var i = 0; i < boxes.length; i++) {
            var input = boxes[i];
            var cell = input.parentElement;
            var row = cell ? cell.closest('tr') : null;
            var table = cell ? cell.closest('table') : null;
            var rowLabel = '';
            var columnLabel = '';
            if (row) {
                var rowText = row.querySelector('.notification-type strong, td:first-child strong, td:first-child');
                rowLabel = rowText ? rowText.textContent.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
            }
            if (table && cell) {
                var colIndex = Array.prototype.indexOf.call(row ? row.children : [], cell);
                var header = table.querySelector('thead tr');
                if (header && colIndex >= 0 && header.children[colIndex]) {
                    columnLabel = header.children[colIndex].textContent.replace(/\s+/g, ' ').trim();
                }
            }
            if (input.parentElement && input.parentElement.classList.contains('mt2026-table-checkbox')) continue;
            var label = document.createElement('label');
            label.className = 'mt2026-table-checkbox';
            input.parentNode.insertBefore(label, input);
            label.appendChild(input);
            if (!input.getAttribute('aria-label') && !input.getAttribute('aria-labelledby')) {
                var contextLabel = [rowLabel, columnLabel].filter(Boolean).join(' ');
                input.setAttribute('aria-label', contextLabel || 'Toggle selection');
            }
            if (label && !label.getAttribute('title')) {
                label.title = input.getAttribute('aria-label') || 'Toggle selection';
            }
        }
        document.body.classList.toggle(
            'mt2026-notification-settings-page',
            /^\/notification\/(user|admin\/defaults)/.test(window.location.pathname)
        );

        var fcTables = document.querySelectorAll('.fc-bg table, .fc-content-skeleton table');
        for (var ti = 0; ti < fcTables.length; ti++) fcTables[ti].setAttribute('role', 'presentation');
        var editTables = document.querySelectorAll('#layout-content table');
        for (var tj = 0; tj < editTables.length; tj++) {
            var tbl = editTables[tj];
            if (!tbl.querySelector('thead') && tbl.querySelector('select.editableCell')) {
                var thead = document.createElement('thead');
                thead.className = 'visually-hidden';
                thead.innerHTML = '<tr><th scope="col">Permission</th><th scope="col">Setting</th></tr>';
                tbl.insertBefore(thead, tbl.firstChild);
            }
        }

        var headings = document.querySelectorAll('#layout-content h1, #layout-content h2, #layout-content h3, #layout-content h4, #layout-content h5, #layout-content h6');
        var headingStack = [];
        for (var hn = 0; hn < headings.length; hn++) {
            var heading = headings[hn];
            if (heading.hasAttribute('data-mt2026-heading-level')) {
                heading.removeAttribute('aria-level');
                heading.removeAttribute('data-mt2026-heading-level');
            }
            if (heading.closest('.sr-only,.visually-hidden,.visually-hidden-focusable,.d-none,[hidden]')) continue;
            var hStyle = getComputedStyle(heading);
            if (hStyle.display === 'none' || hStyle.visibility === 'hidden' || hStyle.opacity === '0') continue;
            var hRect = heading.getBoundingClientRect();
            if (hRect.width <= 1 || hRect.height <= 1) continue;
            var rawLevel = parseInt(heading.tagName.charAt(1), 10) || 1;
            while (headingStack.length && headingStack[headingStack.length - 1].tag >= rawLevel) {
                headingStack.pop();
            }
            var existingLevel = parseInt(heading.getAttribute('aria-level'), 10);
            var effectiveLevel;
            if (existingLevel) {
                effectiveLevel = existingLevel;
            } else if (!headingStack.length) {
                effectiveLevel = rawLevel <= 2 ? rawLevel : 1;
            } else {
                effectiveLevel = headingStack[headingStack.length - 1].level + 1;
            }
            if (!existingLevel && effectiveLevel !== rawLevel) {
                heading.setAttribute('aria-level', String(effectiveLevel));
                heading.setAttribute('data-mt2026-heading-level', '1');
            }
            headingStack.push({ tag: rawLevel, level: effectiveLevel });
        }
        var currentPath = window.location.pathname.replace(/\/+$/, '').replace(/\/index$/, '') || '/';
        var activeNavLinks = document.querySelectorAll('a.active, .nav-link.active, .list-group-item.active, .nav-item.active, .context-item.active');
        for (var ai = 0; ai < activeNavLinks.length; ai++) {
            var navLink = activeNavLinks[ai];
            if (navLink.hasAttribute('aria-current')) continue;
            if (!(navLink.textContent || '').trim()) continue;
            if (navLink.closest('.sr-only, .visually-hidden, .d-none, [hidden]')) continue;
            if (navLink.checkVisibility && !navLink.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
            var navHref = navLink.getAttribute('href');
            if (!navHref || navHref.charAt(0) !== '/') continue;
            try {
                var navUrl = new URL(navHref, window.location.origin);
                if (navUrl.origin !== window.location.origin) continue;
                var navPath = navUrl.pathname.replace(/\/+$/, '').replace(/\/index$/, '') || '/';
                if (navPath === currentPath) navLink.setAttribute('aria-current', 'page');
            } catch (navError) {}
        }

    }

    var ensureNotificationFilters = function() {
        var onPage = /^\/notification\/overview/.test(window.location.pathname);
        var toggle = document.querySelector('.mt2026-notification-filter-toggle');
        var closeBtn = document.querySelector('.mt2026-notification-filter-close');
        if (!onPage) {
            document.body.classList.remove('mt2026-notification-filters-open');
            if (toggle && toggle.parentNode) toggle.parentNode.removeChild(toggle);
            if (closeBtn && closeBtn.parentNode) closeBtn.parentNode.removeChild(closeBtn);
            return;
        }
        var form = document.getElementById('notification_overview_filter');
        var aside = form ? form.closest('aside') : document.querySelector('#layout-content aside.layout-sidebar-container');
        if (!aside) return;
        if (!toggle) {
            toggle = document.createElement('button');
            toggle.type = 'button';
            toggle.className = 'btn btn-light mt2026-notification-filter-toggle';
            toggle.setAttribute('aria-label', 'Show notification filters');
            toggle.setAttribute('aria-controls', 'mt2026-notification-filters');
            toggle.setAttribute('aria-expanded', 'false');
            toggle.innerHTML = '<i class="fa fa-filter" aria-hidden="true"></i> Filters';
            var panelBody = document.querySelector('#layout-content .layout-content-container .panel .panel-body') || document.querySelector('#layout-content .panel .panel-body');
            var host = panelBody || document.querySelector('#layout-content') || document.body;
            host.insertBefore(toggle, host.firstChild);
        }
        if (!closeBtn) {
            closeBtn = document.createElement('button');
            closeBtn.type = 'button';
            closeBtn.className = 'mt2026-notification-filter-close';
            closeBtn.setAttribute('aria-label', 'Close notification filters');
            closeBtn.innerHTML = '&times;';
            aside.appendChild(closeBtn);
        }
    };

    var schedule = function() {
        if (timer) return;
        timer = window.setTimeout(function() {
            timer = null;
            injectShareAndAria();
        }, 100);
    };

    var handleShareClick = function(e) {
        e.preventDefault();
        e.stopPropagation();
        var url = permalinkFor($(this));
        copyText(url).then(function(ok) {
            showToast(ok ? 'Link copied' : 'Could not copy link');
        });
    };

    var init = function() {
        $(document).off('.mt2026share').on('click.mt2026share', '.mt2026-share-btn', handleShareClick);
        $(document).off('.mt2026FormCheck').on('click.mt2026FormCheck', '.form-check', function(e) {
            if ($(e.target).closest('input, label, a, button, select, textarea').length) return;
            var input = $(this).find('input[type="checkbox"], input[type="radio"]').not(':disabled')[0];
            if (input) input.click();
        });
        $(document).on('click.mt2026TableCheck', '.mt2026-table-checkbox', function(e) {
            if ($(e.target).closest('input, label, a, button, select, textarea').length) return;
            var input = $(this).find('input[type="checkbox"]').not(':disabled')[0];
            if (input) input.click();
        });
        $(document).on('click.mt2026TableCell', '#layout-content td', function(e) {
            if ($(e.target).closest('input, label, a, button, select, textarea').length) return;
            var input = $(this).find('.mt2026-table-checkbox input[type="checkbox"]').not(':disabled')[0];
            if (input) input.click();
        });
        $(document).on('click.mt2026NotificationFilters', '.mt2026-notification-filter-toggle', function() {
            var aside = document.querySelector('#layout-content aside.layout-sidebar-container');
            if (!aside) return;
            var open = !document.body.classList.contains('mt2026-notification-filters-open');
            document.body.classList.toggle('mt2026-notification-filters-open', open);
            $(this).attr('aria-expanded', open ? 'true' : 'false');
            if (open) {
                var first = Array.from(aside.querySelectorAll('input, select, button, a')).filter(function(el) { var r = el.getBoundingClientRect(); var cs = getComputedStyle(el); return el.type !== 'hidden' && !el.disabled && r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; })[0];
                    if (first) first.focus();
            }
        });
        $(document).on('click.mt2026NotificationFilters', '.mt2026-notification-filter-close', function() {
            document.body.classList.remove('mt2026-notification-filters-open');
            var btn = document.querySelector('.mt2026-notification-filter-toggle');
            if (btn) { btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
        });
        $(document).on('keydown.mt2026NotificationFilters', function(e) {
            if (e.key !== 'Escape' && e.key !== 'Esc') return;
            if (!document.body.classList.contains('mt2026-notification-filters-open')) return;
            e.preventDefault();
            e.stopPropagation();
            document.body.classList.remove('mt2026-notification-filters-open');
            var btn = document.querySelector('.mt2026-notification-filter-toggle');
            if (btn) { btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
        });
        $(document).on('click.mt2026NotificationFilters', '.mt2026-notification-filter-toggle', function() {
            var open = document.body.classList.contains('mt2026-notification-filters-open');
            var aside = document.querySelector('#layout-content aside.layout-sidebar-container');
            if (!aside) return;
            if (open) {
                aside.setAttribute('role', 'dialog');
                aside.setAttribute('aria-modal', 'true');
                aside.setAttribute('aria-label', 'Notification filters');
            } else {
                aside.removeAttribute('role');
                aside.removeAttribute('aria-modal');
                aside.removeAttribute('aria-label');
            }
        });
        $(document).on('keydown.mt2026NotificationFilters', function(e) {
            if (e.key !== 'Tab' || !document.body.classList.contains('mt2026-notification-filters-open')) return;
            var aside = document.querySelector('#layout-content aside.layout-sidebar-container');
            if (!aside) return;
            var focusables = [].slice.call(aside.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]')).filter(function(el) {
                var r = el.getBoundingClientRect();
                return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
            });
            if (!focusables.length) return;
            var first = focusables[0], last = focusables[focusables.length - 1];
            var active = document.activeElement;
            if (!aside.contains(active)) { e.preventDefault(); first.focus(); return; }
            if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
        });
        $(document).on('click.mt2026NotificationFilters', function(e) {
            if (!document.body.classList.contains('mt2026-notification-filters-open')) return;
            var aside = document.querySelector('#layout-content aside.layout-sidebar-container');
            if (aside && (aside.contains(e.target) || $(e.target).closest('.mt2026-notification-filter-toggle').length)) return;
            document.body.classList.remove('mt2026-notification-filters-open');
            if (aside) { aside.removeAttribute('role'); aside.removeAttribute('aria-modal'); aside.removeAttribute('aria-label'); }
            var btn = document.querySelector('.mt2026-notification-filter-toggle');
            if (btn) { btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
        });
        $(document).on('click.mt2026NotificationFilters', '.mt2026-notification-filter-close', function() {
            var aside = document.querySelector('#layout-content aside.layout-sidebar-container');
            if (aside) { aside.removeAttribute('role'); aside.removeAttribute('aria-modal'); aside.removeAttribute('aria-label'); }
        });
        $(document).on('keydown.mt2026NotificationFilters', function(e) {
            if (e.key !== 'Escape' && e.key !== 'Esc') return;
            var aside = document.querySelector('#layout-content aside.layout-sidebar-container');
            if (aside) { aside.removeAttribute('role'); aside.removeAttribute('aria-modal'); aside.removeAttribute('aria-label'); }
        });
        $(document).off('.mt2026Interactive').on('keydown.mt2026Interactive', '#conversation-settings-button, .humhub-pw-show', function(e) {
            if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar' || e.key === 'ArrowDown') {
                e.preventDefault();
                e.stopPropagation();
                this.click();
            }
        });
        $(document).off('.mt2026PolishEvents')
            .on('humhub:ready.mt2026PolishEvents humhub:stream:afterAppend.mt2026PolishEvents pjax:end.mt2026PolishEvents humhub:navigate.mt2026PolishEvents', function() {
                injectShareAndAria();
                schedule();
            });
        injectShareAndAria();
        schedule();
        $(window).off('.mt2026HeadingLayout').on('load.mt2026HeadingLayout resize.mt2026HeadingLayout', schedule);
        if (window.MutationObserver && document.body) {
            if (observer) observer.disconnect();
            observer = new MutationObserver(schedule);
            observer.observe(document.body, { childList: true, subtree: true });
        }
    };

    var unload = function() {
        $(document).off('.mt2026share');
        $(document).off('.mt2026FormCheck');
        $(document).off('.mt2026TableCheck');
        $(document).off('.mt2026TableCell');
        $(document).off('.mt2026NotificationFilters');
        $(document).off('.mt2026Interactive');
        $(document).off('.mt2026PolishEvents');
        if (observer) {
            observer.disconnect();
            observer = null;
        }
        window.clearTimeout(timer);
    };

    module.initOnPjaxLoad = true;
    module.export({ init: init, unload: unload });
});
