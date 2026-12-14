<?php
// 隔离测试插件发现、生命周期、内容过滤、故障恢复与选项隔离。
declare(strict_types=1);
$root = sys_get_temp_dir() . '/syh-plugins-' . bin2hex(random_bytes(6));
define('SYH_ROOT', $root);
$options = [];
function setting($name, $default = '') { return $GLOBALS['options'][$name] ?? $default; }
function set_option($name, $value): void { $GLOBALS['options'][$name] = $value; }
require dirname(__DIR__) . '/src/Plugins.php';
require dirname(__DIR__) . '/src/WordPressCompat.php';
function check($condition): void { if (!$condition) { throw new RuntimeException('Assertion failed'); } }
mkdir($root . '/data/plugins/demo', 0775, true);
$file = $root . '/data/plugins/demo/main.php';
file_put_contents($file, <<<'CODE'
<?php
/*
Plugin Name: Demo
Version: 1.0
*/
register_activation_hook(__FILE__, function () { update_option('activated', true); });
add_filter('the_content', fn($html) => $html . '<p>Plugin output</p>');
CODE);
try {
    check(isset(Plugins::all()['demo/main.php']));
    Plugins::change('demo/main.php', 'activate');
    check(Plugins::active() === ['demo/main.php']);
    check(get_option('activated') === true);
    check(apply_filters('the_content', 'Body') === 'Body<p>Plugin output</p>');
    update_option('site_url', 'plugin-value');
    check(setting('site_url', 'original') === 'original');
    Plugins::change('demo/main.php', 'deactivate');
    check(Plugins::active() === []);
    file_put_contents($root . '/data/plugins/demo/bad.php', "<?php\n/* Plugin Name: Broken */\nundefined_plugin_api();");
    try { Plugins::change('demo/bad.php', 'activate'); throw new RuntimeException('Expected failure'); }
    catch (Error $e) { check(Plugins::active() === []); }
    set_option('syh_active_plugins', '["demo/bad.php"]');
    $_SERVER['REQUEST_URI'] = '/admin/plugins/';
    Plugins::boot();
    check(Plugins::active() === ['demo/bad.php']);
    Plugins::change('demo/bad.php', 'deactivate');
    check(Plugins::active() === []);
    echo "Plugin checks passed\n";
} finally {
    foreach (glob($root . '/data/plugins/demo/*') as $path) { unlink($path); }
    rmdir($root . '/data/plugins/demo');
    rmdir($root . '/data/plugins');
    rmdir($root . '/data');
    rmdir($root);
}
