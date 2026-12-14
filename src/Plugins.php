<?php
// 私有插件目录、安装与生命周期管理；只向管理员开放代码安装权限。
declare(strict_types=1);

final class Plugins
{
    public static array $errors = [];

    public static function directory(): string
    {
        return SYH_ROOT . '/data/plugins';
    }

    public static function all(): array
    {
        $result = [];
        foreach (glob(self::directory() . '/*/*.php') ?: [] as $file) {
            if (is_link(dirname($file)) || is_link($file)) {
                continue;
            }
            $header = file_get_contents($file, false, null, 0, 8192) ?: '';
            if (!preg_match('/^[ \t\/*#@]*Plugin Name:\s*(.+)$/mi', $header, $name)) {
                continue;
            }
            $row = ['name' => trim($name[1]), 'version' => '', 'description' => '', 'author' => '', 'requires_php' => ''];
            foreach (['Version' => 'version', 'Description' => 'description', 'Author' => 'author', 'Requires PHP' => 'requires_php'] as $label => $key) {
                if (preg_match('/^[ \t\/*#@]*' . $label . ':\s*(.+)$/mi', $header, $match)) {
                    $row[$key] = trim($match[1]);
                }
            }
            $result[basename(dirname($file)) . '/' . basename($file)] = $row;
        }
        ksort($result);
        return $result;
    }

    public static function active(): array
    {
        $value = json_decode((string) setting('syh_active_plugins', '[]'), true);
        return is_array($value) ? array_values(array_filter($value, 'is_string')) : [];
    }

    private static function save(array $active): void
    {
        set_option('syh_active_plugins', json_encode(array_values(array_unique($active)), JSON_THROW_ON_ERROR));
    }

    public static function boot(): void
    {
        // 管理页跳过插件执行，发生致命错误后仍能进入此页停用。
        $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
        if (rtrim((string) $path, '/') === '/admin/plugins') {
            return;
        }
        $available = self::all();
        foreach (self::active() as $id) {
            if (!isset($available[$id])) {
                continue;
            }
            try {
                require_once self::directory() . '/' . $id;
            } catch (Throwable $error) {
                self::$errors[$id] = $error->getMessage();
                self::save(array_diff(self::active(), [$id]));
                error_log('Plugin ' . $id . ': ' . $error->getMessage());
            }
        }
        do_action('plugins_loaded');
        do_action('init');
    }

    public static function change(string $id, string $action): void
    {
        $plugins = self::all();
        $active = self::active();
        if (!in_array($action, ['activate', 'deactivate'], true)) {
            throw new RuntimeException('未知插件操作。');
        }
        if ($action === 'deactivate') {
            // 恢复入口不执行故障插件；停用只更新状态。
            self::save(array_diff($active, [$id]));
            return;
        }
        if (!isset($plugins[$id])) {
            throw new RuntimeException('插件不存在。');
        }
        if (in_array($id, $active, true)) {
            return;
        }
        if ($plugins[$id]['requires_php'] !== '' && version_compare(PHP_VERSION, $plugins[$id]['requires_php'], '<')) {
            throw new RuntimeException('PHP 版本不满足插件要求。');
        }
        // 在保存启用状态前加载；语法错误或缺少 API 时不会启用。
        ob_start();
        try {
            require_once self::directory() . '/' . $id;
            do_action('activate_' . $id, false);
        } finally {
            ob_end_clean();
        }
        self::save([...$active, $id]);
    }

    public static function install(string $archive): void
    {
        if (!class_exists('ZipArchive')) {
            throw new RuntimeException('服务器需要安装 PHP zip 扩展；也可以手动上传到 data/plugins/。');
        }
        if (filesize($archive) > 20 * 1024 * 1024) {
            throw new RuntimeException('ZIP 不能超过 20 MB。');
        }
        $zip = new ZipArchive();
        if ($zip->open($archive) !== true) {
            throw new RuntimeException('无法打开 ZIP 文件。');
        }
        $stage = SYH_ROOT . '/data/plugin-stage-' . bin2hex(random_bytes(8));
        mkdir($stage, 0775, true);
        try {
            $entries = [];
            $total = 0;
            $slug = null;
            if ($zip->numFiles > 2000) {
                throw new RuntimeException('文件数量超过 2000。');
            }
            for ($i = 0; $i < $zip->numFiles; $i++) {
                $stat = $zip->statIndex($i);
                $name = $stat['name'];
                $parts = explode('/', rtrim($name, '/'));
                $zip->getExternalAttributesIndex($i, $os, $attributes);
                if (str_contains($name, '\\') || str_contains($name, "\0")
                    || preg_match('/[\x00-\x1f:]/', $name)
                    || in_array('..', $parts, true) || in_array('.', $parts, true)
                    || in_array('', $parts, true) || (($attributes >> 16) & 0170000) === 0120000
                    || !preg_match('/^[a-zA-Z0-9_-]+$/D', $parts[0])) {
                    throw new RuntimeException('ZIP 包含不安全路径或符号链接。');
                }
                $slug ??= $parts[0];
                if ($slug !== $parts[0] || (count($parts) < 2 && !str_ends_with($name, '/'))) {
                    throw new RuntimeException('ZIP 必须只有一个插件根目录。');
                }
                $total += $stat['size'];
                if ($total > 50 * 1024 * 1024 || isset($entries[$name])) {
                    throw new RuntimeException('解压大小超过 50 MB 或包含重复路径。');
                }
                $entries[$name] = $stat;
            }
            if ($slug === null || file_exists(self::directory() . '/' . $slug)) {
                throw new RuntimeException('插件目录为空或已存在，不允许覆盖。');
            }
            $hasHeader = false;
            foreach ($entries as $name => $stat) {
                $target = $stage . '/' . $name;
                if (str_ends_with($name, '/')) {
                    if (!is_dir($target)) { mkdir($target, 0775, true); }
                    continue;
                }
                if (!is_dir(dirname($target))) { mkdir(dirname($target), 0775, true); }
                $stream = $zip->getStream($name);
                if ($stream === false) { throw new RuntimeException('无法读取压缩文件。'); }
                $out = fopen($target, 'xb');
                if ($out === false) { fclose($stream); throw new RuntimeException('无法写入插件文件。'); }
                $written = stream_copy_to_stream($stream, $out, $stat['size'] + 1);
                fclose($stream);
                fclose($out);
                if ($written !== $stat['size']) { throw new RuntimeException('文件大小校验失败。'); }
                if (count(explode('/', $name)) === 2 && str_ends_with($name, '.php')
                    && preg_match('/^[ \t\/*#@]*Plugin Name:\s*\S+/mi', file_get_contents($target, false, null, 0, 8192) ?: '')) {
                    $hasHeader = true;
                }
            }
            if (!$hasHeader) { throw new RuntimeException('找不到 WordPress Plugin Name 插件头。'); }
            if (!is_dir(self::directory())) { mkdir(self::directory(), 0775, true); }
            if (!rename($stage . '/' . $slug, self::directory() . '/' . $slug)) {
                throw new RuntimeException('无法安装插件，请检查目录权限。');
            }
        } finally {
            $zip->close();
            $iterator = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($stage, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST);
            foreach ($iterator as $entry) {
                $entry->isDir() ? rmdir($entry->getPathname()) : unlink($entry->getPathname());
            }
            rmdir($stage);
        }
    }
}
