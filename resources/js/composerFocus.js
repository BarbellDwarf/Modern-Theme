humhub.module('modernTheme.composerFocus', function(module, require, $) {

    // The dashboard composer links to /s/<space>/home?compose=1. HumHub builds
    // the wall form after this module runs, so poll briefly for ProseMirror.
    var MAX_TRIES = 20;
    var RETRY_MS = 100;

    var isComposeRequest = function() {
        return /(^\?|&)compose=1(&|$)/.test(window.location.search);
    };

    var dropFlag = function() {
        try {
            var search = window.location.search.replace(/([?&])compose=1(&|$)/, function(match, prefix, suffix) {
                return suffix ? prefix : '';
            });
            var url = window.location.pathname + search + window.location.hash;
            window.history.replaceState(window.history.state, '', url);
        } catch (e) {
            // Older browsers: leaving the flag only costs a re-focus on reload.
        }
    };

    var afterTick = function(fn) {
        if (typeof window.requestAnimationFrame === 'function') {
            window.requestAnimationFrame(function() {
                window.setTimeout(fn, 0);
            });
        } else {
            window.setTimeout(fn, 16);
        }
    };

    var focus = function(attempt) {
        var editor = document.querySelector(
            '[data-stream-create-content] .ProseMirror[contenteditable="true"]'
        );

        if (!editor) {
            if (attempt < MAX_TRIES) {
                window.setTimeout(function() {
                    focus(attempt + 1);
                }, RETRY_MS);
            }
            return;
        }

        var finish = function() {
            var target = editor.isConnected ? editor : document.querySelector(
                '[data-stream-create-content] .ProseMirror[contenteditable="true"]'
            );
            if (!target) return;
            var wrapper = target.closest('[data-stream-create-content]') || target;
            if (wrapper.scrollIntoView) {
                try {
                    wrapper.scrollIntoView({ block: 'center' });
                } catch (e) {
                    wrapper.scrollIntoView();
                }
            }

            try {
                target.focus({ preventScroll: true });
            } catch (e) {
                target.focus();
            }

            dropFlag();
        };

        var isExpanded = function() {
            var body = document.getElementById('contentFormBody');
            return !!(body && body.classList.contains('contentForm-expanded'));
        };

        var openForm = function(retried) {
            if (!editor.isConnected) {
                finish();
                return;
            }
            try {
                editor.click();
            } catch (e) {
                try {
                    editor.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
                } catch (err) {}
            }
            afterTick(function() {
                if (isExpanded() || retried) {
                    finish();
                } else {
                    openForm(true);
                }
            });
        };

        openForm(false);
    };

    var init = function() {
        if (isComposeRequest()) {
            focus(0);
        }
    };

    module.initOnPjaxLoad = true;
    module.export({ init: init, unload: function() {} });
});
