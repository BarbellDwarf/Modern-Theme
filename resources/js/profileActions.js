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

    var promoteUploads = function() {
        $('.panel-profile').each(function() {
            var $profile = $(this);
            var $menu = $profile.find('#user-header-controls-menu .dropdown-menu');
            if (!$menu.length) {
                return;
            }

            var uploads = [
                {
                    type: 'cover',
                    input: '.profile-banner-image-container .image-upload-buttons input[type="file"]',
                    label: 'Change cover image',
                    icon: 'fa-image',
                },
                {
                    type: 'photo',
                    input: '.profile-user-photo-container .image-upload-buttons input[type="file"]',
                    label: 'Change profile photo',
                    icon: 'fa-user',
                },
            ];

            uploads.forEach(function(upload) {
                if ($menu.find('.mt2026-upload-action[data-mt2026-upload="' + upload.type + '"]').length) {
                    return;
                }
                var $input = $profile.find(upload.input).first();
                if (!$input.length) {
                    return;
                }
                var $btn = $('<button type="button" class="dropdown-item mt2026-upload-action"></button>')
                    .attr('data-mt2026-upload', upload.type)
                    .append($('<i class="fa ' + upload.icon + '" aria-hidden="true"></i>'))
                    .append(document.createTextNode(upload.label));
                $btn.on('click', function() {
                    $input[0].click();
                });
                $('<li></li>').append($btn).appendTo($menu);
            });
        });
    };

    var init = function() {
        promoteMessage();
        promoteUploads();
    };

    module.initOnPjaxLoad = true;
    module.export({ init: init });
});
