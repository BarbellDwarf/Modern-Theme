<?php
/**
 * Modern Theme - CSS Compiler
 * Run: php compile-css.php
 * 
 * Compiles SCSS to CSS and writes to the published assets directory.
 * Use this after modifying SCSS files if the web-based rebuild is not available.
 */

// Attempt to locate Composer autoload in several common locations so this script
// can be run inside a full HumHub project or as a standalone theme repository.
// Try each candidate; if one exists but lacks scssphp, continue to the next.
$autoloadCandidates = [
    __DIR__ . '/../../vendor/autoload.php',   // HumHub module layout (protected/vendor)
    __DIR__ . '/../../../vendor/autoload.php', // webroot vendor layout
    __DIR__ . '/vendor/autoload.php',         // theme root composer
    __DIR__ . '/../vendor/autoload.php',      // alternate layouts
];
$hasScssPhp = false;
foreach ($autoloadCandidates as $p) {
    if (file_exists($p)) {
        require $p;
        if (class_exists('\\ScssPhp\\ScssPhp\\Compiler')) {
            $hasScssPhp = true;
            break;
        }
    }
}

$themeBasePath = __DIR__ . '/themes/ModernTheme';
$webroot = dirname(__DIR__, 3);
$protectedPath = $webroot . '/protected';

// HumHub 1.19 moved the core SCSS and the core HumHub theme out of the webroot:
//   webroot/static/scss          -> protected/humhub/resources/scss
//   webroot/themes/HumHub/scss   -> protected/humhub/themes/HumHub/scss
// Detect whichever layout exists so the same script compiles on 1.18 and 1.19.
$coreScssCandidates = [
    $protectedPath . '/humhub/resources/scss',
    $webroot . '/static/scss',
];
$coreScssPath = null;
foreach ($coreScssCandidates as $candidate) {
    if (is_file($candidate . '/variables.scss')) {
        $coreScssPath = $candidate;
        break;
    }
}
if ($coreScssPath === null) {
    echo "ERROR: Could not locate HumHub core SCSS (protected/humhub/resources/scss or static/scss).\n";
    exit(1);
}

$parentThemeCandidates = [
    $protectedPath . '/humhub/themes/HumHub',
    $webroot . '/themes/HumHub',
];
$parentThemeBasePath = null;
foreach ($parentThemeCandidates as $candidate) {
    if (is_file($candidate . '/scss/variables.scss')) {
        $parentThemeBasePath = $candidate;
        break;
    }
}
$parentThemeImportPath = $parentThemeBasePath ?? $webroot . '/themes/HumHub';

$canonicalOutputDirs = [
    $themeBasePath . '/dist',
    $themeBasePath . '/resources/css',
];

// Find published asset directories for this theme. Published theme assets have
// resources/css/theme.css (there is no dist/ under published hashes).
$publishedOutputDirs = [];
foreach (glob($webroot . '/assets/*/resources/css/theme.css') as $f) {
    $contents = @file_get_contents($f);
    if ($contents !== false && strpos($contents, 'mt2026-') !== false) {
        $publishedOutputDirs[] = dirname($f);
    }
}

$outputDirs = array_values(array_unique(array_merge($canonicalOutputDirs, $publishedOutputDirs)));
foreach ($outputDirs as $dir) {
    if (!is_dir($dir) && !mkdir($dir, 0755, true) && !is_dir($dir)) {
        echo "ERROR: Could not create output directory: {$dir}\n";
        exit(1);
    }
}
echo "Theme: {$themeBasePath}\n";
echo "Outputs: " . implode(', ', $outputDirs) . "\n\n";

if ($hasScssPhp) {
    $compiler = new \ScssPhp\ScssPhp\Compiler();
    $compiler->setOutputStyle(\ScssPhp\ScssPhp\OutputStyle::COMPRESSED);
    $compiler->setImportPaths($webroot . '/protected/vendor/twbs/bootstrap/scss');
    $compiler->addImportPath($coreScssPath);
    $compiler->addImportPath($parentThemeImportPath . '/scss');
    $compiler->addImportPath($themeBasePath . '/scss');
} else {
    echo "NOTICE: scssphp library not available via Composer autoload. This script will write aggregated SCSS to '{$canonicalOutputDirs[0]}/theme.scss' for manual compilation.\n\n";
}

$scssContent = '';

// Try to read custom colors from DB using environment-provided connection settings,
// falling back to the HumHub configuration so plain `php update.php` keeps palettes.
$dbDsn = getenv('HUMHUB_DB_DSN');
$dbHost = getenv('HUMHUB_DB_HOST');
$dbName = getenv('HUMHUB_DB_NAME');
$dbUser = getenv('HUMHUB_DB_USER');
$dbPassword = getenv('HUMHUB_DB_PASSWORD');

