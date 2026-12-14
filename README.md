# syhcms

一个轻量的个人博客程序：PHP + SQLite，不需要 Composer，也不需要单独的数据库服务。上传、安装、写文章，就这三步。

![version](https://img.shields.io/badge/version-1.5.1-blue) ![php](https://img.shields.io/badge/PHP-8.1%2B-777bb4) ![license](https://img.shields.io/badge/license-MIT-green)

## 功能特性

**前台主题**

- 响应式布局，手机 / 平板 / 桌面自适应
- 亮色 / 暗色模式，一键切换并记住偏好
- 文章自动生成目录（TOC），代码块带语法高亮与「复制」按钮
- 图片灯箱浏览、懒加载
- 文章页：上一篇 / 下一篇、相关文章、分类、标签
- 站内搜索、分类 / 标签 / 作者 / 日期归档

**内容与页面**

- 文章、页面两种内容类型
- 分类（支持多级）与标签
- 四种内置页面模板：友链页、留言板、归档页、统计页

**评论与互动**

- 嵌套回复
- 垃圾防护：蜜罐字段 + 频率限制 + 重复内容拦截
- 默认人工审核，可信邮箱可自动放行
- 新评论 / 回复 / 审核通过 邮件通知（SMTP）

**访问统计**

- 文章浏览量
- 访问来源自动分类：直接访问 / 搜索引擎 / 社交平台 / 外链
- 30 天趋势、热门文章、分类热度（统计页可视化）

**后台管理**

- 仪表盘：文章、评论、媒体、友链、浏览量总览
- 文章 / 页面 / 分类 / 标签 / 评论 / 媒体库 / 菜单 / 友链 / 用户 全后台管理
- 多角色：管理员、编辑、作者、订阅者
- 媒体库：图片（jpg / png / gif / webp / avif）、PDF、ZIP、文本上传

**外观与个性化**

- 主题色、背景色、文字色在线调色
- Logo、favicon、首页封面、横幅文字
- 自定义 CSS（附加在主题样式之后）
- 社交链接（QQ / 微信二维码、B 站、GitHub）
- 打赏二维码、备案号（ICP / 公安）

**SEO 与订阅**

- 自动生成 `sitemap.xml`、`robots.txt`
- RSS / Atom 订阅（文章 + 评论）
- canonical、Open Graph 标签
- favicon 301 重定向

**运维友好**

- 数据全部存于单个 SQLite 文件，备份即复制一个文件
- 无第三方依赖、无 Composer、无数据库服务
- 内置命令行安装脚本，自动检查 PHP 版本与扩展

## 环境要求

- PHP 8.1 及以上
- 必需扩展：`pdo_sqlite`、`mbstring`、`gd`、`fileinfo`
- 可选扩展：`curl` 用于友链 RSS 抓取，`dom` 用于 XML 解析，`zip` 用于上传 Live2D 压缩包
- Nginx 或 Apache（Apache 已内置 `public/.htaccess`）
- `data/` 和 `public/wp-content/uploads/` 需要可写

## 快速部署

可通过面板、命令行或手动配置部署。

### 方式一：宝塔面板

1. 安装宝塔面板，软件商店装好 **Nginx** 和 **PHP 8.1+**；在「PHP 设置 → 安装扩展」里确认 `pdo_sqlite`、`mbstring`、`gd`、`fileinfo` 四个扩展已安装（`pdo_sqlite` 尤其要确认）。
2. 「网站 → 添加站点」，填域名并创建。
3. 进入站点目录，上传压缩包并解压。
4. 「网站 → 设置 → 网站目录」，把 **运行目录** 选为 `/public`（关键步骤）。
5. 「网站 → 设置 → 伪静态」，粘贴：

   ```nginx
   location / {
       try_files $uri $uri/ /index.php?$query_string;
   }
   ```

6. 给 `data/` 和 `public/wp-content/uploads/` 写权限（文件管理器里右键目录 → 权限 → 勾选写入，或命令行 `chmod 775`）。
7. 浏览器打开 `http://你的域名/install.php`，填写站点信息，完成安装。
8. 删除 `public/install.php`，然后访问 `http://你的域名/admin/` 登录。

### 方式二：一条命令（命令行）

上传解压后，在站点目录执行：

```bash
bash deploy/install.sh \
  --site-url=https://example.com \
  --site-name=我的博客 \
  --admin-user=admin \
  --admin-pass=你的密码
```

脚本会自动检查 PHP 版本与扩展、创建目录并设置权限。装完后再按下方「Nginx 配置」把 root 指向 `public/` 即可。

### 方式三：手动（通用服务器）

把站点根目录指向 `public/`，浏览器访问 `/install.php` 按提示安装。Nginx 见下方；Apache 无需额外配置，程序已自带 `public/.htaccess`，只要确保开启 `mod_rewrite`。

> 安装会创建 `data/site.sqlite`、关于 / 归档 / 统计 / 留言板 / 友链页面和导航菜单。网页安装时自行填写账号密码；命令行安装必须指定 `--admin-pass`（至少 8 位）。重复运行安装不会覆盖现有数据。

## Nginx 配置

`deploy/nginx.conf.example` 是完整示例，核心只有两行：

```nginx
root /www/wwwroot/example.com/public;   # 指向 public/，不是程序根目录

location / {
    try_files $uri $uri/ /index.php?$query_string;
}
```

`fastcgi_pass` 地址按你的环境改：

| 环境 | fastcgi_pass |
| --- | --- |
| 宝塔面板 | `unix:/tmp/php-cgi-81.sock`（版本号换成你的）|
| Debian / Ubuntu | `unix:/run/php/php8.1-fpm.sock` |
| 通用 | `127.0.0.1:9000` |

## Apache 配置

无需手动写伪静态。确认启用 `mod_rewrite` 后，把 `DocumentRoot` 指向 `public/` 即可，`public/.htaccess` 已包含规则。若你的环境禁用了 `.htaccess`，把下面规则写进虚拟主机：

```apache
<IfModule mod_rewrite.c>
    RewriteEngine On
    RewriteCond %{REQUEST_FILENAME} -f [OR]
    RewriteCond %{REQUEST_FILENAME} -d
    RewriteRule ^ - [L]
    RewriteRule ^ index.php [L]
</IfModule>
```

## 后台

- 地址：`/admin/`
- 首次登录：使用安装时设置的账号和密码
- 设置：站点名称、描述、地址、时区、每页文章数、备案号、SMTP 邮件通知
- 外观：主题色、背景色、文字色、Logo、favicon、首页封面、横幅文字、自定义 CSS
- 内容：文章、页面、分类、标签、评论、媒体库、菜单、友链、用户

## 自定义

大部分调整不需要改代码：

1. **配色**：后台「外观」里直接选颜色；也可以写自定义 CSS，例如：

   ```css
   :root {
       --primary: #0a84ff;
       --bg: #f7f7f8;
       --text: #1d1d1f;
   }
   ```

2. **首页**：外观页可以换封面图和横幅文字；不填封面时使用 `public/assets/home.jpg`。
3. **页面模板**：新建页面时可选模板 —— `page-links.php` 是友链页，`page-guestbook.php` 是留言板，`page-archive.php` 是归档页，`page-stats.php` 是统计页。
4. **导航**：后台「菜单」里增删，支持把页面挂到导航上。
5. **友链**：后台「友链」维护分组、名称、地址和头像；页脚会自动展示。
6. **评论**：默认需要审核；可在「设置 - 评论」里调整，邮件提醒在「设置 - 邮件通知」里配置。

## 目录结构与文件说明

```
syhcms/
├── config.php              全局配置：数据库、上传、会话、缓存、时区、调试
├── deploy/
│   ├── install.sh          命令行一键安装脚本（自动检查环境、建目录、装数据）
│   └── nginx.conf.example  Nginx 站点配置示例
├── bin/
│   └── import.php          WordPress 数据导入脚本（可选工具）
├── data/                   SQLite 数据库、会话、缓存、备份（不对外，需可写）
├── public/                 Web 根目录（站点 DocumentRoot 指向这里）
│   ├── index.php           入口文件：加载引导并运行应用
│   ├── install.php         安装向导（浏览器 / 命令行共用，装完删掉）
│   ├── router.php          PHP 内置服务器路由（php -S 本地调试用）
│   ├── .htaccess           Apache 伪静态规则
│   ├── assets/             主题 CSS / JS、默认封面、看板娘（Live2D）
│   │   ├── site.css        基础主题样式
│   │   ├── site-redesign.css  重设计 v3 覆盖样式（载入于 site.css 之后）
│   │   ├── site.js         前端交互脚本
│   │   ├── mascot.js       看板娘逻辑
│   │   └── live2d.js / live2d/  Live2D 渲染器与模型
│   └── wp-content/uploads/ 后台上传的媒体文件（需可写）
├── src/                    后端核心代码
└── templates/              前端模板
```

### 后端 `src/` 各文件

| 文件 | 作用 |
| --- | --- |
| `bootstrap.php` | 引导：定义常量、加载依赖、时区、错误处理、会话初始化、建目录 |
| `App.php` | 前端控制器：路由分发（API / 后台 / 评论 / 前台）、安全响应头 |
| `Frontend.php` | 前台逻辑：首页、文章、页面、归档、搜索、RSS、站点地图、评论提交 |
| `Admin.php` | 后台逻辑：登录、仪表盘、文章 / 页面 / 分类 / 标签 / 评论 / 媒体 / 菜单 / 友链 / 用户 / 设置 / 外观 / 源码编辑 |
| `Auth.php` | 认证与会话：登录 / 登出、角色权限、CSRF、密码哈希（兼容 WordPress 旧哈希） |
| `Database.php` | SQLite 封装：PDO 连接、建表迁移、增删改查辅助方法 |
| `Mailer.php` | 极简 SMTP 客户端：评论 / 回复 / 审核通过邮件通知 |
| `CodeEditor.php` | 后台源码编辑器：目录白名单、语法检查、自动备份、原子写入 |
| `helpers.php` | 全局辅助函数：HTML 转义、URL 生成、短代码解析、目录生成、统计、菜单、分页等 |

### 前端 `templates/` 各文件

前台（`templates/`）：

| 文件 | 作用 |
| --- | --- |
| `header.php` / `footer.php` | 页面布局的头部与底部（含导航、友链、备案、脚本加载） |
| `home.php` | 首页文章列表 |
| `single.php` | 单篇文章页（含上一篇 / 下一篇、相关文章、评论） |
| `page.php` | 普通页面 |
| `page-links.php` | 友链页面模板 |
| `page-guestbook.php` | 留言板页面模板 |
| `page-archive.php` | 归档页面模板 |
| `page-stats.php` | 访问统计页面模板 |
| `archive.php` | 分类 / 标签 / 作者 / 日期归档列表 |
| `search.php` | 搜索结果页 |
| `comments.php` | 评论列表与评论表单 |
| `404.php` | 404 页面 |
| `partials/post-card.php` | 文章卡片（列表页复用） |

后台（`templates/admin/`）：

| 文件 | 作用 |
| --- | --- |
| `header.php` / `footer.php` / `menu.php` | 后台布局：头部、底部、侧边导航 |
| `login.php` | 登录页 |
| `dashboard.php` | 仪表盘 |
| `posts.php` | 文章 / 页面列表（共用） |
| `post-edit.php` | 文章 / 页面编辑器 |
| `comments.php` | 评论管理 |
| `media.php` | 媒体库 |
| `terms.php` | 分类 / 标签管理 |
| `links.php` | 友链管理 |
| `users.php` | 用户管理 |
| `profile.php` | 个人资料 |
| `settings.php` | 站点设置 |
| `appearance.php` | 外观设置 |
| `code.php` | 源码编辑器 |
| `not-found.php` | 后台 404 |

## 主题说明（v3 · 长卷与扉页）

前台在 `site.css` 之上又加载了一层 `public/assets/site-redesign.css`，把早期「毛玻璃卡片」主题改成了编辑型的「左固定侧栏 + 纵向文章列表」：

- 左侧固定侧栏：身份（头像 / 标题 / 简介）、多级导航、站点统计、搜索与主题切换；
- 右侧内容列：按更新时间排列的纵向文章列表，靠留白与细分割线组织版面，去卡片、去阴影；
- 配色：暖纸 / 墨色 / 朱砂（`--primary` 朱砂红、衬线标题）；
- 右下角看板娘（Live2D），移动端自动收进侧栏菜单。

改动集中在 `templates/header.php`、`templates/home.php`、`templates/partials/post-card.php`、`templates/footer.php` 和 `public/assets/site-redesign.css`。

### gzip_static 说明

若 Nginx 开启了 `gzip_static on`，修改 `public/assets/` 下的 CSS / JS 后需要重新生成同名的 `.gz` 压缩副本：

```bash
gzip -k -9 -f public/assets/site.css public/assets/site-redesign.css public/assets/site.js public/assets/mascot.js public/assets/live2d.js
nginx -s reload
```

`.gz` 属于构建产物，已加入 `.gitignore`，仓库里不含。

## 本地检查

在项目根目录运行 `php -S 127.0.0.1:8080 -t public public/router.php`。需要自动刷新时，在命令前加 `SYH_DEV_RELOAD=1`；默认不注入刷新脚本。

安装所需 PHP 扩展后，运行 `python3 tests/http_smoke.py` 检查安装、分页和后台保存。测试使用临时目录和独立数据库，不会修改现有站点数据。

## 备份与恢复

需要备份的东西只有两样：

- `data/site.sqlite`（以及可能存在的 `site.sqlite-wal`、`site.sqlite-shm`）
- `public/wp-content/uploads/`

恢复时把文件放回原位，确认目录权限可写即可。换域名后记得在后台把「站点地址」改掉。

## 效果展示

在线演示：https://suyihang15.com/

| 首页（亮色） | 文章页 |
|---|---|
| ![首页](docs/screenshots/home.png) | ![文章页](docs/screenshots/post.png) |

| 暗色模式 | 归档页 |
|---|---|
| ![暗色](docs/screenshots/dark.png) | ![归档](docs/screenshots/archive.png) |

后台（后端）

<img width="2083" height="1380" alt="后台截图" src="https://github.com/user-attachments/assets/c869f09a-08fc-4b3c-9df5-737824518dc4" />



## 更新日志

### v1.5.0（2026-12）

**前台体验**

- 新增 **阅读模式**：文章页右上角一键切换到纯阅读视图，去掉干扰元素，适合长文
- 新增 **返回顶部按钮**：滚动后右下角浮出，点击平滑回顶
- 新增 **文章置顶**：后台勾选「置顶」，首页固定在最前，卡片带「置顶」标记
- 友链页在页脚增加入口，没进导航也能找到

**SEO / 结构化数据**

- 全站输出 `WebSite` + `SearchAction` 的 JSON-LD，站内搜索结果可直接进搜索引擎
- 文章页输出 `Article` 结构化数据（标题、作者、发布时间、封面、字数）

**后台与安全**

- 菜单链接增加协议校验，`javascript:`、`data:`、`vbscript:` 一律拒绝保存
- 设置项里的图片地址做格式校验，只接受站内路径或以 `/` 开头的相对地址、完整 `http(s)` 链接
- 修复搜索结果翻页异常（`/page/n/?s=关键词` 之前会被当成首页翻页）

**版本号**

- `config.php` 增加 `version` 字段，当前 `1.5.0`

## 许可

MIT License，作者 suyihang15。详见 `LICENSE`。

## 维护

本项目由 [suyihang15](https://github.com/suyihang15) 独立开发与维护，提交与代码均出自本人。

## 第三方插件（WordPress 基础兼容）

管理员进入「后台 → 站点 → 插件管理」（`/admin/plugins/`），上传 ZIP 后点击启用。
ZIP 内必须包含一个插件目录，目录内 PHP 入口文件使用 WordPress 标准插件头：

```php
<?php
/*
Plugin Name: My Plugin
Version: 1.0.0
Description: 在文章末尾添加文字
*/
defined('ABSPATH') || exit;
add_filter('the_content', function ($html) {
    return $html . '<p>感谢阅读！</p>';
});
```

也可以手动上传到 `data/plugins/my-plugin/main.php`，刷新插件管理页后启用。
插件保存在 public 目录外，安装后默认停用，不覆盖同名插件。
ZIP 上传需要 PHP zip 扩展，限制为压缩 20 MB、解压 50 MB、2000 个文件。
插件以 PHP 代码运行，应仅由管理员安装可信来源的代码。

当前兼容 API：`add_action`、`add_filter`、`remove_action`、`remove_filter`、
`do_action`、`apply_filters`、`register_activation_hook`、`plugin_basename`、
`plugin_dir_path`、`is_admin`、`current_user_can`（有限权限映射）、`esc_html`、
`esc_attr`、`__`、`_e`、`home_url`、`get_option`、`update_option`、`delete_option`。
自动触发 `plugins_loaded`、`init`、`wp_head`、`wp_footer`、`the_content`。
插件选项使用独立命名空间，不会覆盖博客自身设置。

这不是完整 WordPress 内核，不保证任意 WordPress 插件直接运行。
依赖 `$wpdb`、文章/用户模型、REST API、短代码、资源队列、计划任务、
WordPress 后台菜单等能力的插件需要单独适配。
停用只更新启用状态，不执行停用或卸载回调，不删除插件文件或数据。
如果插件导致站点出错，直接访问 `/admin/plugins/`；此页跳过插件加载，可用于恢复。
插件入口加载时抛出可捕获异常会自动停用并写入 PHP 错误日志；运行期回调错误需要手动停用。

参考：[WordPress 插件基础](https://developer.wordpress.org/plugins/plugin-basics/)。
验证基础插件行为：`php tests/plugins.php`。
