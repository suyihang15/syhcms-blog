<?php
// 个人简历页：简介 + 时间线 + GitHub 仓库 + Steam 游戏 + 成就。
// 数据在 后台 → 站点设置 → 个人简历页 里填，这里只做展示。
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
$accent   = trim((string) setting('profile_accent'));
$accent   = preg_match('/^#[0-9a-fA-F]{3,8}$/', $accent) ? $accent : '';
$steamCount = (int) setting('profile_steam_count', '12');
if ($steamCount < 1) {
    $steamCount = 12; // 后台留空时照默认的来
}
$steamStyle = (string) setting('profile_steam_style', 'list') === 'grid' ? 'grid' : 'list';
$show = [
    'about'    => (string) setting('profile_show_about', '1') === '1',
    'timeline' => (string) setting('profile_show_timeline', '1') === '1',
    'steam'    => (string) setting('profile_show_steam', '1') === '1',
    'github'   => (string) setting('profile_show_github', '1') === '1',
    'achv'     => (string) setting('profile_show_achv', '1') === '1',
];
$titles = [
    'about'    => trim((string) setting('profile_sec_about', '关于我')) ?: '关于我',
    'timeline' => trim((string) setting('profile_sec_timeline', '一路走来')) ?: '一路走来',
    'steam'    => trim((string) setting('profile_sec_steam', '游戏时间')) ?: '游戏时间',
    'github'   => trim((string) setting('profile_sec_github', '开源项目')) ?: '开源项目',
    'achv'     => trim((string) setting('profile_sec_achv', '一些成就')) ?: '一些成就',
];

// 时间线/成就：一行一条，竖线分列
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

// —— GitHub：公开仓库，缓存 1 小时 ——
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
        $ghCount = (int) setting('profile_github_count', '6');
        $ghList = array_slice($ghList, 0, $ghCount > 0 ? $ghCount : 6);
    }
}

