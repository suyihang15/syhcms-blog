<?php
// 前台页面底部：友链、备案信息和脚本等公共内容。
$syh      = $GLOBALS['syh_page'] ?? [];
$siteName = site_name();
$groups   = link_groups();
$linksCount = 0;
foreach ($groups as $items) {
    $linksCount += count($items);
}
$linksPage = DB::one("SELECT * FROM posts WHERE type = 'page' AND status = 'publish' AND template = 'page-links.php' ORDER BY menu_order, id LIMIT 1");
$wechatQr  = normalize_media_url((string) setting('donation_wechat_qr', ''));
$alipayQr  = normalize_media_url((string) setting('donation_alipay_qr', ''));
$wechat    = trim((string) setting('donation_wechat', ''));
$alipay    = trim((string) setting('donation_alipay', ''));
$hasDonation = $wechatQr !== '' || $alipayQr !== '' || $wechat !== '' || $alipay !== '';
$donationDesc = trim((string) setting('donation_description', ''));
$uptimeStart  = site_launch_ts();
$uptime       = max(0, time() - $uptimeStart);
$days         = intdiv($uptime, 86400);
$hours        = intdiv($uptime % 86400, 3600);
$minutes      = intdiv($uptime % 3600, 60);
$seconds      = $uptime % 60;
$icp          = (string) setting('icp_record_number', '');
$icpUrl       = (string) setting('icp_record_url', '');
$psb          = (string) setting('psb_record_number', '');
$psbUrl       = (string) setting('psb_record_url', '');
$jsVer        = is_file(SYH_ROOT . '/public/assets/site.js') ? (string) filemtime(SYH_ROOT . '/public/assets/site.js') : '1';
$postId       = isset($GLOBALS['syh_post']['id']) ? (int) $GLOBALS['syh_post']['id'] : 0;
$isPost       = isset($GLOBALS['syh_post']['type']) && $GLOBALS['syh_post']['type'] === 'post';
if (!$isPost) {
    $postId = 0;
}
$mascot       = mascot_config();
?>
<footer class="site-footer">
    <div class="footer-inner">
    <?php if ($hasDonation || $linksCount > 0): ?>
    <div class="footer-actions-grid<?= (!$hasDonation || $linksCount === 0) ? ' footer-actions-grid--single' : '' ?>">
        <?php if ($hasDonation): ?>
        <div class="footer-actions">
            <details class="donate-details">
                <summary>
                    <span class="donate-summary-icon" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.7-7.5 1.1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>
                    </span>
                    <span class="donate-summary-text">打赏支持</span>
                    <span class="donate-chevron" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
                    </span>
                </summary>
                <div class="donate-box">
                    <?php if ($donationDesc !== ''): ?><p class="donate-desc"><?= e($donationDesc) ?></p><?php endif; ?>
                    <div class="donate-methods">
                        <?php foreach ([['微信', 'donate-badge--wechat', $wechatQr, $wechat], ['支付宝', 'donate-badge--alipay', $alipayQr, $alipay]] as $method): ?>
                            <?php if ($method[2] === '' && $method[3] === '') { continue; } ?>
                            <figure class="donate-method<?= $method[2] === '' ? ' donate-method--text' : '' ?>">
                                <?php if ($method[2] !== ''): ?>
                                <span class="donate-qr-wrap"><img class="donation-qr" src="<?= e($method[2]) ?>" alt="<?= e($method[0]) ?>打赏二维码" loading="lazy" decoding="async" width="150" height="150"></span>
                                <?php endif; ?>
                                <figcaption>
                                    <span class="donate-badge <?= e($method[1]) ?>"><?= e($method[0]) ?></span>
                                    <?php if ($method[3] !== ''): ?><code class="donate-account"><?= e($method[3]) ?></code><?php else: ?><span class="donate-hint">扫码打赏</span><?php endif; ?>
                                </figcaption>
                            </figure>
                        <?php endforeach; ?>
                    </div>
                </div>
            </details>
        </div>
        <?php endif; ?>

        <?php if ($linksCount > 0): ?>
        <div class="footer-links-showcase">
            <h3 class="footer-links-showcase-title">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                友情链接
                <span class="footer-links-count"><?= $linksCount ?></span>
            </h3>
            <div class="footer-links-groups">
                <?php foreach ($groups as $groupName => $items): ?>
                <section class="footer-links-group">
                    <h4 class="footer-links-group-title"><?= e($groupName) ?><span class="footer-links-group-count"><?= count($items) ?></span></h4>
                    <div class="footer-links-mini-grid">
                        <?php foreach ($items as $item): ?>
                        <?php
                        $name = (string) $item['name'];
                        $image = normalize_media_url((string) $item['image']);
                        $gradient = friend_gradient($name);
                        ?>
                        <a href="<?= e((string) $item['url']) ?>" target="_blank" rel="noopener" class="footer-link-mini" title="访问 <?= e($name) ?>">
                            <div class="footer-link-mini-avatar<?= $image === '' ? ' no-image' : '' ?>"<?= $image === '' ? ' style="background: ' . e($gradient) . ';"' : '' ?>>
                                <?php if ($image !== ''): ?>
                                <img src="<?= e($image) ?>" alt="<?= e($name) ?>" loading="lazy" onerror="this.style.display='none';this.parentElement.classList.add('no-image');this.parentElement.style.background='<?= e($gradient) ?>';this.nextElementSibling.style.display='flex';">
                                <span class="footer-link-mini-letter" style="display:none;"><?= e(mb_substr($name, 0, 1)) ?></span>
                                <?php else: ?>
                                <span class="footer-link-mini-letter" style="display:flex;"><?= e(mb_substr($name, 0, 1)) ?></span>
                                <?php endif; ?>
                            </div>
                            <span class="footer-link-mini-name"><?= e($name) ?></span>
                        </a>
                        <?php endforeach; ?>
                    </div>
                </section>
                <?php endforeach; ?>
            </div>
            <?php if ($linksPage): ?>
            <a href="<?= e(post_url($linksPage)) ?>" class="footer-links-more">查看全部友链
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
            </a>
            <?php endif; ?>
        </div>
        <?php endif; ?>
    </div>
    <?php endif; ?>

    <div class="footer-meta">
        <p>© <?= date('Y') ?> <a href="/" rel="home"><?= e($siteName) ?></a> · <a href="https://suyihang15.com/" rel="author">suyihang15</a> · MIT License</p>
        <p class="site-uptime" title="自 <?= e(format_date(date('Y-m-d H:i:s', $uptimeStart), 'Y 年 n 月 j 日')) ?> 起">
            <span class="site-uptime-dot" aria-hidden="true"></span>
            已稳定运行
            <span class="site-uptime-value" data-site-uptime data-start="<?= $uptimeStart * 1000 ?>" data-now="<?= (int) (microtime(true) * 1000) ?>">
                <span class="site-uptime-num" data-unit="d"><?= number_format($days) ?></span> 天
                <span class="site-uptime-num" data-unit="h"><?= sprintf('%02d', $hours) ?></span> 时
                <span class="site-uptime-num" data-unit="m"><?= sprintf('%02d', $minutes) ?></span> 分
                <span class="site-uptime-num" data-unit="s"><?= sprintf('%02d', $seconds) ?></span> 秒
            </span>
        </p>
        <p>
            <?php if ($icp !== ''): ?><?php if ($icpUrl !== ''): ?><a href="<?= e($icpUrl) ?>" target="_blank" rel="noopener nofollow"><?= e($icp) ?></a><?php else: ?><?= e($icp) ?><?php endif; ?><?php endif; ?>
            <?php if ($icp !== '' && $psb !== ''): ?> · <?php endif; ?>
            <?php if ($psb !== ''): ?><?php if ($psbUrl !== ''): ?><a href="<?= e($psbUrl) ?>" target="_blank" rel="noopener nofollow"><?= e($psb) ?></a><?php else: ?><?= e($psb) ?><?php endif; ?><?php endif; ?>
        </p>
        <?php if ($linksPage): ?><p><a href="<?= e(post_url($linksPage)) ?>">友链</a></p><?php endif; ?>
    </div>
    </div>
