<?php
// 后台站点设置表单：常规信息、邮件和其他选项。
$value = static fn (string $key): string => (string) setting($key, '');

$text = static function (string $key, string $label, string $hint = '', string $type = 'text', string $placeholder = ''): void {
    ?>
    <div class="admin-form-row">
        <label for="<?= e($key) ?>"><?= e($label) ?></label>
        <input class="admin-input" type="<?= e($type) ?>" id="<?= e($key) ?>" name="<?= e($key) ?>" value="<?= e((string) setting($key, '')) ?>"<?= $placeholder !== '' ? ' placeholder="' . e($placeholder) . '"' : '' ?>>
        <?php if ($hint !== ''): ?><span class="hint"><?= e($hint) ?></span><?php endif; ?>
    </div>
    <?php
};

$textarea = static function (string $key, string $label, string $hint = '', int $height = 90): void {
    ?>
    <div class="admin-form-row">
        <label for="<?= e($key) ?>"><?= e($label) ?></label>
        <textarea class="admin-textarea" id="<?= e($key) ?>" name="<?= e($key) ?>" style="min-height:<?= $height ?>px;"><?= e((string) setting($key, '')) ?></textarea>
        <?php if ($hint !== ''): ?><span class="hint"><?= e($hint) ?></span><?php endif; ?>
    </div>
    <?php
};

$timezone = $value('timezone') ?: 'Asia/Shanghai';
$zones = ['Asia/Shanghai', 'Asia/Hong_Kong', 'Asia/Taipei', 'Asia/Tokyo', 'Asia/Singapore', 'UTC', 'Europe/London', 'America/New_York', 'America/Los_Angeles'];
$launchRaw = $value('site_launch');
$launchTs  = $launchRaw !== '' ? strtotime($launchRaw) : false;
$launchValue = $launchTs !== false ? date('Y-m-d\TH:i', $launchTs) : '';
$smtpSecure = $value('smtp_secure') ?: 'ssl';
$hasSmtpPass = $value('smtp_pass') !== '';
$notifyTo = $value('notify_email') !== '' ? $value('notify_email') : Mailer::recipient();
?>
<div class="admin-page-head">
    <div>
        <h2>站点设置</h2>
        <p>修改后点底部“保存设置”生效；带 * 的项建议填写。</p>
    </div>
</div>

