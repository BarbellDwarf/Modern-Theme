humhub.module('modernTheme.mailLayout', function(module, require, $) {
    'use strict';

    var resizeTimer = null;
    var searchTimer = null;
    var scrollObserver = null;
    var headerObserver = null;
    var conversationStick = null;
    var onMailEscapeKey = null;
    var onMailOverlayClick = null;
    var lastMobileWidth = window.innerWidth <= 991;
    var settingsOpener = null;

    var MAIL_SETTINGS_KEY = 'mt2026-mail-settings';

    function readStoredMailSettings() {
        try {
            var raw = window.localStorage.getItem(MAIL_SETTINGS_KEY);
            var parsed = raw ? JSON.parse(raw) : null;
            return parsed && typeof parsed === 'object' ? parsed : {};
        } catch (e) {
            return {};
        }
    }

    function getServerMailConfig(key, fallback) {
        try {
            if (window.humhub && humhub.config && typeof humhub.config.get === 'function') {
                var val = humhub.config.get('modernTheme.mailLayout', key, fallback);
                return val !== undefined && val !== null ? val : fallback;
            }
        } catch (e) {}
        return fallback;
    }

    function getMailConfig(key, fallback) {
        var server = getServerMailConfig(key, fallback);
        var stored = readStoredMailSettings();
        var saved = stored[key];
        if (saved && typeof saved === 'object' && Object.prototype.hasOwnProperty.call(saved, 'server')
            && String(saved.server) === String(server) && saved.value !== undefined && saved.value !== null) {
            return saved.value;
        }
        return server;
    }

    function setMailConfig(key, value) {
        var server = getServerMailConfig(key, '');
        try {
            var stored = readStoredMailSettings();
            stored[key] = { value: value, server: String(server) };
            window.localStorage.setItem(MAIL_SETTINGS_KEY, JSON.stringify(stored));
        } catch (e) {}
        try {
            if (window.humhub && humhub.config && typeof humhub.config.set === 'function') {
                humhub.config.set('modernTheme.mailLayout', key, value);
            }
        } catch (e) {}
    }

    function isMailPage() {
        return /^\/mail\/mail(\/|$)/.test(window.location.pathname)
            || document.getElementById('mail-conversation-root') !== null;
    }

    function closeMailList() {
        document.body.classList.remove('mail-list-open');
    }

    function labelComposeButton() {
        var btn = document.querySelector('#mail-conversation-create-button');
        if (btn && btn.getAttribute('aria-label') !== 'New message') {
            btn.setAttribute('aria-label', 'New message');
        }
        var tagBtn = document.querySelector('#conversation-tags-root > a.link');
        if (tagBtn && !tagBtn.getAttribute('aria-label')) {
            tagBtn.setAttribute('aria-label', 'Edit conversation tags');
            if (!tagBtn.getAttribute('title')) tagBtn.setAttribute('title', 'Edit conversation tags');
        }
    }

    function revealInboxWrappers() {
        document.querySelectorAll('#mail-conversation-overview .inbox-wrapper').forEach(function(wrapper) {
            if (wrapper.querySelector('.messagePreviewEntry, #inbox, #mail-filter-root, #mail-filter-menu')) {
                wrapper.classList.remove('d-none');
                if (wrapper.style.display === 'none') wrapper.style.display = '';
            }
        });
    }

    function convertPreviewHeadings() {
        document.querySelectorAll('.messagePreviewEntry h1, .messagePreviewEntry h2, .messagePreviewEntry h3, .messagePreviewEntry h4, .messagePreviewEntry h5, .messagePreviewEntry h6, .messagePreviewEntry [role="heading"]').forEach(function(el) {
            if (!el.parentNode) return;
            var tagName = el.tagName.toLowerCase();
            var isTagHeading = /^h[1-6]$/.test(tagName);
            var replacement = document.createElement(isTagHeading ? 'div' : tagName);
            Array.prototype.forEach.call(el.attributes, function(attr) {
                if (attr.name === 'role' || attr.name === 'aria-level' || attr.name === 'data-mt2026-heading-level') return;
                replacement.setAttribute(attr.name, attr.value);
            });
            if (tagName === 'h4') replacement.classList.add('mt2026-mail-preview-sender');
            else if (tagName === 'h5') replacement.classList.add('mt2026-mail-preview-subject');
            else if (isTagHeading) replacement.classList.add('mt2026-mail-preview-text');
            while (el.firstChild) replacement.appendChild(el.firstChild);
            el.parentNode.replaceChild(replacement, el);
        });
    }

    function openMailList() {
        revealInboxWrappers();
        document.body.classList.add('mail-list-open');
        focusFirstEntry();
    }

    function focusFirstEntry() {
        var first = document.querySelector('.messagePreviewEntry');
        if (first) {
            try { first.focus(); } catch (e) {}
        }
    }

    function setFullscreenMode(active) {
        if (active) {
            document.body.classList.add('mt2026-mail-fullscreen');
            document.body.classList.add('mt2026-mail-page');
            document.body.classList.add('mt2026-mail-scroll-lock');
        } else {
            document.body.classList.remove('mt2026-mail-fullscreen');
            document.body.classList.remove('mt2026-mail-page');
            document.body.classList.remove('mt2026-mail-scroll-lock');
            document.body.classList.remove('mt2026-mail-has-conversation');
            closeMailList();
        }
    }

    function hasConversationIdInUrl() {
        try {
            var params = new URLSearchParams(window.location.search || '');
            var id = params.get('id');
            return !!(id && String(id).trim().length > 0);
        } catch (e) {
            return /[?&]id=\d+/.test(window.location.search || '');
        }
    }

    function hasRenderedConversation() {
        var root = document.getElementById('mail-conversation-root');
        if (root) {
            return !!root.querySelector('.mt2026-mail-shell, #mail-conversation-header, .mail-message-form, .conversation-entry-container, .mail-conversation-entry');
        }
        return !!document.querySelector('.mt2026-mail-shell, #mail-conversation-header, .mail-message-form, .mail-conversation-entry');
    }

    function hasActiveConversation() {
        if (hasConversationIdInUrl()) return hasRenderedConversation();
        if (document.querySelectorAll('.conversation-entry-list .mail-conversation-entry').length > 0) return true;
        return !!(
            document.getElementById('mail-conversation-header')
            && document.querySelector('.mail-message-form, .conversation-entry-list, .panel-body.conversation-entry-container')
        );
    }

    function isMissingConversation() {
        return isMailPage() && hasConversationIdInUrl() && !hasRenderedConversation();
    }

    function renderConversationNotFound() {
        var root = document.getElementById('mail-conversation-root');
        if (!root) {
            var main = document.querySelector('.mt2026-mail-main-col');
            if (!main) return;
            root = document.createElement('div');
            root.id = 'mail-conversation-root';
            main.appendChild(root);
        }
        if (root.querySelector('.mt2026-mail-conversation-not-found')) return;
        root.innerHTML = '<div class="mt2026-mail-empty-state mt2026-mail-conversation-not-found">'
            + '<div class="mt2026-mail-empty-state__icon" aria-hidden="true">&#128172;</div>'
            + '<h2 class="mt2026-mail-empty-state__title">Conversation not found</h2>'
            + '<div class="mt2026-mail-empty-state__text">This conversation doesn\'t exist or you don\'t have access to it.</div>'
            + '<a class="btn btn-primary mt2026-mail-back-to-messages" href="/mail/mail/index">Back to messages</a>'
            + '</div>';
    }

    function clearConversationNotFound() {
        document.body.classList.remove('mt2026-mail-missing-conversation');
        document.querySelectorAll('.mt2026-mail-conversation-not-found').forEach(function(el) {
            el.remove();
        });
    }

    function showMissingConversationState() {
        document.body.classList.remove('mt2026-mail-has-conversation', 'mail-list-open', 'mt2026-mail-fullscreen', 'mt2026-mail-scroll-lock');
        document.body.classList.add('mt2026-mail-page', 'mt2026-mail-missing-conversation');
        revealInboxWrappers();
        renderConversationNotFound();
    }

    function syncMissingConversationState() {
        if (!isMailPage()) return;
        if (isMissingConversation()) {
            showMissingConversationState();
        } else if (hasRenderedConversation()) {
            var wasMissing = document.body.classList.contains('mt2026-mail-missing-conversation');
            clearConversationNotFound();
            if (wasMissing && isMailPage()) {
                setFullscreenMode(true);
                setConversationActive(true);
            }
        }
    }

    function setConversationActive(active) {
        if (active) {
            clearConversationNotFound();
            document.body.classList.add('mt2026-mail-has-conversation');
        } else {
            document.body.classList.remove('mt2026-mail-has-conversation');
        document.querySelectorAll('.mail-conversation-single-message').forEach(function(el) { el.classList.remove('mail-conversation-single-message'); });
            document.body.classList.remove('mail-list-open');
            revealInboxWrappers();
        }
    }

    function isMobileWidth() {
        return window.innerWidth <= 991;
    }

    function stopConversationStick() {
        if (conversationStick) {
            conversationStick();
            conversationStick = null;
        }
    }

    function scrollConversationToLatest() {
        var list = document.querySelector('#mail-conversation-root .conversation-entry-list') || document.querySelector('.conversation-entry-list');
        if (!list) return;

        stopConversationStick();

        var stopped = false;
        var timers = [];
        var observer = null;
        var cleanup = null;

        var stick = function() {
            if (!stopped && list.isConnected) list.scrollTop = list.scrollHeight;
        };

        var stop = function() {
            if (stopped) return;
            stopped = true;
            timers.forEach(function(timer) { clearTimeout(timer); });
            timers = [];
            if (observer) {
                observer.disconnect();
                observer = null;
            }
            if (cleanup) {
                cleanup();
                cleanup = null;
            }
            if (conversationStick === stop) conversationStick = null;
        };

        var onUserScroll = function() {
            stop();
        };
        var onKeyDown = function(e) {
            if (e.key === 'PageUp' || e.key === 'ArrowUp' || e.key === 'Home') stop();
        };

        conversationStick = stop;

        requestAnimationFrame(stick);
        [80, 240, 500, 900].forEach(function(delay) {
            timers.push(window.setTimeout(stick, delay));
        });

        if (typeof window.ResizeObserver === 'function') {
            observer = new ResizeObserver(function() { stick(); });
            observer.observe(list);
            Array.prototype.forEach.call(list.children || [], function(child) {
                try { observer.observe(child); } catch (e) {}
            });
        }

        document.addEventListener('wheel', onUserScroll, { passive: true, capture: true });
        document.addEventListener('touchmove', onUserScroll, { passive: true, capture: true });
        document.addEventListener('keydown', onKeyDown, true);
        cleanup = function() {
            document.removeEventListener('wheel', onUserScroll, true);
            document.removeEventListener('touchmove', onUserScroll, true);
            document.removeEventListener('keydown', onKeyDown, true);
        };

        timers.push(window.setTimeout(stop, 2500));
    }

    function sizeMobileConversationList() {
        var list = document.querySelector('.conversation-entry-list');
        if (!list) return;
        list.classList.remove('mt2026-mail-conversation-sized');
        list.style.removeProperty('--mt2026-mail-conversation-list-height');
        list.style.removeProperty('--mt2026-mail-conversation-list-max-height');
        list.style.removeProperty('--mt2026-mail-conversation-list-min-height');
    }

    function ensureConversationSettingsMenuItem() {
        var chevron = document.getElementById('conversation-settings-button');
        if (!chevron) return;
        var dd = chevron.closest('.dropdown');
        var menu = dd ? dd.querySelector('.dropdown-menu') : null;
        if (!menu || menu.querySelector('.mt2026-mail-settings-item')) return;
        var divider = document.createElement('li');
        divider.innerHTML = '<hr class="dropdown-divider">';
        var li = document.createElement('li');
        var link = document.createElement('a');
        link.className = 'dropdown-item mt2026-mail-settings-item';
        link.href = '#';
        link.setAttribute('role', 'button');
        link.innerHTML = '<i class="fa fa-sliders" aria-hidden="true"></i>Message settings';
        li.appendChild(link);
        menu.appendChild(divider);
        menu.appendChild(li);
    }

    function ensureBackButton() {
        var header = document.getElementById('mail-conversation-header');
        if (!header) return;
        if (header.querySelector('.mt2026-mail-back-btn')) return;

        var backBtn = document.createElement('a');
        backBtn.href = '#';
        backBtn.className = 'mt2026-mail-back-btn';
        backBtn.setAttribute('aria-label', 'Back to conversations');
        backBtn.setAttribute('role', 'button');
        backBtn.innerHTML = '<span aria-hidden="true">&#8592;</span>';
        backBtn.addEventListener('click', function(e) {
            e.preventDefault();
            setConversationActive(false);
            document.querySelectorAll('.messagePreviewEntry.selected').forEach(function(el) { el.classList.remove('selected'); });
            closeMailList();
            revealInboxWrappers();
            window.setTimeout(revealInboxWrappers, 0);
            window.setTimeout(revealInboxWrappers, 150);
            if (window.history && window.history.replaceState) {
                try {
                    var url = new URL(window.location.href);
                    url.searchParams.delete('id');
                    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
                } catch (err) {}
            }
        });
        header.insertBefore(backBtn, header.firstChild);
    }

    function ensureSpacesBackButton() {
        if (!isMobileWidth()) return;
        var top = document.querySelector('.mt2026-mail-sidebar-top');
        var title = top ? top.querySelector('.mt2026-mail-sidebar-title') : null;
        if (!top || !title) return;
        if (!top.querySelector('.mt2026-mail-spaces-back')) {
            var back = document.createElement('a');
            back.className = 'mt2026-mail-spaces-back';
            back.href = '/spaces';
            back.setAttribute('aria-label', 'Back to Spaces');
            back.setAttribute('title', 'Back to Spaces');
            back.innerHTML = '<span aria-hidden="true">&#8592;</span>';
            top.insertBefore(back, top.firstChild);
        }
        var hamburger = title.querySelector('.d-sm-none');
        if (hamburger) hamburger.style.display = 'none';
        if (title.hasAttribute('data-action-click')) title.removeAttribute('data-action-click');
        if (title.getAttribute('href') === '#') title.removeAttribute('href');
    }

    function watchDesktopConversationActivation() {
        if (isMobileWidth()) return;
        var root = document.getElementById('mail-conversation-root');
        if (!root) return;
        var apply = function() {
            if (!document.body.classList.contains('mt2026-mail-has-conversation') && hasActiveConversation()) {
                setConversationActive(true);
            }
        };
        apply();
        if (root.getAttribute('data-mt2026-conv-watch') === '1') return;
        root.setAttribute('data-mt2026-conv-watch', '1');
        if (window.MutationObserver) {
            var observer = new MutationObserver(apply);
            observer.observe(root, { childList: true, subtree: true });
        }
        window.setTimeout(apply, 400);
        window.setTimeout(apply, 1200);
    }

    // HumHub 1.19 renders its own inbox filter (search) inside the sidebar
    // heading; adding ours would duplicate it and hide the native controls.
    function hasNativeInboxFilter() {
        return !!document.getElementById('mail-filter-root');
    }

    function injectSearchHTML() {
        if (hasNativeInboxFilter()) return;
        var sidebar = document.getElementById('mail-conversation-overview');
        if (!sidebar) return;
        if (sidebar.querySelector('.mt2026-mail-sidebar-search')) return;

        var heading = sidebar.querySelector('.panel-heading');
        if (!heading) return;

        var searchHTML = '<div class="mt2026-mail-sidebar-search">'
            + '<div class="mt2026-mail-sidebar-search__field">'
            + '<span class="mt2026-mail-sidebar-search__icon" aria-hidden="true">&#128269;</span>'
            + '<input type="search" placeholder="Search conversations..." aria-label="Search conversations">'
            + '</div>'
            + '</div>';
        heading.insertAdjacentHTML('afterend', searchHTML);
    }

    function hideNativeEmptyState(hide) {
        document.querySelectorAll('#mail-conversation-overview div').forEach(function(el) {
            if (el.children.length !== 0) return;
            if (el.closest('.mt2026-mail-empty-state')) return;
            if (el.textContent.trim() === 'There are no messages yet.') {
                el.style.display = hide ? 'none' : '';
            }
        });
    }

    function updateSearchEmptyState(query, entries) {
        var existing = document.querySelector('.mt2026-mail-search-empty-state');
        hideNativeEmptyState(false);
        if (!query) {
            if (existing) existing.remove();
            return;
        }
        var visible = Array.from(entries).some(function(e) { return e.style.display !== 'none'; });
        if (!visible) {
            hideNativeEmptyState(true);
            if (!existing) {
                var empty = document.createElement('div');
                empty.className = 'mt2026-mail-empty-state mt2026-mail-search-empty-state';
                empty.innerHTML = '<div class="mt2026-mail-empty-state__icon" aria-hidden="true">&#128269;</div>'
                    + '<div class="mt2026-mail-empty-state__title">No conversations found</div>'
                    + '<div class="mt2026-mail-empty-state__text">Try a different search term</div>';
                var sidebar = document.getElementById('mail-conversation-overview');
                if (sidebar) {
                    var wrapper = sidebar.querySelector('.mt2026-mail-inbox-wrapper');
                    var inbox = sidebar.querySelector('#inbox');
                    if (wrapper) {
                        if (inbox && inbox.parentNode === wrapper) wrapper.insertBefore(empty, inbox);
                        else wrapper.insertBefore(empty, wrapper.firstChild);
                    } else if (inbox && inbox.parentNode) {
                        inbox.parentNode.insertBefore(empty, inbox);
                    } else {
                        sidebar.appendChild(empty);
                    }
                }
            }
        } else {
            if (existing) existing.remove();
        }
    }

    function activeSearchQuery() {
        var inputs = document.querySelectorAll(
            '.mt2026-mail-sidebar-search input[type="search"], .mt2026-mail-sidebar-search input[type="text"], .mt2026-mail-sidebar-search input:not([type]), '
            + '#mail-filter-root input[type="search"], #mail-filter-root input[type="text"], #mail-filter-root input:not([type]), '
            + '#mail-filter-menu input[type="search"], #mail-filter-menu input[type="text"], #mail-filter-menu input:not([type])'
        );
        for (var i = 0; i < inputs.length; i++) {
            if (inputs[i].type === 'hidden' || inputs[i].disabled) continue;
            if (inputs[i].value && inputs[i].value.trim()) return inputs[i].value.trim();
        }
        return '';
    }

    function refreshSearchEmptyState() {
        var query = activeSearchQuery();
        var entries = document.querySelectorAll('.messagePreviewEntry');
        updateSearchEmptyState(query, entries);
    }

function restructureNativeFilter() {
        var root = document.getElementById('mail-filter-root');
        if (!root || root.dataset.mt2026FilterReady === '1') return;
        var link = document.getElementById('conversation-filter-link');
        var menu = document.getElementById('mail-filter-menu');
        if (!link || !menu) return;
        var form = menu.querySelector('form');
        if (!form) return;
        var wasOpen = menu.classList.contains('in') || menu.classList.contains('show');
        menu.classList.remove('collapse', 'in', 'show');
        menu.classList.add('mt2026-mail-filter-menu');
        form.classList.add('mt2026-mail-filter-form');
        link.classList.add('mt2026-mail-filter-toggle');
        link.classList.remove('btn-sm');
        link.removeAttribute('data-bs-toggle');
        link.setAttribute('role', 'button');
        link.setAttribute('aria-label', 'Filter conversations');
        link.setAttribute('aria-expanded', wasOpen ? 'true' : 'false');
        link.setAttribute('aria-controls', 'mail-filter-menu');
        link.setAttribute('href', '#');
        var searchField = document.createElement('div');
        searchField.className = 'mt2026-mail-search-field';
        var termInput = form.querySelector('input[name*="[term]"], input[id*="term"], input[type="text"], input[type="search"]');
        if (termInput) {
            termInput.classList.add('mt2026-mail-search-input');
            termInput.setAttribute('type', 'search');
            termInput.setAttribute('placeholder', 'Search conversations...');
            termInput.setAttribute('aria-label', 'Search conversations');
            termInput.setAttribute('aria-controls', 'inbox');
            searchField.appendChild(termInput);
        }
        searchField.appendChild(link);
        var advanced = document.createElement('div');
        advanced.className = 'mt2026-mail-filter-advanced';
        var children = Array.prototype.slice.call(form.children);
        children.forEach(function(child) {
            if (child === termInput) return;
            if (child.classList && child.classList.contains('mb-3') && child.contains(termInput)) return;
            advanced.appendChild(child);
        });
        var oldTermWrap = termInput ? termInput.closest('.mb-3') : null;
        if (oldTermWrap && oldTermWrap.parentNode === form) form.removeChild(oldTermWrap);
        form.appendChild(searchField);
        form.appendChild(advanced);
        if (wasOpen) root.classList.add('mt2026-advanced-open');
        link.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            var open = !root.classList.contains('mt2026-advanced-open');
            root.classList.toggle('mt2026-advanced-open', open);
            link.setAttribute('aria-expanded', open ? 'true' : 'false');
            if (open) {
                var first = advanced.querySelector('input, select, button, a');
                if (first && first.focus) first.focus();
            }
        });
        root.dataset.mt2026FilterReady = '1';
    }

        function initConversationSearch() {
        injectSearchHTML();
        var nativeInputs = document.querySelectorAll(
            '#mail-filter-root input[type="search"], #mail-filter-root input[type="text"], #mail-filter-root input:not([type]), '
            + '#mail-filter-menu input[type="search"], #mail-filter-menu input[type="text"], #mail-filter-menu input:not([type])'
        );
        nativeInputs.forEach(function(input) {
            if (input.hasAttribute('data-mt2026-search-bound')) return;
            input.setAttribute('data-mt2026-search-bound', '1');
            input.addEventListener('input', function() {
                clearTimeout(searchTimer);
                searchTimer = setTimeout(refreshSearchEmptyState, 150);
            });
        });
        var searchInput = document.querySelector('.mt2026-mail-sidebar-search input[type="search"], .mt2026-mail-sidebar-search input[type="text"]');
        if (!searchInput) {
            if (activeSearchQuery()) refreshSearchEmptyState();
            return;
        }
        if (searchInput.hasAttribute('data-mt2026-search-bound')) return;
        searchInput.setAttribute('data-mt2026-search-bound', '1');

        searchInput.addEventListener('input', function() {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(function() {
                var query = searchInput.value.toLowerCase().trim();
                var entries = document.querySelectorAll('.messagePreviewEntry');
                entries.forEach(function(entry) {
                    var text = (entry.textContent || '').toLowerCase();
                    var matches = !query || text.indexOf(query) !== -1;
                    entry.style.display = matches ? '' : 'none';
                });
                updateSearchEmptyState(query, entries);
            }, 150);
        });
    }

    // ── DESKTOP ENTER-TO-SEND ─────────────────────────────────────────────────
    // The richtext editor writes into the hidden [message] textarea on focusout.
    // Submit paths that fire before focusout (Enter or a Reply click) therefore
    // need this sync, otherwise the request carries an empty message.
    function stripWidgetsFromHtml(html) {
        return String(html || '')
            .replace(/<div[^>]*ProseMirror-widget[^>]*>[\s\S]*?<\/div>/gi, '')
            .replace(/<img[^>]*ProseMirror-separator[^>]*>/gi, '')
            .replace(/<br[^>]*ProseMirror-trailingBreak[^>]*>/gi, '');
    }

    function cleanEditorText(editorEl) {
        if (!editorEl) return '';
        var clone = editorEl.cloneNode(true);
        clone.querySelectorAll('.ProseMirror-widget, .atwho-placeholder, img.ProseMirror-separator, br.ProseMirror-trailingBreak').forEach(function(el) {
            el.remove();
        });
        return String(clone.textContent || '').replace(/\u200B/g, '').trim();
    }

    function formHasContent(form) {
        if (!form) return false;
        var editorEl = form.querySelector('.ProseMirror');
        if (editorEl) {
            if (cleanEditorText(editorEl) !== '') return true;
            return form.querySelector('.file-preview img') !== null;
        }
        var messageInput = form.querySelector('[name$="[message]"]');
        return !!messageInput && String(messageInput.value || '').trim() !== '';
    }

    function updateReplyButton(form) {
        if (!form) return;
        var submitBtn = form.querySelector('.reply-button');
        if (submitBtn) submitBtn.disabled = !formHasContent(form);
    }

    function updateReplyButtons() {
        document.querySelectorAll('.mail-message-form').forEach(updateReplyButton);
    }

    function composeFormHasRecipient(form) {
        var select = form.querySelector('#createmessage-recipient');
        if (select && select.selectedOptions && select.selectedOptions.length > 0) return true;
        if (form.querySelector('.select2-selection__choice')) return true;
        var hidden = form.querySelector('input[name="CreateMessage[recipient]"]');
        return !!hidden && String(hidden.value || '').trim() !== '';
    }

    function updateComposeModalSend(form) {
        if (!form) return;
        var sendBtn = form.querySelector('button[type="submit"][data-action-click="ui.modal.submit"], button[type="submit"]');
        if (!sendBtn) return;
        var hasAttachment = form.querySelector('.file-preview img, .file-preview .file-preview-item, .file-preview .file-preview-frame') !== null;
        sendBtn.disabled = !(composeFormHasRecipient(form) && (formHasContent(form) || hasAttachment));
    }

    function updateComposeModalSends() {
        document.querySelectorAll('.modal form[action*="/mail/mail/create"]').forEach(updateComposeModalSend);
    }

    function syncReplyEditor(editorEl, form) {
        if (!editorEl || !form) return;
        try {
            editorEl.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
        } catch (err) {}
        editorEl.blur();

        var messageInput = form.querySelector('[name$="[message]"]');
        var hasText = cleanEditorText(editorEl) !== '';
        var hasAttachment = form.querySelector('.file-preview img') !== null;
        var value = messageInput ? String(messageInput.value || '') : '';

        if (value) value = stripWidgetsFromHtml(value);
        if (!hasText && !hasAttachment) {
            value = '';
        } else if (!value.trim() && hasText) {
            value = stripWidgetsFromHtml(String(editorEl.innerHTML || '')).trim() || cleanEditorText(editorEl);
        }

        if (messageInput && messageInput.value !== value) {
            messageInput.value = value;
            try { $(messageInput).trigger('input').trigger('change'); } catch (err) {}
        }
        updateReplyButton(form);
    }

    function handleEnterToSend(e) {
        if (e.key !== 'Enter') return;
        if (isMobileWidth()) return;

        // Check if Enter-to-send is enabled
        var enabled = getMailConfig('mailEnterToSend', '1');
        if (enabled === false || enabled === '0' || enabled === 0) return;

        var editor = e.target && e.target.closest
            ? e.target.closest('.mail-message-form .ProseMirror')
            : null;
        if (!editor) return;

        if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
            e.preventDefault();
            e.stopImmediatePropagation();
            var editorEl = editor;
            var form = editorEl.closest('.mail-message-form');
            if (form) {
                syncReplyEditor(editorEl, form);
                if (!formHasContent(form)) return;
                var submitBtn = form.querySelector('.reply-button');
                if (submitBtn) {
                    window.setTimeout(function() {
                        try { submitBtn.click(); } catch (err) {}
                        scrollConversationToLatest();
                    }, 0);
                }
            }
        } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey) {
            e.preventDefault();
            e.stopImmediatePropagation();
            try {
                e.target.dispatchEvent(new KeyboardEvent('keydown', {
                    key: 'Enter', code: 'Enter', keyCode: 13, which: 13,
                    shiftKey: true, bubbles: true, cancelable: true
                }));
            } catch (err) {}
        }
    }

    function handleFormSubmit(e) {
        var form = e.target && e.target.closest ? e.target.closest('.mail-message-form') : null;
        if (!form) return;
        var editor = form.querySelector('.ProseMirror');
        if (editor) syncReplyEditor(editor, form);
        if (!formHasContent(form)) {
            e.preventDefault();
            e.stopPropagation();
            if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        }
    }

    // Capture phase: sync before HumHub's delegated click handler submits.
    function handleReplyClick(e) {
        var button = e.target && e.target.closest
            ? e.target.closest('.mail-message-form .reply-button')
            : null;
        if (!button) return;

        var form = button.closest('.mail-message-form');
        if (!form) return;

        syncReplyEditor(form.querySelector('.ProseMirror'), form);
        if (!formHasContent(form)) {
            e.preventDefault();
            e.stopPropagation();
            if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        }
    }


    // ── EVENT DELEGATION ─────────────────────────────────────────────────────
    function bindEventListeners() {
        $(document).off('.mt2026Mail');
        $(window).off('.mt2026Mail');
        document.removeEventListener('keydown', handleEnterToSend, true);
        document.removeEventListener('click', handleReplyClick, true);
        document.removeEventListener('submit', handleFormSubmit, true);
        document.removeEventListener('scroll', closeMessageActionsOnScroll, true);
        if (onMailEscapeKey) {
            document.removeEventListener('keydown', onMailEscapeKey);
        }

        $(document).on('click.mt2026Mail', '.messagePreviewEntry, .messagePreviewEntry *', function() {
        if (!isMailPage()) return;
        closeMailList();
        setConversationActive(true);
        ensureConversationSettingsMenuItem();
        ensureBackButton();
        if (isMobileWidth()) {
            sizeMobileConversationList();
        }
        scrollConversationToLatest();
    });

    $(document).on('click.mt2026Mail', '.mt2026-mail-settings-item', function(e) {
        e.preventDefault();
        e.stopPropagation();
        openSettingsDrawer(this);
    });

    // Phone: reveal one message's edit button on tap instead of showing an edit button on every bubble.
    $(document).on('click.mt2026Mail', '.mail-conversation-entry', function(e) {
        if (!isMobileWidth()) return;
        if ($(e.target).closest('.conversation-menu').length) return;
        if ($(e.target).closest('a, button, input, textarea, select, [contenteditable="true"]').length) return;
        var $entry = $(this);
        var wasOpen = $entry.hasClass('mt2026-entry-actions-open');
        $('.mail-conversation-entry.mt2026-entry-actions-open').removeClass('mt2026-entry-actions-open');
        if (!wasOpen) $entry.addClass('mt2026-entry-actions-open');
    });

    $(document).on('click.mt2026Mail', function(e) {
        if (!isMobileWidth()) return;
        if (!$(e.target).closest('.mail-conversation-entry').length) {
            $('.mail-conversation-entry.mt2026-entry-actions-open').removeClass('mt2026-entry-actions-open');
        }
    });

    $(document).on('click.mt2026Mail', '#mail-conversation-overview .panel-heading', function(e) {
        if (document.body.classList.contains('mail-list-open') && e.target === this) {
            closeMailList();
        }
    });

    $(document).on('ajaxComplete.mt2026Mail', function() {
        if (isMailPage() && activeSearchQuery()) refreshSearchEmptyState();
    });

        document.addEventListener('keydown', handleEnterToSend, true);
        document.addEventListener('click', handleReplyClick, true);
        document.addEventListener('submit', handleFormSubmit, true);
        document.addEventListener('scroll', closeMessageActionsOnScroll, true);
        $(document).on('input.mt2026Mail keyup.mt2026Mail paste.mt2026Mail drop.mt2026Mail change.mt2026Mail',
            '.mail-message-form .ProseMirror, .mail-message-form textarea',
            function() {
                var form = this.closest('.mail-message-form');
                if (form) updateReplyButton(form);
            });
        $(document).on('input.mt2026Mail keyup.mt2026Mail paste.mt2026Mail drop.mt2026Mail change.mt2026Mail select2:select.mt2026Mail select2:unselect.mt2026Mail select2:close.mt2026Mail',
            '.modal form[action*="/mail/mail/create"] .ProseMirror, .modal form[action*="/mail/mail/create"] textarea, .modal form[action*="/mail/mail/create"] input, .modal form[action*="/mail/mail/create"] select',
            function() {
                var form = this.closest('form');
                if (form) updateComposeModalSend(form);
            });

        onMailEscapeKey = function(e) {
            if (e.key === 'Escape') {
                if (document.querySelector('.mt2026-drawer-settings')) {
                    closeSettingsDrawer(true);
                } else if (document.body.classList.contains('mail-list-open')) {
                    closeMailList();
                }
            }
        };
        document.addEventListener('keydown', onMailEscapeKey);

        $(document).on('pjax:beforeSend.mt2026Mail', function(event, xhr, options) {
        var url = (options && options.url) || '';
        if (url && url.indexOf('/mail/') === -1) {
            setFullscreenMode(false);
        }
    });

    $(document).on('ajaxComplete.mt2026Mail', function() {
        if (isMailPage()) {
            if (!document.body.classList.contains('mt2026-mail-fullscreen')) {
                setFullscreenMode(true);
            }
            syncMissingConversationState();
            convertPreviewHeadings();
            ensureConversationSettingsMenuItem();
            ensureBackButton();
            labelComposeButton();
            updateReplyButtons();
            updateComposeModalSends();
            var savedFont = getMailConfig('mailFontScale', '100');
            applyFontScale(parseInt(savedFont, 10) || 100);
            applyFormattingBarPreference();
            if (hasActiveConversation()) {
                if (isMobileWidth() && !document.body.classList.contains('mt2026-mail-fullscreen')) {
                    sizeMobileConversationList();
                }
                scrollConversationToLatest();
            }
        }
    });

    $(window).on('resize.mt2026Mail orientationchange.mt2026Mail', function() {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function() {
            var nowMobile = isMobileWidth();
            if (nowMobile !== lastMobileWidth) {
                lastMobileWidth = nowMobile;
                closeMailList();
                if (isMailPage()) {
                    initMailDrawer();
                }
                return;
            }
            if (document.body.classList.contains('mt2026-mail-fullscreen')) {
                return;
            }
            if (isMailPage() && hasActiveConversation() && nowMobile) {
                sizeMobileConversationList();
                scrollConversationToLatest();
            }
        }, 100);
    });

        $(window).on('load.mt2026Mail', function() {
            if (isMailPage() && hasActiveConversation()) scrollConversationToLatest();
        });

        $(document).on('humhub:ready.mt2026Mail pjax:end.mt2026Mail humhub:navigate.mt2026Mail', initMailDrawer);
        $(document).on('shown.bs.modal.mt2026Mail', '.modal', function() {
            if (isMailPage()) {
                applyFormattingBarPreference();
                updateComposeModalSends();
            }
        });
        $(document).on('focusin.mt2026Mail', '.modal .ProseMirror, .mail-message-form .ProseMirror', function() {
            if (isMailPage()) applyFormattingBarPreference();
        });
    }

    // ── SETTINGS DRAWER ──────────────────────────────────────────────────────
    function openSettingsDrawer(opener) {
        var existing = document.querySelector('.mt2026-drawer-settings');
        if (existing) {
            closeSettingsDrawer(false);
            return;
        }
        settingsOpener = opener || document.activeElement;

        var saved = getMailConfig('mailEnterToSend', '1');
        var enterToSend = saved !== '0' && saved !== false && saved !== 0;

        var savedFont = getMailConfig('mailFontScale', '100');
        var fontScale = parseInt(savedFont, 10) || 100;

        var savedFmt = getMailConfig('mailFormattingBar', '0');
        var formattingBar = savedFmt === '1' || savedFmt === true;

        var drawer = document.createElement('div');
        drawer.className = 'mt2026-drawer mt2026-drawer-settings';
        drawer.setAttribute('role', 'dialog');
        drawer.setAttribute('aria-modal', 'true');
        drawer.setAttribute('aria-label', 'Message settings');

        // Header
        var headerEl = document.createElement('div');
        headerEl.className = 'mt2026-drawer-header';

        var titleEl = document.createElement('h3');
        titleEl.textContent = 'Message settings';
        headerEl.appendChild(titleEl);

        var closeBtn = document.createElement('button');
        closeBtn.className = 'mt2026-drawer-close';
        closeBtn.setAttribute('aria-label', 'Close settings');
        closeBtn.textContent = '\u00D7';
        headerEl.appendChild(closeBtn);

        drawer.appendChild(headerEl);

        // Content
        var contentEl = document.createElement('div');
        contentEl.className = 'mt2026-drawer-content';

        var listEl = document.createElement('div');
        listEl.className = 'mt2026-drawer-settings-list';

        // Enter to send
        var etsLabel = document.createElement('label');
        etsLabel.className = 'setting-item';

        var etsInput = document.createElement('input');
        etsInput.type = 'checkbox';
        etsInput.className = 'mt2026-setting-enter-to-send';
        if (enterToSend) etsInput.checked = true;
        etsLabel.appendChild(etsInput);

        var etsText = document.createElement('span');
        etsText.className = 'setting-label';
        etsText.textContent = 'Enter to send';
        etsLabel.appendChild(etsText);

        listEl.appendChild(etsLabel);

        // Font size
        var fsLabel = document.createElement('label');
        fsLabel.className = 'setting-item';

        var fsText = document.createElement('span');
        fsText.className = 'setting-label';
        fsText.textContent = 'Font size';
        fsLabel.appendChild(fsText);

        var fsSelect = document.createElement('select');
        fsSelect.className = 'mt2026-setting-font-scale';

        var fontOpts = [100, 115, 130, 150];
        fontOpts.forEach(function(val) {
            var opt = document.createElement('option');
            opt.value = val;
            opt.textContent = val + '%';
            if (fontScale === val) opt.selected = true;
            fsSelect.appendChild(opt);
        });

        fsLabel.appendChild(fsSelect);
        listEl.appendChild(fsLabel);

        // Formatting bar
        var fmtLabel = document.createElement('label');
        fmtLabel.className = 'setting-item';

        var fmtInput = document.createElement('input');
        fmtInput.type = 'checkbox';
        fmtInput.className = 'mt2026-setting-formatting-bar';
        if (formattingBar) fmtInput.checked = true;
        fmtLabel.appendChild(fmtInput);

        var fmtText = document.createElement('span');
        fmtText.className = 'setting-label';
        fmtText.textContent = 'Formatting toolbar';
        fmtLabel.appendChild(fmtText);

        listEl.appendChild(fmtLabel);

        contentEl.appendChild(listEl);
        drawer.appendChild(contentEl);

        document.body.appendChild(drawer);

        var backdrop = document.createElement('div');
        backdrop.className = 'mt2026-drawer-backdrop';
        document.body.appendChild(backdrop);

        // Bind close
        drawer.querySelector('.mt2026-drawer-close').addEventListener('click', function() { closeSettingsDrawer(true); });
        backdrop.addEventListener('click', function() { closeSettingsDrawer(true); });

        // Bind settings changes
        drawer.querySelector('.mt2026-setting-enter-to-send').addEventListener('change', function() {
            try {
                setMailConfig('mailEnterToSend', this.checked ? '1' : '0');
            } catch (e) {}
        });

        drawer.querySelector('.mt2026-setting-font-scale').addEventListener('change', function() {
            try {
                setMailConfig('mailFontScale', this.value);
            } catch (e) {}
            applyFontScale(parseInt(this.value, 10) || 100);
        });

        drawer.querySelector('.mt2026-setting-formatting-bar').addEventListener('change', function() {
            try {
                setMailConfig('mailFormattingBar', this.checked ? '1' : '0');
            } catch (e) {}
            toggleFormattingBar(this.checked);
        });

        // Close on Escape; trap Tab inside the modal drawer.
        drawer.addEventListener('keydown', function(e) {
            if (e.key === 'Escape') {
                e.preventDefault();
                closeSettingsDrawer(true);
                return;
            }
            if (e.key === 'Tab') {
                var focusables = Array.prototype.slice.call(
                    drawer.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])')
                ).filter(function(el) {
                    return !el.disabled && el.getClientRects().length > 0;
                });
                if (!focusables.length) return;
                var first = focusables[0];
                var last = focusables[focusables.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        });
        closeBtn.focus();
    }

    function closeSettingsDrawer(restoreFocus) {
        var drawer = document.querySelector('.mt2026-drawer-settings');
        if (drawer) drawer.remove();
        var backdrop = document.querySelector('.mt2026-drawer-backdrop');
        if (backdrop) backdrop.remove();
        var opener = settingsOpener;
        settingsOpener = null;
        if (!restoreFocus) return;
        var target = opener;
        if (!target || !document.documentElement.contains(target) || !target.getClientRects().length) {
            target = document.getElementById('conversation-settings-button');
            if (target && target.tagName !== 'BUTTON') {
                target = target.closest('button') || target;
            }
        }
        if (target && document.documentElement.contains(target) && target.getClientRects().length) {
            try { target.focus(); } catch (e) {}
        }
    }

    function applyFontScale(scale) {
        var root = document.querySelector('#mail-conversation-root');
        if (root) {
            root.style.setProperty('--mt2026-mail-font-scale', (scale / 100) + '');
        }
    }

    function toggleFormattingBar(visible) {
        var menubars = document.querySelectorAll('.mail-message-form .ProseMirror-menubar, .modal .ProseMirror-menubar');
        menubars.forEach(function(bar) {
            bar.classList.toggle('mt2026-formatting-bar-visible', visible);
            bar.classList.toggle('d-none', !visible);
        });
    }

    function applyFormattingBarPreference() {
        var savedFmt = getMailConfig('mailFormattingBar', '0');
        var visible = savedFmt === '1' || savedFmt === true;
        toggleFormattingBar(visible);
        return visible;
    }

    // ── INIT ─────────────────────────────────────────────────────────────────
    function closeMessageActionsOnScroll(e) {
        if (!isMobileWidth()) return;
        if (!e || !e.target || !e.target.closest || !e.target.closest('.conversation-entry-list')) return;
        var open = document.querySelector('.mail-conversation-entry.mt2026-entry-actions-open');
        if (open) open.classList.remove('mt2026-entry-actions-open');
    }

    function initMailDrawer() {
        bindEventListeners();
        if (!isMailPage()) {
            setFullscreenMode(false);
            return;
        }
        convertPreviewHeadings();
        setFullscreenMode(true);
        labelComposeButton();
        updateReplyButtons();
        updateComposeModalSends();

        if (hasActiveConversation()) {
            setConversationActive(true);
            ensureBackButton();
            if (isMobileWidth()) {
                sizeMobileConversationList();
            }
            scrollConversationToLatest();
        } else {
            setConversationActive(false);
        }
        syncMissingConversationState();
        watchDesktopConversationActivation();

        var sidebar = document.getElementById('mail-conversation-overview');
        ensureConversationSettingsMenuItem();
        ensureSpacesBackButton();
        restructureNativeFilter();

        initConversationSearch();
        revealInboxWrappers();
        if (hasActiveConversation()) {
            window.setTimeout(scrollConversationToLatest, 300);
            window.setTimeout(scrollConversationToLatest, 700);
        }
        if (activeSearchQuery()) refreshSearchEmptyState();

        // Apply saved font scale and formatting bar
        var savedFont = getMailConfig('mailFontScale', '100');
        applyFontScale(parseInt(savedFont, 10) || 100);
        applyFormattingBarPreference();

        if (!sidebar) return;

        // On 1.19 this anchor is HumHub's own inbox toggle (data-action-click);
        // hijacking it breaks the native list toggle, so leave it alone.
        var headingToggle = hasNativeInboxFilter() ? null : sidebar.querySelector('.panel-heading > a');
        if (headingToggle && !headingToggle.hasAttribute('data-mt2026-mail-toggle')) {
            headingToggle.setAttribute('data-mt2026-mail-toggle', '1');
            headingToggle.addEventListener('click', function(e) {
                e.preventDefault();
                if (document.body.classList.contains('mail-list-open')) {
                    closeMailList();
                } else {
                    openMailList();
                }
            });
        }

        if (!document.body.hasAttribute('data-mt2026-mail-overlay')) {
            document.body.setAttribute('data-mt2026-mail-overlay', '1');
            onMailOverlayClick = function(e) {
                if (!document.body.classList.contains('mail-list-open')) return;
                try {
                    var withinSidebar = !!e.target.closest('#mail-conversation-overview');
                    if (!withinSidebar) {
                        closeMailList();
                    }
                } catch (err) {}
            };
            document.body.addEventListener('click', onMailOverlayClick);
        }
    }


    // ── UNLOAD / TEARDOWN ────────────────────────────────────────────────────
    function unload() {
        stopConversationStick();
        setFullscreenMode(false);
        $(document).off('.mt2026Mail');
        $(window).off('.mt2026Mail');
        document.removeEventListener('keydown', handleEnterToSend, true);
        document.removeEventListener('click', handleReplyClick, true);
        document.removeEventListener('submit', handleFormSubmit, true);
        document.removeEventListener('scroll', closeMessageActionsOnScroll, true);
        document.removeEventListener('keydown', onMailEscapeKey);
        if (onMailOverlayClick) {
            document.body.removeEventListener('click', onMailOverlayClick);
            document.body.removeAttribute('data-mt2026-mail-overlay');
        }
        clearTimeout(resizeTimer);
        clearTimeout(searchTimer);
        if (scrollObserver) { scrollObserver.disconnect(); scrollObserver = null; }
        if (headerObserver) { headerObserver.disconnect(); headerObserver = null; }
        closeSettingsDrawer(false);
    }

    module.initOnPjaxLoad = true;
    module.export({
        init: initMailDrawer,
        unload: unload
    });
});