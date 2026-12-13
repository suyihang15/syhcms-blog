<?php
declare(strict_types=1);

// PHP 内置服务器路由：静态文件直接返回，其余交给前端控制器。
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';

$liveReload = getenv('SYH_DEV_RELOAD') === '1';

if ($liveReload && $path === '/__dev/reload-version') {
    header('Content-Type: text/plain; charset=utf-8');
    header('Cache-Control: no-store');
    $files = [__DIR__ . '/router.php', __DIR__ . '/install.php', dirname(__DIR__) . '/config.php'];

    foreach ([dirname(__DIR__) . '/src', dirname(__DIR__) . '/templates', __DIR__ . '/assets/whale'] as $directory) {
        if (!is_dir($directory)) {
            continue;
        }
        $iterator = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($directory, FilesystemIterator::SKIP_DOTS)
        );
        foreach ($iterator as $file) {
            $extension = strtolower($file->getExtension());
            if ($file->isFile() && ($extension === 'php' || in_array($extension, ['css', 'js'], true))) {
                $files[] = $file->getPathname();
            }
        }
    }

    foreach (glob(__DIR__ . '/assets/*.{css,js}', GLOB_BRACE) ?: [] as $file) {
        $files[] = $file;
    }

    $state = [];
    foreach ($files as $file) {
        $state[] = $file . ':' . (string) hash_file('sha256', $file);
    }
    echo hash('sha256', implode('|', $state));
    return true;
}

$file = realpath(__DIR__ . rawurldecode($path));
if ($path !== '/' && $file !== false && str_starts_with($file, __DIR__ . DIRECTORY_SEPARATOR) && is_file($file)) {
    return false;
}

if ($liveReload && str_contains((string) ($_SERVER['HTTP_ACCEPT'] ?? ''), 'text/html')) {
    ob_start();
    require __DIR__ . '/index.php';
    $html = (string) ob_get_clean();
    $script = <<<'HTML'
<script>
(function () {
    var version = '';
    window.setInterval(function () {
        fetch('/__dev/reload-version', { cache: 'no-store' })
            .then(function (response) { return response.text(); })
            .then(function (next) {
                if (version && next !== version) window.location.reload();
                version = next;
            })
            .catch(function () {});
    }, 1000);
})();
</script>
HTML;
    $position = strripos($html, '</body>');
    if ($position !== false) {
        $html = substr_replace($html, $script . "\n", $position, 0);
    }
    echo $html;
    return true;
}

require __DIR__ . '/index.php';
