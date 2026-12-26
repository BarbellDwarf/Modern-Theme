/* Inline post editor: visible Save label + Cancel button.
 * Self-starting: HumHub may inject theme JS after DOMContentLoaded and before
 * jQuery is ready, so poll briefly for both instead of relying on the module
 * registry or a ready event.
 */
(function () {
    'use strict';


    var observer = null;
    var timer = null;

    function enhance(button, $) {
        var $button = $(button);
        var form = $button.closest('form')[0];

        if (!form) {
            return;
        }

        var isPost = form.id.indexOf('post-edit-form') === 0;
        var action = form.getAttribute('action') || '';
        var isComment = !isPost && (/\/comment\/[^\/]+\/edit|\/comment\//.test(action) || $button.closest('.single-comment').length > 0);

        if (!isPost && !isComment) {
            return;
        }

        $button.removeClass('btn-icon-only');
        $button.attr('aria-label', 'Save');

        var row = $button.parent()[0];

        if (!row || row.querySelector('.mt2026-edit-cancel')) {
            return;
        }

        $('<button type="button" class="btn btn-light mt2026-edit-cancel">Cancel</button>')
            .on('click', function () {
                var $btn = $(this);
                var $cancelLink;

                if (isPost) {
                    $cancelLink = $btn
                        .closest('.wall-entry, .stream-entry')
                        .find('a.stream-entry-cancel-edit-link[data-action-click="cancelEdit"]')
                        .first();
                } else {
                    $cancelLink = $btn
                        .closest('.single-comment, .comment')
                        .find('a.comment-cancel-edit-link')
                        .first();
                }

                if ($cancelLink.length) {
                    $cancelLink[0].click();
                    return;
                }

                if (isComment) {
                    var $scope = $btn.closest('.single-comment, .comment');
                    $scope.find('.content_edit').first().hide();
                    $scope.find('.comment_edit_content, .comment-message').first().show();
                }
            })
            .insertBefore($button);
    }

    function boot() {
        var $ = window.jQuery;

        if (!$) {
            window.setTimeout(boot, 100);
            return;
        }

        var run = function () {
            $('[data-action-click="editSubmit"]').each(function () {
                enhance(this, $);
            });
        };

        var schedule = function () {
            window.clearTimeout(timer);
            timer = window.setTimeout(run, 120);
        };

        run();
        window.setInterval(run, 300);

        if (window.MutationObserver) {
            observer = new MutationObserver(schedule);
            observer.observe(document.getElementById('layout-content') || document.body, {
                childList: true,
                subtree: true
            });
        }

        $(document).on('humhub:content:afterRender humhub:ready', schedule);
        $(document).off('.mt2026-edit-cancel').on('keydown.mt2026-edit-cancel', function(e) {
            if (e.key !== 'Escape' && e.key !== 'Esc') return;
            if ($(e.target).closest('.modal, .select2-container, .ProseMirror-menu-dropdown-menu').length) return;
            var $form = $('form[id^="post-edit-form"]').first();
            if (!$form.length) return;
            var $cancel = $form.closest('.wall-entry, .stream-entry').find('a.stream-entry-cancel-edit-link[data-action-click="cancelEdit"]').first();
            if ($cancel.length) $cancel[0].click();
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
