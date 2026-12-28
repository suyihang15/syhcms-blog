<?php
// 处理首页、文章、搜索、归档、RSS 和评论等前台逻辑。
declare(strict_types=1);

final class Frontend
{
    private int $perPage = 10;
    private array $page = [];

    public function __construct()
    {
        $this->perPage = max(1, (int) setting('posts_per_page', 10));
    }

    public function dispatch(string $path, string $method): void
    {
        if (!in_array($method, ['GET', 'HEAD'], true)) {
            http_response_code(405);
            header('Allow: GET, HEAD');
            exit('Method Not Allowed');
        }

        $bare = '/' . trim($path, '/');

        if ($bare === '/feed' || $bare === '/feed/rss' || $bare === '/rss') {
            $this->feed('rss');
            return;
        }
        if ($bare === '/feed/atom' || $bare === '/atom') {
            $this->feed('atom');
            return;
        }
        // 兼容老 WordPress 及常见订阅地址，避免订阅器抓到 HTML 首页
        if (in_array($bare, ['/feed.xml', '/rss.xml', '/atom.xml', '/index.php/feed', '/wp-feed'], true)
            || (isset($_GET['feed']) && $path === '/')) {
            $wantAtom = isset($_GET['feed']) ? stripos((string) $_GET['feed'], 'atom') !== false : $bare === '/atom.xml';
            redirect(site_url() . ($wantAtom ? '/feed/atom/' : '/feed/'), 301);
        }
        if ($bare === '/comments/feed') {
            $this->commentFeed();
            return;
        }
        if ($bare === '/sitemap.xml' || $bare === '/sitemap_index.xml' || $bare === '/wp-sitemap.xml') {
            $this->sitemap();
            return;
        }
        if ($bare === '/robots.txt') {
            $this->robots();
            return;
        }
        if ($bare === '/favicon.ico') {
            $icon = site_icon_url();
            if ($icon !== '') {
                redirect($icon, 301);
            }
            http_response_code(404);
            exit;
        }

        if ($path === '/') {
            if (isset($_GET['s'])) {
                $this->search();
                return;
            }
            $this->home(1);
            return;
        }

        if (preg_match('#^/page/(\d+)/$#', $path, $m)) {
            // 搜索分页走 /page/n/?s=…，这里不能直接当首页翻页处理。
            if (isset($_GET['s'])) {
                $this->search(max(1, (int) $m[1]));
                return;
            }
            $this->home(max(1, (int) $m[1]));
            return;
        }

        if (preg_match('#^/category/(.+?)(?:/page/(\d+))?/$#', $path, $m)) {
            $this->taxonomy('category', explode('/', trim($m[1], '/')), (int) ($m[2] ?? 1));
            return;
        }

        if (preg_match('#^/tag/([^/]+)(?:/page/(\d+))?/$#', $path, $m)) {
            $this->taxonomy('post_tag', [rawurldecode($m[1])], (int) ($m[2] ?? 1));
            return;
        }

        if (preg_match('#^/author/([^/]+)(?:/page/(\d+))?/$#', $path, $m)) {
            $this->author(rawurldecode($m[1]), (int) ($m[2] ?? 1));
            return;
        }

        if (preg_match('#^/(\d{4})(?:/(\d{2}))?(?:/(\d{2}))?(?:/page/(\d+))?/$#', $path, $m)) {
            $this->dateArchive($m[1], $m[2] ?? '', $m[3] ?? '', (int) ($m[4] ?? 1));
            return;
        }

        if ($path === '/links/' || $path === '/友情链接/') {
            $page = DB::one("SELECT * FROM posts WHERE type = 'page' AND status = 'publish' AND template = 'page-links.php' ORDER BY menu_order, id LIMIT 1");
            if ($page) {
                $this->page($page);
                return;
            }
        }

        if ($path === '/game/') {
            $this->gamesIndex();
            return;
        }

        if (preg_match('#^/game/([^/]+)/$#', $path, $m)) {
            $this->gameShow(rawurldecode($m[1]));
            return;
        }

        if (preg_match('#^/([^/]+)/$#', $path, $m)) {
            $slug = rawurldecode($m[1]);
            $post = DB::one("SELECT * FROM posts WHERE type = 'post' AND status = 'publish' AND slug = ? LIMIT 1", [$slug]);
            if ($post) {
                $this->single($post);
                return;
            }
            $page = DB::one("SELECT * FROM posts WHERE type = 'page' AND status = 'publish' AND slug = ? LIMIT 1", [$slug]);
            if ($page) {
                $this->page($page);
                return;
            }
            // 兼容旧版中文 slug：数据库里可能仍保留百分号编码。
            $encoded = rawurlencode($slug);
            if ($encoded !== $slug) {
                $post = DB::one("SELECT * FROM posts WHERE type = 'post' AND status = 'publish' AND slug = ? LIMIT 1", [$encoded]);
                if ($post) {
                    $this->single($post);
                    return;
                }
            }
        }

        $this->notFound();
    }