$dbConfigFound = false;
$dbTablePrefix = getenv('HUMHUB_DB_TABLE_PREFIX') ?: '';
if (!$dbDsn && !$dbHost) {
    $commonConfigs = [
        dirname(__DIR__, 2) . '/config/common.php',
        $webroot . '/protected/config/common.php',
    ];
    foreach ($commonConfigs as $configPath) {
        if (!is_file($configPath) || !is_readable($configPath)) {
            continue;
        }
        $configSource = file_get_contents($configPath);
        if ($configSource === false) {
            continue;
        }
        $dbBlock = $configSource;
        if (preg_match("/['\"]db['\"]\s*=>\s*\[(.*?)\]/s", $configSource, $m)) {
            $dbBlock = $m[1];
        }
        $getConfigValue = static function (string $key) use ($dbBlock): ?string {
            if (preg_match("/['\"]" . preg_quote($key, '/') . "['\"]\s*=>\s*['\"]([^'\"]+)['\"]/", $dbBlock, $mm)) {
                return $mm[1];
            }
            return null;
        };
        $dsn = $getConfigValue('dsn');
        $user = $getConfigValue('username');
        $password = $getConfigValue('password');
        if ($dsn && $user !== null && $password !== null) {
            $dbDsn = $dsn;
            $dbUser = $user;
            $dbPassword = $password;
            $dbConfigFound = true;
            $prefix = $getConfigValue('tablePrefix');
            if ($prefix !== null) {
                $dbTablePrefix = $prefix;
            }
            echo "Using database config from {$configPath}\n";
            break;
        }
        echo "ERROR: Found HumHub config at {$configPath} but could not read DB credentials.\n";
        exit(1);
    }
}

$dbEnvRequested = (bool)(getenv('HUMHUB_DB_DSN') || getenv('HUMHUB_DB_HOST') || getenv('HUMHUB_DB_NAME') || getenv('HUMHUB_DB_USER') !== false || getenv('HUMHUB_DB_PASSWORD') !== false);
if (!$dbDsn && $dbHost && $dbName) {
    // Validate that host/dbname don't contain DSN-injection characters (semicolons).
    if (strpos($dbHost, ';') !== false || strpos($dbName, ';') !== false) {
        echo "ERROR: Invalid HUMHUB_DB_HOST or HUMHUB_DB_NAME value (contains ';').\n";
        exit(1);
    }
    $dbDsn = 'mysql:host=' . $dbHost . ';dbname=' . $dbName;
}

$dbExpected = $dbConfigFound || $dbEnvRequested;
if ($dbExpected && (!$dbDsn || !is_string($dbUser) || $dbUser === '' || !is_string($dbPassword))) {
    echo "ERROR: Database connection was expected but credentials are incomplete.\n";
    exit(1);
}

if ($dbDsn && is_string($dbUser) && is_string($dbPassword)) {
    try {
        $pdo = new PDO($dbDsn, $dbUser, $dbPassword);
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $colorMap = [
            'themePrimaryColor' => ['var' => 'primary', 'title' => 'Primary'],
            'themeAccentColor' => ['var' => 'accent', 'title' => 'Accent'],
            'themeSecondaryColor' => ['var' => 'secondary', 'title' => 'Secondary'],
            'themeSuccessColor' => ['var' => 'success', 'title' => 'Success'],
            'themeDangerColor' => ['var' => 'danger', 'title' => 'Danger'],
            'themeWarningColor' => ['var' => 'warning', 'title' => 'Warning'],
            'themeInfoColor' => ['var' => 'info', 'title' => 'Info'],
            'themeLightColor' => ['var' => 'light', 'title' => 'Light'],
            'themeDarkColor' => ['var' => 'dark', 'title' => 'Dark'],
        ];
        $tablePrefix = $dbTablePrefix;
        $stmt = $pdo->query("SELECT name, value FROM {$tablePrefix}setting WHERE module_id='base' AND (name LIKE 'theme%Color' OR name LIKE 'useDefaultTheme%Color')");
        $settings = [];
        while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
            $settings[$row['name']] = $row['value'];
        }
        $applied = 0;
        foreach ($colorMap as $key => $info) {
            $color = $settings[$key] ?? '';
            $flagName = 'useDefaultTheme' . $info['title'] . 'Color';
            $useDefault = array_key_exists($flagName, $settings)
                && in_array(strtolower((string)$settings[$flagName]), ['1', 'true', 'yes'], true);
            if (!empty($color) && !$useDefault) {
                $scssContent .= "\${$info['var']}: {$color} !default;\n";
                $applied++;
            }
        }
        echo "Applied {$applied} custom colors from DB\n";
    } catch (Exception $e) {
        echo "ERROR: Could not read colors from DB: " . $e->getMessage() . "\n";
        exit(1);
    }
} elseif ($dbExpected) {
    echo "ERROR: Database color settings could not be loaded.\n";
    exit(1);
} else {
    echo "Warning: Database connection settings not provided - using defaults\n";
}

