<?php

/**
 * Modern Theme
 * Contemporary theme with glassmorphism, depth, and adaptive colors
 */

namespace humhub\modules\modernTheme;

use humhub\assets\CoreBundleAsset;
use humhub\components\View;
use humhub\modules\modernTheme\assets\ModernThemeAsset;
use humhub\modules\modernTheme\controllers\ConfigController;
use humhub\modules\modernTheme\widgets\DashboardComposer;
use humhub\modules\modernTheme\widgets\MobileBottomNav;
use humhub\widgets\TopMenu;
use Yii;

class Events
{
    public static function onViewBeginBody($event)
    {
        if (Yii::$app->request->isAjax) {
            return;
        }

        $module = static::getModuleIfThemeActive();
        if (!$module) {
            return;
        }

        // Theme switching can leave a stale/empty published theme.css.
        // Ensure CSS is healthy before rendering the page.
        Module::ensureThemeCssHealthy();

        /** @var View $view */
        $view = $event->sender;

        static::registerScreenSheets($view);

        if (Yii::$app->user->isGuest) {
            return;
        }

        // TopNavigationAsset is registered by the view widget; unset it after the fact
        // so the overflow-migration JS doesn't run. The layout provides a hidden
        // #topbar-second stub that keeps isOverflow() returning false as a belt-and-suspenders guard.
        // Note: unset only works if asset was already queued; the stub approach is the reliable path.

        // Register mail settings for JS (namespaced per HumHub config key).
        try {
            $view->registerJsConfig('modernTheme.mailLayout', [
                'mailEnterToSend' => ConfigController::isMailEnterToSendEnabled() ? '1' : '0',
                'mailFontScale' => (string)ConfigController::getMailFontScale(),
                'mailFormattingBar' => ConfigController::isMailFormattingBarEnabled() ? '1' : '0',
            ]);
        } catch (\Throwable $e) {
            Yii::error('Failed to register mail JS config: ' . $e->getMessage(), 'modern-theme');
        }

        // Times are presented in the site timezone, never the browser locale timezone.
        try {
            $view->registerJsConfig('modernTheme.copyPolish', [
                'timeZone' => Yii::$app->settings->get('serverTimeZone', Yii::$app->timeZone),
            ]);
        } catch (\Throwable $e) {
            Yii::error('Failed to register timezone JS config: ' . $e->getMessage(), 'modern-theme');
        }

        // Register theme JavaScript assets
        try {
            ModernThemeAsset::register($view);
        } catch (\Exception $e) {
            Yii::error('Failed to register ModernThemeAsset: ' . $e->getMessage(), 'modern-theme');
        }
    }

    /**
     * Render mobile bottom navigation before body end
     * Only renders for logged-in users on non-AJAX requests
     */
    public static function onViewEndBody($event)
    {
        // Don't render on AJAX requests
        if (Yii::$app->request->isAjax) {
            return;
        }

        $module = static::getModuleIfThemeActive();
        if (!$module) {
            return;
        }

        // Don't render for guest users
        if (Yii::$app->user->isGuest) {
            return;
        }

        // Debug: Log that we're rendering the widget
        Yii::debug('Rendering MobileBottomNav widget', 'modern-theme');

        // Render the mobile bottom navigation widget
        try {
            echo MobileBottomNav::widget();
        } catch (\Exception $e) {
            Yii::error('Failed to render MobileBottomNav: ' . $e->getMessage(), 'modern-theme');
        }
    }

    /**
     * Render the dashboard composer above the stream.
     *
     * DashboardContent echoes the stream directly, so beforeRun is the only
     * stable insertion point across HumHub 1.18 and 1.19.
     */
    public static function onDashboardContentBeforeRun($event): void
    {
        if (Yii::$app->request->isAjax || Yii::$app->user->isGuest) {
            return;
        }

        $module = static::getModuleIfThemeActive();
        if (!$module) {
            return;
        }

        // A profile post form is already rendered by HumHub itself.
        if (!empty($event->sender->showProfilePostForm)) {
            return;
        }

        try {
            echo DashboardComposer::widget();
        } catch (\Throwable $e) {
            Yii::error('Failed to render DashboardComposer: ' . $e->getMessage(), 'modern-theme');
        }
    }