<form action="<?= e(admin_url('settings/')) ?>" method="post">
    <?= Auth::csrfField() ?>

    <div class="admin-settings-grid">
        <div class="admin-panel">
            <div class="admin-panel-head"><div><h2>站点信息</h2><p>名称、地址与基础参数。</p></div></div>
            <div class="admin-form">
                <div class="admin-form-grid-2">
                    <?php $text('site_name', '站点名称'); ?>
                    <?php $text('site_url', '站点地址', '完整 http(s) URL，不要以 / 结尾。', 'url', 'https://suyihang15.com'); ?>
                </div>
                <?php $textarea('site_description', '站点描述', '用于首页与搜索引擎摘要。', 78); ?>
                <div class="admin-form-grid-2">
                    <?php $text('posts_per_page', '每页文章数', '1 - 50。', 'number'); ?>
                    <div class="admin-form-row">
                        <label for="timezone">时区</label>
                        <select class="admin-select" id="timezone" name="timezone">
                            <?php if (!in_array($timezone, $zones, true)): ?><option value="<?= e($timezone) ?>" selected><?= e($timezone) ?></option><?php endif; ?>
                            <?php foreach ($zones as $zone): ?>
                            <option value="<?= e($zone) ?>"<?= $timezone === $zone ? ' selected' : '' ?>><?= e($zone) ?></option>
                            <?php endforeach; ?>
                        </select>
                    </div>
                </div>
                <div class="admin-form-row">
                    <label for="site_launch">建站时间</label>
                    <input class="admin-input" type="datetime-local" id="site_launch" name="site_launch" value="<?= e($launchValue) ?>">
                    <span class="hint">用于页脚运行时长统计。</span>
                </div>
            </div>
        </div>

        <div class="admin-panel" id="memorial">
            <div class="admin-panel-head"><div><h2>纪念日（公祭日）</h2><p>开启后全站变黑白，首次访问会弹出提示。默认每年 12-13 自动生效。</p></div></div>
            <div class="admin-form">
                <label class="admin-check">
                    <input type="checkbox" name="memorial_enabled" value="1"<?= (string) setting('memorial_enabled', '0') === '1' ? ' checked' : '' ?>>
                    <span>启用纪念日模式（全站黑白 + 弹窗）</span>
                </label>
                <div class="admin-form-grid-2">
                    <div class="admin-form-row">
                        <label for="memorial_mode">生效方式</label>
                        <select class="admin-select" id="memorial_mode" name="memorial_mode">
                            <option value="auto"<?= (string) setting('memorial_mode', 'auto') === 'auto' ? ' selected' : '' ?>>按日期自动（推荐）</option>
                            <option value="always"<?= (string) setting('memorial_mode', 'auto') === 'always' ? ' selected' : '' ?>>一直显示，直到手动关闭</option>
                        </select>
                    </div>
                    <?php $text('memorial_dates', '每年生效日期', '格式 MM-DD，多个用逗号，如 12-13,04-04。填了下面的时间区间后，这一项不生效。', 'text', '12-13'); ?>
                </div>
                <div class="admin-form-grid-2">
                    <?php $text('memorial_from', '开始时间（可选）', '到点自动变黑白，例如 2026-12-13T00:00。', 'datetime-local'); ?>
                    <?php $text('memorial_to', '结束时间（可选）', '过点自动恢复彩色，例如 2026-12-14T00:00。', 'datetime-local'); ?>
                </div>
                <?php $text('memorial_title', '弹窗标题', '例如：国家公祭日', 'text', '国家公祭日'); ?>
                <?php $textarea('memorial_text', '弹窗内容', '支持换行，一两句就够。', 90); ?>
            </div>
        </div>

        <div class="admin-panel">
            <div class="admin-panel-head"><div><h2>外观与首页</h2><p>Logo、图标、配色与首页封面已移至独立的外观页面。</p></div></div>
            <div class="admin-form">
                <p class="admin-muted admin-small" style="margin:0;line-height:1.7;">外观页面提供实时预览：改站点名称、Logo、favicon、主题色、背景图、首页封面和横幅文字时可以马上看到效果。</p>
                <div>
                    <a class="admin-btn admin-btn-primary" href="<?= e(admin_url('appearance/')) ?>">打开外观设置</a>
                </div>
            </div>
        </div>

        <div class="admin-panel" id="whale">
    <div class="admin-panel-head">
        <div>
            <h2>看板娘（鲸鱼娘）</h2>
            <p>右下角那只蓝头发的鲸鱼娘，MIT 开源（dsh-whale-musume），形象与素材已固定，不需要再上传模型。</p>
        </div>
    </div>
    <div class="admin-form">
        <div class="admin-form-row">
            <label for="mascot_type">前台显示</label>
            <select class="admin-select" id="mascot_type" name="mascot_type">
                <option value="whale"<?= (string) setting('mascot_type', 'whale') === 'whale' ? ' selected' : '' ?>>鲸鱼娘（默认）</option>
                <option value="live2d"<?= (string) setting('mascot_type', 'whale') === 'live2d' ? ' selected' : '' ?>>Live2D 模型（在下面上传/选择）</option>
            </select>
            <span class="hint">两种可以随时切换，模型不会丢。</span>
        </div>
        <label class="admin-check">
            <input type="checkbox" name="whale_enabled" value="1"<?= setting_bool('whale_enabled', true) ? ' checked' : '' ?>>
            <span>启用鲸鱼娘（关闭后前台不再加载她的素材，省流量）</span>
        </label>
        <div class="admin-note">
            她是素材切换式的形象（呼吸 + 摆动 + 摸头反应），不是 Live2D 骨骼动画；
            手机端（宽度 ≤768px）自动不显示，避免挡文章。<br>
            点她旁边的圆形气泡按钮就是和她说话，用的就是下面那块「站内 AI」的配置。
        </div>
    </div>
</div>

