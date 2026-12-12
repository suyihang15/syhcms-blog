<?php
// 后台小游戏管理：查看、新增和编辑游戏条目。
/** @var array $games */
$editId = isset($edit) && $edit ? (int) $edit['id'] : 0;
?>
<div class="admin-page-head">
    <div>
        <h2>小游戏</h2>
        <p>共 <?= count($games) ?> 个游戏。上传 H5 压缩包（zip）或单个 html，解压后自动放到 /game-assets/&lt;slug&gt;/，前台地址 <code>/game/&lt;slug&gt;/</code>。</p>
    </div>
</div>

<div class="admin-layout-3">
    <div class="admin-panel">
        <div class="admin-panel-head">
            <h2><?= $editId > 0 ? '编辑游戏' : '上传游戏' ?></h2>
            <?php if ($editId > 0): ?><a class="admin-btn admin-btn-sm" href="<?= e(admin_url('games/')) ?>">取消编辑</a><?php endif; ?>
        </div>
        <form class="admin-form" action="<?= e(admin_url('games/save/')) ?>" method="post" enctype="multipart/form-data">
            <?= Auth::csrfField() ?>
            <input type="hidden" name="id" value="<?= $editId ?>">

            <div class="admin-form-row">
                <label for="g-title">游戏名称</label>
                <input class="admin-input" type="text" id="g-title" name="title"
                       value="<?= e($edit['title'] ?? '') ?>" placeholder="围住小猫" required>
            </div>

            <div class="admin-form-row">
                <label for="g-slug">路径 slug</label>
                <input class="admin-input" type="text" id="g-slug" name="slug"
                       value="<?= e($edit['slug'] ?? '') ?>" placeholder="catch-the-cat">
                <span class="hint">只能用小写字母、数字和短横线。留空则自动生成。改 slug 不会自动搬目录。</span>
            </div>

            <div class="admin-form-row">
                <label for="g-desc">简介</label>
                <textarea class="admin-textarea" id="g-desc" name="excerpt" style="min-height:90px;"
                          placeholder="点格子把小猫围起来，一局一分钟。"><?= e($edit['excerpt'] ?? '') ?></textarea>
            </div>

            <div class="admin-form-row">
                <label for="g-repo">开源项目地址</label>
                <input class="admin-input" type="url" id="g-repo" name="repo_url"
                       value="<?= e($edit['repo_url'] ?? '') ?>" placeholder="https://github.com/作者/项目">
                <span class="hint">填了会在前台页脚和工具栏显示「开源项目」链接，遵守开源协议用。</span>
            </div>

            <div class="admin-form-row">
                <label for="g-author">版权署名 / 作者</label>
                <input class="admin-input" type="text" id="g-author" name="repo_author"
                       value="<?= e($edit['repo_author'] ?? '') ?>" placeholder="Ganlv">
                <span class="hint">显示在「开源信息」里，例如 Ganlv 或 某某团队。</span>
            </div>

            <div class="admin-form-row">
                <label for="g-license">开源许可</label>
                <input class="admin-input" type="text" id="g-license" name="repo_license"
                       value="<?= e($edit['repo_license'] ?? 'MIT License') ?>" placeholder="MIT License">
                <span class="hint">照项目 LICENSE 填，例如 MIT License / Apache-2.0 / GPL-3.0。</span>
            </div>

            <div class="admin-form-row">
                <label for="g-cat">分类</label>
                <select class="admin-input" id="g-cat" name="game_cat">
                    <?php
                    // 分类只影响前台列表的分组，随便改也不影响游戏本身
                    $curCat = (string) ($edit['game_cat'] ?? '益智');
                    foreach (['益智', '棋牌', '动作', '休闲'] as $c) {
                        echo '<option value="' . e($c) . '"' . ($curCat === $c ? ' selected' : '') . '>' . e($c) . '</option>';
                    }
                    ?>
                </select>
                <span class="hint">决定它在 /game/ 列表里归到哪一组。</span>
            </div>

            <div class="admin-form-row">
                <label for="g-sort">排序</label>
                <input class="admin-input" type="number" id="g-sort" name="menu_order"
                       value="<?= (int) ($edit['menu_order'] ?? 0) ?>">
                <span class="hint">数字越小越靠前。</span>
            </div>

            <div class="admin-form-row">
                <label for="g-pkg">游戏包</label>
                <input class="admin-input" type="file" id="g-pkg" name="pkg" accept=".zip,.html,.htm">
                <span class="hint">
                    <?= $editId > 0 ? '不选文件表示只改上面的信息。' : '必选：zip（根目录要有 index.html）或单个 .html 文件。' ?>
                    单包最大 30MB，只允许静态文件，不允许 php。
                </span>
            </div>

            <div class="admin-form-actions">
                <button class="admin-btn admin-btn-primary" type="submit"><?= $editId > 0 ? '保存修改' : '上传并创建' ?></button>
            </div>
        </form>
    </div>

    <div class="admin-panel" style="grid-column:span 2;">
        <div class="admin-panel-head"><h2>已上传的游戏</h2></div>
        <?php if (!$games): ?>
            <p class="hint" style="padding:0 1.1rem 1.2rem;">还没有游戏，右边上传一个试试。</p>
        <?php else: ?>
        <div class="admin-table-wrap">
            <table class="admin-table">
                <thead>
                <tr><th>名称</th><th>路径</th><th>排序</th><th>状态</th><th>操作</th></tr>
                </thead>
                <tbody>
                <?php foreach ($games as $g): ?>
                    <tr>
                        <td>
                            <strong><?= e($g['title']) ?></strong><br>
                            <span class="hint"><?= e(mb_substr((string) $g['excerpt'], 0, 40)) ?></span>
                        </td>
                        <td><code>/game/<?= e($g['slug']) ?>/</code><br><span class="hint"><?= e((string) ($g['game_cat'] ?? '')) ?></span></td>
                        <td><?= (int) $g['menu_order'] ?></td>
                        <td>
                            <?php if ($g['status'] === 'publish'): ?>
                                <span class="admin-badge admin-badge-ok">已上线</span>
                            <?php else: ?>
                                <span class="admin-badge">草稿</span>
                            <?php endif; ?>
                        </td>
                        <td class="admin-row-actions">
                            <a class="admin-btn admin-btn-sm" href="<?= e(admin_url('games/?edit=' . (int) $g['id'])) ?>">编辑</a>
                            <a class="admin-btn admin-btn-sm" href="<?= e(post_url($g)) ?>" target="_blank" rel="noopener">预览</a>
                            <form action="<?= e(admin_url('games/toggle/')) ?>" method="post" style="display:inline">
                                <?= Auth::csrfField() ?>
                                <input type="hidden" name="id" value="<?= (int) $g['id'] ?>">
                                <button class="admin-btn admin-btn-sm" type="submit"><?= $g['status'] === 'publish' ? '下线' : '上线' ?></button>
                            </form>
                            <form action="<?= e(admin_url('games/delete/')) ?>" method="post" style="display:inline"
                                  onsubmit="return confirm('删除游戏会同时删掉 /game-assets/<?= e($g['slug']) ?>/ 里的文件，确定？');">
                                <?= Auth::csrfField() ?>
                                <input type="hidden" name="id" value="<?= (int) $g['id'] ?>">
                                <button class="admin-btn admin-btn-sm admin-btn-danger" type="submit">删除</button>
                            </form>
                        </td>
                    </tr>
                <?php endforeach; ?>
                </tbody>
            </table>
        </div>
        <?php endif; ?>
    </div>
</div>
