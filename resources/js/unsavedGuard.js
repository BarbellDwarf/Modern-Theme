humhub.module('modernTheme.unsavedGuard', function(module, require, $) {

    var NS = '.mt2026UnsavedGuard';
    var FIELD_SELECTOR = 'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="image"]), select, textarea, [contenteditable="true"], [contenteditable=""]';
    var EDITOR_SELECTOR = '[contenteditable="true"], [contenteditable=""], textarea';
    var SETTINGS_PAGE = /^\/(?:modern-theme\/config|mail\/config|admin\/setting(?:\/|$))/;

    var cleanEditorValue = function(el) {
        if (!el || !el.closest) {
            return '';
        }
        if (!$(el).is('[contenteditable="true"], [contenteditable=""]')) {
            return $.trim($(el).val() || '');
        }
        var clone = el.cloneNode(true);
        var junk = clone.querySelectorAll('.ProseMirror-widget, .atwho-placeholder, .ProseMirror-trailingBreak');
        for (var i = 0; i < junk.length; i++) {
            junk[i].parentNode.removeChild(junk[i]);
        }
        return $.trim((clone.textContent || '').replace(/\u200B/g, ''));
    };

    var readField = function(el) {
        var tag = (el.tagName || '').toLowerCase();
        if (tag === 'select') {
            var value = $(el).val();
            return JSON.stringify(value == null ? [] : (Array.isArray(value) ? value : [value]));
        }
        if (tag === 'input') {
            var type = (el.type || '').toLowerCase();
            if (type === 'checkbox' || type === 'radio') {
                return el.checked ? '1' : '0';
            }
            if (type === 'file') {
                return el.files && el.files.length ? 'file:' + el.files.length : '';
            }
            return String(el.value == null ? '' : el.value);
        }
        return $(el).is(EDITOR_SELECTOR) && !$(el).is('textarea') ? cleanEditorValue(el) : $.trim($(el).val() || '');
    };

    var fieldKey = function(el, index, counts) {
        var tag = (el.tagName || '').toLowerCase();
        var type = (el.type || '').toLowerCase();
        var key;
        if (el.id) {
            key = 'id:' + el.id;
        } else if (el.name) {
            key = 'name:' + el.name + ':' + (type || tag);
        } else {
            key = 'tag:' + tag + ':' + index;
        }
        if (type === 'radio') {
            key += ':v:' + (el.value || index);
        }
        if (counts[key] === undefined) {
            counts[key] = 0;
        } else {
            counts[key] += 1;
            key += '#' + counts[key];
        }
        return key;
    };

    var captureBaseline = function($form) {
        var values = {};
        var counts = {};
        $form.find(FIELD_SELECTOR).each(function(index) {
            values[fieldKey(this, index, counts)] = readField(this);
        });
        return values;
    };

    var hasDraft = function($form) {
        var baseline = $form.data('mt2026Baseline');
        if (!baseline) {
            baseline = captureBaseline($form);
            $form.data('mt2026Baseline', baseline);
        }
        var dirty = false;
        var counts = {};
        $form.find(FIELD_SELECTOR).each(function(index) {
            if (dirty) {
                return false;
            }
            var key = fieldKey(this, index, counts);
            var current = readField(this);
            if (!Object.prototype.hasOwnProperty.call(baseline, key)) {
                baseline[key] = current;
                return;
            }
            if (current !== baseline[key]) {
                dirty = true;
                return false;
            }
        });
        return dirty;
    };

    // Core arms a beforeunload prompt for every acknowledged form as soon as it
    // initialises. Only a real draft should keep that prompt: untouched
    // settings, search and filter forms stay disarmed, and reverting an edit
    // disarms the prompt again. Clearing the stored snapshot disarms core's
    // handler.
    var sync = function(form) {
        var $form = $(form);
        if (!$form.length || !$form.is('form')) {
            return;
        }
        if (!$form.is('[data-ui-addition~="acknowledgeForm"]')) {
            return;
        }

        if (!hasDraft($form)) {
            $form.data('state', null);
        } else if (!$form.data('state')) {
            $form.data('state', 'draft');
        }
    };

    var syncAll = function() {
        $('form[data-ui-addition~="acknowledgeForm"]').each(function() {
            sync(this);
        });
    };

    // Theme and module config forms do not set HumHub's ActiveForm
    // acknowledge option, so opt them into the same guard.
    var ensureAcknowledgedForms = function() {
        if (!SETTINGS_PAGE.test(window.location.pathname)) {
            return;
        }
        var additions = null;
        $('form').each(function() {
            var $form = $(this);
            var current = $.trim($form.attr('data-ui-addition') || '');
            if (current.split(/\s+/).indexOf('acknowledgeForm') !== -1) {
                return;
            }
            if ((($form.attr('method') || 'get').toLowerCase()) !== 'post') {
                return;
            }
            $form.attr('data-ui-addition', current ? current + ' acknowledgeForm' : 'acknowledgeForm');
            try {
                if (window.humhub && humhub.initialized) {
                    additions = additions || require('ui.additions');
                    additions.apply($form, 'acknowledgeForm');
                }
            } catch (e) {}
        });
    };

    var onInteract = function(event) {
        sync($(event.target).closest('form'));
    };

    var init = function() {
        ensureAcknowledgedForms();
        syncAll();

        // Core may arm its snapshots after this module inits. Re-run once the
        // current task queue drains so the first pass sees them.
        window.setTimeout(function() {
            ensureAcknowledgedForms();
            syncAll();
        }, 0);

        // Forms loaded after init (composer, mail) arm on first touch.
        $(document)
            .off(NS)
            .on('focusin' + NS + ' input' + NS + ' change' + NS, onInteract);
    };

    var unload = function() {
        $(document).off(NS);
    };

    module.initOnPjaxLoad = true;
    module.export({ init: init, unload: unload });
});