<div class="admin-panel">
    <div class="admin-panel-head"><div><h2>个人简历页</h2><p>「简历」页面内容，地址 <a href="/resume/" target="_blank">/resume/</a>。留空的板块会自动隐藏。</p></div></div>
    <div class="admin-form">
        <h3 class="admin-form-group">基本资料</h3>
        <div class="admin-form-grid-2">
            <?php $text('profile_name', '姓名 / 显示名', '留空则用站点名称。'); ?>
            <?php $text('profile_title_line', '一句话头衔', '', 'text', '在读大学生 / 折腾党'); ?>
        </div>
        <div class="admin-form-grid-2">
            <?php $text('profile_avatar', '头像地址', '留空就用名字首字生成。'); ?>
            <?php $text('profile_email', '联系邮箱', '', 'email'); ?>
        </div>
        <div class="admin-form-grid-2">
            <?php $text('profile_location', '所在地', '', 'text', '贵州'); ?>
            <?php $text('profile_skills', '技能标签', '用逗号分隔。', 'text', 'PHP, SQLite, Docker'); ?>
        </div>
        <?php $text('profile_accent', '主题色', '十六进制色值，留空跟随全站主色。', 'text', '#c0392b'); ?>
        <?php $textarea('profile_intro_text', '简介', '可换行；页面正文会接在简介下面。', 90); ?>

        <h3 class="admin-form-group">板块开关与标题</h3>
        <div class="admin-form-grid-2" style="gap:4px 18px;">
            <label class="admin-check"><input type="checkbox" name="profile_show_about" value="1"<?= (string) setting('profile_show_about', '1') === '1' ? ' checked' : '' ?>><span>显示「关于我」</span></label>
            <?php $text('profile_sec_about', '板块标题', '', 'text', '关于我'); ?>
            <label class="admin-check"><input type="checkbox" name="profile_show_timeline" value="1"<?= (string) setting('profile_show_timeline', '1') === '1' ? ' checked' : '' ?>><span>显示时间线</span></label>
            <?php $text('profile_sec_timeline', '板块标题', '', 'text', '一路走来'); ?>
            <label class="admin-check"><input type="checkbox" name="profile_show_steam" value="1"<?= (string) setting('profile_show_steam', '1') === '1' ? ' checked' : '' ?>><span>显示 Steam 卡片</span></label>
            <?php $text('profile_sec_steam', '板块标题', '', 'text', '游戏时间'); ?>
            <label class="admin-check"><input type="checkbox" name="profile_show_github" value="1"<?= (string) setting('profile_show_github', '1') === '1' ? ' checked' : '' ?>><span>显示 GitHub 仓库</span></label>
            <?php $text('profile_sec_github', '板块标题', '', 'text', '开源项目'); ?>
            <label class="admin-check"><input type="checkbox" name="profile_show_achv" value="1"<?= (string) setting('profile_show_achv', '1') === '1' ? ' checked' : '' ?>><span>显示成就徽章</span></label>
            <?php $text('profile_sec_achv', '板块标题', '', 'text', '一些成就'); ?>
        </div>

        <h3 class="admin-form-group">GitHub</h3>
        <div class="admin-form-grid-2">
            <?php $text('profile_github_user', 'GitHub 用户名', '填写后自动抓取公开仓库。', 'text', 'suyihang15'); ?>
            <?php $text('profile_github_count', '展示仓库数量', '', 'number', '6'); ?>
        </div>
        <?php $text('profile_github_token', 'GitHub 令牌（可选）', '公开仓库不填也能用。填了额度更宽，建议只给只读权限。', 'password'); ?>

        <h3 class="admin-form-group">Steam</h3>
        <div class="admin-form-grid-2">
            <?php $text('profile_steam_id', 'Steam ID', '个人资料页链接里那串 17 位数字。'); ?>
            <?php $text('profile_steam_key', 'Steam Web API Key', '在 steamcommunity.com/dev/apikey 申请。', 'password'); ?>
        </div>
        <div class="admin-form-grid-2">
            <?php $text('profile_steam_count', '展示游戏数量', '按游玩时长排序取前 N 个。', 'number', '12'); ?>
            <div class="admin-form-row">
                <label for="profile_steam_style">展示样式</label>
                <select class="admin-select" id="profile_steam_style" name="profile_steam_style">
                    <option value="list"<?= (string) setting('profile_steam_style', 'list') === 'list' ? ' selected' : '' ?>>列表（像 Steam 库，一行一款）</option>
                    <option value="grid"<?= (string) setting('profile_steam_style', 'list') === 'grid' ? ' selected' : '' ?>>网格（封面卡片）</option>
                </select>
            </div>
        </div>

        <h3 class="admin-form-group">时间线</h3>
        <?php $textarea('profile_timeline', '成长时间线', '一行一条：年份|标题|描述|类别。类别填 学习 / 游戏 / 生活 / 工作，圆点颜色不同。', 130); ?>
        <p class="hint" style="margin:0;line-height:1.7;">示例：2025|折腾家里的 NAS|装了一堆服务，从影音库到博客|生活<br>2026|拿到奖学金|校级二等奖|学习</p>

        <h3 class="admin-form-group">成就</h3>
        <?php $textarea('profile_achievements', '成就徽章', '一行一条：年份|标题|描述。', 100); ?>
        <p class="hint" style="margin:0;line-height:1.7;">示例：2025|博客上线|自己写的程序第一次跑起来</p>
    </div>
</div>

