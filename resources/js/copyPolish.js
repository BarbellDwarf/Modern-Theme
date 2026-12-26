humhub.module('modernTheme.copyPolish', function(module, require, $) {

    var observer = null;
    var timer = null;

    var normaliseComments = function() {
        $('.comment-count').each(function() {
            var $count = $(this);
            var count = parseInt($count.attr('data-count'), 10) || 0;
            var label = count > 1 ? 'Comments' : 'Comment';

            $count.parent().contents().each(function() {
                if (this.nodeType === 3) {
                    this.nodeValue = this.nodeValue.replace(/\bComments?\b/g, label);
                }
            });

            if (count > 1) {
                // Plain space: the pill is inline-block, so a normal space
                // collapses into the label and still cannot wrap.
                $count.text(' (' + count + ')').show();
            } else {
                $count.hide();
            }
        });

        $('.showMore a').each(function() {
            var $link = $(this);
            var text = $.trim($link.text());
            var match = /^Show previous (\d+) comments?$/.exec(text);
            if (match) {
                $link.text('Show ' + match[1] + ' earlier comment' + (match[1] === '1' ? '' : 's'));
            }
        });
    };

    var normaliseCounters = function() {
        $('.statistics .entry').each(function() {
            var $entry = $(this);
            var count = parseInt($.trim($entry.find('.count').first().text()), 10);
            var $title = $entry.find('.title').first();

            // Number and label are separate nodes with a <br> between them, so
            // normalise the label node instead of the entry's text.
            if (isNaN(count) || !$title.length) {
                return;
            }

            var label = $.trim($title.text()).toLowerCase();
            if (label !== 'post' && label !== 'posts') {
                return;
            }

            $title.text(count === 1 ? 'post' : 'posts');
        });
    };

    // A subtitle that only repeats the title ("Test" / "TEST - Grace") is noise.
    var normaliseIdentity = function() {
        $('.panel-profile .img-profile-data').each(function() {
            var $data = $(this);
            var title = $.trim($data.find('h1').first().text()).toLowerCase();
            var $subtitle = $data.find('h2').first();

            if (!title || !$subtitle.length) {
                return;
            }

            if ($.trim($subtitle.text()).toLowerCase().indexOf(title) === 0) {
                $subtitle.hide();
            }
        });
    };

    // When a post is authored by the space itself, the byline repeats the name.
    var normaliseBylines = function() {
        $('.wall-entry h4 .viaLink').each(function() {
            var $via = $(this);
            var author = $.trim($via.parent().find('a').first().text()).toLowerCase();
            var space = $.trim($via.text()).toLowerCase();

            if (author && space && author === space) {
                $via.hide();
            }
        });
    };

    // Site timezone configured in HumHub, never the browser-local zone.
    var getTimeZone = function() {
        var tz = module.config && module.config.timeZone;
        if (!tz && window.humhub && humhub.config && typeof humhub.config.get === 'function') {
            try {
                tz = humhub.config.get('modernTheme.copyPolish', 'timeZone');
            } catch (e) {}
        }
        return tz || '';
    };

    var formatSiteDateTime = function(date) {
        var options = {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            timeZoneName: 'short'
        };
        var timeZone = getTimeZone();
        if (timeZone) {
            options.timeZone = timeZone;
        }
        try {
            return new Intl.DateTimeFormat('en-US', options).format(date);
        } catch (e) {
            delete options.timeZone;
            return date.toLocaleString('en-US', options);
        }
    };

    // Expose one absolute date/time label in the site timezone for every
    // machine-readable <time>, including mail badges, list rows and entries.
    var normaliseTimes = function() {
        $('time[datetime]').each(function() {
            var date = new Date(this.getAttribute('datetime'));
            if (isNaN(date.getTime())) {
                return;
            }

            var label = formatSiteDateTime(date);
            this.setAttribute('title', label);
            this.setAttribute('aria-label', label);
        });
    };

    // Post header meta: privacy/edited glyphs need an exposed text name, and
    // "Last updated" must not repeat the creation date as noise.
    var normalisePostMeta = function() {
        var fallbackLabel = function($icon) {
            var cls = $icon.attr('class') || '';
            if (/fa-clock/.test(cls)) return 'Last updated';
            if (/fa-users|fa-globe|fa-lock|fa-unlock/.test(cls)) return 'Visible to all Space members';
            return 'Post information';
        };

        var sameCreationDate = function(label, $postTime) {
            if (!$postTime.length) return false;
            var shown = $.trim($postTime.text());
            if (shown && label.indexOf(shown) !== -1) return true;
            var dt = $postTime.attr('datetime') || '';
            var match = dt.match(/^(\d{4})-(\d{2})-(\d{2})/);
            if (!match) return false;
            var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
            var month = months[parseInt(match[2], 10) - 1];
            if (!month) return false;
            var day = parseInt(match[3], 10);
            var datePattern = new RegExp('\\b' + month + '\\s+' + day + ',?\\s+' + match[1] + '\\b', 'i');
            return datePattern.test(label);
        };

        $('.wall-entry-header-info > h5, .stream-entry-header-info > h5').each(function() {
            var $meta = $(this);
            var $postTime = $meta.find('time[datetime]').first();

            $meta.find('.wall-entry-icons i, .wall-entry-icons [role="img"]').each(function() {
                var $icon = $(this);
                $icon.attr('aria-hidden', 'true').removeAttr('role');

                var $label = $icon.next('.visually-hidden, .sr-only');
                var label = $.trim($label.text() || $icon.attr('data-bs-title') || $icon.attr('title') || '');
                if (!label) {
                    label = fallbackLabel($icon);
                }
                if (!$label.length) {
                    $label = $('<span class="visually-hidden mt2026-meta-label"></span>').text(label);
                    $icon.after($label);
                } else {
                    $label.addClass('mt2026-meta-label');
                }

                if (/^last updated/i.test(label)) {
                    if (sameCreationDate(label, $postTime)) {
                        $icon.add($label).hide();
                        return;
                    }
                    var edited = label.replace(/^last updated\s*/i, 'Edited ');
                    $label.text(edited);
                    $icon.attr({
                        'data-bs-title': edited,
                        'title': edited,
                        'data-bs-original-title': edited
                    }).addClass('mt2026-meta-edited');
                }
            });
        });
    };

    // Guide/checklist entries render a completed-looking check-circle that
    // reads as status rather than a link. Swap for a chevron so they read as
    // navigable items. (Work package 34 C2)
    var normaliseGuideIcons = function() {
        $('.list-group .fa-check-circle, .panel .list-group .fa-check-circle').removeClass('fa-check-circle').addClass('fa-chevron-right');
    };

    var run = function() {
        normaliseComments();
        normaliseCounters();
        normaliseIdentity();
        normaliseBylines();
        normalisePostMeta();
        normaliseTimes();
        normaliseGuideIcons();
    };

    var schedule = function() {
        window.clearTimeout(timer);
        timer = window.setTimeout(run, 100);
    };

    var init = function() {
        run();

        if (window.MutationObserver) {
            observer = new MutationObserver(schedule);
            $('#wallStream, .panel-profile-controls, #mail-conversation-root, #inbox').each(function() {
                observer.observe(this, { childList: true, subtree: true });
            });
        }
    };

    var unload = function() {
        if (observer) {
            observer.disconnect();
            observer = null;
        }
        window.clearTimeout(timer);
    };

    module.initOnPjaxLoad = true;
    module.export({ init: init, unload: unload });
});
