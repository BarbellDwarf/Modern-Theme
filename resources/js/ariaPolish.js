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

    var ensureVisibleLabels = function() {
        var specs = [
            { selector: '#createmessage-recipient', text: 'Recipients', required: true, container: '.field-createmessage-recipient' },
            { selector: '#createmessage-title', text: 'Subject', container: '.field-createmessage-title' },
            { selector: '#createmessage-message', text: 'Message', required: true, container: '.field-createmessage-message', message: true },
            { selector: '#emails', text: 'Email addresses', required: true, container: '.field-emails', helpSelector: '.form-text' },
            { selector: '#usersearch-freetext', text: 'Search users' },
            { selector: '#usersearch-status', text: 'Status' },
            { selector: '#spacesearch-freetext', text: 'Search spaces' },
            { selector: '#spacesearch-visibility', text: 'Visibility' },
            { selector: '#membershipsearch-freetext', text: 'Search members' },
            { selector: '#membershipsearch-group_id', text: 'Group' },
            { selector: '#addtopicform-name', text: 'Topic name', required: true },
            { selector: '#messagetag-name', text: 'Tag name' },
            { selector: '.mt2026-mail-search-input', text: 'Search conversations', id: 'mt2026-mail-search', wrapSelector: '.mt2026-mail-search-field' },
            { selector: '#topicsettingsform-pickervisibility', helpOnly: true, container: '.field-topicsettingsform-pickervisibility', helpSelector: '.form-text' }
        ];

        var isVisible = function(el) {
            if (!el) return false;
            var rect = el.getBoundingClientRect();
            var style = getComputedStyle(el);
            return rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden';
        };

        var hasVisibleLabel = function(el) {
            if (!el || !el.id) return false;
            var labels = document.querySelectorAll('label[for]');
            for (var i = 0; i < labels.length; i++) {
                var candidate = labels[i];
                if (candidate.htmlFor === el.id && (candidate.textContent || '').trim() && isVisible(candidate)) return true;
            }
            var wrapping = el.closest('label');
            return !!(wrapping && (wrapping.textContent || '').trim() && isVisible(wrapping));
        };

        var attachHelp = function(el, spec) {
            if (!spec.helpSelector) return;
            var scope = spec.container ? el.closest(spec.container) : el.parentElement;
            var help = scope ? scope.querySelector(spec.helpSelector) : null;
            if (!help) return;
            if (!help.id) help.id = 'mt2026-help-' + String(spec.selector).replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase();
            var ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
            if (ids.indexOf(help.id) === -1) ids.push(help.id);
            el.setAttribute('aria-describedby', ids.join(' '));
        };

        for (var s = 0; s < specs.length; s++) {
            var spec = specs[s];
            var el = document.querySelector(spec.selector);
            if (!el) continue;
            if (spec.id && !el.id) el.id = spec.id;
            if (spec.required) {
                if (!el.hasAttribute('aria-required') && !el.required) el.setAttribute('aria-required', 'true');
            }
            attachHelp(el, spec);
            if (spec.helpOnly) continue;

            if (spec.message) {
                var messageLabelId = 'mt2026-createmessage-message-label';
                var wrapper = el.closest('.field-createmessage-message') || el.parentElement;
                if (!wrapper) continue;
                var label = wrapper.querySelector('#' + messageLabelId);
                if (!label) {
                    label = document.createElement('label');
                    label.id = messageLabelId;
                    label.className = 'form-label mt2026-field-label';
                    label.setAttribute('data-mt2026-field-label', '1');
                    label.textContent = spec.text;
                    if (spec.required) {
                        var mStar = document.createElement('span');
                        mStar.className = 'required';
                        mStar.setAttribute('aria-hidden', 'true');
                        mStar.textContent = '*';
                        label.appendChild(mStar);
                    }
                    wrapper.insertBefore(label, wrapper.firstChild);
                }
                var prose = el.querySelector('.ProseMirror[contenteditable="true"], .ProseMirror');
                var editable = prose || el;
                editable.setAttribute('aria-labelledby', messageLabelId);
                el.setAttribute('aria-labelledby', messageLabelId);
                editable.removeAttribute('aria-label');
                if (spec.required) {
                    editable.setAttribute('aria-required', 'true');
                    el.setAttribute('aria-required', 'true');
                }
                continue;
            }

            if (hasVisibleLabel(el)) continue;
            if (el.getAttribute('data-mt2026-labeled') === '1') continue;

            var fieldLabel = document.createElement('label');
            fieldLabel.className = 'form-label mt2026-field-label';
            if (el.id) fieldLabel.setAttribute('for', el.id);
            fieldLabel.setAttribute('data-mt2026-field-label', '1');
            fieldLabel.textContent = spec.text;
            if (spec.required) {
                var star = document.createElement('span');
                star.className = 'required';
                star.setAttribute('aria-hidden', 'true');
                star.textContent = '*';
                fieldLabel.appendChild(star);
            }

            var mount = null;
            if (spec.wrapSelector) {
                var wrap = el.closest(spec.wrapSelector);
                if (wrap && wrap.parentElement) mount = { parent: wrap.parentElement, before: wrap };
            }
            if (!mount && spec.container) {
                var container = el.closest(spec.container);
                if (container) mount = { parent: container, before: container.firstChild };
            }
            if (!mount) {
                var group = el.closest('.input-group');
                if (group && group.parentElement) mount = { parent: group.parentElement, before: group };
                else if (el.parentElement) mount = { parent: el.parentElement, before: el };
            }
            if (mount && mount.parent) {
                mount.parent.insertBefore(fieldLabel, mount.before);
                el.setAttribute('data-mt2026-labeled', '1');
            }
        }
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
                var selectName = select.getAttribute('name') || '';
                var friendlyLabel = '';
                if (select.classList.contains('calendar-select-view-mode') || selectName === 'viewMode') {
                    friendlyLabel = 'Calendar view';
                } else if (select.classList.contains('calendar-select-show') || selectName === 'show') {
                    friendlyLabel = 'Show only';
                } else if (selectName === 'filterType[]' || select.closest('.calendar-filter-types')) {
                    friendlyLabel = 'Event types';
                } else if (selectName === 'contentContainerId') {
                    friendlyLabel = 'Calendar';
                }
                var label = friendlyLabel || (select.labels && select.labels[0] ? select.labels[0].textContent : '');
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
                label = String(label || '').replace(/\*/g, ' ').replace(/\s+/g, ' ').trim() || 'Select';
                var selection = container.querySelector('.select2-selection[role="combobox"]');
                if (selection) {
                    selection.removeAttribute('aria-labelledby');
                    selection.setAttribute('aria-label', label);
                    if (select.required || select.getAttribute('aria-required') === 'true') selection.setAttribute('aria-required', 'true');
                    var describedBy = select.getAttribute('aria-describedby');
                    if (describedBy) selection.setAttribute('aria-describedby', describedBy);
                }
                var searchField = container.querySelector('.select2-search__field');
                if (searchField) searchField.setAttribute('aria-label', label);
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
        var generatedH1s = document.querySelectorAll('h1[data-mt2026-generated-h1]');
        var realH1s = Array.prototype.filter.call(document.querySelectorAll('h1'), function(h) {
            return !h.hasAttribute('data-mt2026-generated-h1');
        });
        if (realH1s.length > 0) {
            for (var gh = 0; gh < generatedH1s.length; gh++) generatedH1s[gh].parentNode.removeChild(generatedH1s[gh]);
            if (window.location.pathname.indexOf('/content/search') === 0) $(realH1s[0]).text('Search');
        } else if (generatedH1s.length === 0) {
            var title = (document.title || '').replace(/^\s*\(\d+\)\s*/, '').split(' - ')[0].trim();
            if (title) {
                $('<h1 class="sr-only" data-mt2026-generated-h1="1"></h1>').text(title).prependTo('#layout-content');
            }
        }
    };

    var injectShareAndAria = function() {
        ensureVisibleLabels();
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
        $('.mail-message-form .dropdown-toggle > .visually-hidden').each(function() {
            if ($.trim($(this).text()) === 'Toggle Dropdown') {
                $(this).text('Attachment options');
            }
        });
        $('.modal .btn-group .dropdown-toggle, .richtext-create-buttons .dropdown-toggle').each(function() {
            var $toggle = $(this);
            if (!$toggle.attr('aria-label') || /toggle dropdown/i.test($toggle.attr('aria-label'))) {
                $toggle.attr('aria-label', 'More attachment options');
            }
            if (!$toggle.attr('title') || /toggle dropdown/i.test($toggle.attr('title'))) {
                $toggle.attr('title', 'More attachment options');
            }
        });
        $('.author-label').each(function() {
            var el = this;
            if (el.getAttribute('data-mt-contrast') === '1') return;
            var cs = getComputedStyle(el);
            var m = cs.color.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/);
            if (!m) return;
            var rgb = [+m[1], +m[2], +m[3]];
            var bg = null;
            var node = el;
            while (node && node !== document.documentElement) {
                var bc = getComputedStyle(node).backgroundColor;
                var bm = bc.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/);
                if (bm && (bm[4] === undefined || parseFloat(bm[4]) > 0.99)) {
                    bg = [+bm[1], +bm[2], +bm[3]];
                    break;
                }
                node = node.parentElement;
            }
            if (!bg) bg = document.documentElement.getAttribute('data-bs-theme') === 'dark' ? [15, 23, 42] : [255, 255, 255];
            var alpha = 1;
            var opNode = el;
            while (opNode && opNode !== document.documentElement) {
                alpha *= parseFloat(getComputedStyle(opNode).opacity || '1');
                opNode = opNode.parentElement;
            }
            var chan = function(c) { c = c / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
            var lum = function(c) { return 0.2126 * chan(c[0]) + 0.7152 * chan(c[1]) + 0.0722 * chan(c[2]); };
            var ratio = function(a, b) { var l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
            var effective = function(c) { return [c[0] * alpha + bg[0] * (1 - alpha), c[1] * alpha + bg[1] * (1 - alpha), c[2] * alpha + bg[2] * (1 - alpha)]; };
            var dark = document.documentElement.getAttribute('data-bs-theme') === 'dark';
            var guard = 0;
            while (ratio(effective(rgb), bg) < 4.5 && guard++ < 24) {
                if (dark) { rgb = [rgb[0] + (255 - rgb[0]) * 0.15, rgb[1] + (255 - rgb[1]) * 0.15, rgb[2] + (255 - rgb[2]) * 0.15]; }
                else { rgb = [rgb[0] * 0.85, rgb[1] * 0.85, rgb[2] * 0.85]; }
            }
            el.style.setProperty('color', 'rgb(' + Math.round(rgb[0]) + ', ' + Math.round(rgb[1]) + ', ' + Math.round(rgb[2]) + ')', 'important');
            el.setAttribute('data-mt-contrast', '1');
        });


    };

    function fixInteractiveControls() {
        [
            ['.profile-banner-image-container .fileinput-button', 'Change cover image'],
            ['.profile-user-photo-container .fileinput-button', 'Change profile photo']
        ].forEach(function(spec) {
            document.querySelectorAll(spec[0]).forEach(function(el) {
                if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', spec[1]);
                if (!el.getAttribute('title')) el.setAttribute('title', spec[1]);
            });
        });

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

        var headings = document.querySelectorAll('#layout-content h1, #layout-content h2, #layout-content h3, #layout-content h4, #layout-content h5, #layout-content h6, .modal.show h1, .modal.show h2, .modal.show h3, .modal.show h4, .modal.show h5, .modal.show h6');
        var headingList = [];
        var hasRealH1 = false;
        for (var hx = 0; hx < headings.length; hx++) {
            var candidate = headings[hx];
            if (candidate.hasAttribute('data-mt2026-heading-level')) {
                candidate.removeAttribute('aria-level');
                candidate.removeAttribute('data-mt2026-heading-level');
            }
            if (candidate.closest('.d-none,[hidden]')) continue;
            var cStyle = getComputedStyle(candidate);
            if (cStyle.display === 'none' || cStyle.visibility === 'hidden' || cStyle.opacity === '0') continue;
            var cRect = candidate.getBoundingClientRect();
            var cSrOnly = candidate.closest('.sr-only,.visually-hidden');
            if ((cRect.width <= 1 || cRect.height <= 1) && !cSrOnly) continue;
            headingList.push(candidate);
            if (candidate.tagName === 'H1' && !candidate.hasAttribute('data-mt2026-generated-h1')) hasRealH1 = true;
        }
        var headingStack = [];
        var seenLevelOne = false;
        for (var hn = 0; hn < headingList.length; hn++) {
            var heading = headingList[hn];
            var rawLevel = parseInt(heading.tagName.charAt(1), 10) || 1;
            while (headingStack.length && headingStack[headingStack.length - 1].tag >= rawLevel) {
                headingStack.pop();
            }
            var isRealH1 = rawLevel === 1 && !heading.hasAttribute('data-mt2026-generated-h1');
            var effectiveLevel;
            if (isRealH1 && !seenLevelOne) {
                effectiveLevel = 1;
            } else if (!headingStack.length) {
                effectiveLevel = (seenLevelOne || hasRealH1) ? 2 : 1;
            } else {
                effectiveLevel = headingStack[headingStack.length - 1].level + 1;
            }
            if (effectiveLevel !== rawLevel) {
                heading.setAttribute('aria-level', String(effectiveLevel));
                heading.setAttribute('data-mt2026-heading-level', '1');
            } else if (heading.hasAttribute('aria-level')) {
                heading.removeAttribute('aria-level');
            }
            if (effectiveLevel === 1) seenLevelOne = true;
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
        $(document).off('.mt2026PointerFocus').on('pointerdown.mt2026PointerFocus keydown.mt2026PointerFocus', function(e) {
            if (e.type === 'pointerdown') document.documentElement.classList.add('mt2026-pointer-focus');
            else document.documentElement.classList.remove('mt2026-pointer-focus');
        });
        var focusMainContent = function() {
            var main = document.getElementById('main-content');
            if (!main) return;
            try { main.focus({ preventScroll: true }); } catch (e) { main.focus(); }
        };
        $(document).off('.mt2026SkipLink').on('click.mt2026SkipLink', 'a[href="#main-content"], .skip-to-content', function() {
            window.setTimeout(focusMainContent, 0);
        });
        $(window).off('.mt2026SkipHash').on('hashchange.mt2026SkipHash', function() {
            if (window.location.hash === '#main-content') focusMainContent();
        });
        if (window.location.hash === '#main-content') window.setTimeout(focusMainContent, 0);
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
        $(document).off('.mt2026PointerFocus');
        $(document).off('.mt2026SkipLink');
        $(window).off('.mt2026SkipHash');
        document.documentElement.classList.remove('mt2026-pointer-focus');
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