// —— Steam：API Key + SteamID64，缓存 1 小时 ——
$steam = null;
$steamGames = [];
$steamTotal = 0;
if ($steamId !== '' && $steamKey !== '') {
    $cache = SYH_ROOT . '/data/cache/profile-steam-' . md5($steamId) . '.json';
    if (!is_file($cache) || time() - filemtime($cache) > 3600) {
        $get = static function (string $url): ?array {
            $ctx = stream_context_create(['http' => ['timeout' => 10, 'ignore_errors' => true, 'header' => "User-Agent: syhcms-profile\r\n"]]);
            $body = @file_get_contents($url, false, $ctx);
            return is_string($body) ? json_decode($body, true) : null;
        };
        $sum = $get('https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=' . rawurlencode($steamKey)
            . '&steamids=' . rawurlencode($steamId));
        $own = $get('https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=' . rawurlencode($steamKey)
            . '&steamid=' . rawurlencode($steamId) . '&include_appinfo=1&include_played_free_games=1');
        // 最近运行过的游戏，用来显示「最后运行」
        $recent = $get('https://api.steampowered.com/IPlayerService/GetRecentlyPlayedGames/v1/?key=' . rawurlencode($steamKey)
            . '&steamid=' . rawurlencode($steamId) . '&count=50');
        $lastPlayed = [];
        foreach (($recent['response']['games'] ?? []) as $rg) {
            $lastPlayed[(int) $rg['appid']] = (int) $rg['rtime_last_played'];
        }
        if ($sum && $own && isset($own['response']['games'])) {
            $games = $own['response']['games'];
            usort($games, static fn($a, $b) => (int) ($b['playtime_forever'] ?? 0) <=> (int) ($a['playtime_forever'] ?? 0));
            @file_put_contents($cache, json_encode([
                'player' => $sum['response']['players'][0] ?? null,
                'total'  => (int) ($own['response']['game_count'] ?? count($games)),
                'games'  => array_slice($games, 0, 60),
                'last'   => $lastPlayed,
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
$lastPlayed = $st['last'] ?? [];
$steamGames = array_slice(array_filter($steamGames, static fn($g) => (int) ($g['playtime_forever'] ?? 0) > 0), 0, $steamCount);

require SYH_ROOT . '/templates/header.php';
?>
<style>
.pf{--pf-accent:<?= $accent !== '' ? $accent : 'var(--primary)' ?>}
.pf-top{margin-bottom:6px}
.pf-name{margin:0 0 6px;font-size:1.7rem;line-height:1.3;font-weight:600;letter-spacing:-.015em}
.pf-title{margin:0 0 10px;color:var(--text-muted);font-size:.95rem}
.pf-meta{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:.85rem;color:var(--text-muted)}
.pf-meta a{color:var(--text-secondary);text-decoration:none;border-bottom:1px solid var(--border)}
.pf-meta a:hover{color:var(--pf-accent);border-color:var(--pf-accent)}
.pf-tags{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.pf-sec{margin:34px 0 0}
.pf-sec h2{font-size:1.2rem;font-weight:600;letter-spacing:-.01em;margin:0 0 14px;padding-bottom:10px;border-bottom:1px solid var(--border)}
.pf-lede{color:var(--text-secondary);line-height:1.9;white-space:pre-line;margin:0}

/* 时间线：细线 + 小点，年份用等宽字体 */
.pf-timeline{position:relative;padding-left:22px;margin:0;list-style:none}
.pf-timeline::before{content:"";position:absolute;left:4px;top:9px;bottom:9px;width:1px;background:var(--border)}
.pf-tl-item{position:relative;padding:0 0 20px 4px}
.pf-tl-item:last-child{padding-bottom:0}
.pf-tl-item::before{content:"";position:absolute;left:-21px;top:8px;width:7px;height:7px;border-radius:50%;background:var(--pf-accent)}
.pf-tl-item[data-type="游戏"]::before{background:#e0562f}
.pf-tl-item[data-type="生活"]::before{background:#2e9e6b}
.pf-tl-item[data-type="工作"]::before{background:#8a63d2}
.pf-tl-head{display:flex;align-items:baseline;flex-wrap:wrap;gap:8px;margin:0 0 3px}
.pf-tl-year{font-family:var(--font-mono);font-size:.78rem;color:var(--text-muted);letter-spacing:.02em}
.pf-tl-head strong{font-size:.95rem;font-weight:600}
.pf-tl-type{font-size:.75rem;color:var(--text-muted)}
.pf-tl-desc{margin:0;color:var(--text-secondary);font-size:.88rem;line-height:1.75}

/* GitHub：像归档列表那样一行一条 */
.pf-repos{margin:0;padding:0;list-style:none}
.pf-repo{display:flex;align-items:baseline;gap:12px;padding:10px;margin:0 -10px;border-radius:10px;text-decoration:none;color:inherit;transition:background .2s}
.pf-repo:hover{background:var(--primary-light)}
.pf-repo-name{font-size:.95rem;font-weight:600;color:var(--pf-accent);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pf-repo-desc{flex:1;min-width:0;font-size:.85rem;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pf-repo-meta{flex:none;font-family:var(--font-mono);font-size:.75rem;color:var(--text-muted);white-space:nowrap}
.pf-repo-meta em{font-style:normal;color:var(--text-secondary)}

/* Steam：封面墙，卡片上只放封面，悬停才出名字和时长 */
.pf-steam-who{display:flex;align-items:center;gap:12px;margin-bottom:14px;font-size:.85rem;color:var(--text-muted)}
.pf-steam-who img{width:36px;height:36px;border-radius:50%}
.pf-steam-who strong{color:var(--text);font-weight:600}
.pf-steam-who a{margin-left:auto;color:var(--text-muted);text-decoration:none}
.pf-steam-who a:hover{color:var(--pf-accent)}
.pf-games{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:14px}
.pf-game{position:relative;display:block;text-decoration:none;color:#fff;min-width:0;border-radius:8px;overflow:hidden;border:1px solid var(--border);background:var(--bg-secondary);transition:border-color .2s,transform .2s}
.pf-game:hover{border-color:var(--border-hover);transform:translateY(-2px)}
.pf-game-cover{display:block;aspect-ratio:2/3;overflow:hidden}
.pf-game-cover img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .4s ease}
.pf-game:hover .pf-game-cover img{transform:scale(1.05)}
.pf-game::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 55%,rgba(0,0,0,.8) 100%);opacity:0;transition:opacity .2s;pointer-events:none}
.pf-game-name{position:absolute;left:10px;right:10px;bottom:26px;z-index:1;font-size:.8rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:0;transition:opacity .2s;text-shadow:0 1px 3px rgba(0,0,0,.7)}
.pf-game-hours{position:absolute;left:10px;bottom:10px;z-index:1;font-family:var(--font-mono);font-size:.68rem;color:rgba(255,255,255,.85);opacity:0;transition:opacity .2s;text-shadow:0 1px 3px rgba(0,0,0,.7)}
.pf-game:hover::after,.pf-game:hover .pf-game-name,.pf-game:hover .pf-game-hours{opacity:1}
@media (hover:none){
  .pf-game::after,.pf-game-name,.pf-game-hours{opacity:1}
}

/* 列表样式：照 Steam 库的样子，一行一款 */
.pf-slist{display:grid;gap:10px}
.pf-row{display:flex;align-items:center;gap:16px;padding:10px 14px 10px 10px;border-radius:var(--radius-sm);background:var(--bg-secondary);border:1px solid var(--border);text-decoration:none;color:inherit;transition:border-color .2s,background .2s,transform .2s}
.pf-row:hover{border-color:var(--border-hover);background:var(--bg-card-solid);transform:translateY(-1px)}
.pf-row img{flex:none;width:172px;height:80px;object-fit:cover;border-radius:8px;background:var(--bg-card-solid);border:1px solid var(--border)}
.pf-row-info{min-width:0;flex:1}
.pf-row-name{display:block;font-size:.95rem;font-weight:600;color:var(--text);margin-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pf-row:hover .pf-row-name{color:var(--pf-accent)}
.pf-row-meta{display:block;font-size:.78rem;color:var(--text-muted)}
.pf-row-meta b{font-weight:600;color:var(--text-secondary);font-family:var(--font-mono)}
@media (max-width:640px){
  .pf-row{gap:12px}
  .pf-row img{width:112px;height:52px}
}

/* 成就：也是列表，一行一条 */
.pf-achv{margin:0;padding:0;list-style:none}
.pf-achv li{display:flex;gap:14px;padding:12px 0;border-bottom:1px solid var(--border)}
.pf-achv li:last-child{border-bottom:0;padding-bottom:0}
.pf-achv-year{flex:none;width:3.4rem;font-family:var(--font-mono);font-size:.78rem;color:var(--pf-accent);padding-top:3px}
.pf-achv-body{min-width:0}
.pf-achv-title{font-size:.92rem;font-weight:600;margin:0 0 2px}
.pf-achv-desc{font-size:.85rem;color:var(--text-muted);margin:0;line-height:1.7}

@media (max-width:640px){
  .pf-name{font-size:1.45rem}
  .pf-games{grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:14px 10px}
  .pf-repo{flex-wrap:wrap;gap:2px 10px}
  .pf-repo-desc{flex-basis:100%;order:3}
  .pf-repo-meta{margin-left:auto}
}
</style>
<main class="site-main" id="content">
    <div class="content-with-sidebar">
        <div class="content-area pf">
            <nav class="breadcrumbs" aria-label="面包屑导航">
                <a href="/" class="breadcrumb-home">首页</a>
                <span class="breadcrumb-sep">/</span>
                <span class="breadcrumb-current"><?= e($page['title']) ?></span>
            </nav>

            <article id="post-<?= (int) $page['id'] ?>" class="post page">
                <header class="pf-top">
                    <h1 class="pf-name"><?= e($pfName) ?></h1>
                    <?php if ($pfTitle !== ''): ?><p class="pf-title"><?= e($pfTitle) ?></p><?php endif; ?>
                    <div class="pf-meta">
                        <?php if ($pfLoc !== ''): ?><span><?= e($pfLoc) ?></span><?php endif; ?>
                        <?php if ($pfMail !== ''): ?><span><a href="mailto:<?= e($pfMail) ?>"><?= e($pfMail) ?></a></span><?php endif; ?>
                        <?php if ($ghUser !== ''): ?><span><a href="https://github.com/<?= e($ghUser) ?>" target="_blank" rel="noopener">github.com/<?= e($ghUser) ?></a></span><?php endif; ?>
                        <?php if ($steam !== null && !empty($steam['profileurl'])): ?><span><a href="<?= e((string) $steam['profileurl']) ?>" target="_blank" rel="noopener">Steam</a></span><?php endif; ?>
                    </div>
                    <?php if ($pfSkills): ?>
                    <div class="pf-tags">
                        <?php foreach ($pfSkills as $skill): ?><span class="post-tag"><?= e($skill) ?></span><?php endforeach; ?>
                    </div>
                    <?php endif; ?>
                </header>

                <?php if ($show['about'] && ($pfIntro !== '' || trim((string) $page['content']) !== '')): ?>
                <section class="pf-sec">
                    <h2><?= e($titles['about']) ?></h2>
                    <?php if ($pfIntro !== ''): ?><p class="pf-lede"><?= e($pfIntro) ?></p><?php endif; ?>
                    <?php if (trim((string) $page['content']) !== ''): ?>
                    <div class="entry-content"><?= content_html((string) $page['content']) ?></div>
                    <?php endif; ?>
                </section>
                <?php endif; ?>

                <?php if ($show['timeline'] && $timeline): ?>
                <section class="pf-sec">
                    <h2><?= e($titles['timeline']) ?></h2>
                    <ol class="pf-timeline">
                        <?php foreach ($timeline as [$year, $tlTitle, $desc, $type]): ?>
                        <li class="pf-tl-item" data-type="<?= e($type) ?>">
                            <p class="pf-tl-head">
                                <span class="pf-tl-year"><?= e($year) ?></span>
                                <strong><?= e($tlTitle) ?></strong>
                                <?php if ($type !== ''): ?><span class="pf-tl-type">· <?= e($type) ?></span><?php endif; ?>
                            </p>
                            <?php if ($desc !== ''): ?><p class="pf-tl-desc"><?= e($desc) ?></p><?php endif; ?>
                        </li>
                        <?php endforeach; ?>
                    </ol>
                </section>
                <?php endif; ?>

                <?php if ($show['github'] && $ghList): ?>
                <section class="pf-sec">
                    <h2><?= e($titles['github']) ?></h2>
                    <ul class="pf-repos">
                        <?php foreach ($ghList as $repo): ?>
                        <li>
                            <a class="pf-repo" href="<?= e((string) $repo['html_url']) ?>" target="_blank" rel="noopener">
                                <span class="pf-repo-name"><?= e((string) $repo['name']) ?></span>
                                <span class="pf-repo-desc"><?= e((string) ($repo['description'] ?: '暂无简介')) ?></span>
                                <span class="pf-repo-meta"><?php if (!empty($repo['language'])): ?><em><?= e((string) $repo['language']) ?></em> · <?php endif; ?>★ <?= (int) $repo['stargazers_count'] ?></span>
                            </a>
                        </li>
                        <?php endforeach; ?>
                    </ul>
                </section>
                <?php endif; ?>

                <?php if ($show['steam'] && $steamGames): ?>
                <section class="pf-sec">
                    <h2><?= e($titles['steam']) ?></h2>
                    <div class="pf-steam-who">
                        <?php if (!empty($steam['avatarfull'])): ?><img src="<?= e((string) $steam['avatarfull']) ?>" alt="" loading="lazy"><?php endif; ?>
                        <span><strong><?= e((string) ($steam['personaname'] ?? 'Steam')) ?></strong> · 库里 <?= (int) $steamTotal ?> 款游戏</span>
                        <?php if (!empty($steam['profileurl'])): ?>
                        <a href="<?= e((string) $steam['profileurl']) ?>" target="_blank" rel="noopener">查看全部</a>
                        <?php endif; ?>
                    </div>
                    <?php if ($steamStyle === 'grid'): ?>
                    <div class="pf-games">
                        <?php foreach ($steamGames as $g):
                            $appid = (int) $g['appid'];
                            $min = (int) $g['playtime_forever'];
                            $hours = $min >= 60 ? rtrim(rtrim(number_format($min / 60, 1), '0'), '.') . ' 小时' : $min . ' 分钟';
                            $cover = 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/' . $appid . '/header.jpg';
                            $fallback = 'https://cdn.cloudflare.steamstatic.com/steam/apps/' . $appid . '/header.jpg';
                        ?>
                        <?php $poster = 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/' . $appid . '/library_600x900.jpg'; ?>
                        <a class="pf-game" href="https://store.steampowered.com/app/<?= $appid ?>/" target="_blank" rel="noopener" title="<?= e((string) $g['name']) ?>">
                            <span class="pf-game-cover"><img src="<?= $poster ?>" alt="<?= e((string) $g['name']) ?>" loading="lazy" onerror="this.onerror=null;this.src='<?= $cover ?>'"></span>
                            <span class="pf-game-name"><?= e((string) $g['name']) ?></span>
                            <span class="pf-game-hours"><?= e($hours) ?></span>
                        </a>
                        <?php endforeach; ?>
                    </div>
                    <?php else: ?>
                    <div class="pf-slist">
                        <?php foreach ($steamGames as $g):
                            $appid = (int) $g['appid'];
                            $min = (int) $g['playtime_forever'];
                            $hours = $min >= 60 ? rtrim(rtrim(number_format($min / 60, 1), '0'), '.') . ' 小时' : $min . ' 分钟';
                            $cover = 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/' . $appid . '/header.jpg';
                            $fallback = 'https://cdn.cloudflare.steamstatic.com/steam/apps/' . $appid . '/header.jpg';
                        ?>
                        <a class="pf-row" href="https://store.steampowered.com/app/<?= $appid ?>/" target="_blank" rel="noopener" title="<?= e((string) $g['name']) ?>">
                            <img src="<?= $cover ?>" alt="" loading="lazy" onerror="this.onerror=null;this.src='<?= $fallback ?>'">
                            <span class="pf-row-info">
                                <span class="pf-row-name"><?= e((string) $g['name']) ?></span>
                                <span class="pf-row-meta">总游戏时间 <b><?= e($hours) ?></b><?php if (!empty($lastPlayed[$appid])): ?> · 最后运行 <b><?= e(date('Y年n月j日', (int) $lastPlayed[$appid])) ?></b><?php endif; ?></span>
                            </span>
                        </a>
                        <?php endforeach; ?>
                    </div>
                    <?php endif; ?>
                </section>
                <?php endif; ?>

                <?php if ($show['achv'] && $achievements): ?>
                <section class="pf-sec">
                    <h2><?= e($titles['achv']) ?></h2>
                    <ul class="pf-achv">
                        <?php foreach ($achievements as [$year, $achTitle, $achDesc]): ?>
                        <li>
                            <span class="pf-achv-year"><?= e($year) ?></span>
                            <div class="pf-achv-body">
                                <p class="pf-achv-title"><?= e($achTitle) ?></p>
                                <?php if ($achDesc !== ''): ?><p class="pf-achv-desc"><?= e($achDesc) ?></p><?php endif; ?>
                            </div>
                        </li>
                        <?php endforeach; ?>
                    </ul>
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