</footer>
</div><!-- /.site-content -->
</div><!-- /.site-wrapper -->
<button class="back-to-top" aria-label="返回顶部">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <polyline points="18 15 12 9 6 15"></polyline>
    </svg>
</button>
<?php if ($isPost): ?>
<button class="reading-mode-toggle" aria-label="阅读模式" title="阅读模式">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path>
        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path>
    </svg>
</button>
<?php endif; ?>

<?php $mascotType = (string) setting('mascot_type', 'whale'); ?>
<?php if ($mascotType === 'live2d' && $mascot): ?>
<?php $mascotVer = is_file(SYH_ROOT . '/public/assets/mascot.js') ? (string) filemtime(SYH_ROOT . '/public/assets/mascot.js') : '1'; ?>
<?php $live2dVer = is_file(SYH_ROOT . '/public/assets/live2d.js') ? (string) filemtime(SYH_ROOT . '/public/assets/live2d.js') : '1'; ?>
<aside id="mascot" class="mascot mascot-size-<?= e($mascot['size']) ?>" aria-label="看板娘"
       data-size="<?= e($mascot['size']) ?>"
       data-mobile="<?= $mascot['mobile'] ? '1' : '0' ?>"
       data-bubble="<?= $mascot['bubble'] ? '1' : '0' ?>"
       data-greeting="<?= e($mascot['greeting']) ?>"
       data-lines="<?= e(implode("\n", $mascot['lines'])) ?>">
    <div class="mascot-live" data-live2d-root
         data-model="<?= e($mascot['model']) ?>"
         data-lib="/assets/live2d/lib"
         data-preview="<?= e($mascot['preview']) ?>">
        <?php if ($mascot['preview'] !== ''): ?>
        <img class="mascot-preview" src="<?= e($mascot['preview']) ?>" alt="" aria-hidden="true" decoding="async" width="512" height="512">
        <?php endif; ?>
    </div>
    <?php if ($mascot['bubble']): ?>
    <p class="mascot-bubble" role="status" aria-live="polite"></p>
    <?php endif; ?>
    <div class="mascot-tools">
        <button type="button" data-mascot="form" aria-label="切换看板娘形态" title="切换形态">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
                <path d="M7 7h9.6l-2.3-2.3 1.4-1.4L20.4 8l-4.7 4.7-1.4-1.4L16.6 9H7a2 2 0 0 0-2 2v2H3v-2a4 4 0 0 1 4-4zm10 10H7.4l2.3 2.3-1.4 1.4L3.6 16l4.7-4.7 1.4 1.4L8.4 15H17a2 2 0 0 0 2-2v-2h2v2a4 4 0 0 1-4 4z"/>
            </svg>
        </button>
        <button type="button" data-mascot="toggle" aria-label="折叠看板娘">–</button>
        <button type="button" data-mascot="close" aria-label="关闭看板娘">×</button>
    </div>
    <button type="button" class="mascot-handle" data-mascot="toggle" aria-label="展开看板娘">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
            <path d="M3.2 13.4c0-3.6 2.9-6.5 6.5-6.5c2.5 0 4.6 1.4 5.7 3.4l3.1-.1c1.6 0 2.9 1.2 2.9 2.7c0 1.9-1.6 2.9-3.4 2.9h-1.1c-1 2-3.1 3.4-5.5 3.4c-1.6 0-3-.6-4.1-1.6l-2.3 1.1l.6-2.5c-.5-.7-.8-1.6-.8-2.5zm3.2 1.1a1 1 0 1 0 0-2a1 1 0 0 0 0 2z"/>
        </svg>
    </button>
    <button type="button" class="mascot-restore" data-mascot="restore" aria-label="恢复看板娘">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
            <path d="M3.2 13.4c0-3.6 2.9-6.5 6.5-6.5c2.5 0 4.6 1.4 5.7 3.4l3.1-.1c1.6 0 2.9 1.2 2.9 2.7c0 1.9-1.6 2.9-3.4 2.9h-1.1c-1 2-3.1 3.4-5.5 3.4c-1.6 0-3-.6-4.1-1.6l-2.3 1.1l.6-2.5c-.5-.7-.8-1.6-.8-2.5zm3.2 1.1a1 1 0 1 0 0-2a1 1 0 0 0 0 2z"/>
        </svg>
    </button>
