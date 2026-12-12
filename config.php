<?php
// 站点的数据库、目录、时区等全局配置。
return [
    'db'          => __DIR__ . '/data/site.sqlite',
    'uploads'     => __DIR__ . '/public/wp-content/uploads',
    'uploads_url' => '/wp-content/uploads',
    'sessions'    => __DIR__ . '/data/sessions',
    'cache'       => __DIR__ . '/data/cache',
    'timezone'    => 'Asia/Shanghai',
    'debug'       => false,
    'session'     => 'syhsid',
    'version'     => '1.5.1',
];
