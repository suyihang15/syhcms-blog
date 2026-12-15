<?php
// 个人简历页：简介 + 成长时间线 + GitHub 仓库 + Steam 游戏记录 + 成就徽章。
// 内容都在 后台 → 站点设置 → 个人简历 里改，这里只管展示。
/** @var array $page */

$pfName   = trim((string) setting('profile_name')) ?: site_name();
$pfTitle  = trim((string) setting('profile_title_line'));
$pfIntro  = trim((string) setting('profile_intro_text'));
$pfAvatar = trim((string) setting('profile_avatar'));
$pfLoc    = trim((string) setting('profile_location'));
$pfMail   = trim((string) setting('profile_email'));
$pfSkills = array_filter(array_map('trim', explode(',', (string) setting('profile_skills'))));
$ghUser   = trim((string) setting('profile_github_user'));
$steamId  = trim((string) setting('profile_steam_id'));
$steamKey = trim((string) setting('profile_steam_key'));

// 时间线/成就：一行一条，用竖线分列 —— 年份|标题|描述|类别
$readLines = static function (string $text, int $cols): array {
    $out = [];
    foreach (preg_split('/\r?\n/', $text) as $line) {
        $line = trim($line);
        if ($line === '') {
            continue;
        }
        $parts = array_map('trim', explode('|', $line));
        if (count($parts) >= 2) {
            $out[] = array_pad($parts, $cols, '');
        }
    }
    return $out;
};
$timeline     = $readLines((string) setting('profile_timeline'), 4);
$achievements = $readLines((string) setting('profile_achievements'), 3);
usort($timeline, static fn($a, $b) => strcmp($b[0], $a[0]));

// —— GitHub 仓库 ——
$ghList = [];
if ($ghUser !== '') {
    $cache = SYH_ROOT . '/data/cache/profile-github-' . md5($ghUser) . '.json';
    if (!is_file($cache) || time() - filemtime($cache) > 3600) {
        $headers = "User-Agent: syhcms-profile\r\nAccept: application/vnd.github+json\r\n";
        $ghTok = trim((string) setting('profile_github_token'));
        if ($ghTok !== '') {
            $headers .= 'Authorization: Bearer ' . $ghTok . "\r\n";
        }
        $ctx = stream_context_create(['http' => ['header' => $headers, 'timeout' => 6, 'ignore_errors' => true]]);
        $body = @file_get_contents('https://api.github.com/users/' . rawurlencode($ghUser) . '/repos?per_page=100&sort=pushed', false, $ctx);
        if (is_string($body) && str_starts_with(ltrim($body), '[')) {
            @file_put_contents($cache, $body);
        }
    }
    if (is_file($cache)) {
        $raw = json_decode((string) file_get_contents($cache), true) ?: [];
        foreach ($raw as $repo) {
            if (empty($repo['fork'])) {
                $ghList[] = $repo;
            }
        }
        usort($ghList, static fn($a, $b) => [$b['stargazers_count'], (string) $b['pushed_at']]
            <=> [$a['stargazers_count'], (string) $a['pushed_at']]);
        $ghList = array_slice($ghList, 0, max(1, (int) setting('profile_github_count', '6')));
    }
}

// —— Steam ——
$steam = null;
$steamGames = [];
$steamTotal = 0;
if ($steamId !== '' && $steamKey !== '') {
    $cache = SYH_ROOT . '/data/cache/profile-steam-' . md5($steamId) . '.json';
    if (!is_file($cache) || time() - filemtime($cache) > 3600) {
        $get = static function (string $url): ?array {
            $ctx = stream_context_create(['http' => ['timeout' => 8, 'ignore_errors' => true, 'header' => "User-Agent: syhcms-profile\r\n"]]);
            $body = @file_get_contents($url, false, $ctx);
            return is_string($body) ? json_decode($body, true) : null;
        };
        $sum = $get('https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=' . rawurlencode($steamKey)
            . '&steamids=' . rawurlencode($steamId));
        $own = $get('https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=' . rawurlencode($steamKey)
            . '&steamid=' . rawurlencode($steamId) . '&include_appinfo=1&include_played_free_games=1');
        if ($sum && $own && isset($own['response']['games'])) {
            $games = $own['response']['games'];
            usort($games, static fn($a, $b) => (int) ($b['playtime_forever'] ?? 0) <=> (int) ($a['playtime_forever'] ?? 0));
            @file_put_contents($cache, json_encode([
                'player' => $sum['response']['players'][0] ?? null,
                'total'  => (int) ($own['response']['game_count'] ?? count($games)),
                'games'  => array_slice($games, 0, 12),
            ], JSON_UNESCAPED_UNICODE));
        }
    }
    if (is_file($cache)) {
        $st = json_decode((string) file_get_contents($cache), true) ?: [];
        $steam = $st['player'] ?? null;
        $steamGames = $st['games'] ?? [];
        $steamTotal = (int) ($st['total'] ?? 0);
    }
}