    private function home(int $paged): void
    {
        $total = (int) DB::val("SELECT COUNT(*) FROM posts WHERE type = 'post' AND status = 'publish'", [], 0);
        $pages = max(1, (int) ceil($total / $this->perPage));
        if ($paged > $pages) {
            $this->notFound();
            return;
        }
        $offset = ($paged - 1) * $this->perPage;
        $posts  = DB::all(
            "SELECT * FROM posts WHERE type = 'post' AND status = 'publish' ORDER BY sticky DESC, updated_at DESC, id DESC LIMIT ? OFFSET ?",
            [$this->perPage, $offset]
        );
        $this->renderPage('home', [
            'title'       => '',
            'description' => site_description(),
            'body_class'  => 'home blog',
            'canonical'   => $paged > 1 ? abs_url('page/' . $paged . '/') : site_url() . '/',
            'posts'       => $posts,
            'paged'       => $paged,
            'total_pages' => $pages,
        ]);
    }

    private function taxonomy(string $taxonomy, array $segments, int $paged): void
    {
        $term = $this->findTerm($taxonomy, $segments);
        if (!$term) {
            $this->notFound();
            return;
        }
        $total = (int) DB::val(
            "SELECT COUNT(*) FROM posts p JOIN post_terms pt ON pt.post_id = p.id WHERE pt.term_id = ? AND p.type = 'post' AND p.status = 'publish'",
            [(int) $term['id']],
            0
        );
        $pages  = max(1, (int) ceil($total / $this->perPage));
        if ($paged > $pages) {
            $this->notFound();
            return;
        }
        $paged = max(1, $paged);
        $offset = ($paged - 1) * $this->perPage;
        $posts  = DB::all(
            "SELECT p.* FROM posts p JOIN post_terms pt ON pt.post_id = p.id
             WHERE pt.term_id = ? AND p.type = 'post' AND p.status = 'publish'
             ORDER BY p.updated_at DESC, p.id DESC LIMIT ? OFFSET ?",
            [(int) $term['id'], $this->perPage, $offset]
        );
        $isTag = $taxonomy === 'post_tag';
        $label = ($isTag ? '标签：' : '分类：') . $term['name'];
        $this->renderPage('archive', [
            'title'       => $label,
            'description' => trim((string) $term['description']) !== '' ? (string) $term['description'] : $label . ' · ' . site_name(),
            'body_class'  => 'archive ' . ($isTag ? 'tag' : 'category') . ' term-' . $term['id'],
            'canonical'   => abs_url(term_path($term) . '/' . ($paged > 1 ? 'page/' . $paged . '/' : '')),
            'heading'     => $label,
            'term'        => $term,
            'posts'       => $posts,
            'paged'       => $paged,
            'total_pages' => $pages,
            'base_url'    => term_url($term),
        ]);
    }

    private function author(string $login, int $paged): void
    {
        $user = DB::one('SELECT * FROM users WHERE login = ?', [$login]);
        if (!$user) {
            $this->notFound();
            return;
        }
        $total = (int) DB::val(
            "SELECT COUNT(*) FROM posts WHERE type = 'post' AND status = 'publish' AND author_id = ?",
            [(int) $user['id']],
            0
        );
        if ($total === 0) {
            $this->notFound();
            return;
        }
        $pages  = max(1, (int) ceil($total / $this->perPage));
        if ($paged > $pages) {
            $this->notFound();
            return;
        }
        $paged = max(1, $paged);
        $offset = ($paged - 1) * $this->perPage;
        $posts  = DB::all(
            "SELECT * FROM posts WHERE type = 'post' AND status = 'publish' AND author_id = ? ORDER BY updated_at DESC, id DESC LIMIT ? OFFSET ?",
            [(int) $user['id'], $this->perPage, $offset]
        );
        $name = $user['display_name'] !== '' ? $user['display_name'] : $user['login'];
        $this->renderPage('archive', [
            'title'       => '作者：' . $name,
            'description' => '作者：' . $name . ' · ' . site_name(),
            'body_class'  => 'archive author',
            'canonical'   => abs_url('author/' . rawurlencode((string) $user['login']) . '/' . ($paged > 1 ? 'page/' . $paged . '/' : '')),
            'heading'     => '作者：' . $name,
            'posts'       => $posts,
            'paged'       => $paged,
            'total_pages' => $pages,
            'base_url'    => author_url($user),
        ]);
    }

