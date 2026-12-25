humhub.module('modernTheme.contextSwitcher', function(module, require, $) {

    var isOpen = false;
    var lastOpener = null;

    var init = function(pjax) {
        if (isOpen) {
            closeSwitcher();
        }
        bindToggleButton();
        bindCloseButton();
        bindOutsideClick();
        bindKeyboard();
        bindArrowNavigation();
        bindSearch();
        initSearchAll();
        bindExpandSections();
        updateActiveState();
        initPeopleFilters();
        initSpaceSidebarMobile();

        $(document).off('pjax:end.contextSwitcher').on('pjax:end.contextSwitcher', function() {
            init(true);
        });
    };

    var restoreFocus = function() {
        if (lastOpener && document.documentElement.contains(lastOpener) && lastOpener.getClientRects().length) {
            try { lastOpener.focus(); } catch (e) {}
            return;
        }
        var $visible = $('#context-switcher-btn, .context-switcher-button, #mt2026-mobile-search').filter(':visible').first();
        if ($visible.length) {
            try { $visible.trigger('focus'); } catch (e) {}
        }
    };

    var openSwitcher = function(opener) {
        var $menu = $('#context-switcher-menu');
        var $btn = $('.context-switcher-button');

        if (!$menu.length) return;
        if (opener && opener.focus) {
            lastOpener = opener;
        } else if (document.activeElement && document.activeElement !== document.body) {
            lastOpener = document.activeElement;
        }

        $menu.css({visibility:'visible', opacity:'1', pointerEvents:'auto'}).attr('aria-hidden', 'false');
        $btn.attr('aria-expanded', 'true').addClass('active');
        $('#mt2026-mobile-search').attr('aria-expanded', 'true');
        $('body').addClass('mt2026-context-open');
        isOpen = true;

        if (window.innerWidth <= 991) {
            $('body').css('overflow', 'hidden');
        }

        var $search = $('#context-search-input');
        if ($search.length) {
            $search.val('').trigger('input').focus();
        }
    };

    var closeSwitcher = function() {
        var $menu = $('#context-switcher-menu');
        var $btn = $('.context-switcher-button');

        $menu.css({visibility:'hidden', opacity:'0', pointerEvents:'none'}).attr('aria-hidden', 'true');
        $btn.attr('aria-expanded', 'false').removeClass('active');
        $('#mt2026-mobile-search').attr('aria-expanded', 'false');
        isOpen = false;

        $('body').removeClass('mt2026-context-open').css('overflow', '');
    };

    var toggleSwitcher = function(opener) {
        if (isOpen) {
            closeSwitcher();
        } else {
            openSwitcher(opener);
        }
    };

    var bindToggleButton = function() {
        $(document).off('click.contextSwitcher', '#context-switcher-btn, .context-switcher-button, #mt2026-mobile-search')
            .on('click.contextSwitcher', '#context-switcher-btn, .context-switcher-button, #mt2026-mobile-search', function(e) {
                e.stopPropagation();
                toggleSwitcher(this);
            });
    };

    var bindCloseButton = function() {
        $(document).off('click.contextClose', '[data-mt2026-context-close]')
            .on('click.contextClose', '[data-mt2026-context-close]', function(e) {
                e.preventDefault();
                closeSwitcher();
                restoreFocus();
            });
    };

    var bindOutsideClick = function() {
        $(document).off('mousedown.contextSwitcher')
            .on('mousedown.contextSwitcher', function(e) {
                if (isOpen && !$(e.target).closest('#context-switcher, #mt2026-mobile-search').length) {
                    closeSwitcher();
                }
            });
    };

    var bindKeyboard = function() {
        document.removeEventListener('keydown', handleKeydown);
        document.addEventListener('keydown', handleKeydown);
    };

    var handleKeydown = function(e) {
        if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
            e.preventDefault();
            toggleSwitcher();
        }
        if (e.key === 'Escape') {
            if (isOpen) {
                closeSwitcher();
                restoreFocus();
            }
        }
    };

    var bindArrowNavigation = function() {
        $(document).off('keydown.contextNav', '#context-switcher-menu, #context-search-input')
            .on('keydown.contextNav', '#context-switcher-menu, #context-search-input', function(e) {
                if (!isOpen) return;

                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault();

                    var $items = $('#context-switcher-menu .context-item:visible');
                    var $search = $('#context-search-input');
                    var $focused = $(document.activeElement);
                    var currentIndex = $items.index($focused);

                    if (e.key === 'ArrowDown') {
                        if ($focused.is($search) || currentIndex < 0) {
                            $items.first().focus();
                        } else if (currentIndex >= $items.length - 1) {
                            $search.focus();
                        } else {
                            $items.eq(currentIndex + 1).focus();
                        }
                    } else {
                        if ($focused.is($search)) {
                            $items.last().focus();
                        } else if (currentIndex <= 0) {
                            $search.focus();
                        } else {
                            $items.eq(currentIndex - 1).focus();
                        }
                    }
                }

                if (e.key === 'Enter' && $(this).is('#context-search-input')) {
                    var $all = $('#context-search-all');
                    if ($all.length) {
                        e.preventDefault();
                        window.location.href = $all.attr('href');
                    }
                }
            });
    };

    var initSearchAll = function() {
        var $all = $('#context-search-all');
        if (!$all.length) return;
        if (typeof $all.data('base-href') === 'undefined') {
            $all.data('base-href', $all.attr('href') || '/content/search');
        }
    };

    var updateSearchAll = function(rawQuery) {
        var $all = $('#context-search-all');
        if (!$all.length) return;
        var $label = $all.find('.context-search-all-label');
        var base = $all.data('base-href') || $all.attr('href') || '/content/search';
        base = String(base).split('?')[0];
        if (rawQuery) {
            $label.text('Search all content for \u201c' + rawQuery + '\u201d');
            $all.attr('href', base + '?keyword=' + encodeURIComponent(rawQuery));
        } else {
            $label.text('Search all content');
            $all.attr('href', base);
        }
    };

    var bindSearch = function() {
        $(document).off('input.contextSearch', '#context-search-input')
            .on('input.contextSearch', '#context-search-input', function() {
                var rawQuery = $(this).val().trim();
                var query = rawQuery.toLowerCase();
                updateSearchAll(rawQuery);
                var $menu = $('#context-switcher-menu');
                var sectionCounts = [];
                var totalMatches = 0;

                $menu.find('.context-section').each(function() {
                    sectionCounts.push({ el: this, count: 0 });
                });

                $menu.find('.context-item').each(function() {
                    var $item = $(this);
                    var name = $item.find('.item-name').text().toLowerCase();
                    var searchName = ($item.data('search-name') || '').toLowerCase();
                    var startsWith = name.indexOf(query) === 0 || searchName.indexOf(query) === 0;
                    var contains = name.indexOf(query) !== -1 || searchName.indexOf(query) !== -1;
                    var matches = !query || startsWith || contains;
                    $item.toggle(matches);
                    if (matches) {
                        totalMatches++;
                        var section = $item.closest('.context-section')[0];
                        for (var i = 0; i < sectionCounts.length; i++) {
                            if (sectionCounts[i].el === section) {
                                sectionCounts[i].count++;
                                break;
                            }
                        }
                    }
                    if (query && matches && startsWith) {
                        $item.prependTo($item.parent());
                    }
                });

                $menu.find('.context-section').each(function() {
                    var count = 0;
                    for (var i = 0; i < sectionCounts.length; i++) {
                        if (sectionCounts[i].el === this) {
                            count = sectionCounts[i].count;
                            break;
                        }
                    }
                    $(this).toggle(count > 0);
                });

                var $noResults = $menu.find('[data-mt2026-context-no-results]');
                if ($noResults.length) {
                    $noResults.prop('hidden', !(query && totalMatches === 0));
                    if (query && totalMatches === 0) {
                        $noResults.text('No matches for "' + rawQuery + '".');
                    }
                }
            });
    };

    var bindExpandSections = function() {
        $(document).off('click.contextExpand', '.expand-toggle')
            .on('click.contextExpand', '.expand-toggle', function(e) {
                e.stopPropagation();
                var $toggle = $(this);
                var $content = $toggle.siblings('.expand-content');
                $toggle.toggleClass('expanded');
                $content.toggleClass('expanded');
            });
    };

    var normalizePath = function(url) {
        if (!url) return '';
        var path = url;
        if (path.indexOf('http://') === 0 || path.indexOf('https://') === 0) {
            try {
                path = new URL(path).pathname;
            } catch (e) {
                path = url;
            }
        }
        path = path.split('?')[0].split('#')[0];
        return path.replace(/\/+$/, '') || '/';
    };

    var getRouteContext = function(path) {
        if (/^\/mail(?:\/|$)/.test(path)) {
            return { label: 'Messages', icon: '<i class="fa fa-envelope" aria-hidden="true"></i>' };
        }
        if (/^\/calendar(?:\/|$)/.test(path)) {
            return { label: 'Calendar', icon: '<i class="fa fa-calendar" aria-hidden="true"></i>' };
        }
        if (/^\/admin(?:\/|$)/.test(path)) {
            return { label: 'Administration', icon: '<i class="fa fa-cog" aria-hidden="true"></i>' };
        }
        if (/^\/content\/search(?:\/|$)/.test(path)) {
            return { label: 'Search', icon: '<i class="fa fa-search" aria-hidden="true"></i>' };
        }
        if (/^\/notification(?:\/|$)/.test(path)) {
            return { label: 'Notifications', icon: '<i class="fa fa-bell" aria-hidden="true"></i>' };
        }
        if (/^\/spaces(?:\/|$)/.test(path)) {
            return { label: 'Spaces', icon: '<i class="fa fa-compass" aria-hidden="true"></i>' };
        }
        if (/^\/marketplace(?:\/|$)/.test(path)) {
            return { label: 'Marketplace', icon: '<i class="fa fa-shopping-bag" aria-hidden="true"></i>' };
        }
        if (/^\/(?:user\/)?people(?:\/|$)/.test(path) || path === '/people') {
            return { label: 'Directory', icon: '<i class="fa fa-users" aria-hidden="true"></i>' };
        }
        return null;
    };

    var updateActiveState = function() {
        var $label = $('.context-switcher-button .context-label');
        var $icon = $('.context-switcher-button .context-icon');
        var path = normalizePath(window.location.pathname);

        if (!$label.length) return;
        var routeContext = getRouteContext(path);

        // Recompute active item from current URL (important on PJAX navigation where
        // topbar isn't fully re-rendered).
        var $serverActive = $('#context-switcher-menu .context-item.active').first();
        $('#context-switcher-menu .context-item').removeClass('active');
        var $activeItem = $('#context-general-list .context-item').filter(function() {
            var href = normalizePath($(this).attr('href') || '');
            return href && (path === href || path.indexOf(href + '/') === 0);
        }).first();

        if (!$activeItem.length) {
            $activeItem = $('#context-spaces-list .context-item').filter(function() {
                var href = normalizePath($(this).attr('href') || '');
                return href && (path === href || path.indexOf(href + '/') === 0);
            }).first();
        }

        if (!$activeItem.length && routeContext) {
            $activeItem = $('#context-general-list .context-item[data-context-key="people"]').first();
        }

        if ($activeItem.length) {
            $activeItem.addClass('active');
        } else if (!routeContext) {
            // Fallback to any pre-marked active item from server render.
            $activeItem = $serverActive;
            $activeItem.addClass('active');
        }

        if (routeContext) {
            $label.text(routeContext.label);
            if ($icon.length) $icon.html(routeContext.icon);
            return;
        }

        // Never replace the icon class here: server-rendered icon can be an <img>.
        // Sync button state from active item when available.
        if ($activeItem.length) {
            var activeName = $activeItem.find('.item-name').text().trim();
            var activeIconHtml = $activeItem.find('.item-icon').html();

            if (activeName) {
                $label.text(activeName);
            }
            if (activeIconHtml && $icon.length) {
                $icon.html(activeIconHtml);
            }
            return;
        }

        // Fallback: keep server-rendered label/icon intact.
        var defaultLabel = $label.data('default');
        if (defaultLabel) {
            $label.text(defaultLabel);
        }
    };

    var initSpaceSidebarMobile = function() {
        if (window.innerWidth > 767) return;

        var $container = $('.layout-nav-container');
        if (!$container.length) return;

        // Remove any old toggle injected by a previous run to avoid duplicates on pjax navigation
        $container.find('.mt2026-space-nav-toggle').remove();

        var $nav = $container.find('.list-group, .nav').first();
        if (!$nav.length) return;

        // Remove old collapse classes — CSS handles horizontal scroll, no JS collapse needed
        $nav.removeClass('mt2026-space-nav-collapsed mt2026-space-nav-expanded');
    };

    var initPeopleFilters = function() {
        if (window.innerWidth >= 768) return;

        // Find the People page filter row (contains keyword search)
        var $row = $('.panel-body .row.gy-2').filter(function() {
            return $(this).find('.form-search-filter-keyword').length > 0;
        });

        if (!$row.length) return;

        // Only inject once
        if ($row.find('.mt2026-more-filters-btn-wrap').length) return;

        var $btnWrap = $('<div class="mt2026-more-filters-btn-wrap col-12">' +
            '<button class="mt2026-more-filters-btn" type="button">' +
            '<i class="fa fa-sliders"></i> Filters</button></div>');

        $row.find('.form-search-filter-keyword').after($btnWrap);

        $btnWrap.find('.mt2026-more-filters-btn').on('click', function() {
            var $btn = $(this);
            $row.toggleClass('filters-expanded');
            $btn.toggleClass('active');
        });

        // Prevent auto-focus on keyword input on mobile
        $row.find('.form-search-filter-keyword input').blur();
    };

    var unload = function() {
        closeSwitcher();
        $(document).off('.contextSwitcher');
        $(document).off('.contextNav');
        $(document).off('.contextSearch');
        $(document).off('.contextExpand');
        $(document).off('.contextClose');
        $(document).off('pjax:end.contextSwitcher');
        document.removeEventListener('keydown', handleKeydown);
    };

    module.initOnPjaxLoad = true;

    module.export({
        init: init,
        unload: unload,
        open: openSwitcher,
        close: closeSwitcher,
        toggle: toggleSwitcher
    });
});
