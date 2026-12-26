humhub.module('modernTheme.spacePolish', function(module, require, $) {

    var client = require('client');
    var status = require('ui.status');
    var EVENT_NS = '.mt2026SpacePolish';
    var observer = null;
    var syncTimer = null;

    var syncJoinCta = function() {
        var $cta = $('[data-mt2026-join-cta]');
        if (!$cta.length) {
            return;
        }

        var $stream = $('#wallStream');
        var isEmpty = $stream.find('.streamMessage').length > 0;
        var hasEntries = $stream.find('[data-stream-content] .wall-entry').length > 0;
        var show = hasEntries && !isEmpty;

        if (show) {
            $cta.removeAttr('hidden');
        } else {
            $cta.attr('hidden', 'hidden');
        }
        $cta.toggle(show);
    };

    var scheduleSync = function() {
        window.clearTimeout(syncTimer);
        syncTimer = window.setTimeout(function() {
            syncJoinCta();
            setLabels();
        }, 120);
    };

    var contrastTextColor = function(el) {
        var bg = window.getComputedStyle(el).backgroundColor;
        var m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        if (!m) return;
        var rgb = [parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10)].map(function(v) {
            v = v / 255;
            return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        });
        var lum = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
        var whiteContrast = 1.05 / (lum + 0.05);
        var darkLum = 0.0089;
        var darkContrast = (lum + 0.05) / (darkLum + 0.05);
        var color = whiteContrast >= darkContrast ? '#ffffff' : '#111827';
        el.style.setProperty('color', color, 'important');
    };

    var syncSpaceNav = function() {
        var path = window.location.pathname.replace(/\/+$/, '');
        var match = path.match(/^\/s\/([^\/]+)(?:\/|$)/);
        if (!match) return;
        var menu = document.getElementById('space-main-menu');
        if (!menu) return;
        var list = menu.querySelector('.list-group') || menu;
        var aboutHref = '/s/' + match[1] + '/about';
        var links = Array.prototype.slice.call(list.querySelectorAll('a.list-group-item'));
        var about = links.filter(function(a) {
            var href = a.getAttribute('href') || '';
            var text = (a.textContent || '').replace(/\s+/g, ' ').trim();
            return href === aboutHref || text === 'About';
        })[0];
        if (!about) {
            about = document.createElement('a');
            about.className = 'list-group-item';
            about.setAttribute('href', aboutHref);
            var icon = document.createElement('i');
            icon.className = 'fa fa-info-circle';
            icon.setAttribute('aria-hidden', 'true');
            about.appendChild(icon);
            about.appendChild(document.createTextNode('About'));
            list.appendChild(about);
        }
        if (/\/about$/.test(path)) {
            links.forEach(function(a) {
                if (a === about) return;
                a.classList.remove('active');
                a.removeAttribute('aria-current');
            });
            about.classList.add('active');
            about.setAttribute('aria-current', 'page');
        } else {
            about.classList.remove('active');
            about.removeAttribute('aria-current');
        }
    };

    var syncSpaceSettingsNav = function() {
        var path = window.location.pathname.replace(/\/+$/, '');
        var match = path.match(/^\/s\/([^\/]+)\/space\/manage(?:\/|$)/);
        var headers = document.querySelectorAll('.mt2026-space-settings-header');
        if (!match) {
            Array.prototype.forEach.call(headers, function(el) {
                if (el.parentNode) el.parentNode.removeChild(el);
            });
            return;
        }
        var guid = match[1];
        var section = 'settings';
        if (/\/space\/manage\/security(?:\/|$)/.test(path)) {
            section = 'security';
        } else if (/\/space\/manage\/member(?:\/|$)/.test(path)) {
            section = 'members';
        } else if (/\/space\/manage\/module(?:\/|$)/.test(path)) {
            section = 'modules';
        }
        var titles = {
            settings: 'Space settings',
            security: 'Security settings',
            members: 'Members',
            modules: 'Modules'
        };
        var links = [
            { key: 'settings', label: 'Settings', href: '/s/' + guid + '/space/manage' },
            { key: 'security', label: 'Security', href: '/s/' + guid + '/space/manage/security' },
            { key: 'members', label: 'Members', href: '/s/' + guid + '/space/manage/member' },
            { key: 'modules', label: 'Modules', href: '/s/' + guid + '/space/manage/module' }
        ];
        var container = document.querySelector('.layout-content-container');
        if (!container) return;
        var header = container.querySelector('.mt2026-space-settings-header');
        if (!header) {
            header = document.createElement('div');
            header.className = 'mt2026-space-settings-header';
            var title = document.createElement('h2');
            title.className = 'mt2026-space-settings-title';
            header.appendChild(title);
            var nav = document.createElement('nav');
            nav.className = 'mt2026-space-settings-nav';
            nav.setAttribute('aria-label', 'Space settings');
            links.forEach(function(link) {
                var a = document.createElement('a');
                a.setAttribute('data-mt2026-settings-key', link.key);
                a.textContent = link.label;
                nav.appendChild(a);
            });
            header.appendChild(nav);
            container.insertBefore(header, container.firstChild);
        }
        var titleEl = header.querySelector('.mt2026-space-settings-title');
        if (titleEl) titleEl.textContent = titles[section];
        var navEl = header.querySelector('.mt2026-space-settings-nav');
        if (navEl) {
            links.forEach(function(link) {
                var a = navEl.querySelector('a[data-mt2026-settings-key="' + link.key + '"]');
                if (!a) return;
                a.setAttribute('href', link.href);
                var active = link.key === section;
                a.classList.toggle('active', active);
                if (active) {
                    a.setAttribute('aria-current', 'page');
                } else {
                    a.removeAttribute('aria-current');
                }
            });
        }
    };

    var syncSpaceCards = function() {
        var links = document.querySelectorAll('.card.card-space a[data-action-click="content.container.relationship"]');
        Array.prototype.forEach.call(links, function(link) {
            if ((link.textContent || '').replace(/\s+/g, ' ').trim() !== 'Member') return;
            var card = link.closest('.card.card-space') || link.closest('.card');
            if (!card) return;
            var footer = link.parentElement || card.querySelector('.card-footer');
            if (!footer) return;
            var titleEl = card.querySelector('.card-title');
            var name = titleEl ? (titleEl.textContent || '').replace(/\s+/g, ' ').trim() : '';
            if (!name) name = 'space';

            var badge = document.createElement('span');
            badge.className = 'badge mt2026-space-member-badge';
            badge.setAttribute('aria-label', 'You are a member');
            badge.textContent = 'Member';

            var actions = document.createElement('div');
            actions.className = 'mt2026-space-card-actions';

            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'mt2026-space-actions-btn';
            btn.setAttribute('aria-haspopup', 'menu');
            btn.setAttribute('aria-expanded', 'false');
            btn.setAttribute('aria-label', 'Actions for ' + name);
            btn.setAttribute('title', 'Actions for ' + name);
            btn.textContent = '⋮';

            var menu = document.createElement('div');
            menu.className = 'mt2026-space-card-menu';
            menu.setAttribute('role', 'menu');
            menu.setAttribute('hidden', 'hidden');

            var item = document.createElement('a');
            item.href = '#';
            item.className = 'mt2026-space-card-menu-item mt2026-danger';
            item.setAttribute('role', 'menuitem');
            item.textContent = 'Leave space';
            Array.prototype.forEach.call(link.attributes, function(attr) {
                if (attr.name.indexOf('data-') === 0) {
                    item.setAttribute(attr.name, attr.value);
                }
            });

            menu.appendChild(item);
            actions.appendChild(btn);
            actions.appendChild(menu);
            footer.insertBefore(badge, link);
            footer.insertBefore(actions, link);
            if (link.parentNode) link.parentNode.removeChild(link);
        });
    };

    var closeSpaceMenus = function() {
        $('.mt2026-space-card-actions').each(function() {
            var $actions = $(this);
            $actions.find('.mt2026-space-card-menu').attr('hidden', 'hidden');
            $actions.find('.mt2026-space-actions-btn').attr('aria-expanded', 'false');
        });
    };

    var syncMemberTable = function() {
        var path = window.location.pathname.replace(/\/+$/, '');
        if (!/^\/s\/[^\/]+\/space\/manage\/member/.test(path)) return;
        var grids = document.querySelectorAll('.grid-view, .gridview');
        Array.prototype.forEach.call(grids, function(grid) {
            var table = grid.querySelector('table');
            if (!table) return;
            grid.classList.add('mt2026-member-grid');
            table.classList.add('mt2026-member-table');
            var headers = Array.prototype.map.call(table.querySelectorAll('thead th'), function(th) {
                return (th.textContent || '').replace(/\s+/g, ' ').trim();
            });
            Array.prototype.forEach.call(table.querySelectorAll('tbody tr'), function(row) {
                Array.prototype.forEach.call(row.querySelectorAll('td'), function(cell, index) {
                    var label = headers[index] || '';
                    if (label) {
                        cell.setAttribute('data-label', label);
                    } else {
                        cell.removeAttribute('data-label');
                    }
                });
            });
        });
    };

    var enhanceSpaceAboutRoles = function() {
        var path = window.location.pathname.replace(/\/+$/, '');
        if (!/^\/s\/[^\/]+\/about$/.test(path)) return;
        var headings = document.querySelectorAll('h4, h5');
        Array.prototype.forEach.call(headings, function(heading) {
            var label = (heading.textContent || '').replace(/\s+/g, ' ').trim();
            if (label !== 'Owner' && label !== 'Admin' && label !== 'Moderator') return;
            var row = heading.closest('.d-flex');
            if (!row) return;
            row.classList.add('mt2026-role-row');
            var container = row.querySelector('.flex-grow-1') || row;
            var existing = row.querySelector('.mt2026-role-names');
            if (existing && (existing.textContent || '').trim()) return;
            var names = [];
            Array.prototype.forEach.call(row.querySelectorAll('a.has-online-status img'), function(img) {
                var name = img.getAttribute('data-bs-title') || img.getAttribute('title') || '';
                if (!name) {
                    name = (img.getAttribute('alt') || '').replace(/^Profile picture of\s+/i, '');
                }
                name = name.trim();
                if (name && names.indexOf(name) === -1) names.push(name);
            });
            if (!names.length) return;
            if (!existing) {
                existing = document.createElement('span');
                existing.className = 'mt2026-role-names';
                container.appendChild(existing);
            }
            existing.textContent = names.join(', ');
        });
    };

    var setLabels = function() {
        syncSpaceNav();
        syncSpaceSettingsNav();
        enhanceSpaceAboutRoles();
        syncMemberTable();
        syncSpaceCards();

        $('.space-acronym').each(function() {
            contrastTextColor(this);
        });

        $('.layout-sidebar-container').each(function() {
            var $sidebar = $(this);
            var $clone = $sidebar.clone();
            $clone.find('.footer-nav, .text-center, script, style').remove();
            var hasText = $clone.text().replace(/\s+/g, ' ').trim().length > 0;
            var hasWidgets = $sidebar.find('.panel, .card, .widget, iframe, form, img').length > 0;
            var isEmpty = !hasText && !hasWidgets;
            $sidebar.toggleClass('mt2026-empty-sidebar', isEmpty);
            if (isEmpty) {
                $sidebar.attr('aria-hidden', 'true');
            } else {
                $sidebar.removeAttr('aria-hidden');
            }
            var $content = $sidebar.closest('.space-content, .profile-content');
            $content.toggleClass('mt2026-no-sidebar', isEmpty);
        });

        // Core renders the space/profile banner through Html::img with no alt.
        // It is a decorative backdrop, so an empty alt is the correct label.
        $('img.img-profile-header-background').each(function() {
            if (!this.hasAttribute('alt')) {
                this.setAttribute('alt', '');
            }
        });

        // Default space covers are a flat placeholder image; mark the surface
        // so the theme can paint a branded gradient instead.
        $('.panel-profile-header .profile-banner-image-container').each(function() {
            var $container = $(this);
            var isDefault = $container.find('img.img-profile-header-background[src*="default_banner"]').length > 0;
            $container.toggleClass('mt2026-default-cover', isDefault);
        });

        $('.preferences .dropdown-toggle').each(function() {
            var $toggle = $(this);
            if ($toggle.attr('aria-label') !== 'Toggle stream entry menu' && $toggle.attr('aria-label') !== 'Toggle comment menu') {
                return;
            }
            if (!$toggle.attr('title')) {
                $toggle.attr('title', 'Post options');
            }
            $toggle.attr('aria-label', 'Post options');
        });

        $('#space-header-controls-menu').find('a.dropdown-toggle, button.dropdown-toggle, > a, > button').each(function() {
            var $toggle = $(this);
            var desired = $toggle.is('button') ? 'Space actions' : 'Space settings';
            var label = $toggle.attr('aria-label');
            if (!$toggle.attr('title')) {
                $toggle.attr('title', desired);
            }
            if (!label || label === 'Actions' || label === 'Space settings' || label === 'Space actions') {
                $toggle.attr('aria-label', desired);
            }
            if (!$toggle.attr('aria-haspopup')) {
                $toggle.attr('aria-haspopup', 'menu');
            }
        });

        $('.mt2026-space-join-btn').each(function() {
            var $button = $(this);
            if (!$button.attr('aria-label') && String($button.attr('data-method')).toLowerCase() === 'post') {
                $button.attr('aria-label', 'Join this space');
            }
        });
    };

    var filterTimers = [];

    var syncDirectoryFilters = function() {
        var $selects = $('#spacedirectoryfilters-sort, #spacedirectoryfilters-connection');
        if (!$selects.length) {
            return;
        }

        $selects.each(function() {
            var $select = $(this);
            var field = $select.attr('name') || '';
            var $selected = $select.find('option:selected').first();
            var selectedText = $.trim($selected.text());
            var $target = $selected;

            if (!$select.val() || !selectedText) {
                if (field === 'sort') {
                    $target = $select.find('option').filter(function() {
                        return $(this).val() === 'name' && $.trim($(this).text()) !== '';
                    }).first();
                }
                if (!$target.length || !$.trim($target.text())) {
                    $target = $select.find('option').filter(function() {
                        return $.trim($(this).text()) !== '';
                    }).first();
                }
            }

            var label = $target.length ? $.trim($target.text()) : selectedText;
            if (!label) {
                return;
            }

            if ($target.length && $select.val() !== $target.val()) {
                $select.val($target.val());
            }

            var $container = $select.next('.select2-container');
            if (!$container.length) {
                $container = $select.siblings('.select2-container').first();
            }
            if (!$container.length && $select.data('select2') && $select.data('select2').$container) {
                $container = $select.data('select2').$container;
            }
            if (!$container.length) {
                return;
            }

            var $rendered = $container.find('.select2-selection__rendered').first();
            if (!$rendered.length) {
                $rendered = $container.find('.select2-selection__choice').first();
            }
            if (!$rendered.length) {
                return;
            }

            var current = $.trim($rendered.text());
            if (current !== label || $rendered.find('.select2-selection__placeholder').length) {
                $rendered.text(label).attr('title', label);
            }
        });
    };

    var scheduleDirectoryFilters = function() {
        [0, 150, 500].forEach(function(ms) {
            filterTimers.push(window.setTimeout(syncDirectoryFilters, ms));
        });
    };

    var joinSpace = function(event) {
        var link = event.target && event.target.closest
            ? event.target.closest('a.mt2026-space-join-btn[data-method]')
            : null;
        if (!link || String(link.getAttribute('data-method')).toLowerCase() !== 'post' || link.getAttribute('aria-busy') === 'true') {
            return;
        }

        event.preventDefault();
        event.stopPropagation();

        var $link = $(link);
        var originalText = $link.text();

        $link.attr('aria-busy', 'true').addClass('disabled').text('Joining…');

        client.post(link.getAttribute('href'), {}).then(function() {
            status.success('You joined the space');
            window.setTimeout(function() {
                client.reload();
            }, 700);
        }).catch(function() {
            $link.removeAttr('aria-busy').removeClass('disabled').text(originalText);
            status.error('Could not join the space. Please try again.');
        });
    };

    var init = function() {
        document.addEventListener('click', joinSpace, true);
        $(document).off(EVENT_NS).on('humhub:content:newEntry' + EVENT_NS + ' humhub:stream:afterLoad' + EVENT_NS, scheduleSync);

        $(document)
            .off('.mt2026SpaceCards')
            .on('click.mt2026SpaceCards', '.mt2026-space-actions-btn', function(e) {
                e.preventDefault();
                e.stopPropagation();
                var $actions = $(this).closest('.mt2026-space-card-actions');
                var $menu = $actions.find('.mt2026-space-card-menu');
                var wasOpen = !$menu.prop('hidden');
                closeSpaceMenus();
                if (!wasOpen) {
                    $menu.removeAttr('hidden');
                    $(this).attr('aria-expanded', 'true');
                }
            })
            .on('click.mt2026SpaceCards', '.mt2026-space-card-menu-item', function() {
                closeSpaceMenus();
            })
            .on('click.mt2026SpaceCards', function(e) {
                if (!$(e.target).closest('.mt2026-space-card-actions').length) {
                    closeSpaceMenus();
                }
            })
            .on('keydown.mt2026SpaceCards', function(e) {
                if (e.key === 'Escape' || e.key === 'Esc') {
                    closeSpaceMenus();
                }
            });

        $(document)
            .off('select2:ready.mt2026SpaceFilters select2:updated.mt2026SpaceFilters change.mt2026SpaceFilters', '#spacedirectoryfilters-sort, #spacedirectoryfilters-connection')
            .on('select2:ready.mt2026SpaceFilters select2:updated.mt2026SpaceFilters change.mt2026SpaceFilters', '#spacedirectoryfilters-sort, #spacedirectoryfilters-connection', function() {
                window.setTimeout(syncDirectoryFilters, 0);
            })
            .off('click.mt2026SpaceFilters', '.form-search-action-reset a, a[aria-label="Reset filters"]')
            .on('click.mt2026SpaceFilters', '.form-search-action-reset a, a[aria-label="Reset filters"]', function() {
                window.setTimeout(syncDirectoryFilters, 0);
                window.setTimeout(syncDirectoryFilters, 300);
            });
        $(window).off('load.mt2026SpaceFilters').on('load.mt2026SpaceFilters', scheduleDirectoryFilters);
        scheduleDirectoryFilters();

        var stream = document.getElementById('wallStream');
        if (stream && window.MutationObserver) {
            observer = new MutationObserver(scheduleSync);
            observer.observe(stream, { childList: true, subtree: true });
        }

        setLabels();
        syncJoinCta();
    };

    var unload = function() {
        document.removeEventListener('click', joinSpace, true);
        $(document).off(EVENT_NS);
        if (observer) {
            observer.disconnect();
            observer = null;
        }
        window.clearTimeout(syncTimer);
        filterTimers.forEach(function(t) { window.clearTimeout(t); });
        filterTimers = [];
        $(window).off('load.mt2026SpaceFilters');
        $(document).off('.mt2026SpaceFilters');
        $(document).off('.mt2026SpaceCards');
    };

    module.initOnPjaxLoad = true;
    module.export({ init: init, unload: unload });
});
