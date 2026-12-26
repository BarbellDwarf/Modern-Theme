humhub.module('modernTheme.streamComposerPolish', function(module, require, $) {

    var observer = null;
    var debounceTimer = null;
    var scheduleTimer = null;

    var getScope = function(element) {
        var $element = $(element);
        var $form = $element.closest('form');
        if ($form.length) {
            return $form;
        }
        return $element.closest('#contentFormBody, .content-form-body, [data-stream-create-content]');
    };

    var cleanText = function($editor) {
        var $clone = $editor.clone();
        $clone.find('.ProseMirror-widget, .atwho-placeholder, img.ProseMirror-separator, br.ProseMirror-trailingBreak, .placeholder').remove();
        return $.trim($clone.text());
    };

    var hasContent = function(scope) {
        var $scope = $(scope);
        if (!$scope.length) {
            return false;
        }
        var $editor = $scope.find('.ProseMirror').first();
        if ($editor.length) {
            if (cleanText($editor) !== '') {
                return true;
            }
        } else {
            var $textarea = $scope.find('textarea').first();
            if ($textarea.length && $.trim($textarea.val()) !== '') {
                return true;
            }
        }
        return $scope.find('.file-preview img, .file-preview .file-preview-item, .file-preview .file-preview-frame').length > 0;
    };

    var updateScope = function(scope) {
        var $scope = $(scope);
        var $button = $scope.find('#post_submit_button').first();
        if (!$button.length) {
            return;
        }
        var enabled = hasContent($scope);
        $button.prop('disabled', !enabled);
        if (enabled) {
            $button.removeAttr('aria-disabled');
        } else {
            $button.attr('aria-disabled', 'true');
        }
    };

    var updateAll = function() {
        $('#contentFormBody, .content-form-body').each(function() {
            updateScope(this);
        });
        $('form').has('#post_submit_button').each(function() {
            updateScope(this);
        });
    };

    var labelToggle = function(toggle, label) {
        var $toggle = $(toggle);
        $toggle.attr('aria-label', label);
        if (!$toggle.attr('title')) {
            $toggle.attr('title', label);
        }
        if (!$toggle.attr('aria-haspopup')) {
            $toggle.attr('aria-haspopup', 'menu');
        }
        if (!$toggle[0].hasAttribute('aria-expanded')) {
            $toggle.attr('aria-expanded', 'false');
        }
        $toggle.find('.visually-hidden, .sr-only').each(function() {
            var $sr = $(this);
            if (!$.trim($sr.text()) || /^toggle dropdown$/i.test($.trim($sr.text()))) {
                $sr.text(label);
            }
        });
    };

    var enhanceLabels = function() {
        var $composer = $('#contentFormBody, .content-form-body').add($('#contentFormBody').closest('[data-stream-create-content]'));
        if (!$composer.length) {
            $composer = $('[data-stream-create-content]');
        }
        $composer.find('.fileinput-button').each(function() {
            var $upload = $(this);
            if (!$upload.attr('role')) {
                $upload.attr('role', 'button');
            }
            $upload.attr('aria-label', 'Attach files');
            if (!$upload[0].hasAttribute('tabindex')) {
                $upload.attr('tabindex', '0');
            }
        });
        $composer.find('.contentForm_options .dropdown-toggle, #contentFormBody .dropdown-toggle').each(function() {
            var $toggle = $(this);
            var isAttachment = $toggle.closest('.btn-group').length > 0;
            labelToggle(this, isAttachment ? 'More post options' : 'Post options');
        });
        $composer.find('.contentForm_options .nav-item.dropdown > .dropdown-toggle').each(function() {
            labelToggle(this, 'Post options');
        });
    };

    var enhanceAll = function() {
        enhanceLabels();
        updateAll();
    };

    var scheduleEnhance = function() {
        if (debounceTimer) {
            return;
        }
        debounceTimer = window.setTimeout(function() {
            debounceTimer = null;
            enhanceAll();
        }, 120);
    };

    var onFieldEvent = function() {
        var $scope = getScope(this);
        if ($scope.length) {
            updateScope($scope);
        }
        scheduleEnhance();
    };

    var onFileChange = function() {
        var $scope = getScope(this);
        if ($scope.length) {
            window.setTimeout(function() { updateScope($scope); }, 150);
        }
        scheduleEnhance();
    };

    var init = function() {
        enhanceAll();

        $(document)
            .off('.mt2026StreamComposer')
            .on('input.mt2026StreamComposer keyup.mt2026StreamComposer paste.mt2026StreamComposer drop.mt2026StreamComposer change.mt2026StreamComposer',
                '#contentFormBody .ProseMirror, .content-form-body .ProseMirror, #contentFormBody textarea, .content-form-body textarea',
                onFieldEvent)
            .on('change.mt2026StreamComposer', '#contentFormBody input[type="file"], .content-form-body input[type="file"]', onFileChange)
            .on('click.mt2026StreamComposer', '#contentFormBody .fileinput-button, .content-form-body .fileinput-button', scheduleEnhance);

        if (observer) {
            observer.disconnect();
        }
        observer = new MutationObserver(scheduleEnhance);
        observer.observe(document.body, { childList: true, subtree: true });

        window.clearTimeout(scheduleTimer);
        scheduleTimer = window.setTimeout(enhanceAll, 200);
    };

    var unload = function() {
        $(document).off('.mt2026StreamComposer');
        if (observer) {
            observer.disconnect();
            observer = null;
        }
        window.clearTimeout(debounceTimer);
        window.clearTimeout(scheduleTimer);
        debounceTimer = null;
        scheduleTimer = null;
    };

    module.initOnPjaxLoad = true;
    module.export({ init: init, unload: unload });
});
