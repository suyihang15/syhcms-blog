<?php
// 普通页面中的小游戏入口与游戏资源。
/** @var array $page */
require SYH_ROOT . '/templates/header.php';
$slug      = (string) ($page['slug'] ?? '');
$entryFile = SYH_ROOT . '/public/game-assets/' . $slug . '/index.html';
$entryVer  = is_file($entryFile) ? (string) filemtime($entryFile) : '1';
$localBase = '/game-assets/' . rawurlencode($slug) . '/';
$entry     = $localBase . 'index.html?v=' . $entryVer;
// 静态镜像站（GitHub Pages 上有同一份资源，速度比源站带宽快得多），先测速再决定用哪边
$mirrorBase  = 'https://suyihang15.github.io/game-assets/' . rawurlencode($slug) . '/';
$mirrorEntry = $mirrorBase . 'index.html';
$openEntry = $entry;
// 每个游戏可放一份 frame.json 声明合适的展示高度（{ "height": "...", "mobile_height": "..." }），
// 有些游戏（麻将 Wordle 这类表格布局）比默认 660px 高，不加就会在框里出双滚动条
$frameCfg  = [];
$frameFile = SYH_ROOT . '/public/game-assets/' . $slug . '/frame.json';
if (is_file($frameFile)) {
    $decoded = json_decode((string) @file_get_contents($frameFile), true);
    if (is_array($decoded)) { $frameCfg = $decoded; }
}
$desc      = trim((string) ($page['content'] ?? ''));
?>
<style>
.game-wrap{padding:0;background:var(--bg-card);border:1px solid var(--border);border-radius:16px;
  overflow:hidden;backdrop-filter:var(--glass-blur);-webkit-backdrop-filter:var(--glass-blur);
  transition:background .25s ease,border-color .25s ease}
.game-frame{position:relative;width:100%;background:var(--bg-secondary);transition:background .25s ease}
.game-frame iframe{display:block;width:100%;height:min(72vh,660px);min-height:420px;border:0;
  background:transparent;transition:background .25s ease}