<div class="admin-panel">
    <div class="admin-panel-head"><div><h2>个人资料</h2><p>关于页与首页署名信息。</p></div></div>
            <div class="admin-form">
                <div class="admin-form-grid-2">
                    <?php $text('profile_title', '显示名称', '留空时使用站点名称。'); ?>
                    <?php $text('profile_tagline', '一句话签名'); ?>
                </div>
                <?php $textarea('profile_intro', '个人简介', '留空时使用站点描述。', 86); ?>
                <div class="admin-form-grid-2">
                    <?php $text('profile_location', '所在地', '', 'text', '贵州'); ?>
                    <?php $text('profile_experience', '经验 / 身份', '', 'text', '技术爱好者'); ?>
                    <?php $text('profile_stack', '技术栈', '', 'text', 'python'); ?>
                </div>
            </div>
        </div>

        <div class="admin-panel">
            <div class="admin-panel-head"><div><h2>社交</h2><p>页脚与关于页展示。</p></div></div>
            <div class="admin-form">
                <div class="admin-form-grid-2">
                    <?php $text('social_qq_qr', 'QQ 二维码图片', '图片地址，留空则不显示。'); ?>
                    <?php $text('social_wechat_qr', '微信二维码图片', '图片地址，留空则不显示。'); ?>
                    <?php $text('social_bilibili', 'B 站主页', '', 'url', 'https://space.bilibili.com/...'); ?>
                    <?php $text('social_github', 'GitHub 主页', '', 'url', 'https://github.com/...'); ?>
                </div>
            </div>
        </div>

        <div class="admin-panel">
            <div class="admin-panel-head"><div><h2>赞赏</h2><p>赞赏说明与收款二维码。</p></div></div>
            <div class="admin-form">
                <?php $textarea('donation_description', '赞赏说明', '', 70); ?>
                <div class="admin-form-grid-2">
                    <?php $text('donation_wechat', '微信赞赏说明', '可填写微信号或提示文字。'); ?>
                    <?php $text('donation_alipay', '支付宝赞赏说明', '可填写账号或提示文字。'); ?>
                    <?php $text('donation_wechat_qr', '微信赞赏二维码', '图片地址。'); ?>
                    <?php $text('donation_alipay_qr', '支付宝赞赏二维码', '图片地址。'); ?>
                </div>
            </div>
        </div>

        <div class="admin-panel">
            <div class="admin-panel-head"><div><h2>友链页面</h2><p>申请说明与本站信息。</p></div></div>
            <div class="admin-form">
                <?php $textarea('links_page_intro', '页面介绍', '', 70); ?>
                <div class="admin-form-grid-2">
                    <?php $text('links_page_apply_title', '申请标题', '留空时显示“申请友链”。'); ?>
                    <?php $text('links_page_apply_contact', '申请联系方式'); ?>
                </div>
                <?php $textarea('links_page_apply_content', '申请说明', '支持纯文本，换行会保留。', 100); ?>
                <?php $text('links_page_site_intro', '本站信息', '用于友链申请页展示的站点简介。'); ?>
            </div>
        </div>

        <div class="admin-panel">
            <div class="admin-panel-head"><div><h2>备案信息</h2><p>页脚展示的备案编号。</p></div></div>
            <div class="admin-form">
                <div class="admin-form-grid-2">
                    <?php $text('icp_record_number', 'ICP 备案号'); ?>
                    <?php $text('icp_record_url', 'ICP 备案链接', '', 'url', 'https://beian.miit.gov.cn'); ?>
                    <?php $text('psb_record_number', '公安备案号'); ?>
                    <?php $text('psb_record_url', '公安备案链接', '', 'url', 'https://beian.mps.gov.cn'); ?>
                </div>
            </div>
        </div>

        <div class="admin-panel">
            <div class="admin-panel-head"><div><h2>评论</h2><p>审核与展示规则。</p></div></div>
            <div class="admin-form">
                <?php foreach ([
                    'comment_moderation' => '新评论需要审核后显示',
                    'comment_whitelist'  => '已审核通过作者的评论直接显示',
                    'require_name_email' => '评论必须填写昵称和邮箱',
                ] as $key => $label): ?>
                <label class="admin-check">
                    <input type="checkbox" name="<?= e($key) ?>" value="1"<?= (string) setting($key, '0') === '1' ? ' checked' : '' ?>>
                    <span><?= e($label) ?></span>
                </label>
                <?php endforeach; ?>
            </div>
        </div>

        <div class="admin-panel" id="mail">
            <div class="admin-panel-head">
                <div><h2>邮件通知</h2><p>评论提醒与测试邮件，SMTP 参数保存在本站设置中。</p></div>
            </div>
            <div class="admin-form">
                <label class="admin-check">
                    <input type="checkbox" name="mail_enabled" value="1"<?= (string) setting('mail_enabled', '0') === '1' ? ' checked' : '' ?>>
                    <span>启用邮件通知</span>
                </label>
                <label class="admin-check">
                    <input type="checkbox" name="commenter_notify" value="1"<?= setting_bool('commenter_notify', true) ? ' checked' : '' ?>>
                    <span>评论人通知（审核通过时通知作者，被回复时通知原评论者）</span>
                </label>
                <div class="admin-form-row">
                    <label for="smtp_preset">常用邮箱服务商</label>
                    <div class="smtp-preset-row">
                        <select class="admin-select" id="smtp_preset" data-smtp-preset>
                            <option value="">选择后自动填入主机、端口与加密方式</option>
                            <option value="smtp.qq.com|465|ssl">QQ 邮箱（smtp.qq.com:465 SSL）</option>
                            <option value="smtp.163.com|465|ssl">163 邮箱（smtp.163.com:465 SSL）</option>
                            <option value="smtp.126.com|465|ssl">126 邮箱（smtp.126.com:465 SSL）</option>
                            <option value="smtp.gmail.com|587|tls">Gmail（smtp.gmail.com:587 STARTTLS）</option>
                            <option value="smtp-mail.outlook.com|587|tls">Outlook（smtp-mail.outlook.com:587 STARTTLS）</option>
                        </select>
                    </div>
                    <span class="hint">QQ、163、126 邮箱请使用“授权码”作为 SMTP 密码，不是登录密码。</span>
                </div>
                <div class="admin-form-grid-2">
                    <div class="admin-form-row">
                        <label for="smtp_host">SMTP 主机 *</label>
                        <input class="admin-input" type="text" id="smtp_host" name="smtp_host" value="<?= e($value('smtp_host')) ?>" placeholder="smtp.example.com">
                    </div>
                    <div class="admin-form-row">
                        <label for="smtp_port">端口</label>
                        <input class="admin-input" type="number" id="smtp_port" name="smtp_port" value="<?= e($value('smtp_port') !== '' ? $value('smtp_port') : '465') ?>" min="1" max="65535">
                    </div>
                    <div class="admin-form-row">
                        <label for="smtp_secure">加密方式</label>
                        <select class="admin-select" id="smtp_secure" name="smtp_secure">
                            <option value="ssl"<?= $smtpSecure === 'ssl' ? ' selected' : '' ?>>SSL（常用 465）</option>
                            <option value="tls"<?= $smtpSecure === 'tls' ? ' selected' : '' ?>>STARTTLS（常用 587）</option>
                            <option value="none"<?= $smtpSecure === 'none' ? ' selected' : '' ?>>不加密（仅内网）</option>
                        </select>
                    </div>
                </div>
                <div class="admin-form-grid-2">
                    <div class="admin-form-row">
                        <label for="smtp_user">SMTP 用户名</label>
                        <input class="admin-input" type="text" id="smtp_user" name="smtp_user" value="<?= e($value('smtp_user')) ?>" autocomplete="off">
                        <span class="hint">通常与发件邮箱相同。</span>
                    </div>
                    <div class="admin-form-row">
                        <label for="smtp_pass">SMTP 密码 / 授权码</label>
                        <div class="smtp-pass-row">
                            <input class="admin-input" type="password" id="smtp_pass" name="smtp_pass" value="" autocomplete="new-password" placeholder="<?= $hasSmtpPass ? '已保存，留空则不修改' : '未设置' ?>">
                            <button class="admin-btn admin-btn-sm" type="button" data-toggle-pass="smtp_pass" aria-controls="smtp_pass" aria-pressed="false">显示</button>
                        </div>
                        <?php if ($hasSmtpPass): ?>
                        <label class="admin-check"><input type="checkbox" name="smtp_pass_clear" value="1"><span>清除已保存的密码</span></label>
                        <?php endif; ?>
                    </div>
                    <div class="admin-form-row">
                        <label for="smtp_from">发件地址 *</label>
                        <input class="admin-input" type="email" id="smtp_from" name="smtp_from" value="<?= e($value('smtp_from')) ?>" placeholder="noreply@example.com">
                    </div>
                    <div class="admin-form-row">
                        <label for="smtp_from_name">发件人名称</label>
                        <input class="admin-input" type="text" id="smtp_from_name" name="smtp_from_name" value="<?= e($value('smtp_from_name')) ?>" placeholder="<?= e(site_name()) ?>">
                    </div>
                </div>
                <div class="admin-form-row">
                    <label for="notify_email">通知接收邮箱</label>
                    <input class="admin-input" type="email" id="notify_email" name="notify_email" value="<?= e($value('notify_email')) ?>" placeholder="留空则发送给第一个管理员邮箱">
                </div>
                <div class="admin-note">密码只保存在本站 SQLite 中，页面不会回显；保存后可在页面底部发送测试邮件。</div>
            </div>
        </div>
    </div>