</aside>
<script src="/assets/mascot.js?v=<?= e($mascotVer) ?>" defer></script>
<script src="/assets/live2d.js?v=<?= e($live2dVer) ?>" defer></script>
<?php elseif (setting_bool('whale_enabled', true)): ?>
<?php
// 鲸鱼娘看板娘（MIT，来源见 /assets/whale/SOURCE.txt）。
// 她的台词/姿态状态机在 whale-moe-core.js，渲染在 dsh-whale-moe.js，素材在 /assets/whale/generated/。
$whaleJsVer   = is_file(SYH_ROOT . '/public/assets/whale/dsh-whale-moe.js') ? (string) filemtime(SYH_ROOT . '/public/assets/whale/dsh-whale-moe.js') : '1';
$whaleCoreVer = is_file(SYH_ROOT . '/public/assets/whale/whale-moe-core.js') ? (string) filemtime(SYH_ROOT . '/public/assets/whale/whale-moe-core.js') : '1';
$whaleCssVer  = is_file(SYH_ROOT . '/public/assets/whale/dsh-whale-moe.css') ? (string) filemtime(SYH_ROOT . '/public/assets/whale/dsh-whale-moe.css') : '1';
?>
<link rel="stylesheet" href="/assets/whale/dsh-whale-moe.css?v=<?= e($whaleCssVer) ?>">
<script src="/assets/whale/whale-moe-core.js?v=<?= e($whaleCoreVer) ?>"></script>
<script src="/assets/whale/dsh-whale-moe.js?v=<?= e($whaleJsVer) ?>" defer></script>
<script>
// 点她一下 = 打开右下的 AI 助手，等于跟她说话；再点一次收起
document.addEventListener('click', function (e) {
  var frame = e.target.closest && e.target.closest('[data-dsh-whale-frame]');
  if (!frame) return;
  var fab = document.getElementById('ai-fab');
  if (fab) fab.click();
});
</script>
<?php endif; ?>
<?php if (function_exists('ai_enabled') && ai_enabled()): ?>
<!-- ============ 站内 AI 助手（后台可关；问题不落库） ============ -->
<style>
/* 全部用站点自己的设计变量（--primary / --radius / --shadow / --border），
   这样换主题、切深色都会自动跟着变，不会像贴上去的野组件。 */
