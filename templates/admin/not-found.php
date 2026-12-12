<?php /* 后台地址或记录不存在时显示的提示页。 */ ?>
<div class="admin-panel">
    <div class="admin-empty">
        <h2 style="margin:0 0 8px;">未找到该内容</h2>
        <p>请求的页面或记录不存在，可能已被删除。</p>
        <p><a class="admin-btn admin-btn-primary" href="<?= e(admin_url()) ?>">返回仪表盘</a></p>
    </div>
</div>