    private function dateArchive(string $year, string $month, string $day, int $paged): void
    {
        $like = $year . '-' . ($month !== '' ? $month : '') . ($day !== '' ? '-' . $day : '');
        $total = (int) DB::val(
            "SELECT COUNT(*) FROM posts WHERE type = 'post' AND status = 'publish' AND created_at LIKE ?",
            [$like . '%'],
            0
        );
        if ($total === 0) {
            $this->notFound();
            return;
        }
        $pages  = max(1, (int) ceil($total / $this->perPage));
        if ($paged > $pages) {
            $this->notFound();
            return;
        }
        $paged = max(1, $paged);
        $offset = ($paged - 1) * $this->perPage;
        $posts  = DB::all(
            "SELECT * FROM posts WHERE type = 'post' AND status = 'publish' AND created_at LIKE ? ORDER BY updated_at DESC, id DESC LIMIT ? OFFSET ?",
            [$like . '%', $this->perPage, $offset]
        );
        $label = (int) $year . ' 年' . ($month !== '' ? ' ' . (int) $month . ' 月' : '') . ($day !== '' ? ' ' . (int) $day . ' 日' : '');
        $base  = abs_url(trim($year . '/' . $month . '/' . $day, '/') . '/');
        $this->renderPage('archive', [
            'title'       => '日期：' . $label,
            'description' => '日期归档：' . $label,
            'body_class'  => 'archive date',
            'canonical'   => $base . ($paged > 1 ? 'page/' . $paged . '/' : ''),
            'heading'     => '日期：' . $label,
            'posts'       => $posts,
            'paged'       => $paged,
            'total_pages' => $pages,
            'base_url'    => $base,
        ]);
    }