#ai-fab{position:fixed;right:190px;bottom:32px;z-index:900;display:inline-flex;align-items:center;justify-content:center;
  width:40px;height:40px;padding:0;border-radius:var(--radius-full);border:1px solid var(--border);
  background:var(--bg-card);color:var(--text-secondary);cursor:pointer;
  -webkit-backdrop-filter:var(--glass-blur);backdrop-filter:var(--glass-blur);
  box-shadow:var(--shadow-sm);transition:var(--transition)}
#ai-fab svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
#ai-fab:hover{color:var(--primary);border-color:var(--primary);transform:translateY(-2px);box-shadow:var(--shadow)}
#ai-fab::after{content:attr(data-tip);position:absolute;right:50px;top:50%;transform:translateY(-50%) translateX(4px);
  white-space:nowrap;font-size:.75rem;color:var(--text-secondary);background:var(--bg-card-solid);
  border:1px solid var(--border);border-radius:var(--radius-xs);padding:.2rem .55rem;opacity:0;pointer-events:none;
  transition:var(--transition);box-shadow:var(--shadow-sm)}
#ai-fab:hover::after{opacity:1;transform:translateY(-50%) translateX(0)}

#ai-panel{position:fixed;right:14px;bottom:224px;z-index:901;width:min(92vw,382px);height:min(56vh,420px);
  display:flex;flex-direction:column;background:var(--bg-card-solid, #fff);border:1px solid var(--border);
  border-radius:20px 20px 6px 20px;overflow:visible;box-shadow:var(--shadow-lg);
  opacity:0;transform:translateY(12px);pointer-events:none;transition:opacity .25s cubic-bezier(.4,0,.2,1),transform .25s cubic-bezier(.4,0,.2,1)}
#ai-panel[data-open="1"]{opacity:1;transform:none;pointer-events:auto}
/* 右下角收窄，像从她那边说出来的气泡 */
/* 尾巴：指向她的头顶，像个真正在说话的对话框 */
#ai-panel::after{content:"";position:absolute;right:34px;bottom:-7px;width:13px;height:13px;
  background:var(--bg-card-solid,#fff);border-right:1px solid var(--border);border-bottom:1px solid var(--border);
  transform:rotate(45deg);border-radius:0 0 3px 0}