html.dark-mode .game-frame{background:#0d0d0f}
html.dark-mode .game-frame iframe{background:#141416}
.game-bar{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;justify-content:space-between;
  padding:.7rem 1rem;border-top:1px solid var(--border);font-size:.82rem;color:var(--text-secondary)}
.game-bar .hint-text{color:var(--text-muted)}
.game-bar .acts{display:flex;flex-wrap:wrap;gap:.5rem}
.game-bar a{display:inline-flex;align-items:center;gap:.35rem;padding:.38rem .8rem;border-radius:999px;
  border:1px solid var(--border);color:var(--text-secondary);text-decoration:none;transition:.15s}
.game-bar a:hover{border-color:var(--border-hover);color:var(--text);background:var(--bg-secondary)}
.game-note{margin-top:1rem;font-size:.88rem;line-height:1.9;color:var(--text-secondary)}
.game-credit{margin-top:1.1rem;padding:.85rem 1rem;border:1px solid var(--border);border-radius:12px;
  background:var(--bg-secondary);font-size:.8rem;color:var(--text-secondary);line-height:1.9;
  transition:background .25s ease,border-color .25s ease}
.gc-head{display:flex;align-items:center;gap:.4rem;font-weight:600;color:var(--text-secondary);margin-bottom:.45rem}
.game-credit dl{display:grid;grid-template-columns:5.2em 1fr;gap:.15rem .6rem;margin:0}
.game-credit dt{color:var(--text-muted)}
.game-credit dd{margin:0;word-break:break-all}
.game-credit a{color:var(--primary);text-decoration:none;border-bottom:1px dotted currentColor}
.game-credit a:hover{border-bottom-style:solid}

/* 平板 */
@media (max-width:900px){
  .game-frame iframe{height:min(66vh,560px);min-height:400px}
}
/* 手机 */
@media (max-width:640px){
  .game-wrap{border-radius:14px}
  .game-frame iframe{height:min(62vh,520px);min-height:320px}
  .game-bar{padding:.6rem .8rem;font-size:.78rem;gap:.5rem}
  .game-bar .hint-text{display:none}
  .game-bar .acts{width:100%;justify-content:space-between}
  .game-bar a{padding:.34rem .7rem}
  .game-credit{font-size:.76rem;padding:.75rem .85rem}
  .game-credit dl{grid-template-columns:4.6em 1fr}
}
@media (max-width:380px){
  .game-frame iframe{min-height:290px}
  .game-bar a{font-size:.74rem;padding:.3rem .6rem}
}

/* —— 排行榜：默认折叠，放在游戏框下面，不抢游戏的视觉 —— */
.game-rank{margin-top:1rem;border:1px solid var(--border);border-radius:12px;
  background:var(--bg-secondary);transition:background .25s ease,border-color .25s ease}
.game-rank>summary{cursor:pointer;padding:.7rem 1rem;font-size:.88rem;color:var(--text-secondary);
  list-style:none;display:flex;align-items:center;gap:.4rem;user-select:none}
.game-rank>summary::-webkit-details-marker{display:none}
.game-rank>summary:before{content:"▸";color:var(--text-muted);transition:transform .15s}
.game-rank[open]>summary:before{transform:rotate(90deg)}
.rank-list{margin:0;padding:0 1rem .4rem;list-style:none;font-size:.85rem}
.rank-list li{display:flex;align-items:center;gap:.75rem;padding:.32rem 0;border-top:1px dashed var(--border)}
.rank-no{width:1.4em;color:var(--text-muted);font-variant-numeric:tabular-nums}
.rank-list li:first-child .rank-no{color:var(--primary);font-weight:700}
.rank-score{font-weight:600;color:var(--text);font-variant-numeric:tabular-nums}
.rank-date{margin-left:auto;color:var(--text-muted);font-size:.78rem}
.rank-empty{margin:0;padding:0 1rem .6rem;font-size:.85rem;color:var(--text-muted)}
.rank-form{padding:.2rem 1rem 1rem;display:flex;flex-wrap:wrap;gap:.5rem;align-items:center}
.rank-hint{flex:1 1 100%;margin:0 0 .2rem;font-size:.76rem;line-height:1.7;color:var(--text-muted)}
.shot-wall{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:.7rem;padding:.4rem 1rem 1rem}
.shot-item{margin:0;text-align:center}
.shot-item img{width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:8px;border:1px solid var(--border);display:block}
.shot-item figcaption{margin-top:.25rem;font-size:.72rem;color:var(--text-muted)}
.rank-file{display:inline-flex;align-items:center;gap:.5rem;padding:.42rem .9rem;border:1px solid var(--border);
  border-radius:999px;font-size:.82rem;color:var(--text-secondary);cursor:pointer;transition:.15s}
.rank-file:hover{border-color:var(--primary);color:var(--primary)}
.rank-file input[type=file]{position:absolute;width:1px;height:1px;opacity:0;overflow:hidden}
.rank-input{width:9rem;padding:.4rem .6rem;border:1px solid var(--border);border-radius:8px;
  background:var(--bg-card);color:var(--text);font:inherit;font-size:.85rem}
.rank-submit{padding:.42rem .9rem;border:1px solid var(--border);border-radius:999px;background:transparent;
  color:var(--text-secondary);font:inherit;font-size:.82rem;cursor:pointer;transition:.15s}
.rank-submit:hover{border-color:var(--primary);color:var(--primary)}
@media (max-width:640px){ .rank-input{width:7rem} .rank-date{display:none} }
</style>
<?php if (!empty($frameCfg['height']) || !empty($frameCfg['mobile_height'])): ?>
<style>
<?php if (!empty($frameCfg['height'])): ?>
@media (min-width:641px){ .game-frame iframe{ height:<?= e((string) $frameCfg['height']) ?> } }
<?php endif; ?>
<?php if (!empty($frameCfg['mobile_height'])): ?>
@media (max-width:640px){ .game-frame iframe{ height:<?= e((string) $frameCfg['mobile_height']) ?> } }
<?php endif; ?>
</style>
<?php endif; ?>
<main class="site-main" id="content">
    <div class="content-with-sidebar">
        <div class="content-area">
            <nav class="breadcrumbs" aria-label="面包屑导航">
                <a href="/" class="breadcrumb-home">首页</a>
                <span class="breadcrumb-sep">/</span>
                <a href="/game/">小游戏</a>
                <span class="breadcrumb-sep">/</span>
                <span class="breadcrumb-current"><?= e($page['title']) ?></span>
            </nav>
            <article id="post-<?= (int) $page['id'] ?>" class="post page">
                <header>
                    <h1 class="entry-title"><?= e($page['title']) ?></h1>
                </header>
                <div class="game-wrap">
                    <div class="game-frame">
                        <iframe id="syh-game" title="<?= e($page['title']) ?>"
                                data-local="<?= e($localBase) ?>" data-mirror="<?= e($mirrorBase) ?>"
                                data-ver="<?= e($entryVer) ?>"
                                allowfullscreen loading="lazy" referrerpolicy="no-referrer"></iframe>
                    </div>
                    <div class="game-bar">
                        <span class="hint-text">可以直接在上面玩，也可以全屏打开</span>
                        <span class="acts">
                            <?php if (trim((string) ($page['repo_url'] ?? '')) !== ''): ?>
                                <a href="<?= e($page['repo_url']) ?>" target="_blank" rel="noopener">开源项目</a>
                            <?php endif; ?>
                            <a id="syh-game-open" href="<?= e($openEntry) ?>" target="_blank" rel="noopener">新窗口打开</a>
                            <a href="/game/">← 全部小游戏</a>
                        </span>
                    </div>
                </div>
                <?php
                // —— 成绩墙：只放截图，不填分数、不留身份，最多 10 张，默认折叠 ——
                $shots = game_shots($slug, 10);
                ?>
                <details id="rank" class="game-rank">
                    <summary>成绩墙<?= $shots ? ' · ' . count($shots) . ' 张' : '' ?></summary>
                    <?php if ($shots): ?>
                    <div class="shot-wall">
                        <?php foreach ($shots as $row): ?>
                        <?php $u = '/wp-content/uploads/' . ltrim((string) $row['image'], '/'); ?>
                        <figure class="shot-item">
                            <a href="<?= e($u) ?>" target="_blank" rel="noopener">
                                <img src="<?= e($u) ?>" alt="成绩截图" loading="lazy">
                            </a>
                            <figcaption><?= e(format_date((string) $row['created_at'], 'Y-m-d')) ?></figcaption>
                        </figure>
                        <?php endforeach; ?>
                    </div>
                    <?php else: ?>
                    <p class="rank-empty">还没有人晒图，你可以是第一个。</p>
                    <?php endif; ?>
                    <form class="rank-form" action="/game-score/" method="post" enctype="multipart/form-data">
                        <?= Auth::csrfField() ?>
                        <input type="hidden" name="game" value="<?= e($slug) ?>">
                        <p class="rank-hint">玩完截个图传上来就行，不用填分数。只保存这张图和日期，不记录 IP、昵称或任何账号信息；照片里的拍摄位置会被自动去掉。最多 3MB。</p>
                        <label class="rank-file">
                            <input type="file" name="shot" accept="image/png,image/jpeg,image/gif,image/webp" required>
                            <span>选择截图</span>
                        </label>
                        <button type="submit" class="rank-submit">匿名上传</button>
                        <!-- 蜜罐 -->
                        <input type="text" name="hp" tabindex="-1" autocomplete="off" aria-hidden="true"
                               style="position:absolute;left:-9999px;top:-9999px;">
                    </form>
                </details>
                <?php if ($desc !== ''): ?>
                    <div class="entry-content game-note"><?= content_with_toc($desc) ?></div>
                <?php endif; ?>
                <?php
                $repoUrl = trim((string) ($page['repo_url'] ?? ''));
                $repoAuthor = trim((string) ($page['repo_author'] ?? ''));
                $repoLicense = trim((string) ($page['repo_license'] ?? ''));
                ?>
                <?php if ($repoUrl !== '' || $repoAuthor !== '' || $repoLicense !== ''): ?>
                    <div class="game-credit">
                        <div class="gc-head">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                 stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/>
                                <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>
                            </svg>
                            <span>开源信息</span>
                        </div>
                        <dl>
                            <?php if ($repoUrl !== ''): ?>
                                <dt>项目地址</dt>
                                <dd><a href="<?= e($repoUrl) ?>" target="_blank" rel="noopener"><?= e($repoUrl) ?></a></dd>
                            <?php endif; ?>
                            <?php if ($repoAuthor !== ''): ?>
                                <dt>版权署名</dt>
                                <dd><?= e($repoAuthor) ?></dd>
                            <?php endif; ?>
                            <?php if ($repoLicense !== ''): ?>
                                <dt>开源许可</dt>
                                <dd><?= e($repoLicense) ?></dd>
                            <?php endif; ?>
                            <dt>说明</dt>
                            <dd>本站仅作在线展示，未修改游戏逻辑。</dd>
                        </dl>
                    </div>
                <?php endif; ?>
            </article>
            <?php if (($page['comment_status'] ?? 'open') === 'open' || ($comment_count ?? 0) > 0): ?>
                <?php render('comments', ['post' => $page, 'comments' => $comments ?? [], 'comment_count' => $comment_count ?? 0]); ?>
            <?php endif; ?>
        </div>
    </div>
</main>
<script>
(function () {
  var frame = document.getElementById('syh-game');
  if (!frame) return;
  function isDark() { return document.documentElement.classList.contains('dark-mode'); }
  function sync() {
    try { frame.contentWindow.postMessage({ type: 'syh-theme', dark: isDark() }, '*'); } catch (e) {}
  }
  // —— 选线路：本地(源站带宽紧) vs GitHub Pages CDN，各探 128KB 比速度 ——
  var localUrl = frame.getAttribute('data-local');
  var mirrorUrl = frame.getAttribute('data-mirror');
  var ver = frame.getAttribute('data-ver') || '1';
  function probe(base) {
    if (!base) return Promise.resolve(0);
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 2000);
    var t0 = performance.now();
    return fetch(base + 'index.js?probe=' + Date.now(), {
      signal: ctrl.signal, cache: 'no-store', mode: 'cors',
      headers: { 'Range': 'bytes=0-131071' }
    }).then(function (r) {
      if (!r.ok) return 0;
      return r.arrayBuffer().then(function (b) {
        return b.byteLength / Math.max(1, performance.now() - t0);
      });
    }).catch(function () { return 0; }).then(function (v) {
      clearTimeout(timer); return v;
    });
  }
  Promise.all([probe(mirrorUrl), probe(localUrl)]).then(function (s) {
    var useMirror = (s[0] > s[1] * 1.15 && s[0] > 0);
    var target = useMirror ? (mirrorUrl + 'index.html') : (localUrl + 'index.html?v=' + ver);
    frame.src = target;
    var openLink = document.getElementById('syh-game-open');
    if (openLink) openLink.href = target;
  });

  frame.addEventListener('load', sync);
  // 站点切换主题时会改 <html> 的 class，这里跟着同步给游戏 iframe
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('message', function (e) {
    if (e.data && e.data.type === 'syh-theme') { sync(); }
  });
})();
</script>
<?php require SYH_ROOT . '/templates/footer.php'; ?>
