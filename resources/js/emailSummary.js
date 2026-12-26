humhub.module('modernTheme.emailSummary', function(module, require, $) {

    'use strict';

    var NS = '.mt2026EmailSummary';

    var sync = function() {
        var select = document.querySelector('select[name="MailSummaryForm[interval]"]');
        if (!select) {
            return;
        }
        var never = String(select.value) === '0';
        var controls = document.querySelectorAll(
            'input[type="checkbox"][name="MailSummaryForm[activities][]"], ' +
            'input[type="radio"][name="MailSummaryForm[limitSpacesMode]"]'
        );

        for (var i = 0; i < controls.length; i++) {
            var el = controls[i];
            var check = el.closest('.form-check');
            if (never) {
                if (!el.hasAttribute('data-mt2026-required-state')) {
                    el.setAttribute('data-mt2026-required-state',
                        el.required || el.getAttribute('aria-required') === 'true' ? '1' : '0');
                }
                el.disabled = true;
                el.required = false;
                el.removeAttribute('required');
                el.removeAttribute('aria-required');
                el.setAttribute('aria-disabled', 'true');
                if (check) {
                    check.classList.add('disabled', 'mt2026-disabled');
                    check.setAttribute('aria-disabled', 'true');
                }
            } else {
                el.disabled = false;
                el.removeAttribute('aria-disabled');
                if (el.getAttribute('data-mt2026-required-state') === '1') {
                    el.required = true;
                    el.setAttribute('aria-required', 'true');
                }
                if (check) {
                    check.classList.remove('disabled', 'mt2026-disabled');
                    check.removeAttribute('aria-disabled');
                }
            }
        }

        if (!never) {
            var radios = document.querySelectorAll('input[type="radio"][name="MailSummaryForm[limitSpacesMode]"]');
            var selected = false;
            for (var r = 0; r < radios.length; r++) {
                if (radios[r].checked) {
                    selected = true;
                    break;
                }
            }
            if (!selected && radios.length) {
                for (var d = 0; d < radios.length; d++) {
                    if (!radios[d].disabled) {
                        radios[d].checked = true;
                        break;
                    }
                }
            }
        }
    };

    var init = function() {
        $(document)
            .off(NS)
            .on('change' + NS, 'select[name="MailSummaryForm[interval]"]', sync);
        sync();
    };

    var unload = function() {
        $(document).off(NS);
    };

    module.initOnPjaxLoad = true;
    module.export({ init: init, unload: unload });
});
