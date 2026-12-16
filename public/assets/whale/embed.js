/* 看板娘嵌入脚本。
 * 用法：
 *   <script src="https://suyihang15.com/assets/whale/embed.js" defer></script>
 * 可选参数（写在 src 后面）：
 *   ?size=small|medium|large    默认大小（小/中/大）
 *   &pos=br|bl|tr|tl            默认位置（右下/左下/右上/左上）
 */
(function () {
  if (window.__dshWhaleEmbed) return;
  window.__dshWhaleEmbed = 1;

  var ORIGIN = "https://suyihang15.com";
  var CSS = ORIGIN + "/assets/whale/dsh-whale-moe.css?v=75196bbf9aa1";
  var JS = ORIGIN + "/assets/whale/embed/whale-embed.js";

  // 取当前脚本标签，读它的地址参数
  var self = document.currentScript;
  if (!self) {
    var ss = document.getElementsByTagName("script");
    for (var i = ss.length - 1; i >= 0; i--) {
      if (ss[i].src && ss[i].src.indexOf("whale/embed.js") !== -1) { self = ss[i]; break; }
    }
  }
  var q = {};
  if (self && self.src) {
    try {
      new URL(self.src).searchParams.forEach(function (v, k) { q[k] = v; });
    } catch (e) { /* 老浏览器不认 URL，忽略参数 */ }
  }

  // 设置存进访客浏览器的 localStorage，看板娘自己会读
  try {
    var sizeMap = { small: "120", medium: "150", large: "200" };
    if (q.size && sizeMap[q.size]) {
      if (localStorage.getItem("whale-moe:customSize") === null) {
        localStorage.setItem("whale-moe:customSize", sizeMap[q.size]);
      }
    }
    if (q.pos && localStorage.getItem("whale-moe:floatX") === null) {
      var px = sizeMap[q.size] || localStorage.getItem("whale-moe:customSize") || "150";
      var w = parseInt(px, 10) || 150;
      var gap = 16;
      var x = (q.pos === "bl" || q.pos === "tl") ? gap : Math.max(gap, window.innerWidth - w - gap);
      var y = (q.pos === "tr" || q.pos === "tl") ? gap : Math.max(gap, window.innerHeight - w - gap);
      localStorage.setItem("whale-moe:floatX", String(x));
      localStorage.setItem("whale-moe:floatY", String(y));
    }
  } catch (e) { /* 隐私模式下 localStorage 可能不可用，不影响加载 */ }

  if (!document.querySelector('link[href="' + CSS + '"]')) {
    var l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = CSS;
    (document.head || document.documentElement).appendChild(l);
  }
  function run() {
    var s = document.createElement("script");
    s.src = JS;
    (document.body || document.documentElement).appendChild(s);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run, { once: true });
  } else {
    run();
  }
})();