    protected static function getModuleIfThemeActive(): ?Module
    {
        if (!Module::isThemeBasedActive()) {
            return null;
        }

        /** @var Module $module */
        $module = Yii::$app->getModule('modern-theme');
        if (!$module?->isEnabled) {
            return null;
        }

        return $module;
    }

    /**
     * Remove redundant default "Spaces" top menu item when using context switcher.
     * Also rename the "People" entry if a custom label has been configured.
     */
    public static function onTopMenuRun($event): void
    {
        $module = static::getModuleIfThemeActive();
        if (!$module || Yii::$app->user->isGuest) {
            return;
        }

        /** @var TopMenu $menu */
        $menu = $event->sender;

        // Remove the Spaces entry (replaced by context switcher)
        $spacesEntry = $menu->getEntryById('spaces');
        if ($spacesEntry) {
            $menu->removeEntry($spacesEntry);
        } else {
            // Fallback: match by URL
            $spacesEntry = $menu->getEntryByUrl(['/space/spaces']);
            if ($spacesEntry) {
                $menu->removeEntry($spacesEntry);
            }
        }

        // Dashboard is the first entry in the context switcher and the logo
        // already links there, so the duplicate top-menu item is noise.
        $dashboardEntry = $menu->getEntryById('dashboard');
        if (!$dashboardEntry) {
            $dashboardEntry = $menu->getEntryByUrl(['/dashboard/dashboard']);
        }
        if ($dashboardEntry) {
            $menu->removeEntry($dashboardEntry);
        }

        // Rename "People" entry if a custom label is configured
        $customLabel = ConfigController::getPeopleNavLabel();
        if ($customLabel !== 'People') {
            $peopleEntry = $menu->getEntryByUrl(['/user/people']);
            if ($peopleEntry) {
                $peopleEntry->label = $customLabel;
            }
        }
    }

