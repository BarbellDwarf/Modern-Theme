#!/usr/bin/env php
<?php
/**
 * Modern Theme - One-Command Update
 * Run: php update.php
 *
 * Rebuilds CSS, compiles to all output locations, flushes cache,
 * and republishes theme assets. Use after any code change (git pull, etc.).
 */

echo "Modern Theme - Update\n";
echo "===========================\n\n";

// Step 1: Compile CSS
echo "1/2 Compiling CSS...\n";
$script = __DIR__ . '/compile-css.php';
$outputLines = [];
$exitCode = 0;
exec(PHP_BINARY . ' ' . escapeshellarg($script) . ' 2>&1', $outputLines, $exitCode);
$output = implode("\n", $outputLines);
echo "   " . trim(str_replace("\n", "\n   ", $output)) . "\n";
if ($exitCode !== 0) {
    echo "ERROR: CSS compilation failed (exit {$exitCode}); cache/assets were not cleared.\n";
    exit($exitCode);
}

// Step 2: Clear runtime cache and published assets
echo "2/2 Clearing caches and assets...\n";
$webroot = dirname(__DIR__, 3);
foreach ([$webroot . '/protected/runtime/cache', $webroot . '/runtime/cache'] as $cacheDir) {
    if (!is_dir($cacheDir)) continue;
    $it = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($cacheDir, RecursiveDirectoryIterator::SKIP_DOTS),
        RecursiveIteratorIterator::CHILD_FIRST
    );
    foreach ($it as $f) {
        $f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname());
    }
    echo "   Runtime cache cleared: {$cacheDir}\n";
}
$foundHashes = [];
foreach (glob($webroot . '/assets/*/resources/css/theme.css') as $f) {
    $contents = @file_get_contents($f);
    if ($contents !== false && strpos($contents, 'mt2026-') !== false) {
        $foundHashes[dirname($f, 3)] = 'Theme assets cleared: ';
    }
}
foreach (glob($webroot . '/assets/*/js/reactionPicker.js') as $jsFile) {
    $foundHashes[dirname(dirname($jsFile))] = 'Module JS assets cleared: ';
}
foreach ($foundHashes as $hashDir => $label) {
    if (!is_dir($hashDir)) { continue; }
    $it = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($hashDir, RecursiveDirectoryIterator::SKIP_DOTS),
        RecursiveIteratorIterator::CHILD_FIRST
    );
    foreach ($it as $f) {
        $f->isDir() ? rmdir($f->getPathname()) : unlink($f->getPathname());
    }
    rmdir($hashDir);
    echo "   " . $label . basename($hashDir) . "\n";
}

echo "\nUpdate complete. Reload the page in your browser.\n";
