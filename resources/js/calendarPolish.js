humhub.module('modernTheme.calendarPolish', function(module, require, $) {

    var observer = null;
    var modalObserver = null;
    var timer = null;
    var dismissed = false;
    var requestPending = false;
    var requestFailed = false;

    var VIEW_BUTTONS = '.fc-dayGridMonth-button, .fc-timeGridWeek-button, .fc-timeGridDay-button, .fc-listWeek-button';
    var NAV_BUTTONS = '.fc-prev-button, .fc-next-button, .fc-today-button';
    var TODAY_BUTTON = '.fc-today-button';
    var FILTERS_OPEN = 'mt2026-calendar-filters--open';
    var FILTERS_PANEL_ID = 'mt2026-calendar-filters-panel';

    var calendarLoadPath = function() {
        var url = $('#calendar').attr('data-load-url') || '';
        if (!url) {
            return '';
        }
        try {
            return new URL(url, window.location.origin).pathname;
        } catch (e) {
            return url;
        }
    };

    var isCalendarLoad = function(url) {
        if (!url) {
            return false;
        }
        try {
            var parsed = new URL(url, window.location.origin);
            var target = calendarLoadPath();
            if (target && parsed.pathname === target) {
                return true;
            }
            return /\/calendar\/.*load-ajax/.test(parsed.pathname)
                || (/load-ajax/.test(parsed.pathname) && /calendar/i.test(parsed.pathname));
        } catch (e) {
            return false;
        }
    };

    var isLoading = function() {
        var $loader = $('#calendar-overview-loader');
        return $loader.length > 0 && ($loader.children().length > 0 || $.trim($loader.text()) !== '');
    };

    var hasLoadError = function() {
        return $('.mt2026-calendar-load-error').length > 0;
    };

    var clearLoader = function() {
        $('#calendar-overview-loader').empty();
    };

    var removeLoadError = function() {
        $('.mt2026-calendar-load-error').remove();
    };

    var isCalendarEntryRequest = function(url) {
        if (!url) {
            return false;
        }
        try {
            var parsed = new URL(url, window.location.origin);
            return /\/calendar\//.test(parsed.pathname) && /entry\//.test(parsed.pathname);
        } catch (e) {
            return /\/calendar\//.test(url) && /entry\//.test(url);
        }
    };

    var showForbiddenNotice = function() {
        var copy = 'You do not have permission to do that.';
        var $modal = $('#globalModal');
        if ($modal.hasClass('show')) {
            var $body = $modal.find('.modal-body').first();
            if (!$body.length) {
                $body = $modal.find('.modal-content').first();
            }
            if (!$body.length) {
                $body = $modal;
            }
            var $modalAlert = $('<div class="alert alert-warning mt2026-calendar-forbidden" role="alert"></div>');
            $modalAlert.append($('<span></span>').text(copy));
            $modalAlert.append(
                $('<button type="button" class="btn btn-sm btn-secondary mt2026-calendar-forbidden-close" data-bs-dismiss="modal"></button>')
                    .text('Close')
            );
            $body.empty().append($modalAlert);
            return;
        }

        var $calendar = $('#calendar');
        if (!$calendar.length) {
            return;
        }
        $('.mt2026-calendar-forbidden--inline').remove();
        var $inline = $('<div class="alert alert-warning mt2026-calendar-forbidden mt2026-calendar-forbidden--inline" role="alert"></div>');
        $inline.append($('<span></span>').text(copy));
        $inline.append(
            $('<button type="button" class="btn btn-sm btn-secondary mt2026-calendar-forbidden-dismiss"></button>')
                .attr('aria-label', 'Dismiss')
                .text('Close')
        );
        var $toolbar = $calendar.find('.fc-toolbar').first();
        if ($toolbar.length) {
            $inline.insertAfter($toolbar);
        } else {
            $calendar.prepend($inline);
        }
    };

    var showLoadError = function() {
        clearLoader();
        var $calendar = $('#calendar');
        if (!$calendar.length) {
            return;
        }
        $calendar.removeAttr('data-mt2026-loading');
        $('.mt2026-calendar-empty').remove();
        if (hasLoadError()) {
            return;
        }
        var $error = $('<div class="mt2026-calendar-load-error" role="alert"></div>');
        $error.append($('<span></span>').text("Couldn't load calendar events."));
        $error.append($('<button type="button" class="btn btn-sm btn-primary mt2026-calendar-retry"></button>').text('Retry'));
        var $toolbar = $calendar.find('.fc-toolbar').first();
        if ($toolbar.length) {
            $error.insertAfter($toolbar);
        } else {
            $calendar.prepend($error);
        }
    };

    // Time pickers render above their field and cover it; open on field
    // focus/click and position the widget just below (or above) the input.
    var positionTimePicker = function($input, $widget) {
        if (!$input.length || !$widget.length || !$widget.hasClass('open')) {
            return;
        }
        var widgetRect = $widget[0].getBoundingClientRect();
        if (!widgetRect.width || !widgetRect.height) {
            return;
        }
        var inputRect = $input[0].getBoundingClientRect();
        var gap = 4;
        var viewportWidth = window.innerWidth || document.documentElement.clientWidth || 0;
        var viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
        var top = inputRect.bottom + gap;
        if (viewportHeight && top + widgetRect.height > viewportHeight - gap) {
            var above = inputRect.top - gap - widgetRect.height;
            if (above >= gap) {
                top = above;
            } else {
                top = Math.max(gap, viewportHeight - widgetRect.height - gap);
            }
        }
        var left = inputRect.left;
        if (viewportWidth) {
            left = Math.max(gap, Math.min(left, viewportWidth - widgetRect.width - gap));
        }
        var $offsetParent = $widget.offsetParent();
        var parentEl = $offsetParent.length ? $offsetParent[0] : $widget.parent()[0];
        var parentRect = parentEl ? parentEl.getBoundingClientRect() : { top: 0, left: 0 };
        var relTop = top - parentRect.top + (parentEl ? parentEl.scrollTop || 0 : 0);
        var relLeft = left - parentRect.left + (parentEl ? parentEl.scrollLeft || 0 : 0);
        $widget.css({
            position: 'absolute',
            top: relTop + 'px',
            left: relLeft + 'px',
            right: 'auto',
            bottom: 'auto',
            transform: 'none'
        });
    };

    var openTimePicker = function($input) {
        var $wrap = $input.closest('.bootstrap-timepicker');
        if (!$wrap.length) {
            return;
        }
        var $widget = $wrap.find('.bootstrap-timepicker-widget').first();
        if (!$widget.length) {
            return;
        }
        if (!$widget.hasClass('open')) {
            var $toggle = $wrap.find('.input-group-text.picker, .addon').first();
            if ($toggle.length) {
                $toggle.triggerHandler('click');
            }
        }
        if ($widget.hasClass('open')) {
            positionTimePicker($input, $widget);
            window.setTimeout(function() {
                positionTimePicker($input, $widget);
            }, 0);
        }
    };

    var repositionOpenTimePickers = function() {
        $('.bootstrap-timepicker').each(function() {
            var $wrap = $(this);
            var $widget = $wrap.find('.bootstrap-timepicker-widget.open').first();
            if (!$widget.length) {
                return;
            }
            positionTimePicker($wrap.children('input').first(), $widget);
        });
    };

    // On phones the create button lives in the footer below the month grid;
    // move it beside Today in the header so it stays above the fold.
    var relocateCreateButton = function() {
        var $calendar = $('#calendar');
        if (!$calendar.length) {
            return;
        }
        var $button = $calendar.find('.fc-create-button').first();
        if (!$button.length) {
            return;
        }
        if ($calendar.attr('data-can-create') !== '1') {
            $button.addClass('d-none').attr('aria-hidden', 'true');
            return;
        }
        $button.removeClass('d-none').removeAttr('aria-hidden');
        var isPhone = window.matchMedia && window.matchMedia('(max-width: 767px)').matches;
        if (isPhone) {
            var $headerRight = $calendar.find('.fc-header-toolbar .fc-right').first();
            if ($headerRight.length && !$button.parent().is($headerRight)) {
                $button.appendTo($headerRight);
            }
        } else {
            var $footerRight = $calendar.find('.fc-footer-toolbar .fc-right').first();
            if ($footerRight.length && !$button.parent().is($footerRight)) {
                $button.appendTo($footerRight);
            }
        }
    };

    // On phones FullCalendar renders the view switcher in a footer below the
    // grid; move it into the header toolbar above the grid (UI-0108).
    var relocateViewSwitch = function() {
        var $calendar = $('#calendar');
        if (!$calendar.length) {
            return;
        }
        var $header = $calendar.find('.fc-header-toolbar').first();
        if (!$header.length) {
            return;
        }
        var $group = $calendar.find(VIEW_BUTTONS).first().closest('.btn-group');
        if (!$group.length) {
            return;
        }
        var isPhone = window.matchMedia && window.matchMedia('(max-width: 767px)').matches;
        if (isPhone) {
            var $wrapper = $header.children('.mt2026-view-switch').first();
            if (!$wrapper.length) {
                $wrapper = $('<div class="mt2026-view-switch"></div>');
                $header.append($wrapper);
            }
            if (!$group.parent().is($wrapper)) {
                $wrapper.append($group);
            }
            return;
        }
        var $moved = $calendar.find('.mt2026-view-switch').first();
        if ($moved.length) {
            var $footerCenter = $calendar.find('.fc-footer-toolbar .fc-center').first();
            if ($footerCenter.length) {
                $footerCenter.append($group);
            } else {
                var $right = $header.find('.fc-right').first();
                if ($right.length) {
                    $right.append($group);
                } else {
                    $header.append($group);
                }
            }
            $moved.remove();
        }
    };

    var setPressed = function() {
        $('#calendar').find(VIEW_BUTTONS).each(function() {
            var $button = $(this);
            $button.attr('aria-pressed', $button.hasClass('active') ? 'true' : 'false');
        });

        $('#calendar').find(NAV_BUTTONS).removeAttr('aria-pressed');

        // Icon-only on phones; keep the visible (translated) label as the
        // accessible name.
        var isMobile = window.matchMedia && window.matchMedia('(max-width: 767px)').matches;
        if (isMobile) {
            $('#calendar').find(TODAY_BUTTON).each(function() {
                var $button = $(this);
                var label = $.trim($button.text());
                if (label) {
                    $button.attr({ 'aria-label': label, title: label });
                }
            });
        }
    };

    // Count only real filters; view mode (My Calendars / Entire Network) is not
    // a filter and keeps its own default state (UI-0110).
    var countActiveFilters = function($bar) {
        var count = 0;

        if (($bar.find('.calendar-select-calendars').val() || 'all') !== 'all') {
            count++;
        }
        if ($bar.find('.calendar-select-show').val()) {
            count++;
        }

        var types = $bar.find('.calendar-filter-types select').val();
        if (types && types.length) {
            count++;
        }

        var search = $bar.find('input[type="search"]:not(.select2-search__field), input[name="search"]').val();
        if ($.trim(search || '')) {
            count++;
        }

        return count;
    };

    var updateFilterCount = function($bar) {
        var count = countActiveFilters($bar);
        var $toggle = $bar.find('.mt2026-calendar-filters__toggle');
        var $resetWrap = $bar.find('.form-search-action-reset');
        var $reset = $bar.find('.calendar-filter-reset');

        $toggle.find('.mt2026-calendar-filters__count').text(count > 0 ? ' ' + count : '').toggle(count > 0);
        $resetWrap.toggleClass('d-none', count === 0);
        $reset.prop('disabled', count === 0)
            .attr('aria-disabled', count === 0 ? 'true' : 'false')
            .toggleClass('btn-danger', count > 0);
    };

    // The filter fields stay exactly where the module rendered them; the toggle
    // only collapses the row they share on phones (see _calendar.scss).
    var setupFilters = function() {
        $('.calendar-filter-bar').each(function() {
            var $bar = $(this);
            $bar.addClass('mt2026-calendar-filters');

            var $panel = $bar.find('.form-search > .d-flex').first();
            if (!$panel.length) {
                return;
            }

            $panel.addClass('mt2026-calendar-filters__panel').attr('id', FILTERS_PANEL_ID);

            if (!$bar.find('.mt2026-calendar-filters__toggle').length) {
                var $toggle = $('<button type="button" class="mt2026-calendar-filters__toggle"></button>')
                    .attr({
                        'aria-expanded': $bar.hasClass(FILTERS_OPEN) ? 'true' : 'false',
                        'aria-controls': FILTERS_PANEL_ID
                    })
                    .append($('<span class="mt2026-calendar-filters__icon" aria-hidden="true"></span>'))
                    .append($('<span></span>').text('Filters'))
                    .append($('<span class="mt2026-calendar-filters__count"></span>').hide());

                $panel.before($toggle);
            }

            // The event-type picker opens with a min-length warning on an empty
            // query; allow the empty query so it lists event types immediately.
            var $typesSelect = $bar.find('.calendar-filter-types select').first();
            if ($typesSelect.length) {
                $typesSelect.attr('data-minimum-input-length', '0');
                var picker = $typesSelect.data('select2');
                if (picker) {
                    if (picker.options) {
                        picker.options.minimumInputLength = 0;
                    }
                    if (picker.dataAdapter) {
                        picker.dataAdapter.minimumInputLength = 0;
                    }
                }
            }

            updateFilterCount($bar);
        });
    };

    var syncEmptyNotice = function() {
        var $calendar = $('#calendar');
        if (!$calendar.length) {
            return;
        }

        var canCreate = $calendar.attr('data-can-create') === '1';
        var hasEvents = $calendar.find('.fc-event, .fc-list-item').length > 0;
        var $notice = $calendar.find('.mt2026-calendar-empty');

        if (!canCreate || hasEvents) {
            $notice.remove();
            if (hasEvents) {
                dismissed = false;
            }
            return;
        }

        if (isLoading() || $calendar.attr('data-mt2026-loading') === '1' || hasLoadError()) {
            $notice.remove();
            return;
        }

        if (dismissed || $notice.length) {
            return;
        }

        var $toolbar = $calendar.find('.fc-toolbar').first();
        if (!$toolbar.length) {
            return;
        }

        var $newNotice = $('<div class="mt2026-calendar-empty"></div>');
        var copy = 'No events this month. Add one with the + button.';
        $newNotice.append($('<span></span>').text(copy));
        $newNotice.append(
            $('<button type="button" class="mt2026-calendar-empty__dismiss"></button>')
                .attr('aria-label', 'Dismiss')
                .text('×')
        );
        $newNotice.insertAfter($toolbar);
    };

    // The core color-group wrapper hides its labels; keep every visible field
    // named in the event form (UI-0109).
    var ensureCalendarForm = function() {
        var $modal = $('#globalModal.show');
        var $form = $modal.find('#calendar-entry-form');
        if (!$form.length) {
            return;
        }
        $form.find('#calendarentry-color').attr('aria-label', 'Event color');
        $form.find('#calendarentry-title').attr('aria-label', 'Event title');
        $form.find('input, select, textarea').each(function() {
            var el = this;
            if (el.type === 'hidden') {
                return;
            }
            if ($(el).closest('.d-none, [hidden]').length) {
                return;
            }
            var cs = window.getComputedStyle(el);
            var rect = el.getBoundingClientRect();
            if (cs.display === 'none' || cs.visibility === 'hidden' || rect.width < 2 || rect.height < 2) {
                return;
            }
            if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')) {
                return;
            }
            if (el.labels && el.labels.length) {
                return;
            }
            var labelText = $.trim(el.getAttribute('placeholder') || '');
            if (!labelText && el.id) {
                var label = document.querySelector('label[for="' + el.id.replace(/"/g, '\\"') + '"]');
                if (label) {
                    labelText = $.trim($(label).text());
                }
            }
            if (labelText) {
                el.setAttribute('aria-label', labelText);
            }
        });
    };

    // Calendar settings modal: keep Color/Title labels visible, name the color
    // control, and explain why a default calendar's title is locked (UI-0115).
    var ensureEditCalendarModal = function() {
        var $modal = $('#globalModal.show');
        if (!$modal.length) {
            return;
        }
        var $form = $modal.find('form').filter(function() {
            return /edit-calendars/.test(this.getAttribute('action') || '') || this.querySelector('#calendarentrytypesetting-color');
        }).first();
        if (!$form.length) {
            return;
        }
        $modal.addClass('mt2026-edit-calendar-modal');
        $form.addClass('mt2026-edit-calendar-form');

        var $color = $form.find('#calendarentrytypesetting-color');
        if ($color.length) {
            $color.attr('aria-label', 'Calendar color').attr('title', 'Calendar color');
        }

        var $title = $form.find('#calendarentrytypesetting-title');
        if (!$title.length) {
            return;
        }
        $title.attr('aria-label', 'Calendar title');
        var noteId = 'mt2026-calendar-title-note';
        var $note = $form.find('#' + noteId);
        if ($title.is(':disabled')) {
            if (!$note.length) {
                $note = $('<p id="' + noteId + '" class="mt2026-calendar-title-note">This is a default calendar, so its title cannot be changed.</p>');
                var $field = $title.closest('.field-calendarentrytypesetting-title');
                if ($field.length) {
                    $field.append($note);
                } else {
                    $title.after($note);
                }
            }
            var ids = String($title.attr('aria-describedby') || '').split(/\s+/).filter(Boolean);
            if (ids.indexOf(noteId) === -1) {
                ids.push(noteId);
            }
            $title.attr('aria-describedby', ids.join(' '));
        } else {
            $note.remove();
            var remaining = String($title.attr('aria-describedby') || '').split(/\s+/).filter(function(id) {
                return id && id !== noteId;
            });
            if (remaining.length) {
                $title.attr('aria-describedby', remaining.join(' '));
            } else {
                $title.removeAttr('aria-describedby');
            }
        }
    };

    // Default calendars (Event and Birthday) can share the same swatch color;
    // note that on the calendar settings list so the duplicate is explained.
    var syncCalendarConfigNotes = function() {
        var buttons = document.querySelectorAll('[data-action-click-url*="edit-calendars"]');
        if (buttons.length < 2) {
            return;
        }
        var rows = [];
        var byColor = {};
        buttons.forEach(function(button) {
            var row = button.closest('.input-group');
            if (!row) return;
            var swatch = row.querySelector('i');
            if (!swatch) return;
            var color = window.getComputedStyle(swatch).backgroundColor;
            rows.push({ row: row, color: color });
            if (!byColor[color]) byColor[color] = [];
            byColor[color].push(row);
        });
        var shared = Object.keys(byColor).filter(function(color) { return byColor[color].length > 1; });
        var existing = document.querySelector('.mt2026-calendar-shared-color-note');
        if (!shared.length) {
            if (existing) existing.remove();
            return;
        }
        if (existing) return;
        var lastRow = rows.length ? rows[rows.length - 1].row : null;
        if (!lastRow || !lastRow.parentElement) return;
        var note = document.createElement('p');
        note.className = 'mt2026-calendar-shared-color-note';
        note.textContent = 'Some default calendars share the same color swatch. Change Color to tell them apart.';
        lastRow.parentElement.insertBefore(note, lastRow.nextSibling);
    };

    // Event detail modals have no heading; name the dialog from the event title (UI-0112).
    var syncDetailModalLabel = function() {
        var $modal = $('#globalModal.show');
        if (!$modal.length) {
            return;
        }
        var isEventDetail = $modal.find('.wall_humhubmodulescalendarmodelsCalendarEntry, .calendar-entry-view, [data-view-context="fullCalendar"], .event-participation-buttons').length > 0;
        if (!isEventDetail) {
            if ($modal.attr('data-mt2026-calendar-event-detail') === '1') {
                $modal.removeAttr('aria-label').removeAttr('data-mt2026-calendar-event-detail');
            }
            return;
        }
        var $title = $modal.find('.wall-entry-header-info h4 a, .wall-entry-header-info h4').first();
        if (!$title.length) {
            $title = $modal.find('.modal-body h4').first();
        }
        var title = $title.length ? $.trim($title.text().replace(/\s+/g, ' ')) : '';
        $modal.attr('aria-label', title ? 'Event details: ' + title : 'Event details');
        $modal.attr('data-mt2026-calendar-event-detail', '1');
    };

    var syncParticipationButtons = function() {
        var $groups = $('.event-participation-buttons');
        $groups.each(function() {
            var $group = $(this);
            var $buttons = $group.find('.btn');
            var isPast = $group.find('.btn.fc-disabled-cursor').length > 0;
            var selectedAssigned = false;

            $buttons.each(function() {
                var $button = $(this);
                var selected = !selectedAssigned
                    && $button.hasClass('active')
                    && !$button.hasClass('btn-outline-accent');

                if (selected) {
                    selectedAssigned = true;
                } else if (isPast && $button.hasClass('btn-outline-accent') && $button.hasClass('active')) {
                    $button.removeClass('active');
                }

                $button.attr('aria-pressed', selected ? 'true' : 'false');

                if (isPast || $button.hasClass('fc-disabled-cursor')) {
                    $button.attr({ 'aria-disabled': 'true', 'tabindex': '-1' });
                } else {
                    $button.removeAttr('aria-disabled');
                    if ($button.attr('tabindex') === '-1') {
                        $button.removeAttr('tabindex');
                    }
                }
            });
        });
    };

    // "Choose target calendar" opens with Next enabled and an empty picker.
    var setupTargetModal = function() {
        var $modal = $('#globalModal');
        var $form = $modal.find('form[action*="/calendar/global/select"]');

        $modal.toggleClass('mt2026-calendar-target', $form.length > 0);
        if (!$form.length) {
            return;
        }

        var $select = $form.find('select[name="contentContainerId"]');
        var $next = $modal.find('[data-action-click="ui.modal.submit"]').first();

        var sync = function() {
            var chosen = !!($select.val() || '');
            $next.prop('disabled', !chosen).attr('aria-disabled', chosen ? 'false' : 'true');
        };

        $form.off('change.mt2026Target', 'select[name="contentContainerId"]')
            .on('change.mt2026Target', 'select[name="contentContainerId"]', sync);
        sync();
    };

    var parseLegendColor = function(value) {
        var s = String(value || '').trim();
        if (!s) {
            return null;
        }
        if (s.charAt(0) === '#') {
            var hex = s.slice(1);
            if (hex.length === 3) {
                hex = hex.charAt(0) + hex.charAt(0) + hex.charAt(1) + hex.charAt(1) + hex.charAt(2) + hex.charAt(2);
            }
            if (hex.length >= 6) {
                var packed = parseInt(hex.slice(0, 6), 16);
                if (!isNaN(packed)) {
                    return [(packed >> 16) & 255, (packed >> 8) & 255, packed & 255];
                }
            }
            return null;
        }
        var match = s.match(/^rgba?\(([^)]+)\)$/i);
        if (!match) {
            return null;
        }
        var parts = match[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
        if (parts.length < 3 || parts.slice(0, 3).some(function(v) { return isNaN(v); })) {
            return null;
        }
        return [parts[0], parts[1], parts[2]];
    };

    var legendColorDistance = function(a, b) {
        var dr = a[0] - b[0];
        var dg = a[1] - b[1];
        var db = a[2] - b[2];
        return Math.sqrt(dr * dr + dg * dg + db * db);
    };

    // Reconcile the Event Types legend with the colors the rendered events use (UI-0114).
    var syncLegendColors = function() {
        var $rows = $('.calendar-type-legend .calendar-type-item');
        if (!$rows.length) {
            return;
        }
        var rows = [];
        $rows.each(function() {
            var $row = $(this);
            var $swatch = $row.find('.calendar-type-color').first();
            if (!$swatch.length) {
                return;
            }
            var original = $swatch.attr('data-mt2026-original-color');
            if (!original) {
                var style = $swatch.attr('style') || '';
                var match = style.match(/background(?:-color)?\s*:\s*([^;]+)/i);
                original = match ? match[1].trim() : $swatch.css('background-color');
                $swatch.attr('data-mt2026-original-color', original);
            }
            rows.push({
                $swatch: $swatch,
                label: $.trim($row.text()),
                original: original,
                rgb: parseLegendColor(original),
                assigned: false
            });
        });
        if (!rows.length) {
            return;
        }
        rows.forEach(function(row) {
            row.assigned = false;
            row.$swatch.css('background-color', row.original);
        });
        var events = [];
        $('#calendar .fc-event').each(function() {
            var $event = $(this);
            var style = $event.attr('style') || '';
            var match = style.match(/background(?:-color)?\s*:\s*([^;]+)/i);
            var color = match ? match[1].trim() : window.getComputedStyle(this).backgroundColor;
            var rgb = parseLegendColor(color);
            if (!rgb) {
                return;
            }
            var title = $event.attr('title') || $event.find('.fc-title').text() || $event.text() || '';
            events.push({
                color: color,
                rgb: rgb,
                title: $.trim(title).toLowerCase()
            });
        });
        if (!events.length) {
            return;
        }
        var seen = {};
        events.forEach(function(ev) {
            var key = ev.rgb.join(',');
            if (seen[key]) {
                return;
            }
            seen[key] = true;
            var chosen = null;
            var i;
            for (i = 0; i < rows.length; i++) {
                if (!rows[i].assigned && rows[i].rgb && rows[i].rgb.join(',') === key) {
                    chosen = rows[i];
                    break;
                }
            }
            if (!chosen) {
                for (i = 0; i < rows.length; i++) {
                    if (rows[i].assigned) {
                        continue;
                    }
                    var label = rows[i].label.toLowerCase();
                    if (ev.title && label && (ev.title.indexOf(label) !== -1 || label.indexOf(ev.title) !== -1)) {
                        chosen = rows[i];
                        break;
                    }
                }
            }
            if (!chosen) {
                var best = null;
                var bestDist = Infinity;
                for (i = 0; i < rows.length; i++) {
                    if (rows[i].assigned || !rows[i].rgb) {
                        continue;
                    }
                    var dist = legendColorDistance(rows[i].rgb, ev.rgb);
                    if (dist < bestDist) {
                        bestDist = dist;
                        best = rows[i];
                    }
                }
                if (best && bestDist <= 200) {
                    chosen = best;
                }
            }
            if (chosen) {
                chosen.assigned = true;
                chosen.$swatch.css('background-color', ev.color);
            }
        });
    };

    var run = function() {
        setPressed();
        setupFilters();
        relocateCreateButton();
        relocateViewSwitch();
        syncEmptyNotice();
        syncParticipationButtons();
        ensureCalendarForm();
        ensureEditCalendarModal();
        syncCalendarConfigNotes();
        syncDetailModalLabel();
        syncLegendColors();
    };

    var schedule = function() {
        window.clearTimeout(timer);
        timer = window.setTimeout(run, 100);
    };

    var bindAjaxEvents = function() {
        $(document)
            .off('ajaxSend.mt2026Calendar ajaxSuccess.mt2026Calendar ajaxError.mt2026Calendar ajaxComplete.mt2026Calendar')
            .on('ajaxSend.mt2026Calendar', function(event, jqXHR, settings) {
                if (!isCalendarLoad(settings && settings.url)) {
                    return;
                }
                requestPending = true;
                requestFailed = false;
                $('#calendar').attr('data-mt2026-loading', '1');
                removeLoadError();
                $('.mt2026-calendar-empty').remove();
                schedule();
            })
            .on('ajaxSuccess.mt2026Calendar', function(event, jqXHR, settings) {
                syncParticipationButtons();
                if (!isCalendarLoad(settings && settings.url)) {
                    return;
                }
                requestPending = false;
                requestFailed = false;
                $('#calendar').removeAttr('data-mt2026-loading');
                removeLoadError();
                schedule();
            })
            .on('ajaxError.mt2026Calendar', function(event, jqXHR, settings) {
                if (isCalendarLoad(settings && settings.url)) {
                    requestPending = false;
                    requestFailed = true;
                    showLoadError();
                    schedule();
                    return;
                }
                if (jqXHR && jqXHR.status === 403 && isCalendarEntryRequest(settings && settings.url)) {
                    showForbiddenNotice();
                }
            })
            .on('ajaxComplete.mt2026Calendar', function(event, jqXHR, settings) {
                if (!isCalendarLoad(settings && settings.url) || requestFailed) {
                    return;
                }
                requestPending = false;
                $('#calendar').removeAttr('data-mt2026-loading');
                schedule();
            });
    };

    var init = function() {
        var calendar = document.getElementById('calendar');

        $(document).off('.mt2026Calendar');
        $(window).off('resize.mt2026CalendarTimepicker').on('resize.mt2026CalendarTimepicker', repositionOpenTimePickers);
        bindAjaxEvents();

        $(document)
            .on('click.mt2026Calendar', '.mt2026-calendar-empty__dismiss', function() {
                dismissed = true;
                $(this).closest('.mt2026-calendar-empty').remove();
            })
            .on('click.mt2026Calendar', '.mt2026-calendar-retry', function() {
                window.location.reload();
            })
            .on('click.mt2026Calendar', '.mt2026-calendar-forbidden-dismiss', function() {
                $(this).closest('.mt2026-calendar-forbidden').remove();
            })
            .on('click.mt2026Calendar', '.mt2026-calendar-filters__toggle', function() {
                var $bar = $(this).closest('.calendar-filter-bar');
                var open = !$bar.hasClass(FILTERS_OPEN);

                $bar.toggleClass(FILTERS_OPEN, open);
                $(this).attr('aria-expanded', open ? 'true' : 'false');
            })
            .on('change.mt2026Calendar', '.calendar-filter-bar select', function() {
                updateFilterCount($(this).closest('.calendar-filter-bar'));
                schedule();
            })
            .on('keydown.mt2026Calendar', function(event) {
                if (event.key !== 'Escape') {
                    return;
                }

                $('.calendar-filter-bar').removeClass(FILTERS_OPEN)
                    .find('.mt2026-calendar-filters__toggle').attr('aria-expanded', 'false');
            })
            .on('click.mt2026Calendar focusin.mt2026Calendar', '.bootstrap-timepicker > input', function() {
                openTimePicker($(this));
            })
            .on('click.mt2026Calendar', '.bootstrap-timepicker .input-group-text.picker, .bootstrap-timepicker .addon', function() {
                var $wrap = $(this).closest('.bootstrap-timepicker');
                var $input = $wrap.children('input').first();
                var $widget = $wrap.find('.bootstrap-timepicker-widget').first();
                window.setTimeout(function() {
                    positionTimePicker($input, $widget);
                }, 0);
            })
            .on('click.mt2026Calendar', '.calendar-filter-reset', schedule)
            .on('click.mt2026Calendar', VIEW_BUTTONS, schedule)
            .on('shown.bs.modal.mt2026Calendar', '#globalModal', function() {
                setupTargetModal();
                syncParticipationButtons();
                ensureCalendarForm();
                ensureEditCalendarModal();
                syncDetailModalLabel();
            });

        syncParticipationButtons();
        ensureEditCalendarModal();
        syncCalendarConfigNotes();
        if (window.MutationObserver) {
            var modalEl = document.getElementById('globalModal');
            if (modalEl) {
                if (modalObserver) {
                    modalObserver.disconnect();
                }
                modalObserver = new MutationObserver(function() {
                    syncParticipationButtons();
                    ensureCalendarForm();
                    ensureEditCalendarModal();
                    syncDetailModalLabel();
                });
                modalObserver.observe(modalEl, { childList: true, subtree: true });
            }
        }

        if (!calendar) {
            setupTargetModal();
            return;
        }

        if (window.MutationObserver) {
            observer = new MutationObserver(schedule);
            observer.observe(calendar, { childList: true, subtree: true });
            var loaderEl = document.getElementById('calendar-overview-loader');
            if (loaderEl) {
                observer.observe(loaderEl, { childList: true, subtree: true, characterData: true });
            }
        }

        run();
        setupTargetModal();
    };

    var unload = function() {
        $(document).off('.mt2026Calendar');
        $(window).off('resize.mt2026CalendarTimepicker');
        $('#globalModal').removeClass('mt2026-calendar-target');
        $('#calendar').removeAttr('data-mt2026-loading');
        removeLoadError();
        $('.mt2026-calendar-forbidden').remove();
        if (observer) {
            observer.disconnect();
            observer = null;
        }
        if (modalObserver) {
            modalObserver.disconnect();
            modalObserver = null;
        }
        window.clearTimeout(timer);
    };

    bindAjaxEvents();

    module.initOnPjaxLoad = true;
    module.export({ init: init, unload: unload });
});