    /**
     * Registers module-internal view overrides via Yii2 pathMap so the module
     * is fully self-contained — no files need to be placed outside the module.
     *
     * Called via Application::EVENT_BEFORE_ACTION so it fires before any
     * controller renders its view.
     */
    public static function onBeforeAction($event)
    {
        $module = static::getModuleIfThemeActive();
        if (!$module) {
            return;
        }

        $view = Yii::$app->view;
        if (!$view || !$view->theme) {
            return;
        }

        $modulePath = Yii::getAlias('@modern-theme');
        $overrides = [
            // HumHub user/people controller views
            Yii::getAlias('@humhub/modules/user') . DIRECTORY_SEPARATOR . 'views' . DIRECTORY_SEPARATOR . 'people'
                => $modulePath . DIRECTORY_SEPARATOR . 'views' . DIRECTORY_SEPARATOR . 'user' . DIRECTORY_SEPARATOR . 'people',
            // User profile views — phone/email as clickable links
            Yii::getAlias('@humhub/modules/user') . DIRECTORY_SEPARATOR . 'views' . DIRECTORY_SEPARATOR . 'profile'
                => $modulePath . DIRECTORY_SEPARATOR . 'views' . DIRECTORY_SEPARATOR . 'user' . DIRECTORY_SEPARATOR . 'profile',
            // Guest login layout — wraps content in a main landmark for the skip link
            Yii::getAlias('@humhub/modules/user') . DIRECTORY_SEPARATOR . 'views' . DIRECTORY_SEPARATOR . 'layouts'
                => $modulePath . DIRECTORY_SEPARATOR . 'views' . DIRECTORY_SEPARATOR . 'user' . DIRECTORY_SEPARATOR . 'layouts',
            // Admin module layouts — adds mt2026-admin-layout marker class for CSS targeting
            Yii::getAlias('@humhub/modules/admin') . DIRECTORY_SEPARATOR . 'views' . DIRECTORY_SEPARATOR . 'layouts'
                => $modulePath . DIRECTORY_SEPARATOR . 'views' . DIRECTORY_SEPARATOR . 'admin' . DIRECTORY_SEPARATOR . 'views' . DIRECTORY_SEPARATOR . 'layouts',
            // Mail views — structural conversation layout override for fixed composer shell
            Yii::getAlias('@humhub/modules/mail') . DIRECTORY_SEPARATOR . 'views' . DIRECTORY_SEPARATOR . 'mail'
                => $modulePath . DIRECTORY_SEPARATOR . 'views' . DIRECTORY_SEPARATOR . 'mail' . DIRECTORY_SEPARATOR . 'views' . DIRECTORY_SEPARATOR . 'mail',
            // Mail widget templates — machine-readable time elements
            Yii::getAlias('@humhub/modules/mail') . DIRECTORY_SEPARATOR . 'widgets' . DIRECTORY_SEPARATOR . 'views'
                => $modulePath . DIRECTORY_SEPARATOR . 'views' . DIRECTORY_SEPARATOR . 'mail' . DIRECTORY_SEPARATOR . 'widgets' . DIRECTORY_SEPARATOR . 'views',
            // Admin user list — Last login time element
            Yii::getAlias('@humhub/modules/admin') . DIRECTORY_SEPARATOR . 'views' . DIRECTORY_SEPARATOR . 'user'
                => $modulePath . DIRECTORY_SEPARATOR . 'views' . DIRECTORY_SEPARATOR . 'admin' . DIRECTORY_SEPARATOR . 'views' . DIRECTORY_SEPARATOR . 'user',
            // Space home — join explanation card and secondary CTA
            Yii::getAlias('@humhub/modules/space') . DIRECTORY_SEPARATOR . 'views' . DIRECTORY_SEPARATOR . 'space'
                => $modulePath . DIRECTORY_SEPARATOR . 'views' . DIRECTORY_SEPARATOR . 'space' . DIRECTORY_SEPARATOR . 'space',
            // Space header widgets — Join/Follow labels and hint
            Yii::getAlias('@humhub/modules/space') . DIRECTORY_SEPARATOR . 'widgets' . DIRECTORY_SEPARATOR . 'views'
                => $modulePath . DIRECTORY_SEPARATOR . 'views' . DIRECTORY_SEPARATOR . 'space' . DIRECTORY_SEPARATOR . 'widgets',
            // Notification list — teaching empty state
            Yii::getAlias('@humhub/modules/notification') . DIRECTORY_SEPARATOR . 'widgets' . DIRECTORY_SEPARATOR . 'views'
                => $modulePath . DIRECTORY_SEPARATOR . 'views' . DIRECTORY_SEPARATOR . 'notification' . DIRECTORY_SEPARATOR . 'widgets',
            // Notification settings — accessible card layout and non-floating reset action
            Yii::getAlias('@humhub/modules/notification') . DIRECTORY_SEPARATOR . 'views'
                => $modulePath . DIRECTORY_SEPARATOR . 'views' . DIRECTORY_SEPARATOR . 'notification' . DIRECTORY_SEPARATOR . 'views',
        ];

        $pathMap = $view->theme->pathMap ?? [];
        foreach ($overrides as $original => $override) {
            $existing = $pathMap[$original] ?? [];
            if (!is_array($existing)) {
                $existing = [$existing];
            }
            // Prepend so module override takes priority
            if (!in_array($override, $existing)) {
                array_unshift($existing, $override);
                $pathMap[$original] = $existing;
            }
        }
        $view->theme->pathMap = $pathMap;
    }

