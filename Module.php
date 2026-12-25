<?php

/**
 * Modern Theme
 * Contemporary theme with glassmorphism, depth, and adaptive colors
 */

namespace humhub\modules\modernTheme;

use humhub\helpers\ThemeHelper;
use Yii;
use yii\base\Exception;

/**
 * Modern Theme Module
 */
class Module extends \humhub\components\Module
{
    /**
     * @inheritdoc
     */
    public string $icon = 'paint-brush';
    
    /**
     * @inheritdoc
     */
    public bool $collapsibleLeftNavigation = false;

    public const THEME_NAME = 'ModernTheme';

    /**
     * @inheritdoc
     */
    public function init()
    {
        parent::init();
        $this->registerTranslations();
    }

    /**
     * Register i18n message source for module categories.
     * Strings are English-only but need a source configured so Yii::t() doesn't throw.
     */
    public function registerTranslations()
    {
        Yii::$app->i18n->translations['ModernTheme.*'] = [
            'class' => 'yii\i18n\PhpMessageSource',
            'sourceLanguage' => 'en-US',
            'basePath' => __DIR__ . '/messages',
        ];
    }

    public function getConfigUrl()
    {
        return \yii\helpers\Url::to(['/modern-theme/config']);
    }

    public function getName()
    {
        return 'Modern Theme';
    }

    public function getDescription()
    {
        return 'Contemporary theme with glassmorphism, subtle depth, and 2026 design trends';
    }

    /**
     * @inheritdoc
     */
    public function disable()
    {
        $this->disableTheme();
        return parent::disable();
    }

    /**
     * @inheritdoc
     */
    public function enable()
    {
        $enabled = parent::enable();
        if ($enabled === false) {
            return false;
        }

        $this->enableTheme();

        $this->rebuildThemeCss();

        return $enabled;
    }

    /**
     * @return void
     */
    private function disableTheme()
    {
        if (static::isThemeBasedActive()) {
            $defaultTheme = ThemeHelper::getThemeByName('HumHub');
            $defaultTheme?->activate();
        }
    }

    /**
     * @return void
     */
    private function enableTheme()
    {
        if (!static::isThemeBasedActive()) {
            $modernTheme = ThemeHelper::getThemeByName(self::THEME_NAME);
            $modernTheme?->activate();
        }
    }

    /**
     * Rebuilds theme CSS and validates generated output.
     * HumHub's ThemeHelper::buildCss() may return an error string instead of throwing.
     */
    public static function rebuildThemeCss(): bool
    {
        $theme = ThemeHelper::getThemeByName(self::THEME_NAME);
        if ($theme === null) {
            Yii::error('Could not find theme for CSS rebuild', 'modern-theme');
            return false;
        }

        try {
            // Ensure the current published asset directory exists for this theme hash.
            $theme->publishResources(true);

            $publishedResourcesPath = (string) $theme->publishedResourcesPath;
            if ($publishedResourcesPath === '' || $publishedResourcesPath === DIRECTORY_SEPARATOR . 'resources') {
                Yii::error('Theme resources are not published: ' . $publishedResourcesPath, 'modern-theme');
                return false;
            }

            $cssDir = $publishedResourcesPath . DIRECTORY_SEPARATOR . 'css';
            if (!static::ensurePublishedDirectory($cssDir)) {
                Yii::error('Could not create CSS directory: ' . $cssDir, 'modern-theme');
                return false;
            }

            // ThemeHelper requires both files to be writable. On some systems old files
            // may be left read-only after manual operations or user mismatch.
            // HumHub 1.19+ uses a mount-relative path, so native filesystem calls only
            // apply to the absolute paths used by 1.18.
            $cssFile = $cssDir . DIRECTORY_SEPARATOR . 'theme.css';
            $mapFile = $cssDir . DIRECTORY_SEPARATOR . 'theme.map';
            foreach ([$cssFile, $mapFile] as $file) {
                if (!static::isAbsolutePath($file)) {
                    continue;
                }
                if (is_file($file) && !is_writable($file)) {
                    @chmod($file, 0664);
                }
                if (is_file($file) && !is_writable($file)) {
                    @unlink($file);
                }
            }

            $result = ThemeHelper::buildCss($theme);
            if ($result !== true) {
                Yii::warning('ThemeHelper::buildCss failed with custom SCSS: ' . (string)$result, 'modern-theme');

                // Fallback: compile without admin custom SCSS so theme remains usable.
                $result = ThemeHelper::buildCss($theme, false);
                if ($result !== true) {
                    Yii::error('ThemeHelper::buildCss fallback failed: ' . (string)$result, 'modern-theme');
                    return false;
                }
            }

            $cssSize = static::publishedFileSize($cssFile);
            if ($cssSize === null || $cssSize < 10240) {
                Yii::error('Theme CSS output invalid at ' . $cssFile, 'modern-theme');
                return false;
            }

            // Rebuild the per-screen sheets (mail, mail-redesign, calendar) with the same
            // compiler so they stay in step with theme.css.
            if (is_file(__DIR__ . '/compile-css.php')) {
                $sheetOut = [];
                $sheetRc = 0;
                @exec(PHP_BINARY . ' ' . escapeshellarg(__DIR__ . '/compile-css.php') . ' 2>&1', $sheetOut, $sheetRc);
                if ($sheetRc !== 0) {
                    Yii::warning('compile-css.php failed (rc=' . $sheetRc . '): ' . implode(' | ', array_slice($sheetOut, -3)), 'modern-theme');
                }
            }
        } catch (Exception $e) {
            Yii::error('Could not build CSS: ' . $e->getMessage(), 'modern-theme');
            return false;
        }

        return true;
    }