<div class="admin-panel" style="margin-top:18px;" id="ai">
    <div class="admin-panel-head">
        <div>
            <h2>站内 AI</h2>
            <p>右下角的鲸鱼娘助手 + 评论/友链初筛。所有调用都走你自己的 key，密钥只存服务端。</p>
        </div>
    </div>
    <div class="admin-form">

        <h3 class="admin-form-group">人设</h3>
        <div class="admin-form-row">
            <label for="ai_name">助手名字</label>
            <input class="admin-input" type="text" id="ai_name" name="ai_name"
                   value="<?= e((string) setting('ai_name', '鲸鱼娘')) ?>" placeholder="鲸鱼娘">
            <span class="hint">显示在聊天气泡标题上。</span>
        </div>
        <div class="admin-form-row">
            <label for="ai_owner">站主称呼</label>
            <input class="admin-input" type="text" id="ai_owner" name="ai_owner"
                   value="<?= e((string) setting('ai_owner', '苏（suyihang15）') ) ?>" placeholder="苏（suyihang15）">
            <span class="hint">别人问“站长是谁”时，她照着这个答。</span>
        </div>
        <div class="admin-form-row">
            <label for="ai_persona">口吻</label>
            <textarea class="admin-textarea" id="ai_persona" name="ai_persona" rows="4"
                      placeholder="留空用默认：口语、短句、像真人，不要客服腔"><?= e((string) setting('ai_persona', '')) ?></textarea>
            <span class="hint">想让她更皮、更正经、或换种说话方式，都写这儿。</span>
        </div>
        <div class="admin-form-row">
            <label for="ai_greeting">开场白</label>
            <textarea class="admin-textarea" id="ai_greeting" name="ai_greeting" rows="2"
                      placeholder="来了。想找什么直接问，站里写过的我基本都记得。"><?= e((string) setting('ai_greeting', '')) ?></textarea>
        </div>
        <div class="admin-form-row">
            <label for="ai_chips">推荐问题</label>
            <textarea class="admin-textarea" id="ai_chips" name="ai_chips" rows="3"
                      placeholder="一行一个，留空用默认"><?= e((string) setting('ai_chips', '')) ?></textarea>
            <span class="hint">访客打开时显示的快捷按钮，点一下就发出去。</span>
        </div>

        <h3 class="admin-form-group">连接</h3>
        <div class="admin-form-row">
            <label for="ai_base">接口地址</label>
            <input class="admin-input" type="text" id="ai_base" name="ai_base"
                   value="<?= e((string) setting('ai_base', 'https://api.deepseek.com/v1')) ?>"
                   placeholder="https://api.deepseek.com/v1">
            <span class="hint">任何 OpenAI 兼容的 <code>/chat/completions</code> 接口，填到 <code>/v1</code> 为止。</span>
        </div>
        <div class="admin-form-row">
            <label for="ai_model">模型</label>
            <input class="admin-input" type="text" id="ai_model" name="ai_model"
                   value="<?= e((string) setting('ai_model', 'deepseek-chat')) ?>" placeholder="deepseek-chat">
        </div>
        <div class="admin-form-row">
            <label for="ai_key">密钥</label>
            <input class="admin-input" type="password" id="ai_key" name="ai_key" value="" autocomplete="new-password"
                   placeholder="<?= (string) setting('ai_key', '') !== '' ? '已设置（留空表示不修改）' : 'sk-...' ?>">
            <?php if ((string) setting('ai_key', '') !== ''): ?>
            <label class="admin-check"><input type="checkbox" name="ai_key_clear" value="1"><span>清除已保存的密钥</span></label>
            <?php endif; ?>
            <span class="hint">存在站点数据库里，只在服务端调用时读取，不会出现在页面源码。</span>
        </div>
        <div class="admin-form-row">
            <label for="ai_timeout">超时（秒）</label>
            <input class="admin-input" type="number" min="5" max="120" id="ai_timeout" name="ai_timeout"
                   value="<?= e((string) setting('ai_timeout', '30')) ?>">
        </div>

        <h3 class="admin-form-group">用量控制</h3>
        <label class="admin-check">
            <input type="checkbox" name="ai_enabled" value="1"<?= setting_bool('ai_enabled', true) ? ' checked' : '' ?>>
            <span>启用站内 AI 助手（关掉后前台挂件消失、接口直接返回未开启）</span>
        </label>
        <label class="admin-check">
            <input type="checkbox" name="ai_cache" value="1"<?= setting_bool('ai_cache', true) ? ' checked' : '' ?>>
            <span>相同问题 30 分钟内复用答案（同一句话反复问不重复扣费）</span>
        </label>
        <div class="admin-form-row">
            <label for="ai_daily_limit">每天上限（次）</label>
            <input class="admin-input" type="number" min="0" max="10000" id="ai_daily_limit" name="ai_daily_limit"
                   value="<?= e((string) setting('ai_daily_limit', '300')) ?>">
            <span class="hint">对话接口每天最多调用这么多次，超了自动停到第二天；填 0 表示不限（不建议）。</span>
        </div>
        <div class="admin-form-row">
            <label for="ai_temperature">发散程度</label>
            <input class="admin-input" type="number" step="0.1" min="0" max="1.5" id="ai_temperature" name="ai_temperature"
                   value="<?= e((string) setting('ai_temperature', '0.6')) ?>">
            <span class="hint">0 最稳，1.0 以上容易说嗨。默认 0.6。</span>
        </div>
        <label class="admin-check">
            <input type="checkbox" name="ai_show_refs" value="1"<?= setting_bool('ai_show_refs', true) ? ' checked' : '' ?>>
            <span>回答下面显示参考文章</span>
        </label>
        <div class="admin-form-row">
            <label for="ai_max_tokens">回答长度上限</label>
            <input class="admin-input" type="number" min="120" max="2000" id="ai_max_tokens" name="ai_max_tokens"
                   value="<?= e((string) setting('ai_max_tokens', '600')) ?>">
            <span class="hint">越大越啰嗦也越贵，600 左右够回答一段。</span>
        </div>

        <h3 class="admin-form-group">审核</h3>
        <label class="admin-check">
            <input type="checkbox" name="ai_mod_comment" value="1"<?= setting_bool('ai_mod_comment', true) ? ' checked' : '' ?>>
            <span>评论初筛：可疑评论自动转待审并标出理由（短评论、没链接的不调接口，省 token）</span>
        </label>
        <label class="admin-check">
            <input type="checkbox" name="ai_mod_link" value="1"<?= setting_bool('ai_mod_link', true) ? ' checked' : '' ?>>
            <span>友链初筛：申请表提交时先判一遍，结果写在待审列表里</span>
        </label>
        <label class="admin-check">
            <input type="checkbox" name="link_request_open" value="1"<?= setting_bool('link_request_open', true) ? ' checked' : '' ?>>
            <span>友链页开放「在线提交申请」表单</span>
        </label>
        <div class="admin-note">
            AI 只做初筛和降级，不会删你的东西：评论判为垃圾只是变待审，友链申请一律进待审。
        </div>
        

        <h3 class="admin-form-group">今天用了多少</h3>
        <div class="admin-note" style="display:flex;gap:28px;flex-wrap:wrap;">
            <span>对话：<strong><?= (int) ($aiUsage['calls'] ?? 0) ?></strong> 次，约 <strong><?= number_format((int) ($aiUsage['tokens'] ?? 0)) ?></strong> tokens</span>
            <span>审核：<strong><?= (int) ($aiUsageMod['calls'] ?? 0) ?></strong> 次，约 <strong><?= number_format((int) ($aiUsageMod['tokens'] ?? 0)) ?></strong> tokens</span>
            <span style="color:var(--text-muted);">上限 <?= (int) ai_daily_limit() === 0 ? '不限' : (int) ai_daily_limit() . ' 次/天' ?></span>
        </div>

    </div>
