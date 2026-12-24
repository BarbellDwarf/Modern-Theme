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

    var updateH1 = function(label, site) {
        var h1s = document.querySelectorAll('#layout-content h1, main h1, h1');
        var generated = [];
        var real = [];
        for (var i = 0; i < h1s.length; i++) {
            if (h1s[i].hasAttribute('data-mt2026-generated-h1')) generated.push(h1s[i]);
            else real.push(h1s[i]);
        }

        if (real.length) {
            var weak = real.every(function(h) {
                var text = clean(h.textContent);
                var srOnly = h.classList.contains('sr-only') || h.classList.contains('visually-hidden');
                return srOnly && (!text || text === 'Administration' || text === site);
            });
            if (!weak) return;
            real.forEach(function(h) { h.textContent = label; });
            return;
        }

        if (generated.length) {
            generated.forEach(function(h) { h.textContent = label; });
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
        var meta = document.querySelector('meta[name="application-name"], meta[property="og:site_name"]');
        var site = meta ? clean(meta.getAttribute('content')) : '';
        if (!site) return;

        var current = clean(document.title);
        var prefixMatch = current.match(/^\s*\(\d+\)\s*/);
        var prefix = prefixMatch ? prefixMatch[0] : '';
        var rest = clean(current.slice(prefix.length));
        var weak = rest === site || rest === 'Administration - ' + site || rest === 'Administration';
        if (!weak) return;

        var label = routeLabel();
        if (!label) return;

        document.title = prefix + label + ' - ' + site;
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