require SYH_ROOT . '/templates/header.php';
?>
<style>
/* 简历页样式：只用主题变量，明暗模式自动跟随 */
.pf-hero{display:flex;gap:20px;align-items:center;flex-wrap:wrap;padding:26px;border-radius:var(--radius-lg);background:var(--bg-card-solid);border:1px solid var(--border);box-shadow:var(--shadow-sm);margin-bottom:8px}
.pf-avatar,.pf-avatar-fallback{width:96px;height:96px;border-radius:50%;flex:none}
.pf-avatar{object-fit:cover;border:2px solid var(--border)}
.pf-avatar-fallback{display:flex;align-items:center;justify-content:center;font-size:2rem;font-weight:600;color:#fff;background:var(--primary)}
.pf-hero-main{flex:1;min-width:220px}
.pf-hero-name{margin:0;font-size:1.6rem;line-height:1.3}
.pf-hero-title{margin:4px 0 10px;color:var(--text-muted);font-size:.92rem}
.pf-hero-meta{display:flex;flex-wrap:wrap;gap:8px 16px;font-size:.85rem;color:var(--text-secondary)}
.pf-hero-meta a{color:inherit;text-decoration:none;border-bottom:1px dashed var(--border)}
.pf-skills{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.pf-skill{padding:4px 12px;border-radius:var(--radius-full);font-size:.8rem;background:var(--primary-light);color:var(--primary)}
.pf-section{margin:32px 0 0}
.pf-section h2{font-size:1.15rem;margin:0 0 16px;display:flex;align-items:center;gap:10px}
.pf-section h2::before{content:"";width:4px;height:18px;border-radius:2px;background:var(--primary)}
.pf-intro{color:var(--text-secondary);line-height:1.9;white-space:pre-line}

/* 时间线 */
.pf-timeline{position:relative;padding-left:26px;margin:0;list-style:none}
.pf-timeline::before{content:"";position:absolute;left:7px;top:6px;bottom:6px;width:2px;background:var(--border)}
.pf-tl-item{position:relative;padding:0 0 22px 6px}
.pf-tl-item:last-child{padding-bottom:0}
.pf-tl-item::before{content:"";position:absolute;left:-24px;top:5px;width:12px;height:12px;border-radius:50%;background:var(--primary);box-shadow:0 0 0 3px var(--bg-card-solid)}
.pf-tl-item[data-type="游戏"]::before{background:#e0562f}
.pf-tl-item[data-type="生活"]::before{background:#2e9e6b}
.pf-tl-item[data-type="工作"]::before{background:#8a63d2}
.pf-tl-year{font-weight:600;font-size:.95rem;margin-right:8px}
.pf-tl-tag{font-size:.72rem;padding:1px 8px;border-radius:var(--radius-full);border:1px solid var(--border);color:var(--text-muted);margin-right:6px}
.pf-tl-title{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px;margin:0 0 4px}
.pf-tl-desc{margin:0;color:var(--text-secondary);font-size:.9rem;line-height:1.7}

/* GitHub 仓库 */
.pf-repos{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}
.pf-repo{display:block;padding:16px;border-radius:var(--radius-sm);background:var(--bg-card-solid);border:1px solid var(--border);text-decoration:none;color:inherit;transition:.18s}
.pf-repo:hover{border-color:var(--border-hover);box-shadow:var(--shadow-sm);transform:translateY(-2px)}
.pf-repo-name{font-weight:600;color:var(--primary);margin:0 0 6px;font-size:.95rem;word-break:break-all}
.pf-repo-desc{margin:0 0 10px;color:var(--text-secondary);font-size:.82rem;line-height:1.6;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pf-repo-meta{display:flex;gap:12px;font-size:.75rem;color:var(--text-muted)}

/* Steam */
.pf-steam{display:flex;gap:18px;flex-wrap:wrap;padding:20px;border-radius:var(--radius);background:var(--bg-card-solid);border:1px solid var(--border)}
.pf-steam-user{display:flex;gap:14px;align-items:center;min-width:200px;flex:1}
.pf-steam-user img{width:64px;height:64px;border-radius:50%;border:2px solid var(--border)}
.pf-steam-name{font-weight:600;margin:0 0 4px}
.pf-steam-sub{font-size:.82rem;color:var(--text-muted);margin:0}
.pf-games{flex:1 1 100%;display:grid;gap:8px}
.pf-game{display:flex;align-items:center;gap:10px;font-size:.85rem}
.pf-game-name{flex:0 0 42%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pf-game-bar{flex:1;height:6px;border-radius:3px;background:var(--primary-light);overflow:hidden}
.pf-game-bar i{display:block;height:100%;background:var(--primary);border-radius:3px}
.pf-game-hours{flex:none;width:70px;text-align:right;color:var(--text-muted);font-variant-numeric:tabular-nums}

/* 成就 */
.pf-achv{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}
.pf-achv-item{padding:14px 16px;border-radius:var(--radius-sm);background:var(--bg-card-solid);border:1px dashed var(--border)}
.pf-achv-year{font-size:.72rem;color:var(--primary);font-weight:600;letter-spacing:.05em}
.pf-achv-title{margin:4px 0;font-weight:600;font-size:.92rem}
.pf-achv-desc{margin:0;font-size:.8rem;color:var(--text-muted);line-height:1.6}

@media (max-width:640px){
  .pf-hero{padding:18px}
  .pf-avatar,.pf-avatar-fallback{width:72px;height:72px}
  .pf-game-name{flex-basis:50%}
  .pf-game-hours{width:56px}
}
</style>
<main class="site-main" id="content">
    <div class="content-with-sidebar">
        <div class="content-area">
            <nav class="breadcrumbs" aria-label="面包屑导航">
                <a href="/" class="breadcrumb-home">首页</a>
                <span class="breadcrumb-sep">/</span>
                <span class="breadcrumb-current"><?= e($page['title']) ?></span>
            </nav>

            <article id="post-<?= (int) $page['id'] ?>" class="post page">
                <div class="pf-hero">
                    <?php if ($pfAvatar !== ''): ?>
                    <img class="pf-avatar" src="<?= e($pfAvatar) ?>" alt="<?= e($pfName) ?>" loading="lazy">
                    <?php else: ?>
                    <div class="pf-avatar-fallback"><?= e(mb_substr($pfName, 0, 1)) ?></div>
                    <?php endif; ?>
                    <div class="pf-hero-main">
                        <h1 class="pf-hero-name"><?= e($pfName) ?></h1>
                        <?php if ($pfTitle !== ''): ?><p class="pf-hero-title"><?= e($pfTitle) ?></p><?php endif; ?>
                        <div class="pf-hero-meta">
                            <?php if ($pfLoc !== ''): ?><span><?= e($pfLoc) ?></span><?php endif; ?>
                            <?php if ($pfMail !== ''): ?><span><a href="mailto:<?= e($pfMail) ?>"><?= e($pfMail) ?></a></span><?php endif; ?>
                            <?php if ($ghUser !== ''): ?><span><a href="https://github.com/<?= e($ghUser) ?>" target="_blank" rel="noopener">GitHub / <?= e($ghUser) ?></a></span><?php endif; ?>
                            <?php if ($steam !== null && !empty($steam['profileurl'])): ?><span><a href="<?= e((string) $steam['profileurl']) ?>" target="_blank" rel="noopener">Steam 主页</a></span><?php endif; ?>
                        </div>
                        <?php if ($pfSkills): ?>
                        <div class="pf-skills">
                            <?php foreach ($pfSkills as $skill): ?><span class="pf-skill"><?= e($skill) ?></span><?php endforeach; ?>
                        </div>
                        <?php endif; ?>
                    </div>
                </div>

                <?php if ($pfIntro !== '' || trim((string) $page['content']) !== ''): ?>
                <section class="pf-section">
                    <h2>关于我</h2>
                    <?php if ($pfIntro !== ''): ?><div class="pf-intro"><?= e($pfIntro) ?></div><?php endif; ?>
                    <?php if (trim((string) $page['content']) !== ''): ?>
                    <div class="entry-content"><?= content_html((string) $page['content']) ?></div>
                    <?php endif; ?>
                </section>
                <?php endif; ?>

                <?php if ($timeline): ?>
                <section class="pf-section">
                    <h2>一路走来</h2>
                    <ol class="pf-timeline">
                        <?php foreach ($timeline as [$year, $title, $desc, $type]): ?>
                        <li class="pf-tl-item" data-type="<?= e($type) ?>">
                            <p class="pf-tl-title">
                                <span class="pf-tl-year"><?= e($year) ?></span>
                                <?php if ($type !== ''): ?><span class="pf-tl-tag"><?= e($type) ?></span><?php endif; ?>
                                <strong><?= e($title) ?></strong>
                            </p>
                            <?php if ($desc !== ''): ?><p class="pf-tl-desc"><?= e($desc) ?></p><?php endif; ?>
                        </li>
                        <?php endforeach; ?>
                    </ol>
                </section>
                <?php endif; ?>

                <?php if ($ghList): ?>
                <section class="pf-section">
                    <h2>开源项目</h2>
                    <div class="pf-repos">
                        <?php foreach ($ghList as $repo): ?>
                        <a class="pf-repo" href="<?= e((string) $repo['html_url']) ?>" target="_blank" rel="noopener">
                            <p class="pf-repo-name"><?= e((string) $repo['name']) ?></p>
                            <p class="pf-repo-desc"><?= e((string) ($repo['description'] ?: '暂无简介')) ?></p>
                            <span class="pf-repo-meta">
                                <?php if (!empty($repo['language'])): ?><span>● <?= e((string) $repo['language']) ?></span><?php endif; ?>
                                <span>★ <?= (int) $repo['stargazers_count'] ?></span>
                                <span>Fork <?= (int) $repo['forks_count'] ?></span>
                            </span>
                        </a>
                        <?php endforeach; ?>
                    </div>
                </section>
                <?php endif; ?>

                <?php if ($steam !== null): ?>
                <section class="pf-section">
                    <h2>游戏时间</h2>
                    <div class="pf-steam">
                        <div class="pf-steam-user">
                            <?php if (!empty($steam['avatarfull'])): ?><img src="<?= e((string) $steam['avatarfull']) ?>" alt="" loading="lazy"><?php endif; ?>
                            <div>
                                <p class="pf-steam-name"><?= e((string) ($steam['personaname'] ?? 'Steam')) ?></p>
                                <p class="pf-steam-sub">共 <?= (int) $steamTotal ?> 款游戏</p>
                            </div>
                        </div>
                        <?php
                        $maxMin = 0;
                        foreach ($steamGames as $g) {
                            $maxMin = max($maxMin, (int) ($g['playtime_forever'] ?? 0));
                        }
                        ?>
                        <div class="pf-games">
                            <?php foreach ($steamGames as $g):
                                $min = (int) ($g['playtime_forever'] ?? 0);
                                if ($min <= 0) {
                                    continue;
                                }
                                $pct = $maxMin > 0 ? max(2, (int) round($min / $maxMin * 100)) : 0;
                            ?>
                            <div class="pf-game">
                                <span class="pf-game-name"><?= e((string) $g['name']) ?></span>
                                <span class="pf-game-bar"><i style="width:<?= $pct ?>%"></i></span>
                                <span class="pf-game-hours"><?= round($min / 60, 1) ?> h</span>
                            </div>
                            <?php endforeach; ?>
                        </div>
                    </div>
                </section>
                <?php endif; ?>

                <?php if ($achievements): ?>
                <section class="pf-section">
                    <h2>一些成就</h2>
                    <div class="pf-achv">
                        <?php foreach ($achievements as [$year, $achTitle, $achDesc]): ?>
                        <div class="pf-achv-item">
                            <span class="pf-achv-year"><?= e($year) ?></span>
                            <p class="pf-achv-title"><?= e($achTitle) ?></p>
                            <?php if ($achDesc !== ''): ?><p class="pf-achv-desc"><?= e($achDesc) ?></p><?php endif; ?>
                        </div>
                        <?php endforeach; ?>
                    </div>
                </section>
                <?php endif; ?>
            </article>

            <?php if ($page['comment_status'] === 'open' || $comment_count > 0): ?>
                <?php render('comments', ['post' => $page, 'comments' => $comments, 'comment_count' => $comment_count]); ?>
            <?php endif; ?>
        </div>
    </div>
</main>
<?php require SYH_ROOT . '/templates/footer.php'; ?>