.ai-head{display:flex;align-items:center;gap:.45rem;padding:.55rem .8rem .1rem}
.ai-avatar{width:22px;height:22px;border-radius:50%;object-fit:cover;background:var(--bg-secondary)}
.ai-id{flex:1;display:flex;align-items:baseline;gap:.5rem;min-width:0}
.ai-id b{font-size:.82rem;font-weight:600;color:var(--text)}
.ai-id span{font-size:.7rem;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ai-icobtn{border:0;background:transparent;color:var(--text-muted);cursor:pointer;padding:.3rem;border-radius:var(--radius-xs);
  display:inline-flex;transition:var(--transition)}
.ai-icobtn:hover{background:var(--bg-secondary);color:var(--text)}
.ai-icobtn svg{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}

.ai-log{flex:1;overflow-y:auto;padding:.55rem .9rem .4rem;display:flex;flex-direction:column;gap:.8rem}
.ai-log::-webkit-scrollbar{width:6px}
.ai-log::-webkit-scrollbar-thumb{background:var(--border);border-radius:3px}
.ai-row{display:flex;gap:.55rem;align-items:flex-start}
.ai-row.user{justify-content:flex-end}
.ai-mini{width:28px;height:28px;border-radius:50%;object-fit:cover;flex:0 0 28px;background:var(--bg-secondary)}
.ai-msg{max-width:74%;padding:.6rem .85rem;border-radius:var(--radius);font-size:.9rem;line-height:1.75;white-space:pre-wrap;word-break:break-word}
.ai-row.bot .ai-msg{background:var(--bg-secondary);color:var(--text);border:1px solid var(--border)}
.ai-row.user .ai-msg{background:var(--primary);color:#fff}
.ai-foot{display:flex;gap:.4rem;padding:.1rem 1.05rem .3rem;flex-wrap:wrap;align-items:center}
.ai-foot .grow{flex:1}
.ai-chip{font:inherit;font-size:.76rem;color:var(--text-secondary);background:var(--bg-secondary);
  border:1px solid var(--border);border-radius:var(--radius-full);padding:.28rem .65rem;cursor:pointer;
  display:inline-flex;align-items:center;gap:.3rem;transition:var(--transition);text-decoration:none}
.ai-chip:hover{border-color:var(--primary);color:var(--primary)}
.ai-chips{display:flex;gap:.4rem;flex-wrap:wrap;padding:0 1.05rem .4rem}
.ai-chips button{font:inherit;font-size:.79rem;color:var(--text-secondary);background:var(--bg-secondary);
  border:1px solid var(--border);border-radius:var(--radius-full);padding:.32rem .75rem;cursor:pointer;transition:var(--transition)}
.ai-chips button:hover{border-color:var(--primary);color:var(--primary);background:var(--primary-light)}
.ai-dots{display:inline-flex;gap:3px;align-items:center;height:20px}
.ai-dots i{width:5px;height:5px;border-radius:50%;background:var(--text-muted);opacity:.6;animation:aiBounce 1.1s infinite}
.ai-dots i:nth-child(2){animation-delay:.15s}
.ai-dots i:nth-child(3){animation-delay:.3s}
@keyframes aiBounce{0%,60%,100%{transform:translateY(0);opacity:.4}30%{transform:translateY(-4px);opacity:1}}

.ai-form{display:flex;gap:.5rem;align-items:center;padding:.55rem .75rem .8rem}
.ai-form input{flex:1;height:44px;padding:0 .95rem;border:1px solid transparent;border-radius:var(--radius-sm);
  background:var(--bg-secondary);color:var(--text);font:inherit;font-size:.9rem;outline:none;transition:var(--transition)}
.ai-form input::placeholder{color:var(--text-muted)}
.ai-form input:focus{background:var(--bg-card-solid);border-color:var(--primary);box-shadow:0 0 0 3px var(--primary-light)}
.ai-send{width:38px;height:38px;flex:0 0 38px;border:0;border-radius:var(--radius-full);background:var(--primary);color:#fff;
  cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:var(--transition)}
.ai-send:hover{background:var(--primary-hover)}
.ai-send:disabled{background:var(--bg-secondary);color:var(--text-muted);cursor:default}
.ai-send svg{width:15px;height:15px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.ai-tip{font-size:.68rem;color:var(--text-muted);text-align:center;padding:0 0 .55rem}

/* 让她真的“活”起来：原版只有 3px 呼吸位移，博客没有宿主事件，看着像张静图。
   这里用自己的关键帧（呼吸 + 轻微左右摆动 + 偶尔歪头），用 !important 盖过她的规则。 */
[data-dsh-whale-root] [data-dsh-whale-frame]{
  transform-origin: 50% 92%;
  animation: syhWhaleSway 7.2s ease-in-out infinite !important;
}
@keyframes syhWhaleSway{
  0%   {transform: translateY(0)      rotate(-1deg)}
  18%  {transform: translateY(-3px)   rotate(0deg)}
  38%  {transform: translateY(-1px)   rotate(1.1deg)}
  55%  {transform: translateY(-3.5px) rotate(1.6deg)}
  72%  {transform: translateY(-1px)   rotate(.2deg)}
  88%  {transform: translateY(-2px)   rotate(-.6deg)}
  100% {transform: translateY(0)      rotate(-1deg)}
}
@media (prefers-reduced-motion: reduce){
  [data-dsh-whale-root] [data-dsh-whale-frame]{animation: none !important}
}

/* 游戏页：她要盖在游戏上，直接不显示（正文里也没有遮挡） */
body.page-template-page-game [data-dsh-whale-root],
body.page-template-page-game #ai-fab,
body.page-template-page-game #ai-panel { display: none !important; }

/* 手机：同一个气泡，贴边显示；鲸鱼娘缩小到右下角 */
@media (max-width: 768px){
  #ai-fab{right:118px;bottom:26px;width:36px;height:36px}
  #ai-panel{right:10px;left:auto;bottom:186px;width:min(94vw,350px);height:min(66vh,470px);border-radius:16px}
  [data-dsh-whale-root]{transform:scale(.82);transform-origin:100% 100%}
}
</style>

<button type="button" id="ai-fab" aria-expanded="false" aria-label="和鲸鱼娘聊聊" data-tip="和鲸鱼娘聊聊">
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.3 9.3 0 0 1-3.6-.7L3 21l1.4-4.1A8.2 8.2 0 0 1 3.6 11.5 8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5z"/></svg>
</button>

<div id="ai-panel" role="dialog" aria-label="站内 AI 助手" data-open="0">
  <div class="ai-head">
    <img class="ai-avatar" src="/assets/whale/generated/dsh-whale-state-idle-cute.webp" alt="">
    <div class="ai-id"><b><?= e(function_exists("ai_setting") ? (ai_setting("name", "鲸鱼娘") ?: "鲸鱼娘") : "鲸鱼娘") ?></b><span>在听</span></div>
    <button type="button" class="ai-icobtn" id="ai-clear" aria-label="清空对话" title="清空对话">
      <svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>
    </button>
    <button type="button" class="ai-icobtn" id="ai-close" aria-label="关闭">
      <svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>
    </button>
  </div>
  <div class="ai-log" id="ai-log"></div>
  <div class="ai-foot" id="ai-foot"></div>
  <form class="ai-form" id="ai-form">
    <input type="text" id="ai-input" maxlength="300" placeholder="问问鲸鱼娘…" autocomplete="off">
    <button type="submit" class="ai-send" id="ai-send" aria-label="发送" disabled>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>
    </button>
  </form>
  <div class="ai-tip">回答可能不准 · 问题不会被保存</div>
</div>

<script>
(function () {
  if (/\.github\.io$/.test(location.hostname)) return;
  var fab   = document.getElementById('ai-fab'),
      panel = document.getElementById('ai-panel'),
      log   = document.getElementById('ai-log'),
      foot  = document.getElementById('ai-foot'),
      form  = document.getElementById('ai-form'),
      input = document.getElementById('ai-input'),
      send  = document.getElementById('ai-send'),
      avatar = '/assets/whale/generated/dsh-whale-state-idle-cute.webp',
      cfg = <?= json_encode([
          'greeting' => (string) (ai_setting('greeting', '') ?: '来了。想找什么直接问，站里写过的我基本都记得。'),
          'chips'    => array_values(array_filter(array_map('trim', preg_split('/\r?\n/', (string) (ai_setting('chips', '') ?: "站里有哪些小游戏\n这站怎么备份的\n博主是谁"))))),
          'refs'     => setting_bool('ai_show_refs', true),
      ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?>,
      busy = false, greeted = false;

  function scroll() { log.scrollTop = log.scrollHeight; }

  function row(role) {
    var r = document.createElement('div');
    r.className = 'ai-row ' + role;
    if (role === 'bot') {
      var img = document.createElement('img');
      img.className = 'ai-mini'; img.src = avatar; img.alt = '';
      r.appendChild(img);
    }
    var b = document.createElement('div');
    b.className = 'ai-msg';
    r.appendChild(b);
    log.appendChild(r);
    scroll();
    return b;
  }

  function say(text, role) {
    var b = row(role);
    if (role === 'bot') {
      // 只认 [标题](http...) 这种写法，且必须是本站地址，别的一律当纯文本
      var re = /\[([^\]]{1,60})\]\((https?:\/\/[^\s)]+)\)/g, last = 0, m;
      while ((m = re.exec(text)) !== null) {
        if (m.index > last) b.appendChild(document.createTextNode(text.slice(last, m.index)));
        var ok = m[2].indexOf(location.origin) === 0;
        if (ok) {
          var a = document.createElement('a');
          a.href = m[2]; a.textContent = m[1];
          b.appendChild(a);
        } else {
          b.appendChild(document.createTextNode(m[1]));
        }
        last = m.index + m[0].length;
      }
      if (last < text.length) b.appendChild(document.createTextNode(text.slice(last)));
    } else {
      b.textContent = text;
    }
    scroll();
    return b;
  }

  function typing() {
    var b = row('bot');
    b.innerHTML = '<span class="ai-dots"><i></i><i></i><i></i></span>';
    return b.parentNode;
  }

  function setFoot(refs) {
    foot.innerHTML = '';
    if (refs && refs.length) {
      refs.forEach(function (r) {
        var a = document.createElement('a');
        a.className = 'ai-chip'; a.href = r.url; a.textContent = '↗ ' + r.title;
        foot.appendChild(a);
      });
      var g = document.createElement('span'); g.className = 'grow'; foot.appendChild(g);
    }
  }

  function greeting() {
    if (greeted) return;
    greeted = true;
    say(cfg.greeting, 'bot');
    var chips = document.createElement('div');
    chips.className = 'ai-chips';
    (cfg.chips || []).forEach(function (q) {
      var btn = document.createElement('button');
      btn.type = 'button'; btn.textContent = q;
      btn.addEventListener('click', function () { ask(q); });
      chips.appendChild(btn);
    });
    log.appendChild(chips);
    setFoot([]);
    scroll();
  }

  function open() {
    panel.setAttribute('data-open', '1');
    fab.setAttribute('aria-expanded', 'true');
    greeting();
    setTimeout(function () { input.focus(); }, 200);
  }
  function close() {
    panel.setAttribute('data-open', '0');
    fab.setAttribute('aria-expanded', 'false');
  }

  fab.addEventListener('click', function () {
    panel.getAttribute('data-open') === '1' ? close() : open();
  });
  document.getElementById('ai-close').addEventListener('click', close);
  document.getElementById('ai-clear').addEventListener('click', function () {
    log.innerHTML = ''; foot.innerHTML = ''; greeted = false; greeting();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  input.addEventListener('input', function () { send.disabled = input.value.trim() === '' || busy; });

  function ask(q) {
    q = (q || '').trim();
    if (!q || busy) return;
    busy = true; send.disabled = true; input.value = '';
    say(q, 'user');
    var t = typing();
    fetch('/ai/ask/', {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({q: q})
    }).then(function (r) { return r.json(); }).then(function (d) {
      t.remove();
      if (!d.ok) { say(d.error || '出错了，等下再试。', 'bot'); return; }
      say(d.answer, 'bot');
      setFoot(d.refs || []);
    }).catch(function () {
      t.remove();
      say('网络不太好，再试一次？', 'bot');
    }).then(function () {
      busy = false;
      send.disabled = input.value.trim() === '';
    });
  }

  form.addEventListener('submit', function (e) { e.preventDefault(); ask(input.value); });
})();
</script>
<?php endif; ?>
<script>window.syhStats = <?= json_encode([
    'hitEndpoint'   => '/api/hit',
    'statsEndpoint' => '/api/stats',
    'postId'        => $postId,
], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?>;</script>
<script src="/assets/site.js?v=<?= e($jsVer) ?>"></script>
</body>
</html>