    /**
     * Self-healing CSS check for theme switches.
     * If the active published theme.css is missing or unexpectedly tiny, rebuild it.
     */
    public static function ensureThemeCssHealthy(): void
    {
        static $checked = false;
        if ($checked) {
            return;
        }
        $checked = true;

        if (!static::isThemeBasedActive()) {
            return;
        }

        $theme = Yii::$app->view->theme ?? null;
        if ($theme === null || $theme->name !== self::THEME_NAME) {
            return;
        }

        try {
            $theme->publishResources(false);

            $publishedResourcesPath = (string) $theme->publishedResourcesPath;
            if ($publishedResourcesPath === '' || $publishedResourcesPath === DIRECTORY_SEPARATOR . 'resources') {
                return;
            }

            $cssDir = $publishedResourcesPath . DIRECTORY_SEPARATOR . 'css';
            $sheetMinSizes = [
                'theme.css' => 10240, // 10KB; valid compiled theme is usually 500KB+
                'mail.css' => 1024,
                'mail-redesign.css' => 1024,
                'calendar.css' => 1024,
            ];
            foreach ($sheetMinSizes as $sheetFile => $minSize) {
                $size = static::publishedFileSize($cssDir . DIRECTORY_SEPARATOR . $sheetFile);
                if ($size === null || $size < $minSize) {
                    Yii::warning('Detected invalid ' . $sheetFile . ' in published theme CSS, rebuilding', 'modern-theme');
                    static::rebuildThemeCss();
                    break;
                }
            }
        } catch (\Throwable $e) {
            Yii::error('ensureThemeCssHealthy failed: ' . $e->getMessage(), 'modern-theme');
        }
    }

    /**
     * HumHub 1.18 exposes published theme files as absolute paths, while 1.19+
     * returns paths relative to the assets filesystem mount.
     */
    private static function isAbsolutePath(string $path): bool
    {
        return $path !== ''
            && ($path[0] === '/' || $path[0] === '\\'
                || preg_match('/^[A-Za-z]:[\\\\\\/]/', $path) === 1);
    }

    /**
     * Size of a published theme file, or null when it does not exist.
     * Works with native paths (HumHub 1.18) and assets-mount relative paths (1.19+).
     */
    private static function publishedFileSize(string $file): ?int
    {
        if (static::isAbsolutePath($file)) {
            return is_file($file) ? (int) filesize($file) : null;
        }

        if (!Yii::$app->has('fs')) {
            return null;
        }

        try {
            $fs = Yii::$app->get('fs')->getAssetsMount();
            if (method_exists($fs, 'fileExists') && $fs->fileExists($file)) {
                return (int) $fs->fileSize($file);
            }
        } catch (\Throwable $e) {
            Yii::error('Could not read published theme CSS: ' . $e->getMessage(), 'modern-theme');
        }

        return null;
    }

    /**
     * Creates a published directory using the filesystem that owns it.
     */
    private static function ensurePublishedDirectory(string $dir): bool
    {
        if (static::isAbsolutePath($dir)) {
            return is_dir($dir) || mkdir($dir, 0775, true) || is_dir($dir);
        }

        if (!Yii::$app->has('fs')) {
            return false;
        }

        try {
            $fs = Yii::$app->get('fs')->getAssetsMount();
            if (method_exists($fs, 'directoryExists') && !$fs->directoryExists($dir)) {
                $fs->createDirectory($dir);
            }
            return !method_exists($fs, 'directoryExists') || $fs->directoryExists($dir);
        } catch (\Throwable $e) {
            Yii::error('Could not create published CSS directory: ' . $e->getMessage(), 'modern-theme');
            return false;
        }
    }

    /**
     * Checks if the Modern Theme, or a child theme of it, is currently active
     */
    public static function isThemeBasedActive(): bool
    {
        foreach (ThemeHelper::getThemeTree(Yii::$app->view->theme) as $theme) {
            if ($theme->name === self::THEME_NAME) {
                return true;
            }
        }
        return false;
    }
}
