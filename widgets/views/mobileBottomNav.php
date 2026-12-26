<?php

use yii\helpers\Url;
use yii\helpers\Html;

/**
 * Mobile Bottom Navigation View
 * 
 * @var $spaces \humhub\modules\space\models\Space[]
 * @var $user \humhub\modules\user\models\User
 * @var $notificationCount int
 * @var $activeItem string
 * @var $peopleNavLabel string
 * @var $mobileNavLabels array
 * @var $dynamicMoreItems array
 */

// Register inline script to detect mobile and add CSS fallback class
$this->registerJs("
(function() {
    var syncMobileLayout = function() {
        var isMobile = window.innerWidth < 992;
        document.body.classList.toggle('mobile', isMobile);
        if (isMobile) {
            document.body.setAttribute('data-mobile', 'true');
        } else {
            document.body.removeAttribute('data-mobile');
            document.querySelectorAll('.layout-sidebar-container').forEach(function(el) {
                el.removeAttribute('style');
                el.classList.remove('show', 'offcanvas', 'offcanvas-start', 'offcanvas-end');
            });
            document.body.classList.remove('mail-list-open', 'mt2026-context-open');
            document.body.style.removeProperty('overflow');
        }
    };
    syncMobileLayout();
    window.addEventListener('resize', syncMobileLayout);
    if (window.matchMedia) {
        var mq = window.matchMedia('(min-width: 992px)');
        if (mq.addEventListener) mq.addEventListener('change', syncMobileLayout);
        else if (mq.addListener) mq.addListener(syncMobileLayout);
    }
})();
", \yii\web\View::POS_READY);
?>

<!-- Mobile Bottom Navigation -->
<nav id="mt2026-mobile-nav" class="mobile-bottom-nav" role="navigation" aria-label="Mobile Navigation">
    
    <!-- Home/Dashboard -->
    <a href="<?= Url::to(['/dashboard/dashboard']) ?>" 
       class="nav-item<?= $activeItem === 'home' ? ' active' : '' ?>"
       data-nav-key="home"
       aria-label="Home"
       aria-current="<?= $activeItem === 'home' ? 'page' : 'false' ?>">
        <span class="nav-icon">
            <i class="fa fa-home"></i>
        </span>
        <span class="nav-label"><?= Html::encode($mobileNavLabels['home'] ?? 'Home') ?></span>
    </a>

    <!-- Spaces - opens bottom sheet -->
    <button type="button"
            class="nav-item<?= $activeItem === 'spaces' ? ' active' : '' ?>"
            data-nav-key="spaces"
            id="mobile-spaces-btn"
            aria-label="Spaces"
            aria-haspopup="dialog">
        <span class="nav-icon">
            <i class="fa fa-th-large"></i>
        </span>
        <span class="nav-label"><?= Html::encode($mobileNavLabels['spaces'] ?? 'Spaces') ?></span>
    </button>

    <!-- People/Directory -->
    <a href="<?= Url::to(['/user/people']) ?>" 
       class="nav-item<?= $activeItem === 'people' ? ' active' : '' ?>"
       data-nav-key="people"
       aria-label="<?= Html::encode($peopleNavLabel) ?>"
       aria-current="<?= $activeItem === 'people' ? 'page' : 'false' ?>">
        <span class="nav-icon">
            <i class="fa fa-users"></i>
        </span>
        <span class="nav-label"><?= Html::encode($mobileNavLabels['people'] ?? $peopleNavLabel) ?></span>
    </a>

    <!-- Notifications -->
    <a href="<?= Url::to(['/notification/overview']) ?>" 
       class="nav-item<?= $activeItem === 'notifications' ? ' active' : '' ?>"
       data-nav-key="notifications"
       aria-current="<?= $activeItem === 'notifications' ? 'page' : 'false' ?>">
        <span class="nav-icon">
            <i class="fa fa-bell"></i>
            <?php if ($notificationCount > 0): ?>
                <span class="nav-badge" aria-hidden="true">
                    <?= $notificationCount > 99 ? '99+' : $notificationCount ?>
                </span>
            <?php endif; ?>
        </span>
        <span class="nav-label"><?= Html::encode($mobileNavLabels['notifications'] ?? 'Notifications') ?><?php if ($notificationCount > 0): ?><span class="sr-only"> (<?= (int)$notificationCount ?> unread)</span><?php endif; ?></span>
    </a>

    <!-- More Menu -->
    <button type="button"
            class="nav-item<?= $activeItem === 'more' ? ' active' : '' ?>"
            data-nav-key="more"
            id="mobile-more-btn"
            aria-label="More"
            aria-haspopup="dialog">
        <span class="nav-icon">
            <i class="fa fa-ellipsis-h"></i>
        </span>
        <span class="nav-label"><?= Html::encode($mobileNavLabels['more'] ?? 'More') ?></span>
    </button>
    
</nav>

<!-- Spaces Bottom Sheet -->
<div id="mobile-spaces-sheet" class="mobile-sheet" role="dialog" aria-modal="true" aria-label="<?= Yii::t('ModernTheme.base', 'Your Spaces') ?>" aria-hidden="true">
    <div class="mobile-sheet-backdrop"></div>
    <div class="mobile-sheet-content">
        <div class="mobile-sheet-handle"></div>
        <div class="mobile-sheet-header">
            <h3 class="mobile-sheet-title"><?= Yii::t('ModernTheme.base', 'Your Spaces') ?></h3>
            <button type="button" class="mobile-sheet-close" aria-label="Close">&times;</button>
        </div>
        <div class="mobile-sheet-body">
            <?php if (!empty($spaces)): ?>
                <ul class="mobile-spaces-list">
                    <?php foreach ($spaces as $space): ?>
                    <?php
                        // HumHub 1.19 ProfileImage has no hasImage(); getUrl() falls
                        // back to the bundled default_space asset when none uploaded.
                        $pi = $space->getProfileImage();
                        $imageUrl = $pi ? $pi->getUrl() : '';
                        $isDefaultImage = $imageUrl === ''
                            || strpos($imageUrl, 'default_space') !== false
                            || strpos($imageUrl, 'default_banner') !== false;
                        $spaceInitials = '';
                        foreach (preg_split('/\s+/u', trim((string)$space->name)) ?: [] as $word) {
                            if ($word === '' || !preg_match('/^[\p{L}\p{N}]/u', $word)) {
                                continue;
                            }
                            $spaceInitials .= mb_strtoupper(mb_substr($word, 0, 1));
                            if (mb_strlen($spaceInitials) >= 2) {
                                break;
                            }
                        }
                        if ($spaceInitials === '') {
                            $spaceInitials = mb_strtoupper(mb_substr((string)$space->name, 0, 2));
                        } elseif (mb_strlen($spaceInitials) === 1) {
                            $spaceInitials = mb_strtoupper(mb_substr((string)$space->name, 0, 2));
                        }
                    ?>
                    <li>
                        <a href="<?= $space->getUrl() ?>" class="mobile-space-item">
                            <span class="mobile-space-icon">
                                <?php if ($isDefaultImage): ?>
                                    <span class="mobile-space-initials" aria-hidden="true"><?= Html::encode($spaceInitials) ?></span>
                                <?php else: ?>
                                    <?= Html::img($imageUrl, ['class' => 'mobile-space-img', 'alt' => Html::encode($space->name)]) ?>
                                <?php endif; ?>
                            </span>
                            <span class="mobile-space-name"><?= Html::encode($space->name) ?></span>
                        </a>
                    </li>
                    <?php endforeach; ?>
                </ul>
            <?php else: ?>
                <p class="mobile-spaces-empty"><?= Yii::t('ModernTheme.base', "You haven't joined any spaces yet.") ?></p>
            <?php endif; ?>
        </div>
        <div class="mobile-sheet-footer">
            <a href="<?= Url::to(['/space/spaces']) ?>" class="btn btn-primary btn-block">
                <i class="fa fa-th-large"></i> <?= Yii::t('ModernTheme.base', 'View All Spaces') ?>
            </a>
        </div>
    </div>
</div>

<!-- More Menu Bottom Sheet -->
<div id="mobile-more-sheet" class="mobile-sheet" role="dialog" aria-modal="true" aria-label="More options" aria-hidden="true">
    <div class="mobile-sheet-backdrop"></div>
    <div class="mobile-sheet-content">
        <div class="mobile-sheet-handle"></div>
        <div class="mobile-sheet-header">
            <h3 class="mobile-sheet-title">More</h3>
            <button type="button" class="mobile-sheet-close" aria-label="Close">&times;</button>
        </div>
        <div class="mobile-sheet-body">
            <ul class="mobile-more-list">
                <li>
                    <a href="<?= Url::to(['/user/profile', 'uguid' => $user->guid]) ?>" class="mobile-more-item">
                        <span class="mobile-more-icon">
                            <?php if ($user->getProfileImage()): ?>
                                <?= Html::img($user->getProfileImage()->getUrl(), [
                                    'class' => 'nav-avatar',
                                    'alt' => $user->displayName,
                                    'width' => 24,
                                    'height' => 24,
                                ]) ?>
                            <?php else: ?>
                                <i class="fa fa-user"></i>
                            <?php endif; ?>
                        </span>
                        <span class="mobile-more-label"><?= Yii::t('ModernTheme.base', 'Profile') ?></span>
                        <i class="fa fa-chevron-right mobile-more-arrow"></i>
                    </a>
                </li>
                <?php foreach ($dynamicMoreItems as $dynamicItem): ?>
                <li>
                    <a href="<?= Html::encode($dynamicItem['url']) ?>" class="mobile-more-item">
                        <span class="mobile-more-icon"><i class="fa <?= Html::encode($dynamicItem['icon']) ?>"></i></span>
                        <span class="mobile-more-label"><?= Html::encode($dynamicItem['label']) ?></span>
                        <i class="fa fa-chevron-right mobile-more-arrow"></i>
                    </a>
                </li>
                <?php endforeach; ?>
                <?php if (!\Yii::$app->user->isGuest && \Yii::$app->user->identity->isSystemAdmin()): ?>
                <li>
                    <a href="<?= Url::to(['/admin/index']) ?>" class="mobile-more-item">
                        <span class="mobile-more-icon"><i class="fa fa-cog"></i></span>
                        <span class="mobile-more-label"><?= Yii::t('ModernTheme.base', 'Administration') ?></span>
                        <i class="fa fa-chevron-right mobile-more-arrow"></i>
                    </a>
                </li>
                <?php endif; ?>
                <?php if (\humhub\helpers\DeviceDetectorHelper::isAppRequest()): ?>
                <li>
                    <button type="button" class="mobile-more-item mobile-switch-network-btn">
                        <span class="mobile-more-icon"><i class="fa fa-exchange"></i></span>
                        <span class="mobile-more-label"><?= Yii::t('base', 'Switch Network') ?></span>
                        <i class="fa fa-chevron-right mobile-more-arrow"></i>
                    </button>
                </li>
                <?php endif; ?>
                <?php if (\Yii::$app->moduleManager->hasModule('dark-mode')): ?>
                <?php
                    $darkModeSetting = new \humhub\modules\darkMode\models\UserSetting();
                    $currentDarkMode = $darkModeSetting->darkMode;
                ?>
                <li class="mobile-more-item mobile-more-darkmode-row" style="cursor:default;">
                    <span class="mobile-more-icon"><i class="fa fa-adjust"></i></span>
                    <span class="mobile-more-label"><?= Yii::t('ModernTheme.base', 'Appearance') ?></span>
                    <span class="mobile-darkmode-toggle" role="group" aria-label="Color scheme">
                        <button type="button"
                                class="mobile-darkmode-btn<?= $currentDarkMode === 'light' ? ' active' : '' ?>"
                                data-dark-mode="light"
                                title="<?= Yii::t('ModernTheme.base', 'Light') ?>"
                                aria-pressed="<?= $currentDarkMode === 'light' ? 'true' : 'false' ?>">
                            <i class="fa fa-sun-o"></i>
                        </button>
                        <button type="button"
                                class="mobile-darkmode-btn<?= $currentDarkMode === 'default' ? ' active' : '' ?>"
                                data-dark-mode="default"
                                title="<?= Yii::t('ModernTheme.base', 'System') ?>"
                                aria-pressed="<?= $currentDarkMode === 'default' ? 'true' : 'false' ?>">
                            <i class="fa fa-adjust"></i>
                        </button>
                        <button type="button"
                                class="mobile-darkmode-btn<?= $currentDarkMode === 'dark' ? ' active' : '' ?>"
                                data-dark-mode="dark"
                                title="<?= Yii::t('ModernTheme.base', 'Dark') ?>"
                                aria-pressed="<?= $currentDarkMode === 'dark' ? 'true' : 'false' ?>">
                            <i class="fa fa-moon-o"></i>
                        </button>
                    </span>
                </li>
                <?php endif; ?>
            </ul>
        </div>
    </div>
</div>

<?php
$baseUrl = rtrim(Yii::$app->request->baseUrl, '/');
$darkModeModalUrl = Url::to(['/dark-mode/user/modal']);
$darkModeSettingsUrl = Url::to(['/dark-mode/user']);
$this->registerJs("
(function() {
    function initSheet(btnId, sheetId, itemSelector) {
        var btn = document.getElementById(btnId);
        var sheet = document.getElementById(sheetId);
        if (!btn || !sheet) return;

        var backdrop = sheet.querySelector('.mobile-sheet-backdrop');
        var closeBtn = sheet.querySelector('.mobile-sheet-close');
        var lastTrigger = null;
        var inerted = [];
        var focusSelector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex=\"-1\"])';

        function setBackgroundInert(active) {
            if (active) {
                inerted = [];
                var node = sheet;
                while (node && node.parentElement && node.parentElement !== document.documentElement) {
                    var parent = node.parentElement;
                    Array.prototype.forEach.call(parent.children, function(sibling) {
                        if (sibling === node) return;
                        var tag = sibling.tagName;
                        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK') return;
                        if (sibling.hasAttribute('inert')) return;
                        sibling.setAttribute('inert', '');
                        inerted.push(sibling);
                    });
                    node = parent;
                }
            } else {
                inerted.forEach(function(el) { el.removeAttribute('inert'); });
                inerted = [];
            }
        }

        function visibleFocusables() {
            return Array.prototype.slice.call(sheet.querySelectorAll(focusSelector)).filter(function(el) {
                return el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
            });
        }
        function focusFirst() {
            var items = visibleFocusables();
            if (items.length) {
                try { items[0].focus({ preventScroll: true }); } catch (e) { items[0].focus(); }
            }
        }
        function openSheet() {
            lastTrigger = document.activeElement;
            sheet.classList.add('open');
            sheet.setAttribute('aria-hidden', 'false');
            document.body.style.overflow = 'hidden';
            setBackgroundInert(true);
            focusFirst();
        }
        function closeSheet(restoreFocus) {
            if (!sheet.classList.contains('open')) return;
            sheet.classList.remove('open');
            sheet.setAttribute('aria-hidden', 'true');
            document.body.style.overflow = '';
            setBackgroundInert(false);
            if (restoreFocus !== false && lastTrigger && document.documentElement.contains(lastTrigger)) {
                try { lastTrigger.focus({ preventScroll: true }); } catch (e) { lastTrigger.focus(); }
            }
        }

        btn.addEventListener('click', function(e) {
            e.preventDefault();
            sheet.classList.contains('open') ? closeSheet() : openSheet();
        });
        if (backdrop) backdrop.addEventListener('click', function() { closeSheet(); });
        if (closeBtn) closeBtn.addEventListener('click', function() { closeSheet(); });
        document.addEventListener('keydown', function(e) {
            if (!sheet.classList.contains('open')) return;
            if (e.key === 'Escape') {
                e.preventDefault();
                closeSheet();
                return;
            }
            if (e.key === 'Tab') {
                var items = visibleFocusables();
                if (!items.length) return;
                var first = items[0];
                var last = items[items.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        });
        if (itemSelector) {
            sheet.querySelectorAll(itemSelector).forEach(function(link) {
                link.addEventListener('click', function() { closeSheet(false); });
            });
        }
        var footerLinks = sheet.querySelectorAll('.mobile-sheet-footer a');
        footerLinks.forEach(function(link) {
            link.addEventListener('click', function() { closeSheet(false); });
        });
    }

    initSheet('mobile-spaces-btn', 'mobile-spaces-sheet', '.mobile-space-item');
    initSheet('mobile-more-btn',   'mobile-more-sheet',   '.mobile-more-item');

    // Switch Network button — sends Flutter showOpener message (mobile app only)
    var switchNetworkBtn = document.querySelector('.mobile-switch-network-btn');
    if (switchNetworkBtn) {
        switchNetworkBtn.addEventListener('click', function() {
            if (window.flutterChannel) {
                window.flutterChannel.postMessage(JSON.stringify({ type: 'showOpener' }));
            }
        });
    }

    // Dark mode inline toggle in More sheet
    document.querySelectorAll('.mobile-darkmode-btn').forEach(function(btn) {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            var mode = btn.getAttribute('data-dark-mode');
            // Optimistically update UI
            document.querySelectorAll('.mobile-darkmode-btn').forEach(function(b) {
                b.classList.remove('active');
                b.setAttribute('aria-pressed', 'false');
            });
            btn.classList.add('active');
            btn.setAttribute('aria-pressed', 'true');
            // Apply theme immediately via data-bs-theme attribute
            if (mode === 'dark') {
                document.documentElement.setAttribute('data-bs-theme', 'dark');
            } else if (mode === 'light') {
                document.documentElement.setAttribute('data-bs-theme', 'light');
            } else {
                document.documentElement.removeAttribute('data-bs-theme');
            }
            // POST to save preference (async, fire-and-forget, no reload)
            var csrfParam = document.querySelector('meta[name=\"csrf-param\"]');
            var csrfToken = document.querySelector('meta[name=\"csrf-token\"]');
            var formData = new FormData();
            formData.append('UserSetting[darkMode]', mode);
            if (csrfParam && csrfToken) {
                formData.append(csrfParam.getAttribute('content'), csrfToken.getAttribute('content'));
            }
            fetch(" . json_encode($darkModeModalUrl) . ", {
                method: 'POST',
                body: formData,
                headers: { 'X-Requested-With': 'XMLHttpRequest' }
            }).catch(function() {
                window.location.href = " . json_encode($darkModeSettingsUrl) . ";
            });
        });
    });

    // After pjax navigation to the spaces page, blur any auto-focused input to prevent keyboard pop-up
    $(document).on('pjax:end', function() {
        if (window.location.pathname.indexOf('space/spaces') !== -1) {
            setTimeout(function() {
                if (document.activeElement &&
                    (document.activeElement.tagName === 'INPUT' ||
                     document.activeElement.tagName === 'TEXTAREA')) {
                    document.activeElement.blur();
                }
            }, 300);
        }
    });

    // Update active nav item after AJAX/pjax navigation
    function updateMobileNavActive() {
        var path = window.location.pathname;
        // Strip the application base URL so comparisons work in subdirectory installs.
        var base = " . json_encode($baseUrl) . ";
        if (base !== '' && base !== '/' && path.indexOf(base) === 0) {
            path = path.slice(base.length) || '/';
        }
        var segments = path.split('/').filter(Boolean);
        var first = segments[0] || '';
        var second = segments[1] || '';
        var activeKey = '';

        if (path === '/' || path === '' || first === 'dashboard') {
            activeKey = 'home';
        } else if (first === 'people' || (first === 'user' && second === 'people')) {
            activeKey = 'people';
        } else if (first === 'notification') {
            activeKey = 'notifications';
        } else if (first === 'calendar' || first === 'mail' || first === 'content') {
            activeKey = 'more';
        } else if (first === 's' || first === 'space' || first === 'spaces') {
            activeKey = 'spaces';
        } else if (first === 'u' || (first === 'user' && (second === 'account' || second === 'profile')) || first === 'admin') {
            activeKey = 'more';
        }

        var nav = document.getElementById('mt2026-mobile-nav');
        if (!nav) return;
        nav.querySelectorAll('.nav-item').forEach(function(item) {
            item.classList.remove('active');
            item.removeAttribute('aria-current');
        });
        if (activeKey) {
            var target = nav.querySelector('.nav-item[data-nav-key=\'' + activeKey + '\']');
            if (target) {
                target.classList.add('active');
                target.setAttribute('aria-current', 'page');
            }
        }
    }

    // Run on pjax navigation end
    $(document).on('pjax:end', updateMobileNavActive);
    // Also run on humhub client navigation
    $(document).on('humhub:navigate', updateMobileNavActive);
    // Run once on page load to ensure correct state
    updateMobileNavActive();
})();
", \yii\web\View::POS_READY); ?>
