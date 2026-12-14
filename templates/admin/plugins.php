<?php
// 管理员安装和启停第三方插件。
?>
<div class="admin-page-head"><div><h2>插件管理</h2><p>安装包含 WordPress 插件头的第三方 PHP 插件，并管理启用状态。</p></div></div>
<div class="admin-panel">
    <div class="admin-panel-head"><h2>上传插件</h2></div>
    <p>支持常用 WordPress 钩子和选项 API 的插件。依赖 WordPress 数据库、REST API、短代码、资源加载或后台菜单的插件需要单独适配。插件具有服务器代码执行权限，请只安装可信来源的插件。</p>
    <form class="admin-form" method="post" enctype="multipart/form-data" action="<?= e(admin_url('plugins/')) ?>">
        <?= Auth::csrfField() ?><input type="hidden" name="action" value="install">
        <div class="admin-form-row"><label for="plugin-zip">插件 ZIP（最大 20 MB，包内一个插件目录）</label><input id="plugin-zip" type="file" name="plugin" accept=".zip" required></div>
        <button class="admin-btn admin-btn-primary" type="submit" <?= class_exists('ZipArchive') ? '' : 'disabled' ?>>安装插件</button>
    </form>
    <?php if (!class_exists('ZipArchive')): ?><p>当前服务器未安装 PHP zip 扩展，ZIP 上传暂不可用。安装扩展后即可使用。</p><?php endif; ?>
    <p>也可以手动上传至 <code>data/plugins/插件目录/入口.php</code>。插件安装后默认停用；启用失败时会显示具体错误。故障时访问 <code>/admin/plugins/</code> 停用插件。</p>
</div>
<div class="admin-panel">
    <div class="admin-panel-head"><h2>已安装插件（<?= count($plugins) ?>）</h2></div>
    <?php if (!$plugins): ?><p>暂无插件。请上传 ZIP 或手动放入插件目录。</p><?php endif; ?>
    <?php foreach ($plugins as $id => $plugin): $enabled = in_array($id, $active, true); ?>
    <div class="admin-panel">
        <h3><?= e($plugin['name']) ?> <small><?= e($plugin['version']) ?></small></h3>
        <p><?= e($plugin['description']) ?></p>
        <p><?= e($plugin['author']) ?> · <?= $enabled ? '已启用' : '已停用' ?> · <code><?= e($id) ?></code></p>
        <form method="post" action="<?= e(admin_url('plugins/')) ?>">
            <?= Auth::csrfField() ?>
            <input type="hidden" name="plugin" value="<?= e($id) ?>">
            <input type="hidden" name="action" value="<?= $enabled ? 'deactivate' : 'activate' ?>">
            <button class="admin-btn" type="submit"><?= $enabled ? '停用' : '启用' ?></button>
        </form>
    </div>
    <?php endforeach; ?>
    <?php foreach (array_diff($active, array_keys($plugins)) as $missing): ?>
    <form method="post" action="<?= e(admin_url('plugins/')) ?>"><?= Auth::csrfField() ?><input type="hidden" name="plugin" value="<?= e($missing) ?>"><input type="hidden" name="action" value="deactivate"><p>文件缺失：<?= e($missing) ?> <button class="admin-btn" type="submit">清除启用状态</button></p></form>
    <?php endforeach; ?>
</div>