</div>

    <div class="admin-savebar">
        <button class="admin-btn admin-btn-primary" type="submit">保存设置</button>
        <span class="admin-small admin-muted">修改站点地址后请确认域名与证书配置。</span>
    </div>
</form>


<style>
.admin-form-group{margin:1.1rem 0 .5rem;padding-bottom:.35rem;border-bottom:1px solid var(--border);
  font-size:.82rem;font-weight:600;color:var(--text-secondary);letter-spacing:.02em}
.admin-form-group:first-child{margin-top:0}
</style>

<div class="admin-panel" style="margin-top:18px;" id="mail-test-panel">
    <div class="admin-panel-head">
        <div><h2>发送测试邮件</h2><p>先保存 SMTP 配置，再向指定邮箱发送测试；结果会显示在下方。</p></div>
    </div>
    <form class="mail-test-form" id="mail-test-form" action="<?= e(admin_url('settings/mail-test/')) ?>" method="post">
        <?= Auth::csrfField() ?>
        <input class="admin-input" type="email" name="to" value="<?= e($notifyTo) ?>" placeholder="收件邮箱" required>
        <button class="admin-btn" type="submit">发送测试</button>
        <span class="mail-test-status" id="mail-test-status" role="status" aria-live="polite"></span>
    </form>
</div>