    private function search(?int $pathPage = null): void
    {
        $query = trim((string) ($_GET['s'] ?? ''));
        $paged = $pathPage ?? max(1, (int) ($_GET['paged'] ?? 1));
        $posts = [];
        $total = 0;
        $pages = 1;
        if ($query !== '') {
            $needle = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $query) . '%';
            $total  = (int) DB::val(
                "SELECT COUNT(*) FROM posts WHERE status = 'publish' AND type IN ('post','page') AND (title LIKE ? ESCAPE '\\' OR content LIKE ? ESCAPE '\\' OR excerpt LIKE ? ESCAPE '\\')",
                [$needle, $needle, $needle],
                0
            );
            $pages  = max(1, (int) ceil($total / $this->perPage));
            if ($paged > $pages) {
                $this->notFound();
                return;
            }
            $offset = ($paged - 1) * $this->perPage;
            $posts  = DB::all(
                "SELECT * FROM posts WHERE status = 'publish' AND type IN ('post','page') AND (title LIKE ? ESCAPE '\\' OR content LIKE ? ESCAPE '\\' OR excerpt LIKE ? ESCAPE '\\') ORDER BY updated_at DESC, id DESC LIMIT ? OFFSET ?",
                [$needle, $needle, $needle, $this->perPage, $offset]
            );
        }
        if ($paged > $pages) {
            $this->notFound();
            return;
        }
        $this->renderPage('search', [
            'title'       => '搜索结果：' . $query,
            'description' => '搜索：' . $query,
            'body_class'  => 'search search-results',
            'canonical'   => abs_url(($paged > 1 ? 'page/' . $paged . '/' : '') . '?s=' . rawurlencode($query)),
            'query'       => $query,
            'posts'       => $posts,
            'total'       => $total,
            'paged'       => $paged,
            'total_pages' => $pages,
            'base_url'    => '/',
            'base_query'  => ['s' => $query],
        ]);
    }

    private function single(array $post): void
    {
        $GLOBALS['syh_post'] = $post;
        $cats = categories_of((int) $post['id']);
        $tags = tags_of((int) $post['id']);
        $prev = DB::one(
            "SELECT * FROM posts WHERE type = 'post' AND status = 'publish' AND (created_at < ? OR (created_at = ? AND id < ?)) ORDER BY created_at DESC, id DESC LIMIT 1",
            [$post['created_at'], $post['created_at'], (int) $post['id']]
        );
        $next = DB::one(
            "SELECT * FROM posts WHERE type = 'post' AND status = 'publish' AND (created_at > ? OR (created_at = ? AND id > ?)) ORDER BY created_at ASC, id ASC LIMIT 1",
            [$post['created_at'], $post['created_at'], (int) $post['id']]
        );
        $related = [];
        if ($cats) {
            $ids = array_map(static fn (array $c): int => (int) $c['id'], $cats);
            $in  = implode(',', array_fill(0, count($ids), '?'));
            $params = $ids;
            $params[] = (int) $post['id'];
            $params[] = 4;
            $related = DB::all(
                "SELECT DISTINCT p.* FROM posts p JOIN post_terms pt ON pt.post_id = p.id
                 WHERE pt.term_id IN ($in) AND p.id <> ? AND p.type = 'post' AND p.status = 'publish'
                 ORDER BY p.created_at DESC LIMIT ?",
                $params
            );
        }
        $coverUrl = (int) $post['cover_id'] > 0 ? media_url((int) $post['cover_id']) : '';
        $this->renderPage('single', [
            'title'       => $post['title'],
            'description' => post_excerpt($post, 150),
            'body_class'  => 'single single-post postid-' . (int) $post['id'],
            'canonical'   => abs_url(post_url($post)),
            'og_type'     => 'article',
            'og_image'    => $coverUrl !== '' ? $coverUrl : og_image_url(),
            'post'        => $post,
            'cats'        => $cats,
            'tags'        => $tags,
            'prev'        => $prev,
            'next'        => $next,
            'related'     => $related,
            'comments'    => comments_tree((int) $post['id']),
            'comment_count' => comment_count((int) $post['id']),
        ]);
    }

    private function page(array $page): void
    {
        $GLOBALS['syh_post'] = $page;
        $template = (string) $page['template'];
        $view     = match ($template) {
            'page-stats.php'     => 'page-stats',
            'page-archive.php'   => 'page-archive',
            'page-guestbook.php' => 'page-guestbook',
            'page-links.php'     => 'page-links',
            'page-game.php'      => 'page-game',
            'page-profile.php'   => 'page-profile',
            default              => 'page',
        };
        $data = [
            'title'         => $page['title'],
            'description'   => post_excerpt($page, 150),
            'body_class'    => 'page ' . ($template !== '' ? 'page-template-' . preg_replace('/\.php$/', '', $template) : 'page-template-default'),
            'canonical'     => abs_url(post_url($page)),
            'page'          => $page,
            'comments'      => comments_tree((int) $page['id']),
            'comment_count' => comment_count((int) $page['id']),
        ];
        if ($view === 'page-archive') {
            $rows = DB::all("SELECT * FROM posts WHERE type = 'post' AND status = 'publish' ORDER BY created_at DESC, id DESC");
            $groups = [];
            foreach ($rows as $row) {
                $ts = strtotime((string) $row['created_at']);
                $y  = (int) date('Y', $ts ?: time());
                $mo = (int) date('n', $ts ?: time());
                $groups[$y][$mo][] = $row;
            }
            $data['archive_groups'] = $groups;
            $data['archive_total']  = count($rows);
            $data['archive_rows']   = $rows;
        }
        if ($view === 'page-links') {
            $data['link_groups'] = link_groups();
        }
        $this->renderPage($view, $data);
    }

    private function findTerm(string $taxonomy, array $segments): ?array
    {
        $segments = array_values(array_filter(array_map('rawurldecode', $segments), static fn ($s) => $s !== ''));
        if (!$segments) {
            return null;
        }
        $slug = end($segments);
        $rows = DB::all('SELECT * FROM terms WHERE taxonomy = ? AND slug = ?', [$taxonomy, $slug]);
        foreach ($rows as $row) {
            $path = array_map(static fn (array $t): string => (string) $t['slug'], term_ancestors($row));
            $path[] = (string) $row['slug'];
            if ($path === $segments) {
                return $row;
            }
        }
        return $rows[0] ?? null;
    }

    public function submitComment(): void
    {
        if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
            http_response_code(405);
            exit;
        }
        Auth::verifyCsrf();

        $postId = (int) ($_POST['post_id'] ?? 0);
        $post   = DB::one("SELECT * FROM posts WHERE id = ? AND status = 'publish' AND type IN ('post','page')", [$postId]);
        if (!$post) {
            http_response_code(404);
            exit('文章不存在');
        }
        $guestbook = (string) $post['template'] === 'page-guestbook.php';
        $back      = post_url($post) . '#comments';
        $ip        = (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown');

        // 提交被拒时留下原因，避免“点了没反应”无从排查；内容不记录，只看长度。
        $logReject = function (string $reason, array $extra = []) use ($postId, $ip): void {
            error_log('[comment-reject] ' . json_encode(array_merge([
                'reason'  => $reason,
                'post_id' => $postId,
                'ip'      => $ip,
                'auth'    => Auth::check() ? (int) Auth::user()['id'] : 0,
                'ua'      => mb_substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 120),
            ], $extra), JSON_UNESCAPED_UNICODE));
        };

        // 蜜罐字段已改名，旧字段 website 仍拦截（历史机器人脚本会带）。
        $honeypot = trim((string) ($_POST['comment_hp'] ?? $_POST['website'] ?? ''));
        if ($honeypot !== '') {
            $logReject('honeypot', ['length' => mb_strlen($honeypot, 'UTF-8')]);
            redirect($back);
        }
        if (rate_limit('comment:' . $ip, 5, 600)) {
            $logReject('rate_limit');
            flash('error', '提交太频繁了，请稍后再试。');
            redirect($back);
        }

        $author  = trim((string) ($_POST['author'] ?? ''));
        $email   = trim((string) ($_POST['email'] ?? ''));
        $url     = trim((string) ($_POST['url'] ?? ''));
        $content = trim((string) ($_POST['comment'] ?? ''));
        $parent  = (int) ($_POST['parent_id'] ?? 0);

        $errors = [];
        $maxAuthor = $guestbook ? 30 : 245;
        if ($author === '') {
            $errors[] = '请填写昵称。';
        } elseif (mb_strlen($author, 'UTF-8') > $maxAuthor) {
            $errors[] = '昵称太长了。';
        }
        $emailRequired = !$guestbook && setting_bool('require_name_email', true);
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $errors[] = '邮箱格式不正确。';
        } elseif ($email === '' && $emailRequired) {
            $errors[] = '请填写邮箱。';
        }
        if ($content === '') {
            $errors[] = '评论内容不能为空。';
        } elseif (mb_strlen($content, 'UTF-8') > ($guestbook ? 2000 : 5000)) {
            $errors[] = '评论内容太长了。';
        }
        if ($url !== '') {
            if (!preg_match('#^https?://#i', $url)) {
                $url = 'https://' . $url;
            }
            // 网址是选填项，浏览器自动填充出错时不该连累整条留言；无效就丢掉。
            if (!filter_var($url, FILTER_VALIDATE_URL)) {
                $logReject('url_ignored', ['length' => mb_strlen($url, 'UTF-8')]);
                $url = '';
            }
        }
        if ($errors) {
            $logReject('validation', ['errors' => $errors]);
            flash('error', implode(' ', $errors));
            redirect($back);
        }

        if ($parent > 0) {
            $parentRow = DB::one("SELECT id FROM comments WHERE id = ? AND post_id = ? AND status = 'approved'", [$parent, $postId]);
            if (!$parentRow) {
                $parent = 0;
            }
        }

        // 只拦同一条评论串里短时间内的重复提交。不同评论串下的相同短回复
        // （例如答疑时反复回复“已添加”）属于正常交流，不能永久判重拒收。
        $dupe = DB::one(
            'SELECT id FROM comments WHERE post_id = ? AND parent_id = ? AND author = ? AND email = ? AND content = ? AND created_at >= ? LIMIT 1',
            [$postId, $parent, $author, $email, $content, date('Y-m-d H:i:s', time() - 600)]
        );
        if ($dupe) {
            $logReject('dupe', ['existing' => (int) $dupe['id']]);
            flash('error', '这条内容已经提交过了。');
            redirect($back);
        }

        $status = 'pending';
        $trusted = false;
        if ($email !== '') {
            $trusted = (bool) DB::val(
                "SELECT COUNT(*) FROM comments WHERE email = ? AND status = 'approved'",
                [$email],
                0
            );
        }
        $linkCount = preg_match_all('#https?://#i', $content);
        if (!$guestbook && !setting_bool('comment_moderation', false) && setting_bool('comment_whitelist', true) && $trusted) {
            $status = 'approved';
        }
        if ($linkCount > 2) {
            $status = 'pending';
        }
        // 登录的管理员/编辑在本站回复直接发布，自己的回复不必再走审核。
        if (Auth::can('manage')) {
            $status = 'approved';
        }

        // AI 初筛：只做标记/降级，不直接删——站长在后台还能人工改判
        $aiFlag = '';
        if (!Auth::can('manage') && ai_enabled() && setting_bool('ai_mod_comment', false)) {
            $mod = ai_moderate('comment', ['author' => $author, 'website' => $url, 'content' => $content]);
            if ($mod['verdict'] === 'spam') {
                $status = 'pending';
                $aiFlag = 'spam｜' . $mod['reason'];
            } elseif ($mod['verdict'] === 'review') {
                $aiFlag = 'review｜' . $mod['reason'];
            }
        }

        // 评论配图（可选）：失败不影响评论本身，只是没有图
        $image = '';
        if (!empty($_FILES['image']['tmp_name'])) {
            $image = comment_upload_image($_FILES['image']);
        }

        $id = DB::insert('comments', [
            'image'      => $image,
            'post_id'    => $postId,
            'parent_id'  => $parent,
            'author'     => $author,
            'email'      => $email,
            'url'        => $url,
            'content'    => $content,
            'status'     => $status,
            'ai_flag'    => $aiFlag,
            'created_at' => now(),
            'ip'         => $ip,
            'ua'         => mb_substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255),
            'user_id'    => Auth::check() ? (int) Auth::user()['id'] : 0,
        ]);
        remember_commenter($author, $email, $url);
        error_log('[comment-ok] ' . json_encode([
            'id'      => (int) $id,
            'post_id' => $postId,
            'parent'  => $parent,
            'status'  => $status,
            'ip'      => $ip,
        ], JSON_UNESCAPED_UNICODE));

        $commentRow = DB::one('SELECT * FROM comments WHERE id = ?', [$id]);
        if ($commentRow && class_exists('Mailer')) {
            $commentRow['status'] = $status;
            Mailer::queueNewComment($commentRow, $post);
            if ($status === 'approved') {
                Mailer::queueReplyNotice($commentRow, $post);
            }
        }

        if ($status === 'approved') {
            flash('success', '评论已发布。');
            redirect(post_url($post) . '#comment-' . $id);
        }
        flash('success', $guestbook ? '留言已提交，审核通过后会公开显示。' : '评论已提交，审核通过后会显示。');
        redirect($back);
    }

    /** 保存访客提交的小游戏成绩截图。 */
    public function submitGameScore(): void
    {
        Auth::verifyCsrf();

        $slug = strtolower(trim((string) ($_POST['game'] ?? '')));
        $back = '/game/' . rawurlencode($slug) . '/';

        // 蜜罐：正常用户看不见，填了就当机器人
        if (trim((string) ($_POST['hp'] ?? '')) !== '') {
            redirect($back);
        }
        // 游戏必须真实存在
        $game = DB::one("SELECT id FROM posts WHERE slug = ? AND template = 'page-game.php' AND status = 'publish'", [$slug]);
        if (!$game) {
            flash('error', '没找到这个游戏。');
            redirect($back);
        }
        if (empty($_FILES['shot']['tmp_name'])) {
            flash('error', '先选一张成绩截图再提交。');
            redirect($back . '#rank');
        }
        $image = comment_upload_image($_FILES['shot']);   // 复用同一套校验 + 去 EXIF + 随机文件名
        if ($image === '') {
            flash('error', '图片没上传成功，只支持 jpg/png/gif/webp，且不超过 3MB。');
            redirect($back . '#rank');
        }

        DB::insert('game_shots', ['game' => $slug, 'image' => $image, 'created_at' => now()]);
        // 只保留最近 10 张，更早的直接删（表不会越涨越大）
        DB::exec(
            'DELETE FROM game_shots WHERE game = ? AND id NOT IN (
                SELECT id FROM game_shots WHERE game = ? ORDER BY id DESC LIMIT 10
            )',
            [$slug, $slug]
        );
        flash('success', '截图已上榜，谢谢分享。');
        redirect($back . '#rank');
    }

    /** 接收并校验友链申请。 */
    public function linkRequest(): void
    {
        Auth::verifyCsrf();
        $back = (string) ($_POST['back'] ?? '');
        if (!preg_match('#^/[^\s]*$#', $back)) {
            $back = '/友情链接/';
        }
        if (!setting_bool('link_request_open', true)) {
            flash('error', '暂时不接收友链申请。');
            redirect($back);
        }
        if (!empty($_POST['website_hp'])) {     // 蜜罐：机器人会填
            redirect($back);
        }
        $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown');
        if (rate_limit('linkreq:' . $ip, 3, 3600)) {
            flash('error', '提交太频繁，先喝口水。');
            redirect($back);
        }
        $name = trim(strip_tags((string) ($_POST['name'] ?? '')));
        $url  = trim((string) ($_POST['url'] ?? ''));
        $desc = trim(strip_tags((string) ($_POST['description'] ?? '')));
        if ($name === '' || mb_strlen($name, 'UTF-8') > 40) {
            flash('error', '站点名称必填，40 字以内。');
            redirect($back);
        }
        if (!preg_match('#^https?://[^\s]+$#i', $url) || mb_strlen($url) > 200) {
            flash('error', '网址要带 http:// 或 https://。');
            redirect($back);
        }
        $host = (string) parse_url($url, PHP_URL_HOST);
        if ($host === '' || !str_contains($host, '.')) {
            flash('error', '网址看起来不对。');
            redirect($back);
        }
        // 已经加过同一个站就不重复入队
        if (DB::val('SELECT COUNT(*) FROM links WHERE url = ?', [$url], 0) || DB::val("SELECT COUNT(*) FROM link_requests WHERE url = ? AND status = 'pending'", [$url], 0)) {
            flash('success', '该站点已在友链列表中，或已有待审核的申请。');
            redirect($back);
        }
        $mod  = ai_moderate('link', ['name' => $name, 'url' => $url, 'description' => $desc]);
        $flag = $mod['verdict'] === 'ok' ? '' : $mod['verdict'] . '｜' . $mod['reason'];
        DB::insert('link_requests', [
            'name'        => $name,
            'url'         => $url,
            'description' => $desc,
            'status'      => 'pending',
            'ai_flag'     => $flag,
            'created_at'  => now(),
        ]);
        flash('success', '申请已提交，审核后会显示在友链列表。');
        redirect($back);
    }

    /** 处理站内问答请求。 */
    public function aiAsk(): void
    {
        header('Content-Type: application/json; charset=UTF-8');
        header('Cache-Control: no-store');
        if (!ai_enabled()) {
            echo json_encode(['ok' => false, 'error' => 'AI 助手没开。'], JSON_UNESCAPED_UNICODE);
            return;
        }
        $raw = file_get_contents('php://input') ?: '';
        $data = json_decode($raw, true);
        $q = is_array($data) ? (string) ($data['q'] ?? '') : (string) ($_POST['q'] ?? '');
        $q = trim(strip_tags($q));
        if ($q === '' || mb_strlen($q, 'UTF-8') > 300) {
            echo json_encode(['ok' => false, 'error' => '问题太短或太长（最多 300 字）。'], JSON_UNESCAPED_UNICODE);
            return;
        }
        // 会话级限流：不绑定 IP，换个浏览器就又有一份额度，但足够挡脚本刷量
        $now = time();
        $bucket = $_SESSION['ai_bucket'] ?? ['start' => $now, 'hits' => 0];
        if ($now - (int) $bucket['start'] > 3600) {
            $bucket = ['start' => $now, 'hits' => 0];
        }
        if ((int) $bucket['hits'] >= 20) {
            echo json_encode(['ok' => false, 'error' => '这一小时问得有点多，休息一下再来。'], JSON_UNESCAPED_UNICODE);
            return;
        }
        $bucket['hits'] = (int) $bucket['hits'] + 1;
        $_SESSION['ai_bucket'] = $bucket;

        $res = ai_answer($q);
        echo json_encode([
            'ok'     => $res['error'] === '',
            'answer' => $res['answer'],
            'refs'   => $res['refs'],
            'error'  => $res['error'] ?? '',
        ], JSON_UNESCAPED_UNICODE);
    }

    private function feed(string $type): void
    {
        $posts = DB::all("SELECT * FROM posts WHERE type = 'post' AND status = 'publish' ORDER BY updated_at DESC, id DESC LIMIT 20");
        $self  = site_url();
        $updated = $posts ? date(DATE_RSS, strtotime($posts[0]['updated_at']) ?: time()) : date(DATE_RSS);
        header('Content-Type: ' . ($type === 'atom' ? 'application/atom+xml' : 'application/rss+xml') . '; charset=utf-8');
        header('Cache-Control: public, max-age=600');
        if ($type === 'atom') {
            echo '<?xml version="1.0" encoding="utf-8"?>' . "\n";
            echo '<feed xmlns="http://www.w3.org/2005/Atom">' . "\n";
            echo '<title>' . e(site_name()) . '</title><subtitle>' . e(site_description()) . '</subtitle>';
            echo '<link href="' . e($self . '/feed/atom/') . '" rel="self"/><link href="' . e($self . '/') . '"/>';
            echo '<updated>' . e(date(DATE_ATOM, strtotime($posts[0]['updated_at'] ?? 'now') ?: time())) . '</updated>';
            echo '<id>' . e($self . '/') . '</id><author><name>' . e(site_name()) . '</name></author>';
            foreach ($posts as $post) {
                $link = abs_url(post_url($post));
                echo '<entry><title>' . e($post['title']) . '</title><link href="' . e($link) . '"/>';
                echo '<id>' . e($link) . '</id><updated>' . e(date(DATE_ATOM, strtotime($post['updated_at']) ?: time())) . '</updated>';
                echo '<published>' . e(date(DATE_ATOM, strtotime($post['created_at']) ?: time())) . '</published>';
                echo '<author><name>' . e(post_author_name($post)) . '</name></author>';
                echo '<content type="html">' . e(content_html((string) $post['content'])) . '</content></entry>';
            }
            echo '</feed>';
            return;
        }
        echo '<?xml version="1.0" encoding="utf-8"?>' . "\n";
        echo '<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel>';
        echo '<title>' . e(site_name()) . '</title><link>' . e($self . '/') . '</link><description>' . e(site_description()) . '</description>';
        echo '<language>zh-CN</language><lastBuildDate>' . e($updated) . '</lastBuildDate>';
        echo '<atom:link xmlns:atom="http://www.w3.org/2005/Atom" href="' . e($self . '/feed/') . '" rel="self" type="application/rss+xml"/>';
        foreach ($posts as $post) {
            $link = abs_url(post_url($post));
            echo '<item><title>' . e($post['title']) . '</title><link>' . e($link) . '</link>';
            echo '<guid isPermaLink="true">' . e($link) . '</guid>';
            echo '<pubDate>' . e(date(DATE_RSS, strtotime($post['created_at']) ?: time())) . '</pubDate>';
            echo '<dc:creator xmlns:dc="http://purl.org/dc/elements/1.1/">' . e(post_author_name($post)) . '</dc:creator>';
            foreach (categories_of((int) $post['id']) as $cat) {
                echo '<category><![CDATA[' . str_replace(']]>', ']]]]><![CDATA[>', (string) $cat['name']) . ']]></category>';
            }
            echo '<description><![CDATA[' . str_replace(']]>', ']]]]><![CDATA[>', post_excerpt($post, 300)) . ']]></description>';
            echo '<content:encoded><![CDATA[' . str_replace(']]>', ']]]]><![CDATA[>', content_html((string) $post['content'])) . ']]></content:encoded>';
            echo '</item>';
        }
        echo '</channel></rss>';
    }

    private function commentFeed(): void
    {
        $rows = DB::all(
            "SELECT c.*, p.slug, p.title AS post_title FROM comments c JOIN posts p ON p.id = c.post_id
             WHERE c.status = 'approved' AND p.status = 'publish' ORDER BY c.created_at DESC LIMIT 30"
        );
        header('Content-Type: application/rss+xml; charset=utf-8');
        header('Cache-Control: public, max-age=600');
        echo '<?xml version="1.0" encoding="utf-8"?>' . "\n";
        echo '<rss version="2.0"><channel><title>' . e(site_name()) . ' 评论</title>';
        echo '<link>' . e(site_url() . '/') . '</link><description>' . e(site_description()) . '</description><language>zh-CN</language>';
        foreach ($rows as $row) {
            $link = abs_url(post_url($row)) . '#comment-' . (int) $row['id'];
            echo '<item><title>' . e($row['author'] . ' 评论《' . $row['post_title'] . '》') . '</title>';
            echo '<link>' . e($link) . '</link><guid isPermaLink="false">' . e(site_url() . '/?comment=' . (int) $row['id']) . '</guid>';
            echo '<pubDate>' . e(date(DATE_RSS, strtotime($row['created_at']) ?: time())) . '</pubDate>';
            echo '<description><![CDATA[' . str_replace(']]>', ']]]]><![CDATA[>', (string) $row['content']) . ']]></description></item>';
        }
        echo '</channel></rss>';
    }

    private function sitemap(): void
    {
        header('Content-Type: application/xml; charset=utf-8');
        header('Cache-Control: public, max-age=3600');
        echo '<?xml version="1.0" encoding="utf-8"?>' . "\n";
        echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';
        $add = static function (string $loc, string $lastmod = '', string $priority = '0.6'): void {
            echo '<url><loc>' . e($loc) . '</loc>';
            if ($lastmod !== '') {
                echo '<lastmod>' . e(date('c', strtotime($lastmod) ?: time())) . '</lastmod>';
            }
            echo '<priority>' . $priority . '</priority></url>';
        };
        $add(site_url() . '/', '', '1.0');
        foreach (DB::all("SELECT * FROM posts WHERE status = 'publish' AND type IN ('post','page') ORDER BY updated_at DESC") as $row) {
            $add(abs_url(post_url($row)), (string) $row['updated_at'], $row['type'] === 'post' ? '0.8' : '0.5');
        }
        foreach (DB::all("SELECT * FROM terms WHERE taxonomy = 'category' AND count > 0") as $term) {
            $add(abs_url(term_path($term) . '/'), '', '0.4');
        }
        echo '</urlset>';
    }

    private function robots(): void
    {
        header('Content-Type: text/plain; charset=utf-8');
        echo "User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /comment/\n\nSitemap: " . site_url() . "/sitemap.xml\n";
    }

    private function notFound(): void
    {
        http_response_code(404);
        $this->renderPage('404', [
            'title'       => '页面不存在',
            'description' => '抱歉，你访问的页面不存在或已被移除。',
            'body_class'  => 'error404',
            'canonical'   => site_url() . '/',
        ]);
    }

    private function gamesIndex(): void
    {
        $games = DB::all(
            "SELECT * FROM posts WHERE type = 'page' AND status = 'publish' AND template = 'page-game.php'
             ORDER BY menu_order, id"
        );
        // 评论区挂在一个 slug=game 的隐藏页面上，和文章页共用同一套评论组件。
        $host = DB::one("SELECT * FROM posts WHERE type = 'page' AND slug = 'game' LIMIT 1");
        $this->renderPage('games', [
            'title'         => '小游戏',
            'description'   => '小游戏分区：打开就能玩的 H5 小东西。',
            'body_class'    => 'archive game-archive',
            'canonical'     => site_url() . '/game/',
            'games'         => $games,
            'comment_post'  => $host,
            'comments'      => $host ? comments_tree((int) $host['id']) : [],
            'comment_count' => $host ? comment_count((int) $host['id']) : 0,
        ]);
    }

    private function gameShow(string $slug): void
    {
        $game = DB::one(
            "SELECT * FROM posts WHERE type = 'page' AND status = 'publish' AND template = 'page-game.php' AND slug = ? LIMIT 1",
            [$slug]
        );
        if (!$game) {
            $this->notFound();
            return;
        }
        $this->page($game);
    }

    private function renderPage(string $template, array $data, int $status = 200): void
    {
        if ($status !== 200) {
            http_response_code($status);
        }
        $this->page = array_merge([
            'title'       => '',
            'description' => site_description(),
            'body_class'  => '',
            'canonical'   => '',
            'og_type'     => 'website',
            'og_image'    => og_image_url(),
        ], $data);
        $GLOBALS['syh_page'] = $this->page;
        $GLOBALS['syh_site'] = [
            'name'        => site_name(),
            'description' => site_description(),
            'url'         => site_url(),
        ];

        header('Content-Type: text/html; charset=utf-8');
        if (empty($this->page['canonical'])) {
            $this->page['canonical'] = site_url() . '/';
        }
        $this->page['canonical'] = str_starts_with($this->page['canonical'], 'http')
            ? $this->page['canonical']
            : site_url() . '/' . ltrim($this->page['canonical'], '/');
        $GLOBALS['syh_page'] = $this->page;
        render($template, $this->page);
    }
}
