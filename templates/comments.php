<?php
// 展示文章评论、回复表单和留言板评论。
/** @var array $post */
$comment_count = (int) ($comment_count ?? 0);
$guestbook = (string) $post['template'] === 'page-guestbook.php';
$flashes = take_flashes();
$requireEmail = $guestbook ? false : setting_bool('require_name_email', true);
$renderTree = function (array $items, int $depth = 0, string $replyTo = '') use (&$renderTree, $post): void {
    echo '<ol class="comment-list' . ($depth > 0 ? ' comment-children' : '') . '">';
    foreach ($items as $c) {
        $children = is_array($c['children'] ?? null) ? $c['children'] : [];
        $isOwner  = comment_is_owner($c);          // 博主：通知邮箱本人或管理员账号
        $isFriend = !$isOwner && comment_is_friend($c);  // 好友：网站域名在友链好友组里
        $isAdmin  = $isOwner;
        $isPinned = (int) ($c['pinned'] ?? 0) === 1;
        $classes  = 'comment' . ($children ? ' parent' : '') . ($isAdmin ? ' comment-by-admin' : '') . ($isPinned ? ' is-pinned' : '');
        $author   = (string) $c['author'];
        $avatar   = avatar_url((string) $c['email'], 48);
        echo '<li id="comment-' . (int) $c['id'] . '" class="' . $classes . '">';
        echo '<article class="comment-body"><footer class="comment-meta"><div class="comment-author vcard">';
        if ($avatar !== '') {
            echo '<img alt="' . e($author) . '" src="' . e($avatar) . '" class="avatar avatar-48 photo" height="48" width="48" loading="lazy">';
        } else {
            echo '<span class="comment-avatar-fallback" aria-hidden="true">' . e(mb_substr($author, 0, 1)) . '</span>';
        }
        if (trim((string) $c['url']) !== '') {
            echo '<a class="fn comment-author-link" href="' . e((string) $c['url']) . '" target="_blank" rel="external nofollow ugc noopener">' . e($author) . '</a>';
        } else {
            echo '<b class="fn">' . e($author) . '</b>';
        }
        if ($isPinned) {
            echo '<span class="comment-pin-badge">置顶</span>';
        }
        if ($isAdmin) {
            echo '<span class="comment-role-badge">博主</span>';
        } elseif ($isFriend) {
            echo '<span class="comment-friend-badge">好友</span>';
        }
        echo '</div><div class="comment-metadata">';
        if ($replyTo !== '') {
            echo '<span class="comment-reply-to">回复 <span class="comment-reply-name">@' . e($replyTo) . '</span></span>';
        }
        echo '<a href="#comment-' . (int) $c['id'] . '"><time datetime="' . e(iso_date((string) $c['created_at'])) . '">' . e(format_date((string) $c['created_at'], 'Y-m-d H:i')) . '</time></a></div></footer>';
        echo '<div class="comment-content">' . nl2br(e((string) $c['content'])) . '</div>';
        // 评论配图：点开看大图
        if (trim((string) ($c['image'] ?? '')) !== '') {
            $imgUrl = '/wp-content/uploads/' . ltrim((string) $c['image'], '/');
            echo '<p class="comment-image"><a href="' . e($imgUrl) . '" target="_blank" rel="noopener">'
               . '<img src="' . e($imgUrl) . '" alt="评论配图" loading="lazy"></a></p>';
        }
        if ($post['comment_status'] === 'open' || Auth::can('manage')) {
            echo '<div class="reply">';
            if ($post['comment_status'] === 'open') {
                echo '<button type="button" class="comment-reply-link" data-comment-id="' . (int) $c['id'] . '" data-author="' . e($author) . '" aria-label="回复 ' . e($author) . '">回复</button>';
            }
            if (Auth::can('manage')) {
                $backPath = (string) parse_url(post_url($post), PHP_URL_PATH);
                echo '<form class="comment-pin-form" action="/admin/comments/action/" method="post">' . Auth::csrfField();
                echo '<input type="hidden" name="do" value="' . ($isPinned ? 'unpin' : 'pin') . '">';
                echo '<input type="hidden" name="id" value="' . (int) $c['id'] . '">';
                echo '<input type="hidden" name="back" value="' . e($backPath) . '">';
                echo '<button type="submit" class="comment-pin-btn">' . ($isPinned ? '取消置顶' : '置顶') . '</button></form>';
            }
            echo '</div>';
        }
        echo '</article>';
        if ($children) {
            $renderTree($children, $depth + 1, $author);
        }
        echo '</li>';
    }
    echo '</ol>';
};
?>
<style>
.comment-pin-badge{flex-shrink:0;padding:1px 7px;border-radius:var(--radius-full,999px);
  background:var(--primary);color:#fff;font-size:.6875rem;font-weight:600;line-height:1.6}
.comment.is-pinned > .comment-body{border-left:2px solid var(--primary);padding-left:.85rem;
  border-radius:2px;transition:border-color .25s ease}
.comment-pin-form{display:inline;margin:0}
.comment-pin-btn{border:0;background:transparent;color:var(--text-muted);font:inherit;
  font-size:.75rem;cursor:pointer;padding:0;margin-left:.35rem;transition:color .15s}
.comment-pin-btn:hover{color:var(--primary)}
.comment-image{margin:.6rem 0 0}
.comment-image img{max-width:min(100%,420px);max-height:320px;border-radius:10px;border:1px solid var(--border);display:block}
.comment-form-image{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem}
.comment-form-image label{flex:0 0 100%}
.comment-image-hint{flex:1 1 100%;font-size:.76rem;color:var(--text-muted)}
#comment-image-preview{max-width:180px;max-height:140px;border-radius:8px;border:1px solid var(--border)}
</style>
<div id="comments" class="comments-area">
    <?php foreach ($flashes as $f): ?>
    <div class="flash flash-<?= e((string) $f['type']) ?>"><?= e((string) $f['message']) ?></div>
    <?php endforeach; ?>

    <?php if ($comment_count > 0): ?>
    <h2 class="comments-title"><?= $comment_count ?> 条评论</h2>
    <?php $renderTree($comments); ?>
    <?php elseif ($guestbook): ?>
    <p class="guestbook-empty">还没有留言，来坐第一排吧。</p>
    <?php endif; ?>

    <?php if ($post['comment_status'] !== 'open'): ?>
    <p class="no-comments">评论已关闭。</p>
    <?php else: ?>
    <?php
    $currentUser = Auth::user();
    $authorValue = commenter_cookie('author');
    $emailValue  = commenter_cookie('email');
    $urlValue    = commenter_cookie('url');
    if ($currentUser) {
        if (trim($authorValue) === '') {
            $authorValue = (string) ($currentUser['display_name'] !== '' ? $currentUser['display_name'] : $currentUser['login']);
        }
        if (trim($emailValue) === '') {
            $emailValue = (string) $currentUser['email'];
        }
    }
    ?>
    <h3 id="reply-title" class="comment-reply-title"><?= $guestbook ? '写下你的留言' : '发表评论' ?></h3>
    <p class="comment-notes"><?= $guestbook ? '昵称必填，邮箱和网站选填。首次留言会先审核，通过后才会公开显示。' : '邮箱用于显示头像，不会公开。' ?></p>
    <?php if ($currentUser && Auth::can('manage')): ?>
    <p class="comment-notes comment-staff-note">已登录为 <strong><?= e((string) ($currentUser['display_name'] !== '' ? $currentUser['display_name'] : $currentUser['login'])) ?></strong>，提交后直接发布。</p>
    <?php endif; ?>
    <form action="/comment/" method="post" class="comment-form" id="commentform" enctype="multipart/form-data">
        <?= Auth::csrfField() ?>
        <input type="hidden" name="post_id" value="<?= (int) $post['id'] ?>">
        <input type="hidden" name="parent_id" id="comment-parent-id" value="0">
        <p class="comment-reply-notice" id="comment-reply-notice" hidden>
            <span>正在回复 <strong id="comment-reply-target"></strong></span>
            <button type="button" class="comment-reply-cancel" id="comment-reply-cancel">取消回复</button>
        </p>
        <p class="comment-form-author">
            <label for="author">昵称<?= $guestbook || $requireEmail ? ' <span class="required">*</span>' : '' ?></label>
            <input id="author" name="author" type="text" value="<?= e($authorValue) ?>" size="30" maxlength="<?= $guestbook ? 30 : 245 ?>" autocomplete="name"<?= $guestbook || $requireEmail ? ' required' : '' ?>>
        </p>
        <p class="comment-form-email">
            <label for="email">邮箱<?= $requireEmail ? ' <span class="required">*</span>' : ' <span class="optional">' . ($guestbook ? '选填' : '可选') . '</span>' ?></label>
            <input id="email" name="email" type="email" value="<?= e($emailValue) ?>" size="30" maxlength="100" autocomplete="email"<?= $requireEmail ? ' required' : '' ?>>
        </p>
        <p class="comment-form-url">
            <label for="url">网站 <span class="optional">可选</span></label>
            <input id="url" name="url" type="text" inputmode="url" value="<?= e($urlValue) ?>" size="30" maxlength="200" placeholder="https://example.com" autocomplete="url">
        </p>
        <p class="comment-form-comment">
            <label for="comment"><?= $guestbook ? '留言内容' : '评论内容' ?></label>
            <textarea id="comment" name="comment" cols="45" rows="6" required maxlength="<?= $guestbook ? 2000 : 5000 ?>"></textarea>
        </p>
        <p class="comment-form-honeypot" aria-hidden="true" style="position:absolute;left:-9999px;top:-9999px;">
            <label for="comment_hp">请勿填写</label>
            <input type="text" id="comment_hp" name="comment_hp" tabindex="-1" autocomplete="new-password">
        </p>
        <p class="comment-form-image">
            <label for="comment-image">配图 <span class="optional">可选，最大 3MB</span></label>
            <input id="comment-image" name="image" type="file" accept="image/png,image/jpeg,image/gif,image/webp">
            <span class="comment-image-hint">上传后会自动去掉照片里的拍摄地点等信息。</span>
            <img id="comment-image-preview" alt="" hidden>
        </p>
        <p class="form-submit">
            <button type="submit" class="submit"><?= $guestbook ? '提交留言' : '提交评论' ?></button>
        </p>
    </form>
    <script>
    (function () {
        // 选图后本地预览（不传服务器）
        var fileInput = document.getElementById('comment-image');
        var preview = document.getElementById('comment-image-preview');
        if (fileInput && preview) {
            fileInput.addEventListener('change', function () {
                var f = fileInput.files && fileInput.files[0];
                if (!f) { preview.hidden = true; preview.removeAttribute('src'); return; }
                if (f.size > 3 * 1024 * 1024) {
                    alert('图片超过 3MB，换一张小一点的吧');
                    fileInput.value = '';
                    preview.hidden = true;
                    return;
                }
                preview.src = URL.createObjectURL(f);
                preview.hidden = false;
            });
        }
        var form = document.getElementById('commentform');
        if (!form) return;
        var parentInput = document.getElementById('comment-parent-id');
        var textarea = document.getElementById('comment');
        var title = document.getElementById('reply-title');
        var notice = document.getElementById('comment-reply-notice');
        var target = document.getElementById('comment-reply-target');
        var cancel = document.getElementById('comment-reply-cancel');
        var defaultTitle = title ? title.textContent : '';

        function setReply(id, author) {
            if (!parentInput) return;
            var replying = id && id !== '0';
            parentInput.value = replying ? id : '0';
            if (notice) notice.hidden = !replying;
            if (target) target.textContent = replying ? (author || '') : '';
            if (title) title.textContent = replying ? '回复 ' + (author || '') + '：' : defaultTitle;
        }

        document.querySelectorAll('.comment-reply-link').forEach(function (btn) {
            btn.addEventListener('click', function () {
                setReply(btn.getAttribute('data-comment-id'), btn.getAttribute('data-author'));
                if (textarea) {
                    // 先聚焦再滚动：手机软键盘弹出会改变可视区域，顺序反了会把表单顶出屏幕
                    try { textarea.focus({ preventScroll: true }); } catch (e) { textarea.focus(); }
                }
                form.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        });

        if (cancel) {
            cancel.addEventListener('click', function () {
                setReply('0', '');
                if (textarea) {
                    try { textarea.focus({ preventScroll: true }); } catch (e) { textarea.focus(); }
                }
            });
        }

        if (title) {
            title.addEventListener('click', function () {
                if (parentInput && parentInput.value !== '0') setReply('0', '');
            });
        }
    })();
    </script>
    <?php endif; ?>
</div>