<div class="admin-panel" id="live2d-manage" style="margin-top:18px;">
    <div class="admin-panel-head">
        <div><h2>看板娘模型管理</h2><p>上传 Cubism 3/4 模型压缩包，或删除不再使用的模型目录。</p></div>
    </div>
    <form class="admin-form" action="<?= e(admin_url('settings/live2d-upload/')) ?>" method="post" enctype="multipart/form-data">
        <?= Auth::csrfField() ?>
        <div class="admin-form-grid-2">
            <div class="admin-form-row">
                <label for="live2d-model-zip">模型压缩包（zip）</label>
                <input class="admin-input" type="file" id="live2d-model-zip" name="model" accept=".zip,application/zip" required>
                <span class="hint">把含 .model3.json、.moc3、贴图和动作的模型文件夹整体压缩上传；当前服务器单个 zip 上限 <?= e(human_bytes(php_upload_limit())) ?>（PHP upload_max_filesize / post_max_size），解压后不超过 120MB。</span>
            </div>
            <div class="admin-form-row">
                <label for="live2d-model-dir">存放目录名</label>
                <input class="admin-input" type="text" id="live2d-model-dir" name="dir" placeholder="留空则使用压缩包文件名">
                <span class="hint">仅字母、数字、点、下划线、短横线；重名会自动加后缀。</span>
            </div>
        </div>
        <div><button class="admin-btn admin-btn-primary" type="submit">上传并启用</button></div>
    </form>

    <?php $live2dInstalled = live2d_models(); $live2dActive = (string) setting('live2d_model', ''); $live2dInUse = $live2dActive !== '' ? $live2dActive : live2d_active_model(); ?>
    <div class="admin-table-wrap" style="margin-top:16px;">
        <?php if ($live2dInstalled): ?>
        <table class="admin-table">
            <thead><tr><th>模型</th><th>模型文件</th><th>操作</th></tr></thead>
            <tbody>
            <?php foreach ($live2dInstalled as $live2dRel => $live2dName): ?>
            <?php $live2dFolder = explode('/', $live2dRel)[0]; $live2dUsed = $live2dInUse !== '' && str_starts_with($live2dInUse, $live2dFolder . '/'); $live2dDeletable = str_contains($live2dRel, '/') && !$live2dUsed && is_dir(live2d_model_dir() . '/' . $live2dFolder); ?>
            <tr>
                <td><?= e($live2dName) ?><?= $live2dInUse === $live2dRel ? ' <span class="admin-badge">当前</span>' : '' ?><?= $live2dUsed && $live2dInUse !== $live2dRel ? ' <span class="admin-badge">使用中</span>' : '' ?></td>
                <td class="admin-mono admin-small"><?= e($live2dRel) ?></td>
                <td class="admin-cell-actions">
                    <?php if ($live2dDeletable): ?>
                    <form action="<?= e(admin_url('settings/live2d-delete/')) ?>" method="post" data-confirm="确定删除模型目录“<?= e($live2dFolder) ?>”吗？删除后需要重新上传才能恢复。">
                        <?= Auth::csrfField() ?>
                        <input type="hidden" name="model" value="<?= e($live2dFolder) ?>">
                        <button class="admin-btn admin-btn-sm admin-btn-danger" type="submit">删除</button>
                    </form>
                    <?php elseif ($live2dUsed): ?>
                    <span class="admin-muted admin-small">使用中，先切换再删除</span>
                    <?php else: ?>
                    <span class="admin-muted admin-small">随包模型</span>
                    <?php endif; ?>
                </td>
            </tr>
            <?php endforeach; ?>
            </tbody>
        </table>
        <?php else: ?>
        <div class="admin-empty">还没有发现模型，请上传 zip 压缩包。</div>
        <?php endif; ?>
    </div>
    <div class="admin-note">仅识别 Cubism 3/4 的 .model3.json 套装；Cubism 2 的 .model.json 不会被识别。请确认模型授权允许在你的站点使用。</div>
</div>

<?php $settingsJsVer = asset_version('assets/admin-settings.js'); ?>
<script src="/assets/admin-settings.js?v=<?= e($settingsJsVer) ?>"></script>
