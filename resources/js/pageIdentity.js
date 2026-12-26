humhub.module('modernTheme.pageIdentity', function(module, require, $) {

    var EVENT_NS = '.mt2026PageIdentity';
    var headObserver = null;
    var PREFIX_LABELS = {
        mail: 'Messages',
        notification: 'Notifications',
        calendar: 'Calendar',
        usermap: 'User Location Map',
        sermonaudio: 'SermonAudio',
        'dark-mode': 'Dark Mode',
        cfiles: 'Files',
        birthday: 'Birthday',
        family: 'Family',
        activity: 'Activity',
        marketplace: 'Marketplace',
        updater: 'Updater',
        admin: 'Administration'
    };

    var ACCOUNT_LABELS = {
        '/user/account/edit': 'Edit account',
        '/user/account/change-username': 'Change Username',
        '/user/account/change-email': 'Change Email',
        '/user/account/change-password': 'Change Password',
        '/user/account/delete': 'Delete Account',
        '/user/account/edit-settings': 'Basic Settings',
        '/user/account/edit-modules': 'Modules',
        '/activity/user': 'E-Mail Summaries',
        '/notification/user': 'Notifications',
        '/dark-mode/user': 'Dark Mode'
    };

    var ACCOUNT_NAV_LABELS = {
        '/user/account/edit': 'Edit account',
        '/user/account/edit-settings': 'Basic Settings'
    };

    var clean = function(text) {
        return String(text || '').replace(/\s+/g, ' ').trim();
    };

    var isVisible = function(el) {
        if (!el) return false;
        var rect = el.getBoundingClientRect();
        var style = window.getComputedStyle(el);
        return rect.width > 1 && rect.height > 1 && style.display !== 'none' && style.visibility !== 'hidden';
    };

    var headingText = function(el) {
        var clone = el.cloneNode(true);
        clone.querySelectorAll('a, button, i, svg, script, style, .dropdown, .dropdown-menu, .btn, input, select, textarea').forEach(function(node) {
            node.parentNode.removeChild(node);
        });
        return clean(clone.textContent);
    };

    var normalizePath = function(path) {
        path = String(path || '');
        if (!path) return '/';
        path = path.replace(/\/+$/, '');
        return path || '/';
    };

    var currentPath = function() {
        return normalizePath(window.location.pathname);
    };

    var pathOf = function(link) {
        if (!link) return '';
        var href = link.getAttribute('href');
        if (!href || href.charAt(0) === '#') return '';
        try {
            return normalizePath(new URL(href, window.location.origin).pathname);
        } catch (e) {
            return '';
        }
    };

    var setLinkText = function(link, label) {
        if (!link || clean(link.textContent) === label) return;
        var icon = link.querySelector('i, svg, img');
        if (icon) {
            var nodes = link.childNodes;
            for (var i = nodes.length - 1; i >= 0; i--) {
                if (nodes[i].nodeType === 3) link.removeChild(nodes[i]);
            }
            link.appendChild(document.createTextNode(' ' + label));
        } else {
            link.textContent = label;
        }
    };

    var syncTopbarAccount = function(path) {
        var links = document.querySelectorAll('#topbar .dropdown.account a.dropdown-item[href], #topbar a.dropdown-item[href]');
        for (var i = 0; i < links.length; i++) {
            var link = links[i];
            if (pathOf(link) !== '/user/account/edit') continue;
            setLinkText(link, 'Edit account');
            if (path === '/user/account/edit') link.setAttribute('aria-current', 'page');
            else if (link.getAttribute('aria-current') === 'page') link.removeAttribute('aria-current');
        }
    };

    var mainHeading = function() {
        var headings = document.querySelectorAll('#layout-content .panel-heading');
        for (var i = 0; i < headings.length; i++) {
            var heading = headings[i];
            if (!isVisible(heading)) continue;
            if (heading.closest('.left-navigation, .layout-nav-container, #admin-menu')) continue;
            return heading;
        }
        return null;
    };

    var setMainHeading = function(label) {
        var heading = mainHeading();
        if (!heading) return;
        var desc = heading.querySelector('.text-body-secondary');
        var strong = heading.querySelector('strong');
        if (desc && strong) {
            var stray = false;
            var nodes = heading.childNodes;
            for (var n = 0; n < nodes.length; n++) {
                if (nodes[n].nodeType === 3 && clean(nodes[n].textContent)) stray = true;
            }
            if (clean(strong.textContent) !== label || stray) {
                strong.textContent = label;
                for (var i = nodes.length - 1; i >= 0; i--) {
                    if (nodes[i].nodeType === 3) heading.removeChild(nodes[i]);
                }
                heading.insertBefore(document.createTextNode(' '), desc);
            }
            return;
        }
        if (!desc && clean(heading.textContent) === label) return;
        heading.textContent = '';
        var headingStrong = document.createElement('strong');
        headingStrong.textContent = label;
        heading.appendChild(headingStrong);
        if (desc) {
            heading.appendChild(document.createTextNode(' '));
            heading.appendChild(desc);
        }
    };

    var syncAccountNav = function(path) {
        var links = document.querySelectorAll('#layout-content .left-navigation a.list-group-item, #layout-content .layout-nav-container a.list-group-item, #layout-content .tab-menu a.nav-link[href]');
        for (var i = 0; i < links.length; i++) {
            var link = links[i];
            var linkPath = pathOf(link);
            if (!ACCOUNT_LABELS[linkPath]) continue;
            if (ACCOUNT_NAV_LABELS[linkPath]) setLinkText(link, ACCOUNT_NAV_LABELS[linkPath]);
            var active = linkPath === path;
            if (active) {
                link.classList.add('active');
                link.setAttribute('aria-current', 'page');
            } else {
                link.classList.remove('active');
                if (link.getAttribute('aria-current') === 'page') link.removeAttribute('aria-current');
            }
        }
    };

    var fixDarkModeIntro = function() {
        var bodies = document.querySelectorAll('#layout-content .panel-body');
        for (var i = 0; i < bodies.length; i++) {
            if (/Define basic settings for your profile/i.test(bodies[i].textContent || '')) {
                bodies[i].textContent = 'Choose between light and dark mode, or follow your system setting.';
                return;
            }
        }
    };

    var normaliseLabel = function(text) {
        text = clean(text);
        if (!text || text.length > 48 || text.split(' ').length > 6) return '';
        if (/^(administration(?:\s+menu)?|settings and configuration|your account|my account|filter)$/i.test(text)) return '';
        var config = text.match(/^(.+?)\s+(?:module\s+)?configuration$/i);
        if (config) {
            var base = clean(config[1]);
            if (base && base.length <= 36 && base.split(' ').length <= 5) return base + ' Settings';
        }
        return text;
    };

    var activeLinkText = function(selector) {
        var links = document.querySelectorAll(selector);
        for (var i = 0; i < links.length; i++) {
            if (!isVisible(links[i])) continue;
            var text = clean(links[i].textContent);
            if (text) return text;
        }
        return '';
    };

    var routeLabel = function() {
        var headings = document.querySelectorAll('#layout-content .panel-heading');
        for (var i = 0; i < headings.length; i++) {
            var heading = headings[i];
            if (!isVisible(heading)) continue;
            if (heading.closest('#admin-menu, .layout-nav-container, .layout-sidebar-container, .mt2026-mail-sidebar-head, .mt2026-mail-header-shell')) continue;
            var label = normaliseLabel(headingText(heading));
            if (label) return label;
        }

        var tab = normaliseLabel(activeLinkText('#layout-content .nav-tabs a.active, #layout-content .nav-link.active'));
        if (tab) return tab;

        var top = normaliseLabel(activeLinkText('#top-menu-nav a.active, #top-menu-nav .nav-link.active, #top-menu-nav li.active > a'));
        if (top) return top;

        var segment = window.location.pathname.split('/').filter(Boolean)[0] || '';
        return PREFIX_LABELS[segment] || '';
    };

    var updateH1 = function(label, site, force) {
        var h1s = document.querySelectorAll('#layout-content h1, main h1, h1');
        var generated = [];
        var real = [];
        for (var i = 0; i < h1s.length; i++) {
            if (h1s[i].hasAttribute('data-mt2026-generated-h1')) generated.push(h1s[i]);
            else real.push(h1s[i]);
        }

        if (real.length) {
            var weak = force || real.every(function(h) {
                var text = clean(h.textContent);
                var srOnly = h.classList.contains('sr-only') || h.classList.contains('visually-hidden');
                return srOnly && (!text || text === 'Administration' || text === site);
            });
            if (!weak) return;
            real.forEach(function(h) {
                if (clean(h.textContent) !== label) h.textContent = label;
            });
            return;
        }

        if (generated.length) {
            generated.forEach(function(h) {
                if (clean(h.textContent) !== label) h.textContent = label;
            });
            return;
        }

        var host = document.getElementById('layout-content') || document.querySelector('main');
        if (!host) return;
        var h1 = document.createElement('h1');
        h1.className = 'sr-only';
        h1.setAttribute('data-mt2026-generated-h1', '1');
        h1.textContent = label;
        host.insertBefore(h1, host.firstChild);
    };

    var apply = function() {
        var path = currentPath();
        syncTopbarAccount(path);

        var meta = document.querySelector('meta[name="application-name"], meta[property="og:site_name"]');
        var site = meta ? clean(meta.getAttribute('content')) : '';
        if (!site) return;

        var current = clean(document.title);
        var prefixMatch = current.match(/^\s*\(\d+\)\s*/);
        var prefix = prefixMatch ? prefixMatch[0] : '';
        var rest = clean(current.slice(prefix.length));

        var accountLabel = ACCOUNT_LABELS[path];
        if (accountLabel) {
            var accountTitle = prefix + accountLabel + ' - ' + site;
            if (document.title !== accountTitle) document.title = accountTitle;
            updateH1(accountLabel, site, true);
            setMainHeading(accountLabel);
            syncAccountNav(path);
            if (path === '/dark-mode/user') fixDarkModeIntro();
            return;
        }

        var weak = rest === site || rest === 'Administration - ' + site || rest === 'Administration';
        if (!weak) return;

        var label = routeLabel();
        if (!label) return;

        var nextTitle = prefix + label + ' - ' + site;
        if (document.title !== nextTitle) document.title = nextTitle;
        updateH1(label, site);
    };

    var init = function() {
        $(document)
            .off(EVENT_NS)
            .on('humhub:ready' + EVENT_NS + ' humhub:navigate' + EVENT_NS + ' pjax:end' + EVENT_NS, apply)
            .on('humhub:modules:notification:UpdateTitleNotificationCount' + EVENT_NS, function() {
                window.setTimeout(apply, 0);
            });
        // HumHub's notification dropdown rewrites document.title from its cached view state.
        if (window.MutationObserver && document.head) {
            if (headObserver) headObserver.disconnect();
            headObserver = new MutationObserver(apply);
            headObserver.observe(document.head, { childList: true, subtree: true, characterData: true });
        }
        apply();
    };

    var unload = function() {
        $(document).off(EVENT_NS);
        if (headObserver) {
            headObserver.disconnect();
            headObserver = null;
        }
    };

    module.initOnPjaxLoad = true;
    module.export({ init: init, unload: unload });
});
