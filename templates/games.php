<?php
// 展示站点里的小游戏列表。
/** @var array $games */
require SYH_ROOT . '/templates/header.php';
$total = count($games ?? []);
?>
<style>
.game-intro{font-size:.92rem;color:var(--text-secondary);line-height:1.9;margin:0 0 1.4rem}
.game-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:1rem}
.post.game-item{display:flex;flex-direction:column;padding:0;overflow:hidden;
  background:var(--bg-card-solid);border:1px solid var(--border);border-radius:16px;
  backdrop-filter:var(--glass-blur);-webkit-backdrop-filter:var(--glass-blur);
  transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease,background .25s ease}
.game-thumb{display:block;aspect-ratio:16/10;background:var(--bg-secondary);overflow:hidden;
  transition:background .25s ease}
.game-thumb img{width:100%;height:100%;object-fit:cover;display:block}
html.dark-mode .game-thumb img{filter:brightness(.88) contrast(1.02)}
html.dark-mode .post.game-item{background:var(--bg-card-solid);border-color:rgba(255,255,255,.12)}
.game-thumb .ph{width:100%;height:100%;display:flex;align-items:center;justify-content:center;
  color:var(--text-muted);background:linear-gradient(140deg,var(--primary-light),transparent 70%)}
.game-body{padding:.95rem 1.05rem 1.1rem;display:flex;flex-direction:column;gap:.45rem;flex:1}
.game-body h2{font-size:1.02rem;margin:0;line-height:1.5}
.game-body h2 a{color:var(--text);text-decoration:none}
.game-body h2 a:hover{color:var(--primary)}
.game-body p{font-size:.85rem;color:var(--text-secondary);line-height:1.75;margin:0}
.game-meta{margin-top:auto;font-size:.75rem;color:var(--text-muted);display:flex;gap:.5rem;align-items:center}

/* 平板 */
@media (max-width:900px){
  .game-list{grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:.85rem}
}
/* 手机：两列紧凑，小屏一列 */
@media (max-width:640px){
  .game-intro{font-size:.86rem;margin-bottom:1.1rem}
  .game-list{grid-template-columns:1fr 1fr;gap:.7rem}
  .post.game-item{border-radius:13px}
  .game-body{padding:.7rem .8rem .85rem;gap:.3rem}
  .game-body h2{font-size:.9rem}
  .game-body p{display:none}
  .game-meta{font-size:.68rem}
}
@media (max-width:360px){
  .game-list{grid-template-columns:1fr}
  .game-thumb{aspect-ratio:16/9}
}
/* 支持悬停的设备才做位移，手机上不抖 */
@media (hover:hover) and (pointer:fine){
  .game-item:hover{transform:translateY(-3px);box-shadow:0 14px 32px rgba(0,0,0,.10);border-color:var(--border-hover)}
  html.dark-mode .game-item:hover{box-shadow:0 16px 34px rgba(0,0,0,.55)}
}
.game-cat{margin:1.6rem 0 .7rem;font-size:.95rem;font-weight:600;color:var(--text-secondary);
  display:flex;align-items:center;gap:.5rem}
.game-cat:first-child{margin-top:.2rem}
.game-cat:before{content:"";width:3px;height:1em;border-radius:2px;background:var(--primary)}
.game-cat:after{content:"";flex:1;height:1px;background:var(--border)}
</style>
<main class="site-main" id="content">
    <div class="content-with-sidebar">
        <div class="content-area">
            <nav class="breadcrumbs" aria-label="面包屑导航">
                <a href="/" class="breadcrumb-home">首页</a>
                <span class="breadcrumb-sep">/</span>
                <span class="breadcrumb-current">小游戏</span>
            </nav>
            <header class="archive-header">
                <h1 class="archive-title">小游戏</h1>
            </header>
            <p class="game-intro">纯前端的小东西，打开就能玩，不联网、不登录、不存数据。手机上也能玩。</p>
            <div class="game-cats">
                <?php if ($total === 0): ?>
                    <div class="no-results"><p>还没有游戏，稍后再来看看。</p></div>
                <?php endif; ?>
                <?php
                // 按 game_cat 分组，分类顺序固定（game_categories()），空分类归到「其它」
                $grouped = [];
                foreach (($games ?? []) as $g) {
                    $c = trim((string) ($g['game_cat'] ?? '')) ?: '其它';
                    $grouped[$c][] = $g;
                }
                foreach (game_categories() as $cat) {
                    if (empty($grouped[$cat])) { continue; }
                    echo '<div class="game-cat">' . e($cat) . '</div>';
                    echo '<div class="game-list">';
                    foreach ($grouped[$cat] as $g) {
                        // ↓ 下面沿用原来的卡片渲染
                ?>
                    <?php
                    $coverId  = (int) ($g['cover_id'] ?? 0);
                    $coverUrl = $coverId > 0 ? media_url($coverId) : '';
                    $link     = post_url($g);
                    ?>
                    <article class="post game-item">
                        <a class="game-thumb" href="<?= e($link) ?>" tabindex="-1" aria-hidden="true">
                            <?php if ($coverUrl !== ''): ?>
                                <img src="<?= e($coverUrl) ?>" alt="<?= e($g['title']) ?>" loading="lazy">
                            <?php else: ?>
                                <span class="ph">
                                    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                         stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                                        <rect x="2.5" y="7" width="19" height="10" rx="4"/>
                                        <circle cx="8" cy="12" r="1.1" fill="currentColor" stroke="none"/>
                                        <circle cx="16" cy="12" r="1.1" fill="currentColor" stroke="none"/>
                                        <path d="M11 15.2h2"/>
                                    </svg>
                                </span>
                            <?php endif; ?>
                        </a>
                        <div class="game-body">
                            <h2><a href="<?= e($link) ?>"><?= e($g['title']) ?></a></h2>
                            <p><?= e(post_excerpt($g, 60)) ?></p>
                            <div class="game-meta"><span>H5 小游戏</span></div>
                        </div>
                    </article>
                <?php }
                    echo '</div>';
                } ?>
            </div>

            <?php if (!empty($comment_post)): ?>
                <?php render('comments', [
                    'post'          => $comment_post,
                    'comments'      => $comments ?? [],
                    'comment_count' => $comment_count ?? 0,
                ]); ?>
            <?php endif; ?>
        </div>
    </div>
</main>
<?php require SYH_ROOT . '/templates/footer.php'; ?>