    /**
     * Loads per-screen theme sheets: Messages screens get mail.css before theme.css and
     * mail-redesign.css after it; Calendar screens get calendar.css before theme.css.
     */
    private static function registerScreenSheets($view): void
    {
        try {
            $theme = Yii::$app->view->theme ?? null;
            if ($theme === null || $theme->name !== Module::THEME_NAME) {
                return;
            }
            $pathInfo = trim((string)Yii::$app->request->pathInfo, '/');
            $isMail = preg_match('#^mail(/|$)#', $pathInfo) === 1;
            $isCalendar = !$isMail && preg_match('#(^|/)calendar(/|$)#', $pathInfo) === 1;

            if ($isMail) {
                self::registerSheetsAfterTheme($view, $theme, ['mail.css', 'mail-redesign.css']);
            } elseif ($isCalendar) {
                self::prependCssFile($view, $theme, 'calendar.css');
            }
        } catch (\Throwable $e) {
            Yii::error('Failed to register per-screen theme sheets: ' . $e->getMessage(), 'modern-theme');
        }
    }

    private static function screenSheetUrl($theme, string $file): ?string
    {
        $baseUrl = $theme->getBaseUrl();
        if ($baseUrl === '') {
            return null;
        }
        $path = $theme->getPublishedResourcesPath() . DIRECTORY_SEPARATOR . 'css' . DIRECTORY_SEPARATOR . $file;
        $mtime = Yii::$app->assetManager->fileLastModified($path);
        if ($mtime === null) {
            return null;
        }
        return $baseUrl . '/resources/css/' . $file . '?v=' . $mtime;
    }

    private static function prependCssFile($view, $theme, string $file): void
    {
        $url = self::screenSheetUrl($theme, $file);
        if ($url === null) {
            return;
        }
        $view->registerCssFile($url, ['depends' => CoreBundleAsset::class]);

        // Move this sheet's asset bundle directly before the theme.css bundle so it
        // loads after the core bundles but before the shared theme.
        $ourKey = null;
        $themeKey = null;
        foreach (array_keys($view->assetBundles) as $key) {
            if ($key === $url) {
                $ourKey = $key;
            } elseif ($themeKey === null && strpos((string)$key, 'resources/css/theme.css') !== false) {
                $themeKey = $key;
            }
        }
        if ($ourKey === null || $themeKey === null) {
            return;
        }
        $ordered = [];
        foreach ($view->assetBundles as $key => $bundle) {
            if ($key === $ourKey) {
                continue;
            }
            if ($key === $themeKey) {
                $ordered[$ourKey] = $view->assetBundles[$ourKey];
            }
            $ordered[$key] = $bundle;
        }
        $view->assetBundles = $ordered;
    }

    /**
     * Registers the given sheets so they load right after theme.css: after the theme's own
     * rules but before module stylesheets (e.g. humhub.mail.min.css).
     */
    private static function registerSheetsAfterTheme($view, $theme, array $files): void
    {
        $urls = [];
        foreach ($files as $file) {
            $url = self::screenSheetUrl($theme, $file);
            if ($url === null) {
                continue;
            }
            $view->registerCssFile($url, ['depends' => CoreBundleAsset::class]);
            $urls[] = $url;
        }
        if (!$urls) {
            return;
        }
        $themeKey = null;
        foreach (array_keys($view->assetBundles) as $key) {
            if (strpos((string)$key, 'resources/css/theme.css') !== false) {
                $themeKey = $key;
                break;
            }
        }
        if ($themeKey === null) {
            return;
        }
        $ordered = [];
        foreach ($view->assetBundles as $key => $bundle) {
            if (in_array($key, $urls, true)) {
                continue;
            }
            $ordered[$key] = $bundle;
            if ($key === $themeKey) {
                foreach ($urls as $url) {
                    if (isset($view->assetBundles[$url])) {
                        $ordered[$url] = $view->assetBundles[$url];
                    }
                }
            }
        }
        $view->assetBundles = $ordered;
    }
}
