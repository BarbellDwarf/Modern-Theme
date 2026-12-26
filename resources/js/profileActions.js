humhub.module('modernTheme.profileActions', function(module, require, $) {

    'use strict';

    var promoteMessage = function() {
        $('.panel-profile .controls.controls-header').each(function() {
            var $controls = $(this);
            if ($controls.find('.mt2026-profile-message-btn').length) {
                return;
            }

            var $menu = $controls.find('#user-header-controls-menu');
            var $send = $menu.find('.dropdown-menu a[href*="/mail/mail/create"]').filter(function() {
                return /send message/i.test((this.textContent || '').replace(/\s+/g, ' ').trim());
            }).first();
            if (!$menu.length || !$send.length) {
                return;
            }

            var $btn = $('<a class="btn btn-primary btn-sm mt2026-profile-message-btn"></a>')
                .attr('href', $send.attr('href'))
                .append($('<i class="fa fa-envelope" aria-hidden="true"></i>'))
                .append(document.createTextNode(' Message'));

            var send = $send[0];
            for (var i = 0; i < send.attributes.length; i++) {
                var attr = send.attributes[i];
                if (attr.name.indexOf('data-') === 0 || attr.name === 'title') {
                    $btn.attr(attr.name, attr.value);
                }
            }

            $send.closest('li').remove();
            $menu.before($btn);
        });
    };

    var init = function() {
        promoteMessage();
    };

    module.initOnPjaxLoad = true;
    module.export({ init: init });
});
