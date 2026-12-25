/**
 * Modern Theme - per-screen stylesheets under PJAX.
 *
 * mail.css, mail-redesign.css and calendar.css are only linked on their own
 * screens (see Events::registerScreenSheets). HumHub's PJAX swaps #layout-content
 * without reloading the document head, so arriving on Messages or Calendar over
 * PJAX would leave those screens without their stylesheets. Force a real page
 * load whenever a navigation touches a per-screen route.
 */
(function () {
  'use strict';

  function isScreenPath(url) {
    try {
      var target = new URL(url, window.location.href);
      if (target.origin !== window.location.origin) {
        return false;
      }
      var path = target.pathname.replace(/^\/+/, '');
      return /^mail(\/|$)/.test(path) || /(^|\/)calendar(\/|$)/.test(path);
    } catch (e) {
      return false;
    }
  }

  function shouldBypassPjax(url) {
    return isScreenPath(window.location.href) || isScreenPath(url);
  }

  // Mark anchors so jquery.pjax's click selector skips them and the browser does a full load.
  document.addEventListener('click', function (event) {
    if (!(event.target instanceof Element)) {
      return;
    }
    var link = event.target.closest('a[href]');
    if (!link || link.hasAttribute('data-pjax-prevent')) {
      return;
    }
    var href = link.getAttribute('href') || '';
    if (!href || href.charAt(0) === '#' || link.target === '_blank' || link.hasAttribute('download')) {
      return;
    }
    if (shouldBypassPjax(link.href)) {
      link.setAttribute('data-pjax-prevent', '');
    }
  }, true);

  // Catch programmatic PJAX navigations too (client.pjax.redirect / reload).
  function hookPjax() {
    var $ = window.jQuery;
    if (!$) {
      return;
    }
    $(document).on('pjax:beforeSend', function (event, xhr, options) {
      if (!options || !options.url) {
        return;
      }
      if (shouldBypassPjax(options.url)) {
        window.location.assign(new URL(options.url, window.location.href).href);
        return false;
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', hookPjax);
  } else {
    hookPjax();
  }
})();
