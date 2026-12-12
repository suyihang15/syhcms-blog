<?php
// 网站统一入口：加载应用并处理当前请求。
declare(strict_types=1);

require dirname(__DIR__) . '/src/bootstrap.php';

(new App())->run();