$colorPrelude = $scssContent;
$sheetPrelude = '';
$sheetPrelude .= '@import "functions";' . "\n";
$sheetPrelude .= '@import "' . $themeBasePath . '/scss/variables";' . "\n";
$sheetPrelude .= '@import "' . $parentThemeImportPath . '/scss/variables";' . "\n";
$sheetPrelude .= '@import "' . $coreScssPath . '/variables";' . "\n";
$sheetPrelude .= '@import "variables";' . "\n";
$sheetPrelude .= '@import "maps";' . "\n";
$sheetPrelude .= '@import "' . $coreScssPath . '/maps";' . "\n";

$scssContent .= $sheetPrelude;
$scssContent .= '@import "bootstrap";' . "\n";
$scssContent .= '@import "' . $coreScssPath . '/build";' . "\n";
$scssContent .= '@import "' . $themeBasePath . '/scss/build";' . "\n";

$extraSheets = [
    'mail.css' => '@import "' . $themeBasePath . '/scss/build-mail";',
    'mail-redesign.css' => '@import "' . $themeBasePath . '/scss/build-mail-redesign";',
    'calendar.css' => '@import "' . $themeBasePath . '/scss/build-calendar";',
];

if ($hasScssPhp) {
    try {
        $result = $compiler->compileString($scssContent);
        $css = $result->getCss();
        $written = [];
        foreach ($outputDirs as $dir) {
            $path = $dir . '/theme.css';
            if (file_put_contents($path, $css) === false) {
                echo "ERROR: Could not write to {$path}\n";
                exit(1);
            }
            $written[] = $path;
        }
        echo "SUCCESS: CSS compiled (" . number_format(strlen($css)) . " bytes → " . implode(', ', $written) . ")\n";

        foreach ($extraSheets as $sheetName => $sheetImport) {
            $sheetCompiler = new \ScssPhp\ScssPhp\Compiler();
            $sheetCompiler->setOutputStyle(\ScssPhp\ScssPhp\OutputStyle::COMPRESSED);
            $sheetCompiler->setImportPaths($webroot . '/protected/vendor/twbs/bootstrap/scss');
            $sheetCompiler->addImportPath($coreScssPath);
            $sheetCompiler->addImportPath($parentThemeImportPath . '/scss');
            $sheetCompiler->addImportPath($themeBasePath . '/scss');
            $sheetResult = $sheetCompiler->compileString($colorPrelude . $sheetPrelude . $sheetImport . "\n");
            $sheetCss = $sheetResult->getCss();
            foreach ($outputDirs as $dir) {
                if (file_put_contents($dir . '/' . $sheetName, $sheetCss) === false) {
                    echo "ERROR: Could not write to {$dir}/{$sheetName}\n";
                    exit(1);
                }
            }
            echo "SUCCESS: {$sheetName} compiled (" . number_format(strlen($sheetCss)) . " bytes → " . implode(', ', $outputDirs) . ")\n";
        }
    } catch (Exception $e) {
        echo "ERROR: " . $e->getMessage() . "\n";
        exit(1);
    }
} else {
    // Write aggregated SCSS for manual compilation using `sass`/`dart-sass` or `npx sass`.
    $written = [];
    foreach ($outputDirs as $dir) {
        $path = $dir . '/theme.scss';
        if (file_put_contents($path, $scssContent) === false) {
            echo "ERROR: Could not write to {$path}\n";
            exit(1);
        }
        $written[] = $path;
    }
    echo "WROTE: Aggregated SCSS to " . implode(', ', $written) . "\n\n";
    echo "To compile locally:\n";
    echo "  # Install dart-sass (preferred):\n";
    echo "  npx sass {$themeBasePath}/dist/theme.scss {$themeBasePath}/dist/theme.css --style=compressed\n\n";
    echo "Or use Composer to install scssphp and re-run this script:\n";
    echo "  composer require scssphp/scssphp --no-interaction\n";
    echo "  php compile-css.php\n\n";
    echo "After compilation, measure gzipped size:\n";
    echo "  php -r \"echo strlen(gzencode(file_get_contents('{$canonicalOutputDirs[0]}/theme.css'))).PHP_EOL;\"\n";
}
