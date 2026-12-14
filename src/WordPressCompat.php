<?php
// WordPress 常用钩子和选项 API 子集；不模拟完整 WordPress 内核。
declare(strict_types=1);

define('ABSPATH', SYH_ROOT . '/');
define('WP_PLUGIN_DIR', Plugins::directory());

function add_filter($hook, $callback, $priority = 10, $accepted_args = 1): bool
{
    $GLOBALS['syh_hooks'][$hook][(int) $priority][] = [$callback, (int) $accepted_args];
    return true;
}
function add_action($hook, $callback, $priority = 10, $accepted_args = 1): bool
{
    return add_filter($hook, $callback, $priority, $accepted_args);
}
function remove_filter($hook, $callback, $priority = 10): bool
{
    foreach ($GLOBALS['syh_hooks'][$hook][(int) $priority] ?? [] as $index => $item) {
        if ($item[0] === $callback) {
            unset($GLOBALS['syh_hooks'][$hook][(int) $priority][$index]);
            return true;
        }
    }
    return false;
}
function remove_action($hook, $callback, $priority = 10): bool
{
    return remove_filter($hook, $callback, $priority);
}
function apply_filters($hook, $value, ...$args): mixed
{
    $groups = $GLOBALS['syh_hooks'][$hook] ?? [];
    ksort($groups);
    foreach ($groups as $callbacks) {
        foreach ($callbacks as [$callback, $accepted]) {
            $value = $callback(...array_slice([$value, ...$args], 0, $accepted));
        }
    }
    return $value;
}
function do_action($hook, ...$args): void
{
    $groups = $GLOBALS['syh_hooks'][$hook] ?? [];
    ksort($groups);
    foreach ($groups as $callbacks) {
        foreach ($callbacks as [$callback, $accepted]) {
            $callback(...array_slice($args, 0, $accepted));
        }
    }
}
function plugin_basename($file): string
{
    return ltrim(str_replace(WP_PLUGIN_DIR . '/', '', $file), '/');
}
function plugin_dir_path($file): string { return dirname($file) . '/'; }
function register_activation_hook($file, $callback): void
{
    add_action('activate_' . plugin_basename($file), $callback);
}
function is_admin(): bool
{
    return str_starts_with((string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH), '/admin/');
}
function current_user_can($capability): bool
{
    return Auth::can(in_array($capability, ['manage_options', 'activate_plugins', 'install_plugins'], true) ? 'admin' : $capability);
}
function esc_html($text): string { return e((string) $text); }
function esc_attr($text): string { return e((string) $text); }
function __($text, $domain = 'default'): string { return (string) $text; }
function _e($text, $domain = 'default'): void { echo $text; }
function home_url($path = '', $scheme = null): string { return abs_url((string) $path); }
function get_option($name, $default = false): mixed
{
    $value = setting('plugin_option:' . $name, null);
    if ($value === null || $value === 'null') { return $default; }
    return json_decode((string) $value, true);
}
function update_option($name, $value, $autoload = null): bool
{
    set_option('plugin_option:' . $name, json_encode($value, JSON_THROW_ON_ERROR));
    return true;
}
function delete_option($name): bool
{
    // set_option 刷新现有选项缓存。
    set_option('plugin_option:' . $name, 'null');
    DB::exec('DELETE FROM options WHERE name = ?', ['plugin_option:' . $name]);
    return true;
}
