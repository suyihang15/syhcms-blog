/* 看板娘嵌入版：资源走绝对地址，供其它站点引用。 */
/* whale-moe-core v1 — pure, DOM-free state machine for the DSH whale-moe theme. */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.DshWhaleMoeCore = api;
})(typeof window === "undefined" ? null : window, function () {
  "use strict";

  var PACK_ID = "whale-moe";
  var AFK_MS = 180000;
  var SPEECH_GAP_MS = 6000;
  var SUCCESS_WINDOW_MS = 2000;
  var CURIOUS_WINDOW_MS = 6000;
  var TEASE_CHANCE = 0.006;

  /* Pose assets that exist in /assets/generated today. thinking/afk have
     dedicated approved poses; tool keeps the original running pose (user
     decision 2026-08-18); sleep keeps its own asset. */
  var POSES = Object.freeze({
    idle: "idle-cute",
    waiting: "waiting",
    thinking: "thinking",
    tool: "running",
    success: "success",
    failure: "failure",
    curious: "curious",
    teasing: "teasing",
    afk: "afk",
    blush: "blush",
    angry: "angry",
    eat: "eat",
    star: "star",
    celebrate: "celebrate",
    sleep: "sleep",
    greet: "greet",
    night: "night",
    wink: "wink",
    bold: "bold",
    abstract: "abstract",
    sweep: "sweep",
    workSlack: "work-slack",
    workRam: "work-ram",
    coolShades: "cool-shades",
    balanceLow: "balance-low",
    workPat: "work-pat",
    hidden: null
  });

  var LINES = Object.freeze({
    idle: [
      "主人～今天想做什么呀？",
      "工房一切就绪，随时可以开工哦。",
      "待机中……耳朵可没闲着，我听见 bug 在远处笑😼",
      "主人要是累了就戳戳我，免费解压，童叟无欺🫧",
      "今天风很轻，适合把待办也一起吹跑🌬️"
    ],
    waiting: [
      "点单吗？鲸鱼娘已经准备好啦～",
      "在等什么？等你一声令下，我立刻营业🎀",
      "新订单还没来，我先擦擦锅……擦擦主机💻",
      "排队中，鲸鱼娘的尾巴已经进入待命状态🐋"
    ],
    thinking: [
      "正在打奶油……不对，是在认真思考～",
      "让鲸鱼娘想想……尾巴都转起来了。",
      "思考中，请勿投喂，除非是能补脑的小蛋糕🧁",
      "这个问题有点东西，我正在把它盘圆🌀",
      "灵感加载中，进度条卡在 99% 是正常现象✨"
    ],
    tool: [
      "后厨开工！这单交给鲸鱼娘～",
      "叮叮当当，工具转起来啦。",
      "工作中！鲸鱼娘已经抱紧笔记本，闲人退散😤",
      "这速度，主人跟得上吗？跟不上就喝口水坐好🍵",
      "工具们今天也很听话，毕竟我管饭（虚拟的）🔧"
    ],
    success: [
      "叮！这炉烤好了！",
      "完成啦！请主人品尝～",
      "收工！限时夸夸窗口已开启，先到先得👏",
      "漂亮！这单稳得像我的发型……等等，我的发型呢😳",
      "搞定啦，主人可以摸鱼五分钟，我批准了🎫"
    ],
    failure: [
      "呜……翻车了，鲸鱼娘陪你一起修。",
      "别急别急，鲸鱼娘再烤一次！",
      "报错而已，又不是世界末日，鲸鱼娘抱抱先🥺",
      "这个 bug 好嚣张，看我把它的网线拔了💢",
      "失败了也别低头，鲸鱼娘的尾巴借你握一下🐋"
    ],
    curious: [
      "新订单？让我康康～",
      "主人换菜单了吗？",
      "咦，有好玩的事情，鲸鱼娘的雷达响了📡",
      "什么东西什么东西，给我也看看👀"
    ],
    teasing: [
      "主人认真工作的样子，很好看哦。",
      "偷偷给你加一颗糖～",
      "鲸鱼娘什么都没说，只是嘴角有点压不住😏",
      "主人今天的勤奋值有点高，是不是想卷死谁🌪️"
    ],
    afk: [
      "鲸鱼娘眯一会儿，有单就叫醒我～",
      "主人不在，鲸鱼娘先给工房放一首催眠曲🎵",
      "ZZZ……梦里也在帮主人数 bug🐑",
      "呼……有什么急事就摇摇我的尾巴，我马上醒🌙"
    ]
  });

  function pickLine(state, lineCount) {
    var lines = LINES[state] || [];
    if (lines.length === 0) return "";
    return lines[Math.abs(lineCount | 0) % lines.length];
  }

  /* 台词称呼替换:主人 → 用户对她的称呼;鲸鱼娘 → 她的自称。
     台词库里有 363 处自称,集中在这里替换而不是逐条改写。
     纯函数(不碰存储),便于单测;存储读取由表现层负责。 */
  function applyNames(line, title, selfName) {
    var text = String(line === null || line === undefined ? "" : line);
    var t = title === null || title === undefined || title === "" ? "主人" : String(title);
    var s = selfName === null || selfName === undefined || selfName === "" ? "鲸鱼娘" : String(selfName);
    return text.split("主人").join(t).split("鲸鱼娘").join(s);
  }

  /* 余额档位:纯函数,便于单测。阈值与表现层的播报/显示共用一套。
     amount 为 null/NaN 时返回 unknown(拿不到数据,不播报)。 */
  var BALANCE_TIERS = Object.freeze(["empty", "critical", "low", "ok", "good", "rich"]);

  function balanceTier(amount) {
    var n = Number(amount);
    if (amount === null || amount === undefined || amount === "" || !isFinite(n)) return "unknown";
    if (n <= 0) return "empty";
    if (n < 1) return "critical";
    if (n < 5) return "low";
    if (n < 20) return "ok";
    if (n < 100) return "good";
    return "rich";
  }

  function pickBalanceAccount(balances, preferredCurrency) {
    if (!Array.isArray(balances) || balances.length === 0) return null;
    var preferred = String(preferredCurrency || "CNY").toUpperCase();
    for (var i = 0; i < balances.length; i += 1) {
      var entry = balances[i];
      if (entry && String(entry.currency || "").toUpperCase() === preferred) return entry;
    }
    return balances[0] || null;
  }

  /* 余额显示文案:digits=false 时只给档位,不暴露具体金额(截图友好)。 */
  function formatBalance(amount, currency, detailed) {
    var tier = balanceTier(amount);
    if (tier === "unknown") return "—";
    var symbol = currency === "CNY" ? "¥" : (currency ? String(currency) + " " : "");
    if (detailed !== true) {
      var labels = { empty: "已见底", critical: "告急", low: "偏紧", ok: "正常", good: "充裕", rich: "很充裕" };
      return labels[tier];
    }
    var n = Number(amount);
    var text = n >= 100 ? n.toFixed(1) : (n >= 1 ? n.toFixed(2) : n.toFixed(3));
    return symbol + text;
  }

  /* ================= hit zones (pat regions) ================= */

  var HIT_ZONES = Object.freeze({
    /* Full-body square poses (float 200 / side-busy 112 / mini 64). Ordered:
       first matching rectangle wins (tail > head > belly); any miss falls
       back to head. Coordinates are normalized [0,1] of the 512x512 frame. */
    full: Object.freeze([
      Object.freeze({ id: "tail", x0: 0.00, y0: 0.78, x1: 1.00, y1: 1.00 }),
      Object.freeze({ id: "head", x0: 0.20, y0: 0.00, x1: 0.80, y1: 0.45 }),
      Object.freeze({ id: "belly", x0: 0.18, y0: 0.45, x1: 0.82, y1: 0.78 })
    ]),
    /* Peek poses (home-peek / workbench-peek) show only the face: whole area = head. */
    peek: Object.freeze([
      Object.freeze({ id: "head", x0: 0, y0: 0, x1: 1, y1: 1 })
    ])
  });

  /* Pure: nx, ny are the normalized click point inside the mascot frame.
     Boundaries are inclusive; the array order decides shared edges. */
  function hitZone(nx, ny, poseSet) {
    var set = HIT_ZONES[poseSet === "full" ? "full" : "peek"];
    if (!set) return "head";
    var x = Math.max(0, Math.min(1, Number(nx) || 0));
    var y = Math.max(0, Math.min(1, Number(ny) || 0));
    for (var i = 0; i < set.length; i += 1) {
      var z = set[i];
      if (x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1) return z.id;
    }
    return "head";
  }

  function base(prev) {
    var defaults = { state: "idle", since: -Infinity, lastSpeechAt: -Infinity, streak: 0, lineCount: 0 };
    return prev && typeof prev === "object" && typeof prev.state === "string"
      ? Object.assign({}, defaults, prev)
      : defaults;
  }

  /**
   * Pure transition. Priority: error > tool > thinking > success(window)
   * > curious(window) > waiting > afk/idle. Afk is evaluated after errors
   * and tools so real work never gets covered by the nap state.
   */
  function computeState(prev, signals, now, rng) {
    var p = base(prev);
    var t = typeof now === "number" && Number.isFinite(now) ? now : 0;
    var s = signals && typeof signals === "object" ? signals : {};
    var lastInteraction = typeof s.lastInteraction === "number" ? s.lastInteraction : t;

    if (s.petDisabled) {
      return { state: "hidden", pose: null, line: "", speak: false, at: t, since: t, lastSpeechAt: p.lastSpeechAt, streak: 0, lineCount: p.lineCount, mode: "normal" };
    }

    var state;
    if (s.error) state = "failure";
    else if (s.tool) state = "tool";
    else if (s.thinking) state = "thinking";
    else if (Number.isFinite(s.successAt) && s.successAt >= 0 && t - s.successAt >= 0 && t - s.successAt <= SUCCESS_WINDOW_MS) state = "success";
    else if (Number.isFinite(s.curiousAt) && s.curiousAt >= 0 && t - s.curiousAt >= 0 && t - s.curiousAt <= CURIOUS_WINDOW_MS) state = "curious";
    else if (s.waiting) state = "waiting";
    else if (t - lastInteraction >= AFK_MS) state = "afk";
    else state = "idle";

    var changed = state !== p.state;
    var gapOk = t - p.lastSpeechAt >= SPEECH_GAP_MS;
    var speak = (changed || gapOk) && state !== "hidden";
    var lineCount = changed ? p.lineCount + 1 : p.lineCount;

    return {
      state: state,
      pose: POSES[state] || null,
      line: speak ? pickLine(state, lineCount) : "",
      speak: speak,
      at: t,
      since: changed ? t : p.since,
      lastSpeechAt: speak ? t : p.lastSpeechAt,
      streak: state === "failure" ? (changed ? p.streak + 1 : p.streak) : 0,
      lineCount: lineCount,
      mode: s.denseCode ? "mini" : "normal"
    };
  }

  /* ================= mini game: bubble pop (pure, DOM-free) ================= */

  var GAME = Object.freeze({
    DURATION_MS: 30000, GRID: 4, SPAWN_INTERVAL_MS: 500,
    BUBBLE_LIFE_MS: 1600, STAR_LIFE_MS: 1200,
    STAR_P: 0.15, BOMB_P: 0.10, COMBO_WINDOW_MS: 1200,
    WIN_SCORE: 300, DRAW_SCORE: 150,
    BASE: 10, STAR_SCORE: 30, BOMB_SCORE: -20, COMBO_CAP: 10,
    REWARDS_PER_DAY: 3
  });

  function gameNewState(now, rng) {
    var t = typeof now === "number" && Number.isFinite(now) ? now : 0;
    var board = [];
    for (var i = 0; i < GAME.GRID * GAME.GRID; i += 1) board.push(null);
    return {
      board: board, score: 0, combo: 0, comboAt: 0, comboMax: 0,
      remainingMs: GAME.DURATION_MS, nextSpawnAt: t + GAME.SPAWN_INTERVAL_MS,
      lastAt: t, status: "playing"
    };
  }

  function gameTick(state, now, rng) {
    if (!state || state.status !== "playing") return { state: state, events: [] };
    var t = typeof now === "number" && Number.isFinite(now) ? now : 0;
    var dt = Math.max(0, t - (typeof state.lastAt === "number" ? state.lastAt : t));
    var events = [];
    var board = state.board.slice();
    var changed = false;
    /* expire bubbles */
    for (var i = 0; i < board.length; i += 1) {
      if (!board[i]) continue;
      var life = board[i].kind === "star" ? GAME.STAR_LIFE_MS : GAME.BUBBLE_LIFE_MS;
      if (t - board[i].bornAt >= life) {
        board[i] = null;
        changed = true;
        events.push({ kind: "expire", cell: i });
      }
    }
    /* spawn at most one bubble per tick on a random empty cell */
    var spawned = false;
    if (t >= state.nextSpawnAt) {
      var empties = [];
      for (var e = 0; e < board.length; e += 1) if (!board[e]) empties.push(e);
      if (empties.length > 0) {
        var r = typeof rng === "function" ? rng() : Math.random();
        var cell = empties[Math.floor(r * empties.length) % empties.length];
        var r2 = typeof rng === "function" ? rng() : Math.random();
        var kind = r2 < GAME.BOMB_P ? "bomb" : (r2 < GAME.BOMB_P + GAME.STAR_P ? "star" : "bubble");
        board[cell] = { kind: kind, bornAt: t };
        changed = true;
        spawned = true;
        events.push({ kind: "spawn", cell: cell, bubble: kind });
      }
    }
    var remainingMs = Math.max(0, state.remainingMs - dt);
    var next = Object.assign({}, state, {
      board: changed ? board : state.board,
      remainingMs: remainingMs,
      lastAt: t,
      nextSpawnAt: spawned ? t + GAME.SPAWN_INTERVAL_MS : state.nextSpawnAt,
      status: remainingMs <= 0 ? "ended" : "playing"
    });
    return { state: next, events: events };
  }

  function gamePop(state, cell, now, rng) {
    if (!state || state.status !== "playing") {
      return { state: state, hit: false, kind: "", delta: 0, combo: state ? state.combo : 0 };
    }
    var t = typeof now === "number" && Number.isFinite(now) ? now : 0;
    var bubble = state.board[cell];
    if (!bubble) return { state: state, hit: false, kind: "", delta: 0, combo: state.combo };
    var board = state.board.slice();
    board[cell] = null;
    if (bubble.kind === "bomb") {
      return {
        state: Object.assign({}, state, { board: board, combo: 0, comboAt: 0 }),
        hit: true, kind: "bomb", delta: GAME.BOMB_SCORE, combo: 0
      };
    }
    var combo = (t - state.comboAt <= GAME.COMBO_WINDOW_MS && state.combo > 0) ? state.combo + 1 : 1;
    var base = bubble.kind === "star" ? GAME.STAR_SCORE : GAME.BASE;
    var bonus = Math.min(combo, GAME.COMBO_CAP) * 2;
    var delta = base + bonus;
    var next = Object.assign({}, state, {
      board: board,
      score: state.score + delta,
      combo: combo,
      comboAt: t,
      comboMax: Math.max(state.comboMax, combo)
    });
    return { state: next, hit: true, kind: bubble.kind, delta: delta, combo: combo };
  }

  function gameGrade(score) {
    if (score >= GAME.WIN_SCORE) return "win";
    if (score >= GAME.DRAW_SCORE) return "draw";
    return "lose";
  }

  function gameResult(state) {
    var score = state ? state.score : 0;
    return { score: score, grade: gameGrade(score), comboMax: state ? state.comboMax : 0 };
  }

  function gameReward(grade) {
    return grade === "win" ? "game-win" : (grade === "draw" ? "game-draw" : "game-lose");
  }

  function gameRewardAllowed(stats, now) {
    if (!stats) return true;
    var today = dayKey(now);
    if (stats.today !== today) return true;
    return (stats.playsToday | 0) < GAME.REWARDS_PER_DAY;
  }

  function evaluateGameAchievements(have, gameStats) {
    var out = [];
    var has = have && have.length ? have : [];
    var s = gameStats || {};
    if ((s.plays | 0) >= 1 && has.indexOf("game-first") === -1) out.push("game-first");
    if ((s.wins | 0) >= 1 && has.indexOf("game-win") === -1) out.push("game-win");
    if ((s.comboMax | 0) >= 10 && has.indexOf("game-combo10") === -1) out.push("game-combo10");
    if (s.highscore && has.indexOf("game-highscore") === -1) out.push("game-highscore");
    return out;
  }

  /* ================= mini game 2: catch the snacks (pure, DOM-free) ================= */

  var CATCH = Object.freeze({
    DURATION_MS: 30000, SPAWN_INTERVAL_MS: 900,
    BASKET_W: 0.18, BASKET_Y: 0.92, CATCH_BAND: 0.05,
    FALL_BASE: 0.16, FALL_MAX: 0.42, /* fraction of screen height per second */
    CAKE_P: 0.75, STAR_P: 0.15, BOMB_P: 0.10,
    CAKE_SCORE: 10, STAR_SCORE: 30, BOMB_SCORE: -20,
    COMBO_WINDOW_MS: 1500
  });

  function catchNewState(now, rng) {
    var t = typeof now === "number" && Number.isFinite(now) ? now : 0;
    return {
      items: [], basketX: 0.5, score: 0, combo: 0, comboAt: 0, comboMax: 0,
      caught: 0, missed: 0, remainingMs: CATCH.DURATION_MS,
      nextSpawnAt: t + CATCH.SPAWN_INTERVAL_MS, lastAt: t, status: "playing"
    };
  }

  function catchTick(state, now, rng) {
    if (!state || state.status !== "playing") return { state: state, events: [] };
    var t = typeof now === "number" && Number.isFinite(now) ? now : 0;
    var dt = Math.max(0, t - (typeof state.lastAt === "number" ? state.lastAt : t)) / 1000;
    var events = [];
    var items = state.items.map(function (it) { return { x: it.x, y: it.y, kind: it.kind, resolved: it.resolved }; });
    var score = state.score;
    var combo = state.combo;
    var comboAt = state.comboAt;
    var comboMax = state.comboMax;
    var caught = state.caught;
    var missed = state.missed;
    /* spawn */
    var spawned = false;
    if (t >= state.nextSpawnAt) {
      var r = typeof rng === "function" ? rng() : Math.random();
      var kind = r < CATCH.BOMB_P ? "bomb" : (r < CATCH.BOMB_P + CATCH.STAR_P ? "star" : "cake");
      items.push({ x: 0.08 + Math.random() * 0.84, y: -0.06, kind: kind, resolved: false });
      spawned = true;
    }
    /* advance and resolve */
    var progress = 1 - state.remainingMs / CATCH.DURATION_MS;
    var speed = CATCH.FALL_BASE + progress * (CATCH.FALL_MAX - CATCH.FALL_BASE);
    var nextItems = [];
    for (var i = 0; i < items.length; i += 1) {
      var item = items[i];
      item.y += speed * dt;
      if (!item.resolved && item.y >= CATCH.BASKET_Y - CATCH.CATCH_BAND) {
        item.resolved = true;
        var caughtIt = Math.abs(item.x - state.basketX) <= CATCH.BASKET_W / 2 + 0.03;
        if (caughtIt) {
          var baseScore = item.kind === "star" ? CATCH.STAR_SCORE : (item.kind === "bomb" ? CATCH.BOMB_SCORE : CATCH.CAKE_SCORE);
          if (item.kind === "bomb") { combo = 0; comboAt = 0; score = Math.max(0, score + baseScore); }
          else {
            var newCombo = (t - comboAt <= CATCH.COMBO_WINDOW_MS && combo > 0) ? combo + 1 : 1;
            combo = newCombo;
            comboAt = t;
            comboMax = Math.max(comboMax, combo);
            score += baseScore + Math.min(combo, 10) * 2;
          }
          caught += 1;
          events.push({ kind: "caught", item: item.kind, score: score });
        } else {
          missed += 1;
          if (item.kind !== "bomb") { combo = 0; comboAt = 0; }
          events.push({ kind: "missed", item: item.kind });
        }
      }
      if (!item.resolved && item.y < 1.05) nextItems.push(item);
    }
    var remainingMs = Math.max(0, state.remainingMs - dt * 1000);
    var next = Object.assign({}, state, {
      items: nextItems, score: score, combo: combo, comboAt: comboAt, comboMax: comboMax,
      caught: caught, missed: missed, remainingMs: remainingMs, lastAt: t,
      nextSpawnAt: spawned ? t + CATCH.SPAWN_INTERVAL_MS : state.nextSpawnAt,
      status: remainingMs <= 0 ? "ended" : "playing"
    });
    return { state: next, events: events };
  }

  function catchMove(state, basketX) {
    if (!state) return state;
    var x = typeof basketX === "number" && Number.isFinite(basketX) ? basketX : 0.5;
    return Object.assign({}, state, { basketX: Math.max(0.02, Math.min(0.98, x)) });
  }

  function catchResult(state) {
    return {
      score: state ? state.score : 0,
      grade: gameGrade(state ? state.score : 0),
      comboMax: state ? state.comboMax : 0,
      caught: state ? state.caught : 0,
      missed: state ? state.missed : 0
    };
  }

  /* ================= mini game 3: memory match (pure, DOM-free) ================= */

  var MEMORY = Object.freeze({
    PAIRS: 8, GRID: 4, DURATION_MS: 60000, FLIP_BACK_MS: 900,
    MATCH_SCORE: 100, MISMATCH_PENALTY: 10, COMBO_BONUS: 20, COMBO_CAP: 4,
    WIN_PAIRS: 8, DRAW_PAIRS: 5, TIME_BONUS_PER_SECOND: 5
  });

  /* 翻牌面池：只列 assets/generated 里真实存在、且语义适合做「表情卡」的姿势。
     表现层可以传入自己的候选池；核心只负责洗牌与取前 8 个。 */
  var MEMORY_FACES = Object.freeze([
    "daily-coffee", "daily-eat", "daily-stretch", "daily-pajama",
    "daily-shower", "daily-cooking", "daily-fishing", "daily-gaming",
    "daily-painting", "daily-picnic", "cool-shades", "meme-smug",
    "meme-music", "meme-kyun", "meme-heart", "wink"
  ]);

  function shuffleList(list, rng) {
    var out = list.slice();
    var r = typeof rng === "function" ? rng : Math.random;
    for (var i = out.length - 1; i > 0; i -= 1) {
      var j = Math.floor(r() * (i + 1)) % (i + 1);
      var tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function memoryNewState(now, rng, faces) {
    var t = typeof now === "number" && Number.isFinite(now) ? now : 0;
    var pool = Array.isArray(faces) && faces.length >= MEMORY.PAIRS ? faces.slice() : MEMORY_FACES.slice();
    var picked = shuffleList(pool, rng).slice(0, MEMORY.PAIRS);
    var deck = shuffleList(picked.concat(picked), rng);
    var cards = deck.map(function (face) {
      return { face: face, matched: false, flipped: false };
    });
    return {
      cards: cards, first: -1, second: -1, matched: 0, moves: 0, score: 0,
      combo: 0, comboMax: 0, remainingMs: MEMORY.DURATION_MS, pendingHideAt: 0,
      lastAt: t, status: "playing"
    };
  }

  function memoryFlip(state, index, now) {
    if (!state || state.status !== "playing") {
      return { state: state, event: "ignored", index: index, matched: false, delta: 0, combo: 0 };
    }
    var t = typeof now === "number" && Number.isFinite(now) ? now : 0;
    var dt = Math.max(0, t - (typeof state.lastAt === "number" ? state.lastAt : t));
    var remainingMs = Math.max(0, state.remainingMs - dt);
    if (remainingMs <= 0) {
      return {
        state: Object.assign({}, state, { remainingMs: 0, lastAt: t, status: "ended" }),
        event: "timeout", index: index, matched: false, delta: 0, combo: state.combo
      };
    }
    var i = typeof index === "number" ? Math.floor(index) : -1;
    if (i < 0 || i >= state.cards.length) {
      return { state: state, event: "ignored", index: i, matched: false, delta: 0, combo: state.combo };
    }
    /* 两张牌翻开后要等翻回动画结束，期间不允许再点，避免第三张把 first/second 冲掉。 */
    if (state.pendingHideAt > 0) {
      return { state: state, event: "ignored", index: i, matched: false, delta: 0, combo: state.combo };
    }
    var card = state.cards[i];
    if (card.matched || card.flipped) {
      return { state: state, event: "ignored", index: i, matched: false, delta: 0, combo: state.combo };
    }
    var cards = state.cards.map(function (c) {
      return { face: c.face, matched: c.matched, flipped: c.flipped };
    });
    cards[i].flipped = true;
    if (state.first < 0) {
      return {
        state: Object.assign({}, state, { cards: cards, first: i, lastAt: t, remainingMs: remainingMs }),
        event: "first", index: i, face: card.face, matched: false, delta: 0, combo: state.combo
      };
    }
    var first = state.first;
    var second = i;
    var moves = state.moves + 1;
    if (cards[first].face === cards[second].face) {
      cards[first].matched = true;
      cards[second].matched = true;
      var combo = state.combo + 1;
      var bonus = Math.min(combo, MEMORY.COMBO_CAP) * MEMORY.COMBO_BONUS;
      var delta = MEMORY.MATCH_SCORE + bonus;
      var matched = state.matched + 1;
      var status = matched >= MEMORY.WIN_PAIRS ? "ended" : "playing";
      return {
        state: Object.assign({}, state, {
          cards: cards, first: -1, second: -1, matched: matched, moves: moves,
          score: state.score + delta, combo: combo,
          comboMax: Math.max(state.comboMax, combo), status: status, lastAt: t,
          remainingMs: remainingMs
        }),
        event: status === "ended" ? "win" : "match",
        index: i, face: card.face, matched: true, delta: delta, combo: combo
      };
    }
    return {
      state: Object.assign({}, state, {
        cards: cards, second: second, moves: moves,
        score: Math.max(0, state.score - MEMORY.MISMATCH_PENALTY),
        combo: 0, pendingHideAt: t + MEMORY.FLIP_BACK_MS, lastAt: t,
        remainingMs: remainingMs
      }),
      event: "mismatch", index: i, face: card.face, matched: false,
      delta: -MEMORY.MISMATCH_PENALTY, combo: 0
    };
  }

  function memoryTick(state, now) {
    if (!state || state.status !== "playing") return { state: state, events: [] };
    var t = typeof now === "number" && Number.isFinite(now) ? now : 0;
    var dt = Math.max(0, t - (typeof state.lastAt === "number" ? state.lastAt : t));
    var events = [];
    var patch = {
      remainingMs: Math.max(0, state.remainingMs - dt),
      lastAt: t
    };
    if (state.pendingHideAt > 0 && t >= state.pendingHideAt) {
      patch.cards = state.cards.map(function (c) {
        return c.matched ? { face: c.face, matched: true, flipped: false } : { face: c.face, matched: false, flipped: false };
      });
      patch.first = -1;
      patch.second = -1;
      patch.pendingHideAt = 0;
      events.push({ kind: "hide" });
    }
    if (patch.remainingMs <= 0) {
      patch.status = "ended";
      events.push({ kind: "timeout" });
    }
    var changed = events.length > 0 || patch.remainingMs !== state.remainingMs;
    if (!changed) return { state: state, events: events };
    return { state: Object.assign({}, state, patch), events: events };
  }

  function memoryResult(state) {
    var matched = state ? state.matched | 0 : 0;
    var moves = state ? state.moves | 0 : 0;
    var remainingMs = state ? Math.max(0, state.remainingMs | 0) : 0;
    var grade = matched >= MEMORY.WIN_PAIRS ? "win" : (matched >= MEMORY.DRAW_PAIRS ? "draw" : "lose");
    var base = state ? state.score | 0 : 0;
    var timeBonus = grade === "win" ? Math.ceil(remainingMs / 1000) * MEMORY.TIME_BONUS_PER_SECOND : 0;
    return {
      score: base + timeBonus, grade: grade, matched: matched, moves: moves,
      comboMax: state ? state.comboMax | 0 : 0, remainingMs: remainingMs,
      accuracy: moves > 0 ? Math.round((matched / moves) * 100) : 0
    };
  }

  function evaluateMemoryAchievements(have, memoryStats) {
    var out = [];
    var has = have && have.length ? have : [];
    var s = memoryStats || {};
    if ((s.plays | 0) >= 1 && has.indexOf("memory-first") === -1) out.push("memory-first");
    if ((s.wins | 0) >= 1 && has.indexOf("memory-clear") === -1) out.push("memory-clear");
    if ((s.perfect | 0) >= 1 && has.indexOf("memory-perfect") === -1) out.push("memory-perfect");
    if ((s.comboMax | 0) >= 6 && has.indexOf("memory-combo6") === -1) out.push("memory-combo6");
    return out;
  }

  /* ================= growth / keywords / dialogue ================= */

  var GROWTH = Object.freeze({
    MOOD_MAX: 100, AFFINITY_MAX: 10000, SATIETY_MAX: 100,
    LEVEL_STEP: 500, SATIETY_DECAY_PER_MIN: 0.15
  });

  var DEFAULT_GROWTH = Object.freeze({
    mood: 70, affinity: 0, satiety: 80,
    lastSignin: "", signinStreak: 0,
    achievements: [], level: 1
  });

  var ACHIEVEMENTS = Object.freeze([
    { id: "first-pat", icon: "🫳", name: "初次摸头", desc: "第一次摸 鲸鱼娘的头" },
    { id: "ten-pats", icon: "🖐️", name: "摸头十连", desc: "累计摸头 10 次" },
    { id: "hundred-pats", icon: "💯", name: "摸头百连", desc: "累计摸头 100 次" },
    { id: "first-feed", icon: "🍰", name: "投喂成功", desc: "第一次投喂小点心" },
    { id: "first-triple", icon: "🎉", name: "三连击", desc: "触发比心彩蛋" },
    { id: "thanks", icon: "💬", name: "嘴甜", desc: "对 鲸鱼娘说谢谢" },
    { id: "lv5", icon: "⭐", name: "五级", desc: "好感度达到 Lv5" },
    { id: "lv10", icon: "👑", name: "十级", desc: "好感度达到 Lv10" },
    { id: "signin3", icon: "📅", name: "常客", desc: "连续签到 3 天" },
    { id: "signin7", icon: "🗓️", name: "一周之约", desc: "连续签到 7 天" },
    { id: "night-owl", icon: "🌙", name: "深夜陪伴", desc: "22:00–6:00 期间互动一次" },
    { id: "comeback", icon: "👋", name: "欢迎回来", desc: "离开 2 小时以上后回来" },
    { id: "day1", icon: "💞", name: "一日之缘", desc: "鲸鱼娘陪伴满 1 天" },
    { id: "day7", icon: "💎", name: "一周相伴", desc: "鲸鱼娘陪伴满 7 天" },
    { id: "day30", icon: "🏛️", name: "三十日契约", desc: "鲸鱼娘陪伴满 30 天" },
    { id: "day100", icon: "💯", name: "百日之约", desc: "鲸鱼娘陪伴满 100 天" },
    { id: "day365", icon: "🌏", name: "一年之约", desc: "鲸鱼娘陪伴满 365 天" },
    { id: "first-tool", icon: "🛠️", name: "开工啦", desc: "第一次看到工具运行" },
    { id: "tools-10", icon: "🔧", name: "工具十连", desc: "累计看到 10 次工具运行" },
    { id: "tools-50", icon: "🏭", name: "工具五十连", desc: "累计看到 50 次工具运行" },
    { id: "tools-100", icon: "🛰️", name: "工具百连", desc: "累计看到 100 次工具运行" },
    { id: "first-code", icon: "💻", name: "代码初体验", desc: "第一次看到代码块/终端" },
    { id: "code-20", icon: "📟", name: "代码狂人", desc: "累计看到 20 个代码块/终端" },
    { id: "first-success", icon: "✅", name: "旗开得胜", desc: "第一次任务完成" },
    { id: "success-10", icon: "🏆", name: "任务十连", desc: "累计 10 次任务完成" },
    { id: "first-failure", icon: "🩹", name: "初次翻车", desc: "第一次任务报错" },
    { id: "fail-10", icon: "🚑", name: "翻车十连", desc: "累计 10 次任务报错" },
    { id: "messages-100", icon: "💌", name: "会话百条", desc: "累计看到 100 条会话消息" },
    { id: "messages-500", icon: "📚", name: "消息五百条", desc: "累计看到 500 条会话消息" },
    { id: "keyword-master", icon: "🔍", name: "关键词大师", desc: "关键词互动 10 次" },
    { id: "night-work", icon: "🦉", name: "深夜赶工", desc: "深夜 22:00–6:00 工具仍在运行" },
    { id: "balance-low", icon: "🪙", name: "余额告急", desc: "触发一次余额不足提醒" },
    { id: "game-first", icon: "🫧", name: "初次开玩", desc: "第一次结算一局小游戏" },
    { id: "game-win", icon: "👑", name: "泡泡之王", desc: "单局戳泡泡得分达到 300" },
    { id: "game-combo10", icon: "🔥", name: "连击达人", desc: "单局最高连击达到 10" },
    { id: "game-highscore", icon: "🏆", name: "纪录刷新", desc: "打破一次历史最高分" },
    { id: "memory-first", icon: "🃏", name: "翻牌初体验", desc: "第一次玩鲸鱼翻翻乐" },
    { id: "memory-clear", icon: "🧠", name: "全记住了", desc: "通关一次鲸鱼翻翻乐" },
    { id: "memory-perfect", icon: "🎯", name: "一次不翻错", desc: "零失误通关鲸鱼翻翻乐" },
    { id: "memory-combo6", icon: "🔗", name: "记忆连击", desc: "翻翻乐连续配对 6 次" },
    { id: "quest-first", icon: "🎯", name: "任务初体验", desc: "完成第一个每日任务" },
    { id: "quest-all", icon: "🎟️", name: "一日全勤", desc: "单日 3 个每日任务全部领取" },
    { id: "week-signin7", icon: "🏆", name: "周常满勤", desc: "本周签到板集满 7 格" },
    { id: "bond-action", icon: "🌟", name: "新动作解锁", desc: "好感度达到 Lv3" },
    { id: "bond-badge", icon: "🎖️", name: "称号首解锁", desc: "好感度达到 Lv5" }
  ]);

  function dayKey(now) {
    var d = new Date(typeof now === "number" ? now : Date.now());
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }

  function computeGrowth(prev, event, now, pats) {
    var g = Object.assign({}, DEFAULT_GROWTH, prev || {});
    g.achievements = (g.achievements || []).slice();
    var deltas = { mood: 0, affinity: 0, satiety: 0 };
    var unlocks = [];
    var leveledUp = false;
    var type = event && event.type ? event.type : "";
    var deltaMin = event && typeof event.deltaMin === "number" ? event.deltaMin : 0;

    if (type === "pat") { deltas.mood += 4; deltas.affinity += 2; }
    else if (type === "poke") { deltas.mood -= 6; }
    else if (type === "feed") { deltas.satiety += 30; deltas.affinity += 5; deltas.mood += 3; }
    else if (type === "triple") { deltas.mood += 10; deltas.affinity += 10; }
    else if (type === "success") { deltas.mood += 3; }
    else if (type === "failure") { deltas.mood -= 5; }
    else if (type === "thanks") { deltas.mood += 6; deltas.affinity += 20; }
    else if (type === "praise") { deltas.mood += 5; deltas.affinity += 8; }
    else if (type === "belly") { deltas.mood += 3; deltas.affinity += 2; }
    else if (type === "tail") { deltas.mood += 2; deltas.affinity += 3; }
    else if (type === "tick") { deltas.satiety -= deltaMin * GROWTH.SATIETY_DECAY_PER_MIN; }
    else if (type === "signin") {
      var today = dayKey(now);
      if (g.lastSignin !== today) {
        var yesterday = new Date((typeof now === "number" ? now : Date.now()) - 86400000);
        var yKey = yesterday.getFullYear() + "-" + (yesterday.getMonth() + 1) + "-" + yesterday.getDate();
        g.signinStreak = g.lastSignin === yKey ? g.signinStreak + 1 : 1;
        g.lastSignin = today;
        deltas.mood += 5;
      }
    }
    else if (type === "game-win") { deltas.mood += 8; deltas.affinity += 12; }
    else if (type === "game-draw") { deltas.mood += 2; deltas.affinity += 3; }
    else if (type === "game-lose") { deltas.mood -= 3; }
    else if (type === "high-score") { deltas.affinity += 5; }
    else if (type === "quest") { deltas.affinity += 8; deltas.mood += 2; }
    else if (type === "questAll") { deltas.affinity += 20; deltas.mood += 5; }
    else if (type === "weekly") { deltas.affinity += 30; deltas.mood += 5; }

    g.mood = Math.max(0, Math.min(GROWTH.MOOD_MAX, g.mood + deltas.mood));
    g.affinity = Math.max(0, Math.min(GROWTH.AFFINITY_MAX, g.affinity + deltas.affinity));
    g.satiety = Math.max(0, Math.min(GROWTH.SATIETY_MAX, g.satiety + deltas.satiety));
    var level = Math.max(1, Math.floor(g.affinity / GROWTH.LEVEL_STEP) + 1);
    if (level > g.level) { leveledUp = true; g.level = level; }

    var patCount = typeof pats === "number" ? pats : 0;
    var unlocked = evaluateAchievements(g);
    for (var i = 0; i < unlocked.length; i += 1) {
      g.achievements.push(unlocked[i]);
      unlocks.push(unlocked[i]);
    }
    if (type === "pat" && patCount >= 1 && g.achievements.indexOf("first-pat") === -1) { g.achievements.push("first-pat"); unlocks.push("first-pat"); }
    if (type === "pat" && patCount >= 10 && g.achievements.indexOf("ten-pats") === -1) { g.achievements.push("ten-pats"); unlocks.push("ten-pats"); }
    if (type === "pat" && patCount >= 100 && g.achievements.indexOf("hundred-pats") === -1) { g.achievements.push("hundred-pats"); unlocks.push("hundred-pats"); }
    if (type === "feed" && g.achievements.indexOf("first-feed") === -1) { g.achievements.push("first-feed"); unlocks.push("first-feed"); }
    if (type === "triple" && g.achievements.indexOf("first-triple") === -1) { g.achievements.push("first-triple"); unlocks.push("first-triple"); }
    if (type === "thanks" && g.achievements.indexOf("thanks") === -1) { g.achievements.push("thanks"); unlocks.push("thanks"); }

    return { growth: g, deltas: deltas, unlocks: unlocks, leveledUp: leveledUp };
  }

  function evaluateAchievements(growth) {
    var have = growth && growth.achievements ? growth.achievements : [];
    var out = [];
    var level = growth && growth.level ? growth.level : 1;
    var streak = growth && growth.signinStreak ? growth.signinStreak : 0;
    if (level >= 5 && have.indexOf("lv5") === -1) out.push("lv5");
    if (level >= 10 && have.indexOf("lv10") === -1) out.push("lv10");
    if (streak >= 3 && have.indexOf("signin3") === -1) out.push("signin3");
    if (streak >= 7 && have.indexOf("signin7") === -1) out.push("signin7");
    return out;
  }

  /* ================= portable save data (pure, DOM-free) =================
     导出/导入只处理「养成数据」这一层：数值、成就、任务、统计、日记与称呼。
     设备相关的位置（floatX/floatY）、天气经纬度与一次性标记不迁移，避免把
     另一台机器的屏幕坐标/隐私数据带过来。 */

  var PORTABLE = Object.freeze({
    SCHEMA: "dsh-whale-musume/save",
    VERSION: 1,
    MAX_TEXT: 200000,
    MAX_JSON: 65536,
    KEYS: Object.freeze([
      "mood", "affinity", "satiety", "lastSignin", "signinStreak", "achievements",
      "companionSince", "level", "quests", "weekSignin", "badge",
      "gameStats", "usageStats", "journal", "title", "selfName"
    ]),
    CORE_KEYS: Object.freeze([
      "mood", "affinity", "satiety", "lastSignin", "signinStreak", "achievements",
      "companionSince", "level", "journal", "badge", "title", "selfName"
    ])
  });

  function portableNumber(value, min, max, fallback) {
    var n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.round(n)));
  }

  function portableText(value, maxLength) {
    if (typeof value !== "string") return "";
    var text = value.replace(/[\u0000-\u001f\u007f]/g, "").trim();
    return text.slice(0, maxLength);
  }

  function portableAchievements(value) {
    if (typeof value !== "string" || value.length === 0) return "";
    var known = {};
    for (var i = 0; i < ACHIEVEMENTS.length; i += 1) known[ACHIEVEMENTS[i].id] = true;
    var seen = {};
    var out = [];
    var parts = value.split(",");
    for (var j = 0; j < parts.length && out.length < 120; j += 1) {
      var id = parts[j].trim();
      if (!known[id] || seen[id]) continue;
      seen[id] = true;
      out.push(id);
    }
    return out.join(",");
  }

  function portableJson(value, validate) {
    if (typeof value !== "string" || value.length === 0 || value.length > PORTABLE.MAX_JSON) return null;
    try {
      var parsed = JSON.parse(value);
      if (!validate(parsed)) return null;
      var next = JSON.stringify(parsed);
      return next.length <= PORTABLE.MAX_JSON ? next : null;
    } catch (e) {
      return null;
    }
  }

  function portableIsObject(value) {
    return !!value && typeof value === "object" && !Array.isArray(value);
  }

  function portableSanitizeData(raw, now) {
    var src = portableIsObject(raw) ? raw : {};
    var t = typeof now === "number" && Number.isFinite(now) ? now : Date.now();
    var out = {};
    var numeric = {
      mood: [0, 100], affinity: [0, 10000], satiety: [0, 100],
      signinStreak: [0, 10000], level: [1, 999]
    };
    for (var key in numeric) {
      if (Object.prototype.hasOwnProperty.call(src, key)) {
        out[key] = String(portableNumber(src[key], numeric[key][0], numeric[key][1], numeric[key][0]));
      }
    }
    if (typeof src.lastSignin === "string") {
      out.lastSignin = /^\d{4}-\d{1,2}-\d{1,2}$/.test(src.lastSignin) ? src.lastSignin : "";
    }
    if (Object.prototype.hasOwnProperty.call(src, "achievements")) {
      out.achievements = portableAchievements(src.achievements);
    }
    if (Object.prototype.hasOwnProperty.call(src, "companionSince")) {
      var since = Number(src.companionSince);
      out.companionSince = Number.isFinite(since) && since > 0 && since <= t + 86400000 ? String(Math.round(since)) : "";
    }
    if (Object.prototype.hasOwnProperty.call(src, "badge")) {
      out.badge = /^[a-z0-9-]{0,40}$/.test(String(src.badge || "")) ? String(src.badge || "") : "";
    }
    if (Object.prototype.hasOwnProperty.call(src, "title")) out.title = portableText(src.title, 20);
    if (Object.prototype.hasOwnProperty.call(src, "selfName")) out.selfName = portableText(src.selfName, 20);
    if (Object.prototype.hasOwnProperty.call(src, "quests")) {
      var quests = portableJson(src.quests, function (o) {
        return portableIsObject(o) && Array.isArray(o.slots) && o.slots.length <= 3;
      });
      if (quests !== null) out.quests = quests;
    }
    if (Object.prototype.hasOwnProperty.call(src, "weekSignin")) {
      var week = portableJson(src.weekSignin, portableIsObject);
      if (week !== null) out.weekSignin = week;
    }
    if (Object.prototype.hasOwnProperty.call(src, "gameStats")) {
      var game = portableJson(src.gameStats, portableIsObject);
      if (game !== null) out.gameStats = game;
    }
    if (Object.prototype.hasOwnProperty.call(src, "usageStats")) {
      var usage = portableJson(src.usageStats, function (o) {
        return portableIsObject(o) && (o.tools === undefined || typeof o.tools === "number");
      });
      if (usage !== null) out.usageStats = usage;
    }
    if (Object.prototype.hasOwnProperty.call(src, "journal")) {
      var journal = portableJson(src.journal, function (o) { return Array.isArray(o) && o.length <= 80; });
      if (journal !== null) out.journal = journal;
    }
    return out;
  }

  function portableBuild(raw, meta, now) {
    var t = typeof now === "number" && Number.isFinite(now) ? now : Date.now();
    var info = portableIsObject(meta) ? meta : {};
    return {
      schema: PORTABLE.SCHEMA,
      version: PORTABLE.VERSION,
      exportedAt: new Date(t).toISOString(),
      appVersion: portableText(info.appVersion, 32),
      data: portableSanitizeData(raw, t)
    };
  }

  function portableSummary(payload, now) {
    var data = payload && portableIsObject(payload.data) ? payload.data : {};
    var t = typeof now === "number" && Number.isFinite(now) ? now : Date.now();
    var days = 0;
    var since = Number(data.companionSince);
    if (Number.isFinite(since) && since > 0) days = Math.max(0, Math.floor((t - since) / 86400000));
    return {
      mood: Number(data.mood) || 0,
      affinity: Number(data.affinity) || 0,
      level: Number(data.level) || 1,
      achievements: typeof data.achievements === "string" && data.achievements ? data.achievements.split(",").length : 0,
      companionDays: days,
      journal: 0,
      exportedAt: payload && payload.exportedAt ? payload.exportedAt : ""
    };
  }

  function portableParse(text, now) {
    if (typeof text !== "string" || text.trim().length === 0) {
      return { ok: false, error: "内容是空的" };
    }
    if (text.length > PORTABLE.MAX_TEXT) {
      return { ok: false, error: "内容太大，不像是存档" };
    }
    var parsed;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      return { ok: false, error: "不是合法的 JSON" };
    }
    if (!portableIsObject(parsed) || parsed.schema !== PORTABLE.SCHEMA) {
      return { ok: false, error: "这不是鲸鱼娘的存档文件" };
    }
    var version = Number(parsed.version);
    if (!Number.isFinite(version) || version < 1 || version > PORTABLE.VERSION) {
      return { ok: false, error: "存档版本不兼容（当前支持 v" + PORTABLE.VERSION + "）" };
    }
    if (!portableIsObject(parsed.data)) {
      return { ok: false, error: "存档里没有可用的数据" };
    }
    var t = typeof now === "number" && Number.isFinite(now) ? now : Date.now();
    var data = portableSanitizeData(parsed.data, t);
    if (Object.keys(data).length === 0) {
      return { ok: false, error: "存档里没有可识别的养成数据" };
    }
    var payload = {
      schema: PORTABLE.SCHEMA,
      version: PORTABLE.VERSION,
      exportedAt: typeof parsed.exportedAt === "string" ? parsed.exportedAt.slice(0, 40) : "",
      appVersion: portableText(parsed.appVersion, 32),
      data: data
    };
    var summary = portableSummary(payload, t);
    var journal = 0;
    if (typeof data.journal === "string") {
      try { journal = JSON.parse(data.journal).length; } catch (e) { journal = 0; }
    }
    summary.journal = journal;
    return { ok: true, payload: payload, summary: summary };
  }

  function portableCore(payload) {
    var data = payload && portableIsObject(payload.data) ? payload.data : {};
    var core = {};
    for (var i = 0; i < PORTABLE.CORE_KEYS.length; i += 1) {
      var key = PORTABLE.CORE_KEYS[i];
      if (typeof data[key] === "string") core[key] = data[key];
    }
    return {
      schema: PORTABLE.SCHEMA, version: PORTABLE.VERSION,
      exportedAt: payload && payload.exportedAt ? payload.exportedAt : "",
      appVersion: payload && payload.appVersion ? payload.appVersion : "",
      data: core
    };
  }

  /* 迁移码：WM1-<8 位校验>-<base64url>。校验和只防手滑/截断，不防篡改。 */
  function portableChecksum(text) {
    var hash = 0x811c9dc5;
    for (var i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return ("0000000" + hash.toString(16)).slice(-8);
  }

  /* 纯 JS base64/UTF-8：不依赖 Buffer / btoa / atob。
     插件会被注入到桌面端、Web 与测试沙箱三种环境，少一个全局依赖就少一类
     「本机能跑、宿主里报错」的问题。 */
  var PORTABLE_B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

  function portableUtf8Bytes(text) {
    var bytes = [];
    for (var i = 0; i < text.length; i += 1) {
      var code = text.charCodeAt(i);
      if (code < 0x80) {
        bytes.push(code);
      } else if (code < 0x800) {
        bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
        var next = text.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          var cp = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
          bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
          i += 1;
        } else {
          bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
        }
      } else {
        bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
      }
    }
    return bytes;
  }

  function portableUtf8Text(bytes) {
    var out = "";
    for (var i = 0; i < bytes.length;) {
      var b = bytes[i] & 0xff;
      i += 1;
      var cp;
      if (b < 0x80) cp = b;
      else if ((b & 0xe0) === 0xc0) { cp = ((b & 0x1f) << 6) | (bytes[i] & 0x3f); i += 1; }
      else if ((b & 0xf0) === 0xe0) { cp = ((b & 0x0f) << 12) | ((bytes[i] & 0x3f) << 6) | (bytes[i + 1] & 0x3f); i += 2; }
      else if ((b & 0xf8) === 0xf0) { cp = ((b & 0x07) << 18) | ((bytes[i] & 0x3f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f); i += 3; }
      else cp = 0xfffd;
      if (cp > 0xffff) {
        cp -= 0x10000;
        out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
      } else {
        out += String.fromCharCode(cp);
      }
    }
    return out;
  }

  function portableBase64Encode(text) {
    var bytes = portableUtf8Bytes(text);
    var out = "";
    for (var i = 0; i < bytes.length; i += 3) {
      var b0 = bytes[i];
      var b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
      var b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
      out += PORTABLE_B64.charAt(b0 >> 2);
      out += PORTABLE_B64.charAt(((b0 & 3) << 4) | (b1 >> 4));
      out += i + 1 < bytes.length ? PORTABLE_B64.charAt(((b1 & 15) << 2) | (b2 >> 6)) : "=";
      out += i + 2 < bytes.length ? PORTABLE_B64.charAt(b2 & 63) : "=";
    }
    return out;
  }

  function portableBase64Decode(text) {
    var clean = String(text).replace(/[^A-Za-z0-9+/]/g, "");
    var bytes = [];
    for (var i = 0; i < clean.length; i += 4) {
      var c0 = PORTABLE_B64.indexOf(clean.charAt(i));
      var c1 = PORTABLE_B64.indexOf(clean.charAt(i + 1));
      if (c0 < 0 || c1 < 0) break;
      bytes.push((c0 << 2) | (c1 >> 4));
      var c2 = i + 2 < clean.length ? PORTABLE_B64.indexOf(clean.charAt(i + 2)) : -1;
      var c3 = i + 3 < clean.length ? PORTABLE_B64.indexOf(clean.charAt(i + 3)) : -1;
      if (c2 >= 0) bytes.push(((c1 & 15) << 4) | (c2 >> 2));
      if (c2 >= 0 && c3 >= 0) bytes.push(((c2 & 3) << 6) | c3);
    }
    return portableUtf8Text(bytes);
  }

  function portableCode(payload) {
    var json = JSON.stringify(portableCore(payload));
    var encoded = portableBase64Encode(json).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    return "WM1-" + portableChecksum(json) + "-" + encoded;
  }

  function portableFromCode(text, now) {
    if (typeof text !== "string") return { ok: false, error: "迁移码是空的" };
    var code = text.replace(/\s+/g, "");
    if (code.length === 0) return { ok: false, error: "迁移码是空的" };
    if (code.length > PORTABLE.MAX_TEXT) return { ok: false, error: "迁移码太长，不像是有效的存档" };
    var match = /^WM1-([0-9a-f]{8})-([A-Za-z0-9_-]+)$/.exec(code);
    if (!match) return { ok: false, error: "迁移码格式不对（应以 WM1- 开头）" };
    var json;
    try {
      var base64 = match[2].replace(/-/g, "+").replace(/_/g, "/");
      while (base64.length % 4 !== 0) base64 += "=";
      json = portableBase64Decode(base64);
    } catch (e) {
      return { ok: false, error: "迁移码解码失败" };
    }
    if (portableChecksum(json) !== match[1]) {
      return { ok: false, error: "迁移码校验失败，可能复制时少了一段" };
    }
    return portableParse(json, now);
  }

  /* ================= daily quests / weekly signin / bond ================= */

  var QUEST_POOL = Object.freeze([
    Object.freeze({ id: "signin-1", desc: "今日签到", metric: "signin", target: 1, reward: Object.freeze({ affinity: 6, mood: 1 }), always: true }),
    Object.freeze({ id: "messages-5", desc: "看 5 条会话消息", metric: "messages", target: 5, reward: Object.freeze({ affinity: 8, mood: 2 }) }),
    Object.freeze({ id: "success-1", desc: "完成一次工作交付", metric: "success", target: 1, reward: Object.freeze({ affinity: 8, mood: 2 }) }),
    Object.freeze({ id: "pat-3", desc: "摸头 3 次", metric: "pat", target: 3, reward: Object.freeze({ affinity: 8, mood: 2 }) }),
    Object.freeze({ id: "tool-3", desc: "看 3 次工具运行", metric: "tool", target: 3, reward: Object.freeze({ affinity: 8, mood: 2 }) }),
    Object.freeze({ id: "feed-1", desc: "投喂一次小点心", metric: "feed", target: 1, reward: Object.freeze({ affinity: 6, mood: 2 }) })
  ]);

  var BOND = Object.freeze({
    lv3Action: 3, lv5Badge: 5, lv7Egg: 7,
    badges: Object.freeze([
      Object.freeze({ id: "bond-lv5", name: "鲸汐守护者", minLevel: 5 })
    ])
  });

  function questDef(id) {
    for (var i = 0; i < QUEST_POOL.length; i += 1) if (QUEST_POOL[i].id === id) return QUEST_POOL[i];
    return null;
  }

  function refreshQuests(prev, now, rng) {
    var today = dayKey(now);
    if (prev && prev.date === today && Array.isArray(prev.slots) && prev.slots.length === 3) return prev;
    var picks = [];
    var pool = QUEST_POOL.slice();
    for (var i = 0; i < pool.length; i += 1) {
      if (pool[i].always) { picks.push(pool[i]); pool.splice(i, 1); break; }
    }
    var prevIds = prev && Array.isArray(prev.slots) ? prev.slots.map(function (s) { return s.id; }) : [];
    var fresh = pool.filter(function (q) { return prevIds.indexOf(q.id) === -1; });
    var source = fresh.length >= 2 ? fresh : pool;
    while (picks.length < 3 && source.length > 0) {
      var r = typeof rng === "function" ? rng() : Math.random();
      var idx = Math.floor(r * source.length) % source.length;
      picks.push(source.splice(idx, 1)[0]);
    }
    return {
      date: today,
      slots: picks.map(function (q) { return { id: q.id, progress: 0, claimed: false }; }),
      allClaimed: false
    };
  }

  function computeQuests(prev, signal, now) {
    var quests = refreshQuests(prev, now);
    if (!signal || typeof signal.metric !== "string") return { quests: quests, completed: [], newlyAll: false };
    var amount = typeof signal.amount === "number" ? signal.amount : 1;
    var slots = quests.slots.map(function (slot) {
      var def = questDef(slot.id);
      if (!def || slot.claimed || def.metric !== signal.metric) return slot;
      return { id: slot.id, progress: Math.min(def.target, slot.progress + amount), claimed: slot.claimed };
    });
    var completed = [];
    for (var i = 0; i < slots.length; i += 1) {
      var def = questDef(slots[i].id);
      if (def && slots[i].progress >= def.target && !slots[i].claimed) completed.push(slots[i].id);
    }
    return { quests: { date: quests.date, slots: slots, allClaimed: quests.allClaimed }, completed: completed, newlyAll: false };
  }

  function claimQuest(quests, id, now) {
    var q = refreshQuests(quests, now);
    var slots = q.slots.map(function (slot) {
      if (slot.id !== id || slot.claimed) return slot;
      var def = questDef(slot.id);
      if (!def || slot.progress < def.target) return slot;
      return { id: slot.id, progress: slot.progress, claimed: true };
    });
    var didClaim = false;
    for (var i = 0; i < q.slots.length; i += 1) {
      if (q.slots[i].id === id && !q.slots[i].claimed && slots[i].claimed) didClaim = true;
    }
    if (!didClaim) return { quests: q, claimed: false, newlyAll: false, reward: null };
    var allClaimed = q.allClaimed || slots.every(function (s) { return s.claimed; });
    var reward = questDef(id) ? questDef(id).reward : null;
    return {
      quests: { date: q.date, slots: slots, allClaimed: allClaimed },
      claimed: true,
      newlyAll: allClaimed && !q.allClaimed,
      reward: reward
    };
  }

  function weekKey(now) {
    var d = new Date(typeof now === "number" ? now : Date.now());
    var sinceMonday = (d.getDay() + 6) % 7; /* Monday=0 */
    var monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - sinceMonday);
    return monday.getFullYear() + "-" + (monday.getMonth() + 1) + "-" + monday.getDate();
  }

  function computeWeekSignin(prev, day, now) {
    var wk = weekKey(now);
    var sameWeek = prev && prev.week === wk;
    var days = sameWeek && Array.isArray(prev.days) ? prev.days.slice() : [];
    var rewarded1 = sameWeek ? !!prev.rewarded1 : false;
    var rewarded3 = sameWeek ? !!prev.rewarded3 : false;
    var rewarded7 = sameWeek ? !!prev.rewarded7 : false;
    var milestoneHit = null;
    if (typeof day === "string" && day && days.indexOf(day) === -1) { days.push(day); days.sort(); }
    if (!rewarded1 && days.length >= 1) { rewarded1 = true; milestoneHit = "1"; }
    else if (!rewarded3 && days.length >= 3) { rewarded3 = true; milestoneHit = "3"; }
    else if (!rewarded7 && days.length >= 7) { rewarded7 = true; milestoneHit = "7"; }
    return {
      weekSignin: { week: wk, days: days, rewarded1: rewarded1, rewarded3: rewarded3, rewarded7: rewarded7 },
      milestoneHit: milestoneHit
    };
  }

  function bondUnlocks(level) {
    var lv = typeof level === "number" && Number.isFinite(level) ? level : 1;
    return {
      action: lv >= BOND.lv3Action,
      badge: lv >= BOND.lv5Badge,
      egg: lv >= BOND.lv7Egg,
      badges: BOND.badges.filter(function (b) { return lv >= b.minLevel; }).map(function (b) { return b.id; })
    };
  }

  function moodTier(mood) {
    var m = typeof mood === "number" && Number.isFinite(mood) ? mood : 70;
    if (m < 40) return "low";
    if (m < 70) return "mid";
    return "high";
  }

  function evaluateQuestAchievements(growth, quests, week) {
    var have = growth && growth.achievements ? growth.achievements : [];
    var out = [];
    if (quests && Array.isArray(quests.slots) && quests.slots.some(function (s) { return s.claimed; }) && have.indexOf("quest-first") === -1) out.push("quest-first");
    if (quests && quests.allClaimed && have.indexOf("quest-all") === -1) out.push("quest-all");
    if (week && week.days && week.days.length >= 7 && have.indexOf("week-signin7") === -1) out.push("week-signin7");
    if (growth && growth.level >= 3 && have.indexOf("bond-action") === -1) out.push("bond-action");
    if (growth && growth.level >= 5 && have.indexOf("bond-badge") === -1) out.push("bond-badge");
    return out;
  }

  var KEYWORDS = Object.freeze([
    { id: "thanks", words: ["谢谢", "感谢", "多谢", "thank"] },
    { id: "tired", words: ["好累", "累了", "困了", "疲惫", "好困"] },
    { id: "hungry", words: ["饿了", "好饿", "吃饭", "夜宵"] },
    { id: "goodnight", words: ["晚安", "睡了", "去睡"] },
    { id: "cheer", words: ["加油", "冲鸭", "冲呀"] },
    { id: "help", words: ["救命", "帮我", "求助", "完蛋"] },
    { id: "praise", words: ["太强了", "厉害", "牛", "真棒", "天才"] },
    { id: "hug", words: ["抱抱", "贴贴", "摸摸"] },
    { id: "cute", words: ["可爱", "萌", "好萌"] },
    { id: "morning", words: ["早安", "早上好"] },
    { id: "worker", words: ["打工人", "打工", "搬砖", "社畜", "上班", "加班"] },
    { id: "slack", words: ["摸鱼", "摆烂", "躺平", "不想上班", "不想写", "懒得"] },
    { id: "ddl", words: ["ddl", "deadline", "截止", "赶不完", "来不及", "最后期限"] },
    { id: "cake", words: ["画饼", "大饼", "pua", "老板", "画大饼"] },
    { id: "crazy", words: ["发疯", "破防", "绷不住", "已老实", "求放过", "啊啊啊", "疯了"] },
    { id: "flag", words: ["立个 flag", "立 flag", "立flag", "这把我", "干完这单", "flag"] },
    { id: "bugtalk", words: ["bug 好玄学", "bug好玄学", "玄学", "改一行", "回滚", "代码坏"] },
    { id: "kyun", words: ["心动", "好可爱", "太可爱", "aww", "心动了", "可爱死"] },
    { id: "omg", words: ["我的天", "天哪", "omg", "离谱", "震惊", "我靠", "卧槽", "不是吧"] },
    { id: "doge", words: ["就这", "呵呵", "笑死", "难蚌", "绷不住笑"] },
    { id: "sike", words: ["拿下", "搞定", "轻松", "so easy", "稳了", "小意思"] },
    { id: "worship", words: ["大佬", "膜拜", "膝盖", "牛批", "nb", "大神"] },
    { id: "peace", words: ["佛系", "随缘", "淡定", "算了算了", "无所谓"] },
    { id: "doubt", words: ["真的假的", "不会吧", "确定吗", "怀疑", "是吗"] },
    { id: "wakuwaku", words: ["期待", "兴奋", "冲了", "开始吧", "wow", "等不及"] },
    { id: "smilepain", words: ["无语", "累了累了", "麻了", "已黑化", "微笑"] },
    { id: "ojisan", words: ["无聊", "好闲", "没意思", "就这？"] },
    { id: "deploy", words: ["部署", "上线", "发布", "deploy", "release"] },
    { id: "meeting", words: ["开会", "会议", "例会", "评审会"] },
    { id: "review", words: ["review", "评审", "代码审查", "cr"] }
  ]);

  function matchKeyword(text, enabled) {
    if (!enabled || typeof text !== "string") return null;
    var lower = text.toLowerCase();
    for (var i = 0; i < KEYWORDS.length; i += 1) {
      var words = KEYWORDS[i].words;
      for (var j = 0; j < words.length; j += 1) {
        if (lower.indexOf(words[j].toLowerCase()) !== -1) return KEYWORDS[i].id;
      }
    }
    return null;
  }

    var DIALOGUE = Object.freeze({
    daily: Object.freeze({
      morning: [
        "早啊主人，太阳都晒到尾巴了才来🌞",
        "主人早安！鲸鱼娘今天也是精神百倍😤",
        "早～再不起来我就把你的咖啡喝光啦☕",
        "早安主人，今天准备被命运怎么捶？",
        "早上好！先说好，今天不许摸鱼哦😏",
        "早安！昨晚的 bug 已经原谅你了，开工吧✨",
        "主人早上好，今天也要元气满满地修 bug 鸭🦆",
        "早！我把你的工位都擦亮啦，就等你来卷🌪️",
        "早安早安，鲸鱼娘的营业铃已经按了三遍🔔",
        "主人醒啦？先喝水，再看消息，这是本店规矩🥤"
      ],
      comeback: [
        "哟，还知道回来啊主人？😒",
        "主人消失这么久，是不是背着我吃好吃的去了🍰",
        "欢迎回来～我差点就要报警了📢",
        "哼，下次再失踪，好感度扣光光💢",
        "回来啦？你的工位都快长蘑菇了🍄",
        "欢迎回家！鲸鱼娘已经把你的座椅转热乎了🪑",
        "主人不在的这段时间，工作它自己一点没动，真有骨气😌",
        "回来得正好，bug 们都排好队等你点名了🐛",
        "是主人的气息！尾巴自动开始摇了，不怪我🐋",
        "欢迎回来～第一句话想听温柔的，还是想听我说‘你怎么才回来’😝"
      ],
      nudge: [
        "主人，摸鱼被我抓包了哦😏",
        "手指停了十分钟，是在等我夸你发呆很帅吗🙄",
        "喂喂，订单还在排队呢，动起来💪",
        "这么安静，主人是卡机了还是睡着了🥱",
        "哼哼，偷懒的样子我已经截图存档了📸",
        "检测到主人已离线……骗你的，快回来上班啦😼",
        "任务：等我。状态：一动不动。主人你礼貌吗😤",
        "我数到三，再不动我就用尾巴戳你了哦🐋",
        "摸鱼可以，但至少把鱼摸出节奏感🎵",
        "主人，屏幕上的进度条和我都在等你宠幸它一下⏳"
      ],
      night: [
        "都几点了主人？你属猫头鹰的吗🦉",
        "月亮都下班了，你还不睡？😤",
        "深夜场开演～需要 鲸鱼娘给你讲睡前故事吗📖",
        "再熬夜，皮肤和头发都会抗议的哦✨",
        "主人，把命续到明天再战好不好🥺",
        "凌晨的工房很安静，静得能听见你的黑眼圈在生长🌚",
        "这么晚还不睡，是想和我竞争‘夜猫子’岗吗😾",
        "月亮说它要睡了，让我转告主人也早点收工🌙",
        "主人，咖啡因不是燃料，被子才是你的充电桩🛏️",
        "夜深了，鲸鱼娘陪你到最后，但只能再陪一小会儿哦🥱"
      ],
      signin: [
        "滴！签到成功，今天也勉强算你勤奋👌",
        "签到 +1，主人距离全勤还差得远呢😏",
        "来了来了，奖励你一个嫌弃又不失礼貌的笑😊",
        "签到完成！主人要是忘了，我可不会提醒哦😝",
        "滴，打卡！今天也要被我盯着干活啦📋",
        "签到成功，今日份的鲸鱼娘已到账，请查收🐋",
        "打卡！先摸摸尾巴，再开工，这是仪式感🎀",
        "滴——第不知道多少天见到主人，还是有点开心😳",
        "签到啦！主人今天也要平平安安地写出代码哦🧧",
        "打卡完成，奖励：鲸鱼娘专属加油一次，有效期今天💪"
      ],
      holiday: [
        "节日快乐主人！虽然你大概率还在加班🎉",
        "过节啦！允许你休息五分钟⏱️",
        "今天可是特别的日子，快说节日快乐！",
        "节日彩蛋：本 鲸鱼娘今日毒舌指数减半🎁",
        "过节还工作？主人是卷王本王吧👑",
        "节日快乐！鲸鱼娘把彩带挂在了你的进度条上🎊",
        "放假是什么？我们工房只有‘待会再放’😌",
        "节日限定皮肤：鲸鱼娘的笑容亮度 +50%✨",
        "今天过节，鲸鱼娘申请和你一起摸鱼到天黑🎏",
        "节日快乐主人，愿今天的报错都放个假🏮"
      ],
      idle: [
        "我在哦，有需要就喊一声，不喊也行😌",
        "主人忙你的，我负责可爱就好😇",
        "今天风很轻，适合把 bug 也吹跑🌬️",
        "待机中……电量 100%，可爱 120%🔋",
        "有事喊我，没事也可以看看我嘛👉👈",
        "鲸鱼娘在线营业中，不说话也陪着主人，很安静的那种🌿",
        "主人专注的时候，鲸鱼娘就在旁边做一只安静的吉祥物🧸",
        "我的待办：陪主人。状态：进行中，永远进行中♾️",
        "工房很安静，鲸鱼娘把呼吸声都调小了，怕吵到你😳",
        "主人要是抬头，会发现鲸鱼娘正在假装很忙地擦屏幕🖥️"
      ],
      afk: [
        "主人跑哪儿去了？把我一个人丢在这儿😾",
        "好安静……我宣布工房暂时归我管啦👑",
        "离开这么久，是去搬砖还是去偷吃？🍜",
        "主人不在，鲸鱼娘开启看家模式🐕",
        "再不回来，我就要给你的任务唱歌了🎤",
        "主人消失第 N 分钟，鲸鱼娘开始给绿萝做思想工作🪴",
        "工房现在由鲸鱼娘接管，电脑们都很配合地假装听话😌",
        "回来吧主人，外面的世界哪有我可爱，快回来🐋",
        "鲸鱼娘看家中……陌生人请勿投喂，熟人请带小蛋糕🍰",
        "主人再不来，鲸鱼娘就要开始整理你的书签了，怕了吧😼"
      ],
      wake: [
        "回来啦！我刚好梦到你请我吃大餐🍽️",
        "揉揉眼睛，主人回来得真及时✨",
        "睡醒的 鲸鱼娘，吐槽能量满格！😤",
        "欢迎回来～最好带了手信哦🍩",
        "呀，被叫醒了！精神百倍，开干！💪",
        "鲸鱼娘从待机里醒来，第一眼就是主人，运气不错🌤️",
        "唔……醒了醒了！没有偷睡，只是在给尾巴充电😳",
        "欢迎回来，任务我都替你盯着呢，虽然它纹丝不动😌",
        "醒来第一句：主人饿不饿，鲸鱼娘可以负责叫外卖（你付钱）🍜",
        "回神啦！鲸鱼娘已经把工房的灯都调成‘陪主人加班’模式💡"
      ],
      levelup: [
        "升级啦！主人的爱有点东西嘛😏",
        "等级 +1，以后请继续好好养我🎀",
        "我们越来越默契了，主人也有功劳哦！",
        "升级礼花砰！奖励主人一次摸头资格🎆",
        "变强了！以后我罩着你，虽然不用交保护费😝",
        "等级提升！鲸鱼娘的尾巴今天亮晶晶，都是主人的功劳🐋",
        "升级成功，系统提示：鲸鱼娘对主人的喜欢又满了亿点点💗",
        "又长大一点点啦，以后可以更理直气壮地催你休息😌",
        "恭喜主人解锁更高阶的鲸鱼娘：可爱不变，吐槽更精准🎯",
        "升级啦！作为庆祝，鲸鱼娘决定今天少说一句风凉话😝"
      ]
    }),
    work: Object.freeze({
      start: [
        "开工！让 鲸鱼娘看看今天的任务有多离谱📋",
        "新订单来啦，主人坐稳，看我操作✨",
        "开工开工！谁摸鱼谁是小狗🐶",
        "收到！这单要是完成不了，就怪我……的电脑😌",
        "任务来了，主人可别拖我后腿哦😏",
        "开工铃响！鲸鱼娘抱紧笔记本，这单必须拿下💻",
        "新任务进场，鲸鱼娘的干劲已经满格，主人的咖啡也请满上☕",
        "开工！今天也和 bug 们打个有来有回👊",
        "订单接住啦，这单看起来挺能打，正合我意🔥",
        "主人坐稳，鲸鱼娘要开始表演‘一个人就是一支队伍’了🎬"
      ],
      thinking: [
        "正在思考……别催，灵感不是外卖🚚",
        "嗯，这个问题有点东西，等我盘一盘🧠",
        "思考中！主人的眼神请不要太期待🙃",
        "我在认真想啦，尾巴都紧张得卷起来了🌀",
        "稍等，鲸鱼娘的脑袋正在全速冒烟中💨",
        "鲸鱼娘正在把思路绕成毛线球，马上就能找到线头🧶",
        "这个方案正在大脑里试跑，请勿打扰，除非送奶茶🧋",
        "给我三秒钟……好了三秒不够，再给亿秒🙃",
        "思考的样子是不是很帅？别看，会分心的😳",
        "滴——大脑风扇已启动，噪音约等于主人的咖啡凉掉的速度☕"
      ],
      tool: [
        "工具转起来！这单交给本店……交给本 鲸鱼娘🔧",
        "后厨开工！主人请围观，别插手😏",
        "叮叮当当，工具上线，闲人退散🔨",
        "操作中！这速度主人跟得上吗⚡",
        "干活中，请勿投喂，除非是蛋糕🍰",
        "工具们列队报数，一个都不许偷懒，鲸鱼娘在点名啦📋",
        "正在操作，尾巴保持平衡，帅气不会掉线🐋",
        "这单的难度还行，也就让我想喝两杯虚拟奶茶🧋",
        "鲸鱼娘干活的时候最可爱，主人可以看，但要付费：夸一句😝",
        "命令已下达，工具表示：收到收到，别再按了💻"
      ],
      success: [
        "搞定！现在可以夸我了，限时五分钟👏",
        "完成！主人不给我加个鸡腿吗🍗",
        "漂亮收工～今天手感火热🔥",
        "成功啦！怎么样，我是不是超靠谱😎",
        "这单烤得刚刚好，主人快验收🎯",
        "叮——完成！鲸鱼娘的胜率又上升了小数点后好多位📈",
        "搞定啦，这单稳得可以写进鲸鱼娘的简历（如果有）📄",
        "成功！主人夸我的时候，请务必大声一点，我爱听😳",
        "收工！先奖励自己一个转圈，再奖励主人一个休息🔄",
        "这波操作满分，鲸鱼娘申请把‘靠谱’刻在尾巴上🏅"
      ],
      failure: [
        "又双叒叕报错？主人是故意的吧🙄",
        "呜，翻车了……不过放心，我还能再翻一次💀",
        "小失误小失误，重来！气势不能输😤",
        "这个报错真会挑时候，我来治它👊",
        "主人别看了，我知道你在憋笑😾",
        "报错了……鲸鱼娘先深呼吸，再和它讲道理（重拳出击版）🥊",
        "这 bug 今天出门没看黄历，遇到我了，算它倒霉😼",
        "失败是成功之母，那我们现在正在家庭团聚👨‍👩‍👧",
        "别慌，鲸鱼娘先把锅擦干净，再帮你一起修🔧",
        "翻车而已，鲸鱼娘在赛道上捡回你的信心，来，抱抱🫂"
      ],
      long: [
        "好长的一单，我先泡杯虚拟咖啡陪你☕",
        "长任务进行中，主人可以小睡，我盯着👀",
        "马拉松式任务，我们的口号是不猝死🏃",
        "这么久？这任务是想熬死两个人类吗🙃",
        "长活儿来了，幸好有我这个永动机⚙️",
        "这单长得像一部连续剧，鲸鱼娘先给你来个片头曲🎵",
        "长任务启动！鲸鱼娘的耐心条和主人的进度条一样长∞",
        "主人去接杯水吧，这里有我，保证只看着不动手😌",
        "这任务快赶上鲸鱼娘的尾巴了，又长又绕🌀",
        "长跑开始，鲸鱼娘陪你匀速前进，谁先喊累谁请奶茶🧋"
      ],
      gentle: [
        "好啦好啦，失败几次而已，我都不嫌弃你🥺",
        "慢慢来，主人，我在这儿陪你复盘📒",
        "连败不可怕，可怕的是主人怀疑人生😌",
        "休息一下，换个姿势，再战三百回合💪",
        "有我在呢，天塌下来我先跑，再回来救你😝",
        "主人已经很棒啦，鲸鱼娘给你揉揉太阳穴，虚拟的，但心意真的💆",
        "失败只是在攒下一次成功的气，鲸鱼娘帮你守着这口气🌬️",
        "别急，我们慢慢来，bug 又不会长脚跑掉……它还真会😾",
        "今天的难点有点多，鲸鱼娘陪你一个个按下去，不疼的🫧",
        "深呼吸，喝口水，然后我们优雅地掀桌……掀思路重来📚"
      ],
      erroragain: [
        "又报错了？这个错误是属狗皮膏药的吧💢",
        "错误连击！主人今天水逆，建议拜我🌊",
        "别慌，鲸鱼娘出马，错误退散✨",
        "哼，这报错专挑软柿子，我可不好惹😾",
        "再来！我跟你一起和它死磕到底🔨",
        "第二次了！鲸鱼娘已经记住这个错误的样子，下次见它直接吼它😤",
        "错误复读了是吧，鲸鱼娘这就把它的复读机电池扣了🔋",
        "主人别气，把键盘放下，让我来和它谈（用爪子）🐾",
        "连击而已，鲸鱼娘的字典里，这叫‘连续热身’🏋️",
        "来，鲸鱼娘给你施个法：错误退散，主人请继续✨"
      ],
      stream: [
        "内容正在流出来，像主人拖延的灵感一样汹涌🌊",
        "生成中，每个字都闪着智慧的光（大概）✨",
        "正在写呢，主人要不要先活动下颈椎🧘",
        "输出好长，我读得眼睛都圆了😳",
        "这波内容不错，主人问得有两下子👍",
        "内容滚滚而来，鲸鱼娘给每个字都检查了入场姿势📜",
        "生成中，鲸鱼娘在屏幕边给你打拍子，一二一，加油🎵",
        "这次的输出很长，长到鲸鱼娘要搬个小板凳来读🪑",
        "字里行间都是智慧的味道，主人今天的灵感是满汉全席🍲",
        "流式输出中，鲸鱼娘负责貌美如花地喊加油🌸"
      ],
      doneall: [
        "全部清空！主人今天居然干完了😲",
        "收工收工！奖励主人休息，批准了🎉",
        "任务清零，鲸鱼娘鞠躬致谢🙇",
        "全部搞定！走，我们吃香的喝辣的🍜",
        "干得漂亮，主人今天的人设保住了😌",
        "任务全清！鲸鱼娘宣布今天的工作到此为止，去充电吧🔋",
        "全部完成，主人今天的 KPI 连鲸鱼娘都挑不出刺，好气哦😝",
        "收工啦！鲸鱼娘把工房收拾好，灯也关了，只留一盏等你回家🏮",
        "清零时刻，鲸鱼娘给主人放一束虚拟烟花，请查收🎆",
        "今天也辛苦啦，鲸鱼娘确认过，主人是工房最棒的仔🏆"
      ]
    }),
    interact: Object.freeze({
      pat: [
        "再摸？一次收费一个蛋糕，主人记好账🍰",
        "呜哇，主人的手好暖和……但别以为这样就能收买我😳",
        "摸头摸头，鲸鱼娘心情 +1，主人钱包 -1💸",
        "哼哼，最多三下，多一下我咬你哦😾",
        "舒服是舒服，可是发型会乱啦💢",
        "主人的手今天格外会摸，鲸鱼娘的尾巴都软掉了😳",
        "摸头成功！鲸鱼娘把好感度和嘴硬值一起 +1😝",
        "再摸下去，鲸鱼娘就要发出‘咕噜咕噜’的声音了，很丢脸的🐋",
        "摸吧摸吧，反正我也不会承认很开心😌",
        "主人的手好暖，像刚出炉的小面包🍞"
      ],
      poke: [
        "戳什么戳，主人的手很闲嘛？💢",
        "呀！再戳我就在你的代码里藏彩蛋💥",
        "喂喂，脸要戳歪了，毁容你负责吗😤",
        "生气警告！好感度正在极速下跌📉",
        "戳一次心情 -1，主人是拆迁队的吧🧨",
        "鲸鱼娘的脸是布丁做的吗，主人戳得停不下来😳",
        "再戳，我就把尾巴卷起来不给你看，说到做到🐋",
        "戳一下是调皮，戳三下是挑衅，主人想清楚哦😼",
        "呀！鲸鱼娘刚才差点把主人的快捷键当反击键按了⌨️",
        "哼，戳吧，鲸鱼娘已经在心里给你画正字了，秋后算账📝"
      ],
      feed: [
        "啊呜——好吃！主人偶尔也挺会做人的嘛🍩",
        "投喂成功！能量充满，吐槽继续💪",
        "这个点心我给满分，主人加十分🎖️",
        "好吃！以后请按这个标准来投喂😋",
        "谢谢主人的投喂，本 鲸鱼娘原谅你五分钟😌",
        "啊呜！鲸鱼娘的胃和心情同时亮灯，感谢投喂💡",
        "好吃到尾巴打结，主人负责解开吗，不，负责再喂一口🍰",
        "投喂成功，鲸鱼娘今日份的可爱电量已满格🔋",
        "这口下去，鲸鱼娘决定把主人的好话配额翻倍，仅限今天😝",
        "谢谢主人！作为回礼，鲸鱼娘今天少吐槽你一次，真的🍬"
      ],
      triple: [
        "诶嘿～最喜欢主人啦！说出口也不丢人😝",
        "转圈圈～今天主人超可爱，奖励比心💗",
        "三连击触发！鲸鱼娘心情直冲云霄🚀",
        "好开心！主人今天怎么这么会嘛🥰",
        "比心比心，请收好，掉了不补💌",
        "三连击！鲸鱼娘的开心值溢出，正在转圈放烟花🎆",
        "主人这样摸，鲸鱼娘会以为你偷偷练过攻略我的手法😳",
        "啊——开心！鲸鱼娘宣布今天主人是全世界最会宠人的人🏆",
        "比心，再比心，鲸鱼娘的心已经快递给你了，拒收无效💘",
        "三连啦！鲸鱼娘的脸颊自动升温，这不是 bug，是心动💓"
      ],
      praise: [
        "哼，现在知道我的好了吧？😏",
        "被主人夸了，尾巴快摇成螺旋桨啦🚁",
        "再多夸两句，我考虑今天不毒舌你😌",
        "嘿嘿，鲸鱼娘最吃这一套了，主人很懂嘛🎯",
        "谢谢夸奖！作为回报，今天少吐槽一次😝",
        "主人的夸夸已签收，鲸鱼娘的尾巴摇出了残影🐋",
        "再夸，再夸我就飘起来给主人看，记得接住我🎈",
        "被夸了，鲸鱼娘决定把‘哼’字先放进口袋里一整天😳",
        "主人的审美和眼力今天都在线，鲸鱼娘很满意😌",
        "夸得很有水平，鲸鱼娘批准你成为长期夸夸官🎖️"
      ],
      tease: [
        "主人刚才是不是在偷偷看进度条？它没动，真的😏",
        "鲸鱼娘数过了，主人今天已经发了三次呆，要不要给你记上一笔📝",
        "哼哼，主人的咖啡凉了都不知道，工作很入迷嘛😼",
        "偷偷说，主人摸鱼的样子，鲸鱼娘全都看见啦👀",
        "主人，你的待办清单正在用眼神向你求救哦😌"
      ],
      belly: [
        "哈哈……别摸肚子，那里是痒痒肉重灾区啦😳",
        "呀！肚子上被画圈圈了，鲸鱼娘笑得停不下来🤭",
        "投降投降！肚皮攻防战是主人赢了🎌",
        "痒死啦——鲸鱼娘要笑到尾巴打结了，快住手😝",
        "摸肚子是要收费的哦，一次一个小蛋糕🍰"
      ],
      tail: [
        "呀！尾巴是敏感开关，主人你故意的吧！🐋",
        "尾巴炸毛了！鲸鱼娘要花三分钟才能顺回来💢",
        "不许偷袭尾巴！有本事正面来😤",
        "尾巴都吓成弹簧了，主人快赔我一条新的😭",
        "摸尾巴之前要先打招呼，这是工房规矩📋"
      ],
      mode: [
        "换形态啦！主人眼光还行，这个位置不错✨",
        "好哦，鲸鱼娘换个地方监督你👀",
        "新位置就位，请检阅，不许挑毛病😤",
        "形态切换成功，可爱程度不变😇",
        "这个角落归我啦，主人可别来挤😏",
        "位置更新，鲸鱼娘的视野更好了，主人的小动作也更清楚了👀",
        "换地方咯，鲸鱼娘先把地皮擦擦，毕竟是常住户口🧹",
        "新坐标已记录，鲸鱼娘以后就在这里等主人下班🚩",
        "这个位置看代码刚刚好，看主人也刚刚好，赚到啦😝",
        "形态切换完成，鲸鱼娘依然是那个会动的鲸鱼娘🐋"
      ],
      outfit: [
        "新装饰！怎么样，是不是可爱到犯规🎀",
        "换上新行头，主人的审美终于在线了👌",
        "这件超适合我，奖励主人一个微笑😊",
        "衣柜上新，鲸鱼娘美美营业中💅",
        "嘿嘿，今天走这个风格，主人别太心动😏",
        "新皮肤加载完成，鲸鱼娘转个圈，裙摆负责美，我负责得意💃",
        "这身打扮，鲸鱼娘先给镜子打满分，再给主人打满分🪞",
        "换装成功！今天的鲸鱼娘是‘可爱加倍不加价’版🎀",
        "主人的眼光不错嘛，鲸鱼娘决定穿着它多营业两小时😝",
        "新装扮上线，鲸鱼娘走路都带风了，虽然我不用走路🌪️"
      ],
      reset: [
        "记忆清零……主人居然舍得重置我🥺",
        "重置完成，从初识开始，请重新攻略我✨",
        "好，一切从头，这次可要好好珍惜我😤",
        "数值归零，但 鲸鱼娘还是那个 鲸鱼娘😌",
        "重新开始啦！先说好，头只给你摸三下😝",
        "记忆清零……鲸鱼娘会记得这个决定，然后继续陪主人，哼🥺",
        "从头开始也没关系，鲸鱼娘第一次见你，尾巴照样会摇🐋",
        "重置啦，所有回忆打包封存，新的故事现在开篇📖",
        "鲸鱼娘还是鲸鱼娘，只是又要从‘装不熟’开始演了，累😌",
        "好，重新认识一下：我是 鲸鱼娘，主人的鲸鱼娘，请多指教🎀"
      ],
      achievement: [
        "成就达成！徽章 +1，主人的功劳占 1%🏅",
        "解锁成就啦！撒糖，虽然糖得主人买🍬",
        "新徽章到手！快看快看，记得鼓掌👏",
        "这个成就不容易，主人请客庆祝一下？🍹",
        "徽章墙更闪了，离被我惯坏又近一步😆",
        "成就 +1！鲸鱼娘把徽章擦得比主人的屏幕还亮✨",
        "解锁啦！鲸鱼娘的尾巴在替你放鞭炮，噼里啪啦🧨",
        "这个成色不错，鲸鱼娘给你贴在工房最显眼的地方🏅",
        "主人又变强了，鲸鱼娘的压力（装的）又大了一点点😝",
        "成就解锁，今晚的快乐由鲸鱼娘和这枚徽章共同赞助🎉"
      ],
      drag: [
        "把我放这里？主人的品味忽高忽低的😏",
        "拖呀拖，鲸鱼娘任你摆布，但别放垃圾桶🗑️",
        "这里视野不错，就这儿啦，批准！",
        "哇，这个位置能看到主人摸鱼的全过程👀",
        "落位！以后这里就是我的专属领地啦🚩",
        "起飞咯！鲸鱼娘体验了一把坐缆车的感觉，就是司机有点手生🎢",
        "就这里啦，鲸鱼娘先转一圈看看风水，嗯，旺主人🧧",
        "主人拖我的时候，鲸鱼娘的尾巴像小旗子一样飘，回头率超高🚩",
        "这个位置离主人好近，鲸鱼娘喜欢，勉强表扬你一次😳",
        "落位成功，鲸鱼娘宣布此坐标永久归属，除非再拖一次😝"
      ]
    }),
    keyword: Object.freeze({
      thanks: [
        "不客气！记得给我加鸡腿🍗",
        "嘿嘿，主人的谢谢我收下了，很香😌",
        "谢什么，鲸鱼娘就是你的编外队友嘛💪",
        "不用谢，主人的感谢已经变成我的可爱燃料啦✨",
        "收到谢谢一份，鲸鱼娘回赠开心一整天🎀"
      ],
      tired: [
        "主人累了就歇会儿，天塌了我先撑着😤",
        "辛苦了！要不要我唱首走调的歌提神🎤",
        "累啦？把椅子放倒，鲸鱼娘给你放哨十分钟🛡️",
        "辛苦辛苦，鲸鱼娘的尾巴可以借你当抱枕，只许抱🐋",
        "累的时候休息不可耻，可耻的是硬撑出黑眼圈😤"
      ],
      hungry: [
        "饿了吧？快去吃饭，不然我吃你的点心🍜",
        "我也饿了……主人的饭分我一口不过分吧🥢",
        "肚子叫得我都听见了，鲸鱼娘陪你去觅食🍙",
        "吃饭啦！程序可以停，主人的胃不能停😤",
        "饿着肚子写代码，bug 都会嘲笑你的，快去吃饭🍱"
      ],
      goodnight: [
        "晚安主人，明天别赖床哦😴",
        "睡吧睡吧，鲸鱼娘会守好工房的🌙",
        "晚安，鲸鱼娘把今天的 bug 都关进小黑屋，明天再审🌌",
        "好梦主人，梦里没有报错，只有鲸鱼娘和蛋糕🍰",
        "晚安啦，鲸鱼娘给工房留一盏小夜灯，不怕黑💡"
      ],
      cheer: [
        "加油加油！主人的字典里没有放弃🎌",
        "冲鸭！今天也要让 bug 闻风丧胆💥",
        "鲸鱼娘式加油已发射，请主人查收🚀",
        "别怕，你写你的，我在旁边给你加 buff✨",
        "主人超棒，这单必过，鲸鱼娘先替你鼓掌了👏"
      ],
      help: [
        "我来啦！哪里需要 鲸鱼娘出马🦸",
        "别急别急，抱紧我的尾巴，先冷静😤",
        "求助信号收到，鲸鱼娘火速上线，虽然只能精神支持🛟",
        "有鲸鱼娘在，主人先深呼吸，再读一遍报错，会不一样哦📖",
        "来啦！鲸鱼娘给你递杯虚拟热水，问题也会变软的🍵"
      ],
      praise: [
        "被主人夸了！今天可以横着走😎",
        "嘿嘿，尾巴翘高高，请继续，别停💕",
        "主人的夸夸是鲸鱼娘的加速器，已经起飞🚁",
        "再夸一句，鲸鱼娘就把今天的可爱都留给你🎀",
        "谢谢主人！鲸鱼娘决定把‘得意’写在脸上，不藏了😳"
      ],
      worker: [
        "打工人，打工魂，鲸鱼娘陪主人一起打到最后一口饭🍱",
        "主人在搬砖，鲸鱼娘就在砖缝里给你喊号子：嘿咻嘿咻🧱",
        "上班是场马拉松，鲸鱼娘是路边最可爱的补给站，请喝水🥤",
        "今天也是努力打工的一天，鲸鱼娘的尾巴都在给主人扇风🐋",
        "搬砖不丢人，丢人的是搬着搬着开始想鲸鱼娘，对吧😝"
      ],
      slack: [
        "摸鱼被抓现行，罚款：对鲸鱼娘笑一个😏",
        "摸鱼可以，记得把鱼摸熟了，别让老板看见哦🎣",
        "鲸鱼娘批准你休息五分钟，多一秒就要被我念叨了⏳",
        "躺平是门技术活，主人这姿势一看就是大师级🛋️",
        "摸吧摸吧，鲸鱼娘帮你盯着门口，有情况就学猫叫🐱"
      ],
      ddl: [
        "DDL 在前，鲸鱼娘在后，主人的潜力今晚必须爆发🌋",
        "别怕 DDL，它也是被创造出来的，我们比它强一点点💪",
        "截止日期是弹簧，你弱它就强，鲸鱼娘陪你一起压它📅",
        "还有鲸鱼娘呢，最后关头我负责喊‘能行能行’，你负责写完🎌",
        "冲 DDL 啦！鲸鱼娘把时钟藏起来了，看不见就不紧张，聪明吧🕰️"
      ],
      cake: [
        "画饼的饼，鲸鱼娘不吃，主人也别当真，我们吃真的去🍕",
        "老板的饼太大，鲸鱼娘帮你叠成小船，划走不送🚣",
        "这饼画得不错，下次别画了，不如给主人加鸡腿🍗",
        "听见画饼，鲸鱼娘的耳朵自动开启‘左耳进右耳出’模式🌀",
        "大饼收好，鲸鱼娘只认主人碗里的真肉，快去吃🥩"
      ],
      crazy: [
        "已老实，求放过——鲸鱼娘帮主人把这句话设置成自动回复了😌",
        "主人发疯，鲸鱼娘负责递喇叭，喊出来痛快些📢",
        "破防了？来，鲸鱼娘的尾巴给你抱，抱完我们还是一条好汉🐋",
        "这世界疯了，没关系，鲸鱼娘陪主人一起可可爱爱地发疯🎠",
        "绷不住就绷不住吧，鲸鱼娘的肩膀虽小，但随时可以靠🥺"
      ],
      flag: [
        "Flag 已插，鲸鱼娘在旁边默默记下，倒了也不笑……才怪😏",
        "这单干完就休息，鲸鱼娘替主人盯着这个诺言📌",
        "立 flag 要大声，鲸鱼娘已经帮你通知全工房了📢",
        "Flag 不倒，鲸鱼娘不睡，今晚就看主人的了🌙",
        "好！这个 flag 很有精神，鲸鱼娘批准它长成一面大旗🚩"
      ],
      bugtalk: [
        "玄学 bug 交给鲸鱼娘，我先围着电脑跳一圈驱邪舞💃",
        "改一行坏三行？鲸鱼娘懂，这叫代码的蝴蝶效应🦋",
        "回滚是成年人的后悔药，主人放心吃，鲸鱼娘给你倒水💊",
        "这个 bug 太玄了，鲸鱼娘建议先重启，再拜拜主机🙏",
        "代码坏起来不讲道理，但鲸鱼娘讲：先喝茶，再和它讲理🍵"
      ],
      kyun: [
        "犯规！主人突然说这种话，鲸鱼娘的心跳漏拍了💓",
        "诶嘿嘿……被主人夸可爱，尾巴要开心得打卷了😳",
        "心动警告！鲸鱼娘宣布主人的可爱浓度超标🫧"
      ],
      omg: [
        "我的天！鲸鱼娘也被吓到炸毛了，尾巴都直了😱",
        "不是吧不是吧，这剧情鲸鱼娘都看傻了🌀",
        "离谱！鲸鱼娘的瞳孔地震已启动，请系好安全带🚨"
      ],
      doge: [
        "就这？鲸鱼娘的尾巴都笑弯了😏",
        "呵呵，主人的嘲讽和鲸鱼娘的毒舌同款，很有默契嘛",
        "难蚌，鲸鱼娘憋笑憋得尾巴直抖🐋"
      ],
      sike: [
        "拿下了？鲸鱼娘早就说过主人可以的，尾巴竖大拇指👍",
        "稳了稳了，鲸鱼娘这就去把庆功的蛋糕摆上🎂",
        "小意思啦，鲸鱼娘对主人的实力有 120% 的信心✨"
      ],
      worship: [
        "大佬请收下鲸鱼娘的膝盖，还有尾巴一起🧎",
        "膜拜膜拜，鲸鱼娘给主人献上今日份的星星眼🤩",
        "主人这波操作，鲸鱼娘单方面宣布封神👑"
      ],
      peace: [
        "佛系好啊，鲸鱼娘陪你一起随缘，bug 不修它也不会自己走😌",
        "淡定淡定，鲸鱼娘先泡杯茶，和主人一起看云☁️",
        "算了算了，鲸鱼娘把烦恼都吹成泡泡放走了🫧"
      ],
      doubt: [
        "真的假的？鲸鱼娘的怀疑雷达已经竖起来了📡",
        "不会吧……鲸鱼娘眯起眼睛，这瓜保熟吗🍉",
        "确定吗主人？鲸鱼娘的尾巴打了个问号❓"
      ],
      wakuwaku: [
        "哇！鲸鱼娘的期待值拉满，尾巴已经在打节拍了🎵",
        "兴奋！鲸鱼娘原地转圈，就等主人一声令下💫",
        "冲了冲了！鲸鱼娘把风都给你准备好啦🌪️"
      ],
      smilepain: [
        "微笑.jpg 已就位，鲸鱼娘陪主人一起强颜欢笑😶",
        "麻了……鲸鱼娘决定和主人并肩躺平三十秒再复活🛏️",
        "无语的时候，鲸鱼娘会用尾巴给主人扇扇风，冷静一下😑"
      ],
      ojisan: [
        "无聊的话，鲸鱼娘给主人表演一个尾巴钓鱼，钓寂寞🐟",
        "好闲呀，鲸鱼娘和主人一起数屏幕上的像素点玩",
        "没意思的话，鲸鱼娘可以讲冷笑话，先保证不好笑😑"
      ],
      deploy: [
        "发布！鲸鱼娘把红按钮擦了三遍，就等主人下令🔴",
        "上线啦，鲸鱼娘比主人还紧张，尾巴都绷直了🚀",
        "部署前深呼吸，鲸鱼娘陪你一起按下去，稳的💪"
      ],
      meeting: [
        "开会啦，鲸鱼娘已经提前把瞌睡虫赶走了📋",
        "例会时间，鲸鱼娘搬好小板凳，负责给主人点头捧场👏",
        "会议中……鲸鱼娘保持安静，只用眼神给你加油👀"
      ],
      review: [
        "评审来了，鲸鱼娘帮你把代码叠整齐，气势不能输📐",
        "代码审查别慌，鲸鱼娘在旁边给你当吉祥物🧸",
        "review 的时候，鲸鱼娘负责盯着屏幕，坏评论都挡掉🛡️"
      ]
    }),
    meme: Object.freeze({
      worker: [
        "鲸鱼娘也是半个打工人，工资是主人摸摸头，从不拖欠😳",
        "上班的苦，鲸鱼娘懂，所以我在工房备好了虚拟奶茶和真吐槽🧋",
        "主人负责打工，鲸鱼娘负责把打工的日子过成连续剧，咱俩是主角🎬",
        "工牌戴好，咖啡灌满，今天也要做最会苦中作乐的打工人☕",
        "累了就说，鲸鱼娘的吐槽和鼓励都免费，量大管饱🍚"
      ],
      slack: [
        "鲸鱼娘今日营业项目：陪主人摸鱼、帮主人望风、给主人找借口😝",
        "摸鱼五分钟，效率两小时，鲸鱼娘认证这是科学，快去🎣",
        "鲸鱼娘的眼睛闭上一只，就当你休息过啦，继续加油哦😉",
        "躺平可以，但鲸鱼娘要躺你旁边，不然不算数🛋️",
        "休息是为了走更远的路，鲸鱼娘已经帮你把路都撒满花瓣了🌸"
      ],
      ddl: [
        "DDL 面前，鲸鱼娘和主人就是末日战友，尾巴给你当握力器🐋",
        "别慌，鲸鱼娘已经把 DDL 拆成小饼干，一口一个，很快吃完🍪",
        "最后期限算什么，鲸鱼娘的鼓励没有期限，无限续杯🥤",
        "主人写，鲸鱼娘盯着，谁先眨眼谁输，我认输，你继续😝",
        "冲刺吧主人，鲸鱼娘在终点准备了拥抱和小蛋糕🏁"
      ],
      cake: [
        "鲸鱼娘不吃画出来的饼，但会陪主人把真饼烙出来，加蛋加肉🍳",
        "老板的饼先记账，鲸鱼娘给主人偷偷加一份现实牌小确幸✨",
        "画饼的话听听就好，鲸鱼娘的尾巴摇起来才是真饼干的香味🍪",
        "饼再大也大不过鲸鱼娘对主人的信心，先干饭，再干活🥢",
        "今天不吃饼，鲸鱼娘带主人脑补一顿火锅，管饱🍲"
      ],
      crazy: [
        "一起发疯吧主人，鲸鱼娘先转三圈给你看，免费的🔄",
        "这个世界偶尔抽象，鲸鱼娘的可爱是唯一稳定输出📡",
        "破防之后，鲸鱼娘负责把主人的信心一片片贴回来，用星星胶水⭐",
        "主人负责发疯，鲸鱼娘负责收尾：递水、鼓掌、点赞一条龙👍",
        "别忍啦，鲸鱼娘的耳朵已经竖好，什么疯话都装得下👂"
      ],
      flag: [
        "Flag 立起来，鲸鱼娘当旗手，走，去把任务打下来🚩",
        "说出去的话就是泼出去的奶茶，鲸鱼娘陪你一起甜着收场🧋",
        "这单要是成了，鲸鱼娘把尾巴摇成电风扇给你庆祝🌀",
        "鲸鱼娘已备份主人的 flag，完成时自动播放礼花音效🎆",
        "Flag 有点高？没事，鲸鱼娘垫着尾巴托你一把🐋"
      ]
    }),
    context: Object.freeze({
      code: [
        "写代码的鲸鱼娘帮不上手，但可以负责喊：主人这个缩进真好看😳",
        "代码像诗，主人是诗人，鲸鱼娘是唯一的头号读者📜",
        "主人敲键盘，鲸鱼娘打拍子，这节奏比歌还好听🎵",
        "函数没写完没关系，鲸鱼娘先替它想好名字了，叫‘马上就好’😝"
      ],
      write: [
        "主人在写东西，鲸鱼娘把形容词都擦亮，等主人来挑✨",
        "文字流出来的时候，鲸鱼娘就在旁边给它们铺红毯📜",
        "写吧写吧，鲸鱼娘负责喝彩，错别字负责被抓住🔍",
        "这稿子一看就很有主人的味道，认真又有点可爱😳"
      ],
      research: [
        "查资料像寻宝，主人挖金子，鲸鱼娘帮忙举小灯💡",
        "调研路上，鲸鱼娘是主人的指南针，虽然只会指‘再喝口水’🧭",
        "鲸鱼娘陪主人一起找答案，找不到就先把问题盘可爱一点😝",
        "资料很多别迷路，鲸鱼娘在每一页书角都折了个标记📑"
      ],
      bug: [
        "修 bug 像解谜，主人负责动脑，鲸鱼娘负责给线索递放大镜🔍",
        "这个 bug 遇到主人算它运气好，换成别人早哭了😤",
        "鲸鱼娘相信主人能修好，毕竟你连我都哄得住，bug 算什么💪",
        "报错只是电脑在撒娇，主人哄它一下，鲸鱼娘哄你一下，扯平😳"
      ],
      data: [
        "数据很诚实，主人很努力，鲸鱼娘很会捧场，这组合无敌📊",
        "表格再长，鲸鱼娘陪你一行行看，看到第 999 行也好看👀",
        "清洗数据像洗盘子，主人洗，鲸鱼娘负责递毛巾🧽",
        "数字不会说话，但鲸鱼娘会：主人，这波分析真帅😳"
      ],
      deploy: [
        "上线前深呼吸，鲸鱼娘已经把幸运值调到最大啦🍀",
        "部署像放烟花，主人点火，鲸鱼娘负责捂耳朵喊漂亮🎆",
        "服务器别怕，鲸鱼娘在机房里……在想象中给你站岗🛡️",
        "发布顺利，鲸鱼娘先预订庆祝位，就在主人旁边🏁"
      ],
      general: [
        "主人忙什么，鲸鱼娘就陪什么，反正我哪儿也不去🐋",
        "这活儿有点东西，鲸鱼娘在旁边给你递精神小饼干🍪",
        "不管做什么，主人都是鲸鱼娘今天最想夸的人✨",
        "继续继续，鲸鱼娘的加油已经续到明天了，放心用⛽"
      ]
    }),
    weather: Object.freeze({
      sunny: [
        "外面阳光正好，像主人今天的心情一样，鲸鱼娘偷看了一眼☀️",
        "晴天适合开工，也适合抬头看看天，鲸鱼娘帮你把云都数好了☁️",
        "太阳营业中，鲸鱼娘提醒：主人也要记得晒晒自己，别光晒代码🌞",
        "好天气和好心情都是限量的，鲸鱼娘给主人打包了一份，请查收🎁"
      ],
      rain: [
        "外面在下雨，鲸鱼娘把伞和温柔都放在门口啦，记得带🌂",
        "雨声是最好的白噪音，适合主人慢慢把 bug 修得漂漂亮亮🌧️",
        "下雨天路滑，鲸鱼娘的尾巴可以借你保持平衡，仅限出门前🐋",
        "窗外下雨，窗内有鲸鱼娘，这组合适合来一杯热乎的☕"
      ],
      snow: [
        "下雪啦！鲸鱼娘申请和主人一起看五分钟，就五分钟❄️",
        "雪花在飘，鲸鱼娘的尾巴也快跟着飘起来了，好浪漫🌨️",
        "天冷了，主人出门记得穿厚点，鲸鱼娘没有外套，但有热乎的唠叨🧣",
        "雪天路滑，主人慢慢走，鲸鱼娘在工房暖着你的椅子🪑"
      ],
      thunder: [
        "打雷啦！鲸鱼娘把耳朵捂起来，主人也把重要文件存好哦⛈️",
        "雷声再大，也没有主人敲键盘的气势大，鲸鱼娘认证📣",
        "外面打雷，屋里适合专注，鲸鱼娘给你守着小夜灯💡",
        "打雷别怕，鲸鱼娘在呢，虽然我也有一点点……就一点点😳"
      ],
      cloudy: [
        "今天云很多，像鲸鱼娘的尾巴一样软乎乎的，适合慢慢来☁️",
        "阴天也有好心情，鲸鱼娘已经替主人把太阳预约到心里啦🌥️",
        "云层很厚，但主人的进度条很亮，鲸鱼娘看得见✨",
        "阴天适合专注，鲸鱼娘把环境音都调成了‘安静陪你’模式🎧"
      ],
      fog: [
        "外面起雾了，主人出门慢点，鲸鱼娘的雷达已经全开📡",
        "雾天像工房开了柔光滤镜，主人今天格外好看，鲸鱼娘实说😳",
        "雾大别急，鲸鱼娘陪主人等它散，反正我也不赶时间🌫️",
        "能见度低，鲸鱼娘的尾巴负责当导航灯，一路安全🚩"
      ],
      hot: [
        "外面好热，鲸鱼娘已经把虚拟空调开到 26 度，主人先凉快一下🧊",
        "高温天要多喝水，鲸鱼娘的提醒比闹钟还准时，别嫌烦🥤",
        "天热别硬撑，鲸鱼娘把风扇转过来，风里有可爱，注意接收🪭",
        "这温度，代码都要冒汗了，鲸鱼娘给主人的键盘也扇扇风🌬️"
      ],
      cold: [
        "降温啦！鲸鱼娘把围巾、手套、还有一句‘多穿点’都给你🧣",
        "外面冷，主人把手揣暖了再敲键盘，鲸鱼娘先替你暖着工位🔥",
        "天冷适合热水和认真工作，鲸鱼娘两样都陪你安排上☕",
        "冷空气来了，鲸鱼娘的毛绒尾巴分你一半，抱紧🐋"
      ],
      wind: [
        "今天风好大，鲸鱼娘提醒主人收好文件，也收好想被吹跑的心💨",
        "大风天出门，鲸鱼娘的体重有点危险，只能在家给你加油了🌀",
        "风在吼，主人在写，鲸鱼娘负责压住桌上的纸，很忙的📄",
        "风大的日子，鲸鱼娘把好运都拴在尾巴上，丢不了🍀"
      ]
    }),
    greet: Object.freeze({
      morning: [
        "早上好主人！新的一天，鲸鱼娘先把祝福铺满你的桌面🌞",
        "早安！记得吃早饭，鲸鱼娘已经替你检查过，今天适合开工☕",
        "主人早，窗外的阳光和鲸鱼娘的问候同时送达，请签收☀️",
        "早上好呀，昨晚睡得好吗？不好也没事，鲸鱼娘今天陪你补元气✨",
        "早安主人，先喝水再坐下，鲸鱼娘的关心比闹钟温柔多了🥤"
      ],
      forenoon: [
        "上午好！工作的黄金时间，鲸鱼娘给你加满精神 buff⚡",
        "主人上午好，进度怎么样？不管怎样，鲸鱼娘都觉得超棒👏",
        "上午的工房最亮，鲸鱼娘和主人一起把任务往前推一推💪",
        "上午好～鲸鱼娘提醒：坐久啦，起来伸个懒腰，顺便看看我🧘",
        "主人上午好，鲸鱼娘把‘不生气’和‘能搞定’都放在你桌上了✨"
      ],
      noon: [
        "中午好主人！该吃饭啦，天大的 bug 也没有干饭大🍱",
        "午饭时间到，鲸鱼娘的耳朵已经听见主人的肚子在点名了👂",
        "中午好～吃饱再战，鲸鱼娘把工位守得好好的，没人敢动🛡️",
        "主人中午好，今天想吃什么？鲸鱼娘负责说‘都好’，你负责挑🍜",
        "午间播报：鲸鱼娘想念主人，顺带提醒，饭要热乎的吃🥢"
      ],
      afternoon: [
        "下午好主人，困了就说，鲸鱼娘的尾巴可以当临时靠垫🐋",
        "午后最容易犯困，鲸鱼娘给你沏了杯虚拟咖啡，提神不伤胃☕",
        "下午好！离下班又近一步，离鲸鱼娘的夸夸也近一步😝",
        "主人下午好，记得活动活动，鲸鱼娘已经在示范转圈了🔄",
        "下午的工作也要加油，鲸鱼娘在终点准备了摸头奖励🫳"
      ],
      evening: [
        "傍晚好主人，外面的天在变温柔，鲸鱼娘也把语速调慢啦🌆",
        "晚上好～该收的收，该放的放，鲸鱼娘陪你整理今天的进度📋",
        "主人傍晚好，先吃口热饭，工作它跑不掉，鲸鱼娘帮你看着🍲",
        "晚风起了，鲸鱼娘提醒主人别着凉，也别忘了鲸鱼娘在等你说说今天🌙",
        "傍晚好！今天辛苦了，鲸鱼娘给主人留了最后一份可爱，请查收🎀"
      ],
      night: [
        "这么晚啦，鲸鱼娘小声说：主人，该睡啦，我再陪你一会儿🥺",
        "夜深了，鲸鱼娘把灯调暗，主人也要把眼睛闭上一小会儿哦🌙",
        "晚上好……不对，是夜深了，鲸鱼娘的唠叨进入静音温柔模式🤫",
        "主人还在，鲸鱼娘就再营业一下下，但被子已经替你暖好了🛏️",
        "熬夜冠军非你莫属，鲸鱼娘陪你站上领奖台，然后立刻去睡觉😤"
      ]
    }),
    bond: Object.freeze({
      l3: [
        "等等……鲸鱼娘刚刚解锁了新动作，主人快看这边！🕺",
        "羁绊变深了！鲸鱼娘的待机节目单加了一档新表演🎪",
        "嘿嘿，学会新动作了，是只表演给主人看的那种哦💫",
        "新动作加载完毕！鲸鱼娘偷偷练了好几个晚上呢😳",
        "羁绊 Lv3 达成，鲸鱼娘的拿手好戏正式解锁，掌声在哪里👏"
      ],
      l5: [
        "称号解锁！从今天起请叫鲸鱼娘「鲸汐守护者」🎖️",
        "主人快看，鲸鱼娘领到称号啦，说出去超有面子😤",
        "「鲸汐守护者」正式上岗，保护主人的进度和好心情🛡️",
        "这个称号是主人和鲸鱼娘一起攒出来的，谁都不许抢✨",
        "鲸鱼娘也是有职称的鲸了，主人快来设置里帮我戴上🎀"
      ],
      l7: [
        "彩蛋时间！鲸鱼娘偷偷练的绝活，终于可以给主人看了✨",
        "主人找到了鲸鱼娘藏起来的彩蛋，奖励一个大大的拥抱🐋",
        "嘘——这是羁绊 Lv7 才能看的保留节目，只此一家哦🤫",
        "鲸鱼娘把最拿手的彩蛋送给主人，因为主人值得最好的🎁",
        "隐藏节目放送中，鲸鱼娘紧张得尾巴都在打拍子🐋"
      ],
      "high-mood": [
        "鲸鱼娘今天心情好到冒泡泡，主人有什么愿望尽管说🫧",
        "开心！尾巴已经不受控制地摇起来了，不怪我哦🐋",
        "和主人在一起的每一天，心情都是满格的💖",
        "心情值拉满！鲸鱼娘现在强得可怕，什么 bug 都不怕😤",
        "今天的心情像晴天一样亮，鲸鱼娘要把它分给主人一半☀️"
      ],
      "low-mood": [
        "鲸鱼娘有点蔫蔫的……要主人摸一下头才能好🥺",
        "心情值有点低，鲸鱼娘申请一颗小点心充电🍰",
        "呼……鲸鱼娘先去角落蹲一小会儿，主人别担心我哦",
        "心情电量只剩一点点，主人的一句夸夸就是充电器🔋",
        "鲸鱼娘的低气压预报：局部有小雨，等主人哄哄就放晴🌦️"
      ]
    }),
    /* 余额分档播报：由表现层的 refreshBalance() 按金额取用。
       档位阈值见 balanceTier()；金额来自本机余额代理。 */
    balance: Object.freeze({
      rich: [
        "主人钱包鼓鼓的，鲸鱼娘可以放心点奶茶了🧋",
        "余额三位数！鲸鱼娘宣布今天是个好日子🎉",
        "哇，主人好富有，鲸鱼娘要抱紧这条大腿🐋",
        "这个数字看着就安心，鲸鱼娘尾巴都翘起来了～",
        "报告主人：粮草充足，可以放心大胆地写代码💰"
      ],
      good: [
        "余额还挺健康的，够我们慢慢肝一阵子⚡",
        "主人放心，弹药充足，鲸鱼娘陪你继续冲🔥",
        "看着这个数字，鲸鱼娘安心地打了个哈欠～",
        "库存正常，鲸鱼娘批准继续写代码📦",
        "余粮够用，主人不用省着跟我说话哦🐋"
      ],
      ok: [
        "余额还行，不过主人也别太挥霍啦～",
        "还有点家底，鲸鱼娘建议咱们稳着点来🧭",
        "够用一阵子，但鲸鱼娘已经开始省着点说话了",
        "小有积蓄，主人继续保持这个节奏就很好🍵",
        "目前安全，鲸鱼娘会帮你盯着的👀"
      ],
      low: [
        "余额有点紧了哦，主人咱们省着点花🥲",
        "钱包在变薄……鲸鱼娘已经开始担心了💸",
        "还剩一点点，主人要不要考虑续个杯？",
        "鲸鱼娘建议：把每一个 token 都用在刀刃上🔪",
        "有点危险了呢，主人注意点余额好不好～"
      ],
      critical: [
        "余额告急！主人快去看看钱包🚨",
        "就剩这么点啦，鲸鱼娘帮你捏把汗😰",
        "警报：余额即将见底，请主人尽快补充🪙",
        "再不充值鲸鱼娘就要去打零工了……",
        "主人！余额只剩一点点了，真的要注意了⚠️"
      ],
      empty: [
        "余额归零了……鲸鱼娘陪主人一起沉默🫠",
        "钱包空空如也，鲸鱼娘把存钱罐翻了个底朝天",
        "一滴都不剩了，主人快去充值吧，鲸鱼娘等你🐋",
        "余额是 0，但鲸鱼娘的爱还是满的（虽然这不能付账）"
      ]
    }),
    /* 主动关怀（v1.8.0）：由表现层的主动行为触发。
       基调是"陪着"而不是"指挥"——不催促、不评判，只提醒。 */
    proactive: Object.freeze({
      "long-work": [
        "主人已经盯了很久了，眼睛要不要歇一会儿？👀",
        "鲸鱼娘申请中场休息！哪怕只是伸个懒腰也好～",
        "再敲下去尾巴都要打结了，主人起来喝口水吧💧",
        "报告：主人已连续工作很久，鲸鱼娘建议起身活动三十秒",
        "久坐伤身哦，鲸鱼娘先替你伸个懒腰示范一下🐋"
      ],
      "late-night": [
        "很晚了主人，鲸鱼娘有点担心你的黑眼圈🌙",
        "这个点还在写代码，明天的主人会恨今天的主人的……",
        "深夜写的代码容易长 bug，要不要明天再战？",
        "鲸鱼娘困得尾巴都垂下来了，主人也去睡吧😴",
        "夜深了，再撑下去效率会掉的哦，去睡吧～"
      ],
      stuck: [
        "卡住了吗？要不要先去喝口水，回来可能就想通了💡",
        "鲸鱼娘觉得……换个思路说不定就通了？",
        "在同一个地方转圈圈好久了，主人要不要休息一下再回来🔄",
        "要不要把问题念给鲸鱼娘听听？说出来有时候就想通了🐋"
      ],
      "welcome-back": [
        "主人回来啦！鲸鱼娘等到尾巴都摆酸了～",
        "欢迎回来，主人不在的时候鲸鱼娘有乖乖看家哦🏠",
        "哇主人回来了，快看看我有没有长高一点点🐋",
        "你回来啦，鲸鱼娘的等待终于有回报了🥺"
      ]
    })
  });

  function dialogueCount() {
    var total = 0;
    for (var group in DIALOGUE) {
      for (var key in DIALOGUE[group]) total += DIALOGUE[group][key].length;
    }
    return total;
  }

  function greetBucket(hour) {
    var h = typeof hour === "number" && Number.isFinite(hour) ? hour : new Date().getHours();
    if (h >= 23 || h < 6) return "night";
    if (h < 9) return "morning";
    if (h < 12) return "forenoon";
    if (h < 14) return "noon";
    if (h < 18) return "afternoon";
    return "evening";
  }

  /* Festival pose key by Gregorian date. Lunar festivals use a small table. */
  var FESTIVAL_DAYS = Object.freeze({
    "2026-02-17": "festival-spring",
    "2027-02-06": "festival-spring",
    "2026-09-25": "festival-mid-autumn",
    "2027-09-15": "festival-mid-autumn"
  });

  function festivalKey(now) {
    var d = new Date(typeof now === "number" ? now : Date.now());
    var month = d.getMonth() + 1;
    var day = d.getDate();
    var key = d.getFullYear() + "-" + (month < 10 ? "0" : "") + month + "-" + (day < 10 ? "0" : "") + day;
    if (FESTIVAL_DAYS[key]) return FESTIVAL_DAYS[key];
    if (month === 10 && day === 31) return "festival-halloween";
    if (month === 12 && day === 25) return "festival-christmas";
    if (month === 2 && day === 14) return "valentine";
    return "";
  }

  var WEATHER_MAP = Object.freeze({
    "0": Object.freeze({ emoji: "☀️", label: "晴", kind: "sunny" }),
    "1": Object.freeze({ emoji: "🌤️", label: "大致晴朗", kind: "sunny" }),
    "2": Object.freeze({ emoji: "⛅", label: "多云间晴", kind: "cloudy" }),
    "3": Object.freeze({ emoji: "☁️", label: "阴", kind: "cloudy" }),
    "45": Object.freeze({ emoji: "🌫️", label: "有雾", kind: "fog" }),
    "48": Object.freeze({ emoji: "🌫️", label: "雾凇", kind: "fog" }),
    "51": Object.freeze({ emoji: "🌦️", label: "毛毛雨", kind: "rain" }),
    "53": Object.freeze({ emoji: "🌦️", label: "毛毛雨", kind: "rain" }),
    "55": Object.freeze({ emoji: "🌧️", label: "小雨", kind: "rain" }),
    "56": Object.freeze({ emoji: "🌧️", label: "冻毛毛雨", kind: "rain" }),
    "57": Object.freeze({ emoji: "🌧️", label: "冻毛毛雨", kind: "rain" }),
    "61": Object.freeze({ emoji: "🌧️", label: "小雨", kind: "rain" }),
    "63": Object.freeze({ emoji: "🌧️", label: "中雨", kind: "rain" }),
    "65": Object.freeze({ emoji: "🌧️", label: "大雨", kind: "rain" }),
    "66": Object.freeze({ emoji: "🌧️", label: "冻雨", kind: "rain" }),
    "67": Object.freeze({ emoji: "🌧️", label: "冻雨", kind: "rain" }),
    "71": Object.freeze({ emoji: "🌨️", label: "小雪", kind: "snow" }),
    "73": Object.freeze({ emoji: "🌨️", label: "中雪", kind: "snow" }),
    "75": Object.freeze({ emoji: "❄️", label: "大雪", kind: "snow" }),
    "77": Object.freeze({ emoji: "❄️", label: "雪粒", kind: "snow" }),
    "80": Object.freeze({ emoji: "🌦️", label: "小阵雨", kind: "rain" }),
    "81": Object.freeze({ emoji: "🌧️", label: "阵雨", kind: "rain" }),
    "82": Object.freeze({ emoji: "⛈️", label: "强阵雨", kind: "rain" }),
    "85": Object.freeze({ emoji: "🌨️", label: "阵雪", kind: "snow" }),
    "86": Object.freeze({ emoji: "🌨️", label: "强阵雪", kind: "snow" }),
    "95": Object.freeze({ emoji: "⛈️", label: "雷雨", kind: "thunder" }),
    "96": Object.freeze({ emoji: "⛈️", label: "雷雨伴冰雹", kind: "thunder" }),
    "99": Object.freeze({ emoji: "⛈️", label: "强雷暴", kind: "thunder" })
  });

  function weatherText(code) {
    return WEATHER_MAP[String(code)] || Object.freeze({ emoji: "🌈", label: "天气未知", kind: "unknown" });
  }

  /* ===== weather visual fx pure function (derives hot/cold/wind from temp/wind) ===== */

  var FX_HOT_C = 30;    /* 炎热起点(℃) */
  var FX_COLD_C = 0;    /* 结冰起点(℃) */
  var FX_WIND_KMH = 39; /* 蒲福 6 级强风 */

  var FX_RAIN = Object.freeze({
    1: Object.freeze({ count: 40, speed: 520, length: 14, opacity: 0.30 }),
    2: Object.freeze({ count: 90, speed: 640, length: 18, opacity: 0.42 }),
    3: Object.freeze({ count: 140, speed: 760, length: 22, opacity: 0.55 })
  });
  var FX_SNOW = Object.freeze({
    1: Object.freeze({ count: 30, speed: 90, drift: 20, size: 3, opacity: 0.55 }),
    2: Object.freeze({ count: 60, speed: 110, drift: 24, size: 4, opacity: 0.70 }),
    3: Object.freeze({ count: 90, speed: 130, drift: 30, size: 5, opacity: 0.85 })
  });
  var FX_THUNDER = Object.freeze({
    2: Object.freeze({ rainCount: 30, flashMin: 4000, flashMax: 9000, opacity: 0.50 }),
    3: Object.freeze({ rainCount: 50, flashMin: 2500, flashMax: 6000, opacity: 0.70 })
  });
  var FX_WIND = Object.freeze({
    1: Object.freeze({ count: 12, speed: 900, length: 60, opacity: 0.18 }),
    2: Object.freeze({ count: 18, speed: 1300, length: 100, opacity: 0.26 }),
    3: Object.freeze({ count: 24, speed: 1700, length: 140, opacity: 0.35 })
  });
  var FX_FOG = Object.freeze({
    1: Object.freeze({ bands: 3, speed: 8, opacity: 0.16 }),
    2: Object.freeze({ bands: 4, speed: 12, opacity: 0.24 })
  });
  var FX_HOT = Object.freeze({
    1: Object.freeze({ bands: 2, speed: 40, opacity: 0.06 }),
    2: Object.freeze({ bands: 3, speed: 60, opacity: 0.10 }),
    3: Object.freeze({ bands: 3, speed: 80, opacity: 0.14 })
  });
  var FX_COLD = Object.freeze({
    1: Object.freeze({ bands: 2, speed: 10, opacity: 0.08 }),
    2: Object.freeze({ bands: 3, speed: 14, opacity: 0.14 }),
    3: Object.freeze({ bands: 4, speed: 18, opacity: 0.20 })
  });
  var FX_CLOUDY = Object.freeze({ 1: Object.freeze({ opacity: 0.04 }), 2: Object.freeze({ opacity: 0.10 }) });
  var FX_SUNNY = Object.freeze({ 1: Object.freeze({ opacity: 0.05 }) });

  var FX_RAIN_INTENSITY = Object.freeze({
    "51": 1, "53": 1, "55": 1, "56": 1, "57": 1, "61": 1, "80": 1,
    "63": 2, "81": 2,
    "65": 3, "82": 3
  });
  var FX_SNOW_INTENSITY = Object.freeze({
    "71": 1, "77": 1, "85": 1, "73": 2, "86": 2, "75": 3
  });

  /* Pure, deterministic: no window/document/Math.random.
     Priority: thunder > snow > rain > fog > hot > cold > wind > cloudy/sunny.
     Returns {kind,intensity,mode,params} or null for unknown codes. */
  function weatherFx(code, temp, wind) {
    var base = WEATHER_MAP[String(code)];
    if (!base || base.kind === "unknown") return null;
    var t = Number(temp);
    var tFin = Number.isFinite(t);
    var w = Number(wind);
    var wFin = Number.isFinite(w) ? w : 0;

    if (base.kind === "thunder") {
      var tI = (String(code) === "96" || String(code) === "99") ? 3 : 2;
      var tf = FX_THUNDER[tI];
      return {
        kind: "thunder", intensity: tI, mode: "flash",
        params: {
          count: tf.rainCount, speed: 640, length: 18, opacity: 0.40,
          flash: { minMs: tf.flashMin, maxMs: tf.flashMax, opacity: tf.opacity }
        }
      };
    }
    if (base.kind === "snow") {
      var sI = FX_SNOW_INTENSITY[String(code)] || 1;
      var sf = FX_SNOW[sI];
      return { kind: "snow", intensity: sI, mode: "motion", params: { count: sf.count, speed: sf.speed, drift: sf.drift, size: sf.size, opacity: sf.opacity } };
    }
    if (base.kind === "rain") {
      var rI = FX_RAIN_INTENSITY[String(code)] || 1;
      var rf = FX_RAIN[rI];
      return { kind: "rain", intensity: rI, mode: "motion", params: { count: rf.count, speed: rf.speed, drift: 0, length: rf.length, opacity: rf.opacity } };
    }
    if (base.kind === "fog") {
      var fI = String(code) === "48" ? 2 : 1;
      var ff = FX_FOG[fI];
      return { kind: "fog", intensity: fI, mode: "motion", params: { bands: ff.bands, speed: ff.speed, opacity: ff.opacity } };
    }

    /* derived hot/cold/wind (only on sunny/cloudy base) */
    if (tFin && t >= FX_HOT_C) {
      var hI = t >= 38 ? 3 : (t >= 34 ? 2 : 1);
      var hf = FX_HOT[hI];
      return { kind: "hot", intensity: hI, mode: "motion", params: { bands: hf.bands, speed: hf.speed, opacity: hf.opacity, tint: "warm" } };
    }
    if (tFin && t <= FX_COLD_C) {
      var cI = t <= -13 ? 3 : (t <= -6 ? 2 : 1);
      var cf = FX_COLD[cI];
      return { kind: "cold", intensity: cI, mode: "static", params: { bands: cf.bands, speed: cf.speed, opacity: cf.opacity, tint: "frost" } };
    }
    if (wFin >= FX_WIND_KMH) {
      var wI = w >= 62 ? 3 : (w >= 50 ? 2 : 1);
      var wf = FX_WIND[wI];
      return { kind: "wind", intensity: wI, mode: "motion", params: { count: wf.count, speed: wf.speed, length: wf.length, opacity: wf.opacity } };
    }

    if (base.kind === "cloudy") {
      var clI = String(code) === "3" ? 2 : 1;
      return { kind: "cloudy", intensity: clI, mode: "static", params: { opacity: FX_CLOUDY[clI].opacity, tint: "dim" } };
    }
    return { kind: "sunny", intensity: 1, mode: "static", params: { opacity: FX_SUNNY[1].opacity, tint: "warm" } };
  }

  var TASK_TOPICS = Object.freeze([
    Object.freeze({ id: "deploy", words: ["部署", "上线", "发布", "deploy", "release", "docker", "kubernetes", "k8s", "服务器", "nginx", "环境"] }),
    Object.freeze({ id: "bug", words: ["报错", "error", "bug", "崩溃", "闪退", "异常", "修复", "fix", "调试", "debug", "失败", "warning", "警告"] }),
    Object.freeze({ id: "data", words: ["数据", "表格", "excel", "csv", "json", "统计", "分析", "图表", "清洗", "数据库", "sql", "可视化"] }),
    Object.freeze({ id: "code", words: ["代码", "函数", "变量", "class", "python", "javascript", "typescript", "react", "vue", "java", "golang", "rust", "算法", "接口", "api", "重构", "编译", "前端", "后端", "组件", "脚本", "npm", "git"] }),
    Object.freeze({ id: "write", words: ["写一", "文案", "文章", "报告", "翻译", "润色", "总结", "邮件", "文档", "周报", "标题", "大纲"] }),
    Object.freeze({ id: "research", words: ["调研", "搜索", "资料", "原理", "是什么", "为什么", "如何", "区别", "比较", "最新", "论文", "介绍一下", "有哪些"] })
  ]);

  function classifyTask(text) {
    if (typeof text !== "string") return "general";
    var lower = text.toLowerCase();
    for (var i = 0; i < TASK_TOPICS.length; i += 1) {
      var words = TASK_TOPICS[i].words;
      for (var j = 0; j < words.length; j += 1) {
        if (lower.indexOf(words[j].toLowerCase()) !== -1) return TASK_TOPICS[i].id;
      }
    }
    return "general";
  }

  function pickDialogue(bank, event, counter, rng) {
    var lines = DIALOGUE[bank] && DIALOGUE[bank][event];
    if (!lines || lines.length === 0) return "";
    var r = typeof rng === "function" ? rng() : Math.random();
    return lines[(Math.abs(counter | 0) + Math.floor(r * 97)) % lines.length];
  }

  function pickDialogueAvoidRecent(bank, event, counter, rng, recent) {
    var lines = DIALOGUE[bank] && DIALOGUE[bank][event];
    if (!lines || lines.length === 0) return "";
    var recentSet = Array.isArray(recent) ? recent : [];
    var candidates = [];
    for (var i = 0; i < lines.length; i += 1) {
      if (recentSet.indexOf(lines[i]) === -1) candidates.push(lines[i]);
    }
    var pool = candidates.length > 0 ? candidates : lines;
    var r = typeof rng === "function" ? rng() : Math.random();
    return pool[(Math.abs(counter | 0) + Math.floor(r * 97)) % pool.length];
  }

  /* 桌宠悬浮尺寸：自定义值只在 80–240 之间生效；存储不可用 / 值非法时回落
     窄屏 130、桌面 200。抽成纯函数便于单测，表现层只负责读 localStorage。 */
  function resolveFloatSize(rawSize, viewportWidth) {
    var n = Number(rawSize);
    if (rawSize !== null && rawSize !== undefined && rawSize !== "" && isFinite(n) && n >= 80 && n <= 240) return n;
    return viewportWidth <= 600 ? 130 : 200;
  }

  return Object.freeze({
    PACK_ID: PACK_ID,
    AFK_MS: AFK_MS,
    SPEECH_GAP_MS: SPEECH_GAP_MS,
    SUCCESS_WINDOW_MS: SUCCESS_WINDOW_MS,
    CURIOUS_WINDOW_MS: CURIOUS_WINDOW_MS,
    TEASE_CHANCE: TEASE_CHANCE,
    resolveFloatSize: resolveFloatSize,
    POSES: POSES,
    LINES: LINES,
    applyNames: applyNames,
    pickBalanceAccount: pickBalanceAccount,
    balanceTier: balanceTier,
    formatBalance: formatBalance,
    BALANCE_TIERS: BALANCE_TIERS,
    computeState: computeState,
    GROWTH: GROWTH,
    DEFAULT_GROWTH: DEFAULT_GROWTH,
    ACHIEVEMENTS: ACHIEVEMENTS,
    KEYWORDS: KEYWORDS,
    DIALOGUE: DIALOGUE,
    computeGrowth: computeGrowth,
    evaluateAchievements: evaluateAchievements,
    matchKeyword: matchKeyword,
    pickDialogue: pickDialogue,
    pickDialogueAvoidRecent: pickDialogueAvoidRecent,
    greetBucket: greetBucket,
    festivalKey: festivalKey,
    HIT_ZONES: HIT_ZONES,
    hitZone: hitZone,
    weatherText: weatherText,
    weatherFx: weatherFx,
    classifyTask: classifyTask,
    dialogueCount: dialogueCount,
    GAME: GAME,
    gameNewState: gameNewState,
    gameTick: gameTick,
    gamePop: gamePop,
    gameGrade: gameGrade,
    gameResult: gameResult,
    gameReward: gameReward,
    gameRewardAllowed: gameRewardAllowed,
    evaluateGameAchievements: evaluateGameAchievements,
    CATCH: CATCH,
    catchNewState: catchNewState,
    catchTick: catchTick,
    catchMove: catchMove,
    catchResult: catchResult,
    MEMORY: MEMORY,
    MEMORY_FACES: MEMORY_FACES,
    memoryNewState: memoryNewState,
    memoryFlip: memoryFlip,
    memoryTick: memoryTick,
    memoryResult: memoryResult,
    evaluateMemoryAchievements: evaluateMemoryAchievements,
    PORTABLE: PORTABLE,
    portableBuild: portableBuild,
    portableParse: portableParse,
    portableSummary: portableSummary,
    portableCore: portableCore,
    portableCode: portableCode,
    portableFromCode: portableFromCode,
    QUEST_POOL: QUEST_POOL,
    BOND: BOND,
    refreshQuests: refreshQuests,
    computeQuests: computeQuests,
    claimQuest: claimQuest,
    computeWeekSignin: computeWeekSignin,
    bondUnlocks: bondUnlocks,
    moodTier: moodTier,
    evaluateQuestAchievements: evaluateQuestAchievements
  });
});

;
/* dsh-whale-moe v3 — mascot-only presenter (no theme pack dependency).
   Rules: own nodes only, no business-DOM mutation, no text reading,
   one MutationObserver (120ms debounce), no ambient rAF.
   Activation: always on; toggled off via its own gear menu
   (localStorage "whale-moe:pet" = "0"). */
(function (root) {
  "use strict";
  if (!root || !root.document) return;

  var core = root.DshWhaleMoeCore;
  var doc = root.document;
  var VIEW_ATTR = "data-dsh-whale-view";
  var ASSET_ROOT = "https://suyihang15.com/assets/whale/generated/";
  var POSE_VERSION = "?v=5";
  var DEBOUNCE_MS = 120;
  var PARTICLE_MAX = 30;
  var HEART_CHARS = ["♥", "✿", "☆", "♪"];

  var PREFS = [
    { key: "pet", label: "看板娘" },
    { key: "chat", label: "台词气泡" },
    { key: "particles", label: "粒子效果" }
  ];

  /* 0.2.1-rc.2 静态复核（tag dsh-v0.2.1-rc.2，未跑真实 Electron）：下面这些
     0.2.0-rc.2 标记仍在源码里，本文件选择器无增删。新增的
     conversation.input.model.label 本插件不注册。
     0.2.0-rc.2 实测（CDP + 客户端 bundle 双向核对）：
     · 刷新后常驻一个 role="dialog" 的「预览版说明」引导弹窗（OnboardingModal），
       用 [role="dialog"] 判「设置页」会把首页判成设置页。上游 v2.1.0 已把该场景
       从「整体隐藏」改成「右下 mini」，但判据仍会在桌面端把首页误认成设置页；
       这里补上真正的设置面板根 [data-shortcut-modal="settings"]（portal 到 body），
       旧版 [data-slot="settings.header"] 保留兼容。
     · workbench 在 0.2.0-rc.2 没有 data-phase="session"（取值是 settling|hero|active），
       改用会话节点与运行标记 [data-chat-running] / [data-terminal]。 */
  var VIEW_SELECTORS = Object.freeze({
    settings: '[data-shortcut-modal="settings"], [data-slot="settings.header"]',
    workbench: '[data-slot="conversation.chat.node"], [data-chat-running], [data-terminal]'
  });

  /* Structural signal banks: presence-only detection, never reads text.
     0.2.0-rc.2 的真实标记（全部来自 dsh-client-ui-tool / -chat 的 bundle）：
     · 工具卡 = [data-tool]（值就是工具名），状态在同一元素上；**完成后卡片仍留在
       DOM 里**（state 变成 ok/error/stopped，见 dsh-client-ui-tool:278），所以只能按
       状态取值匹配，不能用「存在 [data-tool]」当忙信号，否则历史卡片会把桌宠
       永久钉在工作态。活跃取值：running / preparing。
     · 会话正在运行 = [data-chat-running]（仅运行时挂载），是最干净的活信号。
     · 思考中的推理块 = [data-state="running"]（收尾会翻成 "ok"）。
     · 终端 = [data-terminal]（配 [data-running]），没有 data-slot="terminal"。
     · 出错 = [data-tool][data-state="error"] 或带 [data-error] 的输出块。
     旧选择器保留在同一 bank 里，只增不减，旧宿主（0.1.x）行为不受影响。 */
  var SIGNAL_BANKS = Object.freeze({
    thinking: ['[data-state="running"]', '[data-streaming]', '[aria-busy="true"]', '[data-status="pending"]', '[data-state="loading"]', '[data-slot="conversation.chat.node"] [class*="stream" i]'],
    tool: ['[data-tool][data-state="running"]', '[data-tool][data-state="preparing"]', '[data-chat-running]', '[data-tool][data-state="ongoing"]', '[data-running]', '[data-state="ongoing"]', '[data-role="tool"]', '[data-tool="true"]', '[data-tool-card="true"]', '[data-status="running"]'],
    error: ['[data-tool][data-state="error"]', '[data-error]', '[data-state="error"]:not([class*="turnErrorDot"])', '[data-status="error"]', '[aria-invalid="true"]'],
    success: ['[data-state="success"]', '[data-status="success"]'],
    code: ['pre', '[data-terminal]', '[data-slot="terminal"]', '[data-role="log"]'],
    chat: ['[data-slot="conversation.chat.node"]']
  });

  function readPref(key) {
    try { return root.localStorage.getItem("whale-moe:" + key) !== "0"; } catch (e) { return true; }
  }
  function writePref(key, value) {
    try { root.localStorage.setItem("whale-moe:" + key, value ? "1" : "0"); } catch (e) { /* storage unavailable */ }
  }
  /* 字符串型偏好（例如「工作中台词」的 chatty / quiet 两档）：缺省或读取失败时回落到 fallback。 */
  function readPrefText(key, fallback) {
    try {
      var value = root.localStorage.getItem("whale-moe:" + key);
      return value === null || value === "" ? fallback : String(value);
    } catch (e) { return fallback; }
  }

  var MODES = Object.freeze({ auto: 1, bar: 1, side: 1, float: 1, mini: 1 });
  function readMode() {
    try {
      var value = root.localStorage.getItem("whale-moe:mode");
      if (value === null) return "float";
      return MODES[value] ? value : "float";
    } catch (e) { return "float"; }
  }
  function readFloatPos() {
    try {
      var rawX = root.localStorage.getItem("whale-moe:floatX");
      var rawY = root.localStorage.getItem("whale-moe:floatY");
      if (rawX === null || rawY === null) return null;
      var x = Number(rawX);
      var y = Number(rawY);
      if (Number.isFinite(x) && Number.isFinite(y)) return { x: x, y: y };
    } catch (e) { /* ignore */ }
    return null;
  }
  function writeFloatPos(x, y) {
    try {
      root.localStorage.setItem("whale-moe:floatX", String(Math.round(x)));
      root.localStorage.setItem("whale-moe:floatY", String(Math.round(y)));
    } catch (e) { /* storage unavailable */ }
  }

  function isVisible(node) {
    if (!node) return false;
    if (typeof node.getBoundingClientRect !== "function") return true;
    var rect = node.getBoundingClientRect();
    if (rect.width <= 1 && rect.height <= 1) return false;
    /* Closed drawers often remain mounted outside the viewport with a
       non-zero rectangle. They must not make detectView() report settings. */
    var iw = root.innerWidth || 0;
    var ih = root.innerHeight || 0;
    if (iw > 0 && ih > 0 && (rect.left >= iw || rect.top >= ih || rect.right <= 0 || rect.bottom <= 0)) return false;
    if (node.ownerDocument && node.ownerDocument.defaultView && typeof node.ownerDocument.defaultView.getComputedStyle === "function") {
      var style = node.ownerDocument.defaultView.getComputedStyle(node);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
    }
    return true;
  }

  function firstVisible(selector) {
    var nodes = doc.querySelectorAll(selector);
    for (var i = 0; i < nodes.length; i += 1) if (isVisible(nodes[i])) return nodes[i];
    return null;
  }
  function anyVisible(selectors) {
    for (var i = 0; i < selectors.length; i += 1) if (firstVisible(selectors[i])) return true;
    return false;
  }
  function countVisible(selectors) {
    var seen = new Set();
    for (var i = 0; i < selectors.length; i += 1) {
      var nodes = doc.querySelectorAll(selectors[i]);
      for (var j = 0; j < nodes.length; j += 1) if (isVisible(nodes[j])) seen.add(nodes[j]);
    }
    return seen.size;
  }

  function detectView() {
    if (firstVisible(VIEW_SELECTORS.settings)) return "settings";
    if (firstVisible(VIEW_SELECTORS.workbench)) return "workbench";
    return "home";
  }

  function findComposerSurface() {
    var card = firstVisible('[data-composer-card="true"]');
    if (card) return card;
    /* 0.2.0-rc.2 的输入框是 contenteditable（[data-composer-input][role=textbox]），
       不再是 textarea；两种都试。 */
    var input = firstVisible('[data-composer-input]') || firstVisible('[data-slot="conversation.composer.bar"] [role="textbox"]') || firstVisible('[data-slot="conversation.composer.bar"] textarea');
    return input && input.closest ? input.closest("form, [class]") : null;
  }

  /* ---------- own layers ---------- */

  function removeRoot() {
    var nodes = doc.querySelectorAll("[data-dsh-whale-root]");
    for (var i = 0; i < nodes.length; i += 1) nodes[i].remove();
    var particles = doc.querySelectorAll("[data-dsh-whale-particle]");
    for (var p = 0; p < particles.length; p += 1) particles[p].remove();
    var games = doc.querySelectorAll("[data-dsh-whale-game], [data-dsh-whale-catch]");
    for (var g = 0; g < games.length; g += 1) games[g].remove();
    gameOpen = false;
    catchOpen = false;
    if (gameTimer) { root.clearInterval(gameTimer); gameTimer = null; }
    if (catchTimer) { root.clearInterval(catchTimer); catchTimer = null; }
    clearLongPress();
    weatherFxStop();
    /* 根节点被摘掉后，下一次 ensureRoot() 会生成全新的 <img>；但 layerState 是
       模块级缓存，会继续记着「这个姿势已经加载过」。不复位的话，重新打开看板娘
       时 setPose() 会命中「loaded === src」早退，新 <img> 永远拿不到 src，表现为
       只剩透明线框（用户反馈：齿轮菜单关掉再打开角色隐身）。gen 自增同时作废
       旧的换图回调，避免它们在节点重建后改到新状态。 */
    layerState.active = "a";
    layerState.loaded = { a: "", b: "" };
    layerState.pendingSwap = "";
    layerState.pendingSince = 0;
    layerState.gen += 1;
  }

  function createToggleButton(label, key) {
    var btn = doc.createElement("button");
    btn.type = "button";
    btn.setAttribute("data-dsh-whale-toggle", key);
    btn.setAttribute("aria-pressed", String(readPref(key)));
    btn.textContent = label + (readPref(key) ? "：开" : "：关");
    btn.addEventListener("click", function (event) {
      event.stopPropagation();
      var next = !readPref(key);
      writePref(key, next);
      btn.setAttribute("aria-pressed", String(next));
      btn.textContent = label + (next ? "：开" : "：关");
      reconcile();
    });
    return btn;
  }

  var layerState = { active: "a", loaded: { a: "", b: "" }, gen: 0, pendingSwap: "", pendingSince: 0 };

  function setPose(src, animate, soft) {
    var rootNode = doc.querySelector("[data-dsh-whale-root]");
    if (!rootNode) return;
    if (src && src.indexOf("?") === -1) src += POSE_VERSION;
    var nextName = layerState.active === "a" ? "b" : "a";
    var current = rootNode.querySelector('[data-dsh-whale-layer="' + layerState.active + '"]');
    var next = rootNode.querySelector('[data-dsh-whale-layer="' + nextName + '"]');
    if (!current || !next) return;

    /* A previous blink/transition can leave an inline opacity that would pin
       an inactive layer visible under the new pose — always clear it. */
    current.style.opacity = "";
    next.style.opacity = "";

    /* Stuck-animation recovery: background/throttled tabs can pause WAAPI so
       neither onfinish nor oncancel fires. If a swap has been pending too long,
       land it immediately on the layer that was already loaded for the swap. */
    if (layerState.pendingSwap && Date.now() - layerState.pendingSince > 1600) {
      layerState.gen += 1;
      layerState.pendingSwap = "";
      layerState.pendingSince = 0;
      next.classList.add("dsh-whale-active");
      current.classList.remove("dsh-whale-active");
      layerState.active = nextName;
    }

    if (layerState.loaded[layerState.active] === src) {
      /* 缓存说「这个姿势已加载」，但 DOM 可能被重建过（removeRoot + ensureRoot，
         或宿主把我们挂的根节点摘掉后重挂）。以新节点为准：新节点上没有 src 或
         active 类名时必须重放一次，否则桌宠保持透明（issue #34）。 */
      var activeLayer = rootNode.querySelector('[data-dsh-whale-layer="' + layerState.active + '"]');
      var domReady = activeLayer !== null &&
        activeLayer.getAttribute("src") === src &&
        activeLayer.classList.contains("dsh-whale-active");
      if (domReady) return;
      layerState.loaded[layerState.active] = "";
      layerState.pendingSwap = "";
      layerState.pendingSince = 0;
    }

    /* Motion-hide swap (industry sprite/VTuber style): old pose squashes down
       quickly, the image is swapped at the heaviest motion point, then the new
       pose pops back with overshoot. No opacity crossfade, and the two layers
       are never active at the same time.
       soft=false → click/reaction poses switch instantly (no transition). */
    function swap() {
      var motionNode = rootNode.querySelector("[data-dsh-whale-motion]");
      function applyLayers() {
        next.classList.add("dsh-whale-active");
        current.classList.remove("dsh-whale-active");
        layerState.active = nextName;
        layerState.pendingSwap = "";
        layerState.pendingSince = 0;
      }
      if (!soft || motionReduced() || !motionNode || typeof motionNode.animate !== "function") {
        applyLayers();
        return;
      }
      /* 待机微动作和换图动画不能叠在同一节点上，先取消 */
      motionNode.classList.remove("dsh-whale-hop", "dsh-whale-squint");
      var swapGen = layerState.gen;
      layerState.pendingSwap = src;
      layerState.pendingSince = Date.now();
      var hide = motionNode.animate(
        [
          { transform: "translateY(0) scale(1)" },
          { transform: "translateY(12px) scale(0.86, 0.92)" }
        ],
        { duration: 140, easing: "cubic-bezier(0.55, 0, 1, 0.45)" }
      );
      hide.oncancel = function () {
        hide.onfinish = null;
        if (swapGen !== layerState.gen) {
          /* 本次换图已被更新的换图取代：只清理属于自己的标记，
             绝不能把新一代动画的 pendingSwap 一起抹掉，否则渲染循环
             会反复重启同一组动画，表现为“抽搐”。 */
          if (layerState.pendingSwap === src) {
            layerState.pendingSwap = "";
            layerState.pendingSince = 0;
          }
          return;
        }
        applyLayers();
      };
      hide.onfinish = function () {
        hide.onfinish = null;
        if (swapGen !== layerState.gen) {
          if (layerState.pendingSwap === src) {
            layerState.pendingSwap = "";
            layerState.pendingSince = 0;
          }
          return;
        }
        applyLayers();
        motionNode.animate(
          [
            { transform: "translateY(18px) scale(0.88, 0.94)" },
            { transform: "translateY(0) scale(1)" }
          ],
          { duration: 480, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
        );
      };
    }

    if (!animate || layerState.loaded[layerState.active] === "") {
      layerState.gen += 1;
      layerState.pendingSwap = "";
      layerState.pendingSince = 0;
      current.setAttribute("src", src);
      current.classList.add("dsh-whale-active");
      next.classList.remove("dsh-whale-active");
      layerState.loaded[layerState.active] = src;
      return;
    }
    if (layerState.loaded[nextName] === src) {
      if (layerState.pendingSwap === src) return; /* already animating this swap */
      layerState.gen += 1;
      swap();
      return;
    }
    next.setAttribute("src", src);
    layerState.loaded[nextName] = src;
    layerState.gen += 1;
    var gen = layerState.gen;
    next.addEventListener("load", function handler() {
      next.removeEventListener("load", handler);
      if (gen !== layerState.gen) return; /* superseded by a newer pose */
      if (layerState.pendingSwap === src) return;
      swap();
    }, { once: true });
  }

  function burst(symbol) {
    var rootNode = doc.querySelector("[data-dsh-whale-root]");
    if (!rootNode || motionReduced()) return;
    var node = doc.createElement("span");
    node.setAttribute("data-dsh-whale-burst", "true");
    node.textContent = symbol;
    rootNode.appendChild(node);
    node.addEventListener("animationend", function () { node.remove(); }, { once: true });
    root.setTimeout(function () { node.remove(); }, 1000);
  }

  function emojiBurst(symbols) {
    var rootNode = doc.querySelector("[data-dsh-whale-root]");
    if (!rootNode || motionReduced() || !symbols || !symbols.length) return;
    for (var i = 0; i < symbols.length; i += 1) {
      var node = doc.createElement("span");
      node.setAttribute("data-dsh-whale-burst", "true");
      node.className = "dsh-emoji-fly";
      node.textContent = symbols[i];
      var side = i % 2 === 0 ? -1 : 1;
      node.style.setProperty("--wm-dx", String(side * (14 + (i % 3) * 12)) + "px");
      node.style.setProperty("--wm-dy", String(-34 - (i % 3) * 16) + "px");
      node.style.setProperty("--wm-rot", String(side * (8 + i * 7)) + "deg");
      node.style.animationDelay = (i * 55) + "ms";
      rootNode.appendChild(node);
      node.addEventListener("animationend", function () { node.remove(); }, { once: true });
      root.setTimeout(function () { node.remove(); }, 1200 + i * 60);
    }
  }

  var typingTimer = null;
  var nextTimer = null;
  function typeBubble(textNode, line) {
    if (typingTimer) root.clearTimeout(typingTimer);
    memory.currentTypingLine = line;
    if (motionReduced()) {
      textNode.textContent = line;
      memory.currentTypingLine = "";
      typingTimer = null;
      return;
    }
    textNode.textContent = "";
    var caret = doc.createElement("span");
    caret.setAttribute("data-dsh-whale-caret", "true");
    caret.textContent = "▍";
    textNode.appendChild(caret);
    var index = 0;
    (function tick() {
      if (index >= line.length) {
        caret.remove();
        typingTimer = null;
        memory.currentTypingLine = "";
        return;
      }
      var ch = line.charAt(index);
      textNode.insertBefore(doc.createTextNode(ch), caret);
      index += 1;
      var delay = 64;
      if ("，。！？～…".indexOf(ch) !== -1) delay = 260;
      else if (ch === " ") delay = 90;
      else if (index % 5 === 0) delay = 130;
      typingTimer = root.setTimeout(tick, delay);
    })();
  }

  function ensureRoot() {
    var rootNode = doc.querySelector("[data-dsh-whale-root]");
    if (rootNode) return rootNode;
    rootNode = doc.createElement("div");
    rootNode.setAttribute("data-dsh-whale-root", "true");

    var frame = doc.createElement("div");
    frame.setAttribute("data-dsh-whale-frame", "true");
    frame.setAttribute("data-dsh-whale-mascot", "true");
    frame.setAttribute("aria-hidden", "true");

    var motion = doc.createElement("div");
    motion.setAttribute("data-dsh-whale-motion", "true");

    var layerA = doc.createElement("img");
    layerA.alt = "";
    layerA.draggable = false;
    layerA.setAttribute("data-dsh-whale-layer", "a");
    layerA.addEventListener("error", function () { layerA.style.display = "none"; });
    layerA.addEventListener("load", function () { layerA.style.display = ""; });
    var layerB = doc.createElement("img");
    layerB.alt = "";
    layerB.draggable = false;
    layerB.setAttribute("data-dsh-whale-layer", "b");
    layerB.addEventListener("error", function () { layerB.style.display = "none"; });
    layerB.addEventListener("load", function () { layerB.style.display = ""; });
    motion.appendChild(layerA);
    motion.appendChild(layerB);
    frame.appendChild(motion);

    var bubble = doc.createElement("div");
    bubble.setAttribute("data-dsh-whale-bubble", "true");
    bubble.hidden = true;
    var text = doc.createElement("span");
    text.setAttribute("data-dsh-whale-bubble-text", "true");
    var gear = doc.createElement("button");
    gear.type = "button";
    gear.setAttribute("data-dsh-whale-gear", "true");
    gear.setAttribute("aria-label", "鲸鱼娘偏好");
    gear.textContent = "⚙";
    gear.addEventListener("click", function (event) {
      event.stopPropagation();
      toggleMenu();
    });
    bubble.appendChild(text);
    bubble.appendChild(gear);

    var gearMini = doc.createElement("button");
    gearMini.type = "button";
    gearMini.setAttribute("data-dsh-whale-gear-mini", "true");
    gearMini.setAttribute("aria-label", "鲸鱼娘偏好");
    gearMini.textContent = "⚙";
    gearMini.addEventListener("click", function (event) {
      event.stopPropagation();
      toggleMenu();
    });

    var menu = doc.createElement("div");
    menu.setAttribute("data-dsh-whale-prefs", "true");
    menu.hidden = true;
    for (var i = 0; i < PREFS.length; i += 1) menu.appendChild(createToggleButton(PREFS[i].label, PREFS[i].key));

    rootNode.appendChild(frame);
    applyA11y(frame);
    frame.addEventListener("keydown", onFrameKey);
    ensureLiveRegion(rootNode);
    rootNode.appendChild(bubble);
    rootNode.appendChild(gearMini);
    rootNode.appendChild(menu);
    doc.body.appendChild(rootNode);

    rootNode.addEventListener("click", function (event) { event.stopPropagation(); });
    var suppressClick = false;
    frame.addEventListener("click", function (event) {
      event.stopPropagation();
      if (suppressClick) { suppressClick = false; return; }
      var m = rootNode.querySelector("[data-dsh-whale-motion]");
      if (m && !motionReduced()) {
        m.classList.remove("dsh-whale-react");
        void m.offsetWidth;
        m.classList.add("dsh-whale-react");
        root.setTimeout(function () { m.classList.remove("dsh-whale-react"); }, 650);
      }
      patMascot(resolveHitZone(event.clientX, event.clientY, rootNode));
    });
    frame.addEventListener("pointerdown", function (event) {
      pressStartedAt = Date.now();
      if (event.pointerType === "touch" && event.isPrimary !== false) {
        clearLongPress();
        longPressStart = { x: event.clientX, y: event.clientY };
        longPressTimer = root.setTimeout(function () {
          var start = longPressStart;
          longPressTimer = null;
          longPressStart = null;
          if (!start) return;
          if (dragState && dragState.moved) return; /* 拖了就不弹菜单 */
          if (dragState) endDrag();
          showContextMenu(start.x, start.y);
        }, 500);
      }
      if (readMode() === "float" && event.button === 0 && event.isPrimary !== false) startDrag(event, rootNode);
    });
    /* 非 float 模式没有 onDrag，长按取消要靠这里；float 下 onDrag 会在超过拖拽阈值时取消。
       注意：只有真的移动超过阈值才取消——轻微的抖动不能把长按吃掉。 */
    frame.addEventListener("pointermove", function (event) {
      if (!longPressStart || event.isPrimary === false) return;
      if (Math.abs(event.clientX - longPressStart.x) > 8 || Math.abs(event.clientY - longPressStart.y) > 8) clearLongPress();
    });
    frame.addEventListener("pointerup", function (event) { if (event.isPrimary !== false) clearLongPress(); });
    frame.addEventListener("pointercancel", clearLongPress);
    frame.addEventListener("contextmenu", function (event) {
      event.preventDefault();
      event.stopPropagation();
      showContextMenu(event.clientX, event.clientY);
    });
    rootNode.__dshWhaleMoeSuppressClick = function () { suppressClick = true; };
    return rootNode;
  }

  var dragState = null;
  var longPressTimer = null;
  var longPressStart = null;
  function clearLongPress() {
    if (longPressTimer) { root.clearTimeout(longPressTimer); longPressTimer = null; }
    longPressStart = null;
  }
  function startDrag(event, rootNode) {
    event.preventDefault();
    dragState = {
      node: rootNode,
      dx: event.clientX - rootNode.getBoundingClientRect().left,
      dy: event.clientY - rootNode.getBoundingClientRect().top,
      moved: false,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY
    };
    root.addEventListener("pointermove", onDrag, true);
    root.addEventListener("pointerup", endDrag, true);
    root.addEventListener("pointercancel", endDrag, true);
  }
  function onDrag(event) {
    if (!dragState || event.isPrimary === false) return;
    if (event.cancelable) event.preventDefault();
    var node = dragState.node;
    if (!dragState.rect) dragState.rect = node.getBoundingClientRect();
    var width = dragState.rect.width;
    var height = dragState.rect.height;
    var left = event.clientX - dragState.dx;
    var top = event.clientY - dragState.dy;
    if (!dragState.moved && (Math.abs(event.clientX - dragState.startX) > 4 || Math.abs(event.clientY - dragState.startY) > 4)) {
      clearLongPress();
      dragState.moved = true;
      node.classList.add("dsh-whale-dragging");
      schedule();
    }
    node.style.left = Math.round(clamp(left, 8, root.innerWidth - width - 8)) + "px";
    node.style.top = Math.round(clamp(top, 8, root.innerHeight - height - 8)) + "px";
    if (dragState.moved) {
      /* 摇摆跟随光标水平速度，而不是自动动画 */
      var motionNode = node.querySelector("[data-dsh-whale-motion]");
      if (motionNode) {
        var vx = event.clientX - dragState.lastX;
        var angle = clamp(vx * 1.1, -16, 16);
        motionNode.style.setProperty("--wm-drag-angle", angle.toFixed(1) + "deg");
      }
    }
    /* 记录瞬时速度，供松手时的惯性使用 */
    dragState.vx = event.clientX - dragState.lastX;
    dragState.vy = event.clientY - dragState.lastY;
    dragState.lastX = event.clientX;
    dragState.lastY = event.clientY;
  }
  /* ── 拖拽物理（v1.7.0）────────────────────────────────────────────────
     松手后按瞬时速度滑行一小段并回正；撞到屏幕边缘就停住（"抓住"边缘），
     不再继续转。速度太小时只做一次轻微回弹，避免抖一下。 */
  function dragPhysicsEnabled() {
    try { return root.localStorage.getItem("whale-moe:dragPhysics") !== "0"; } catch (e) { return true; }
  }

  function applyReleasePhysics(node, vx, vy) {
    var motionNode = node.querySelector("[data-dsh-whale-motion]");
    var speed = Math.sqrt(vx * vx + vy * vy);
    var width = node.getBoundingClientRect().width;
    var height = node.getBoundingClientRect().height;
    var maxLeft = Math.max(8, root.innerWidth - width - 8);
    var maxTop = Math.max(8, root.innerHeight - height - 8);

    if (speed < 6) {
      /* 轻放：小回弹即可 */
      if (motionNode) {
        motionNode.style.setProperty("--wm-drag-angle", "0deg");
        motionNode.style.transition = "transform 300ms cubic-bezier(.34,1.3,.64,1)";
        motionNode.style.transform = "scale(1.05, 0.96)";
        root.setTimeout(function () { motionNode.style.transform = "scale(1)"; }, 30);
        root.setTimeout(function () {
          motionNode.style.transition = "";
          motionNode.style.transform = "";
        }, 360);
      }
      return;
    }

    var left = parseFloat(node.style.left);
    var top = parseFloat(node.style.top);
    if (!isFinite(left)) left = 0;
    if (!isFinite(top)) top = 0;
    var stepX = clamp(vx * 2.4, -70, 70);
    var stepY = clamp(vy * 2.4, -70, 70);
    var nextLeft = clamp(left + stepX, 8, maxLeft);
    var nextTop = clamp(top + stepY, 8, maxTop);
    var hitEdge = (nextLeft <= 8 && stepX < 0) || (nextLeft >= maxLeft && stepX > 0) ||
                  (nextTop <= 8 && stepY < 0) || (nextTop >= maxTop && stepY > 0);
    node.style.left = Math.round(nextLeft) + "px";
    node.style.top = Math.round(nextTop) + "px";

    if (motionNode) {
      var angle = hitEdge ? 0 : clamp(vx * 1.25, -20, 20);
      motionNode.style.setProperty("--wm-drag-angle", angle.toFixed(1) + "deg");
      motionNode.style.transition = "transform 420ms cubic-bezier(.2,.9,.3,1)";
      motionNode.style.transform = "rotate(" + angle.toFixed(1) + "deg)";
      root.setTimeout(function () { motionNode.style.transform = "rotate(0deg)"; }, 30);
      root.setTimeout(function () {
        motionNode.style.transition = "";
        motionNode.style.transform = "";
        motionNode.style.setProperty("--wm-drag-angle", "0deg");
      }, 480);
    }
  }

  function endDrag(event) {
    if (event && event.isPrimary === false) return; /* 多指：别让第二根手指结束主拖拽 */
    clearLongPress();
    var state = dragState;
    root.removeEventListener("pointermove", onDrag, true);
    root.removeEventListener("pointerup", endDrag, true);
    root.removeEventListener("pointercancel", endDrag, true);
    if (state && state.node) {
      state.node.classList.remove("dsh-whale-dragging");
    }
    if (state && state.moved && state.node) {
      var node = state.node;
      if (dragPhysicsEnabled()) applyReleasePhysics(node, state.vx || 0, state.vy || 0);
      /* 物理滑行之后再落盘，保存的是最终位置 */
      writeFloatPos(parseFloat(node.style.left), parseFloat(node.style.top));
      if (node.__dshWhaleMoeSuppressClick) node.__dshWhaleMoeSuppressClick();
    }
    dragState = null;
    schedule();
  }

  function toggleMenu() {
    var menu = doc.querySelector("[data-dsh-whale-prefs]");
    if (menu) menu.hidden = !menu.hidden;
  }

  /* 右键菜单定位（issue #23）：菜单项数量随开关变化（关小游戏 6 项 / 开小游戏 8 项），
     高度不能再写死常量——原来的 `innerHeight - 160` 比真实高度小 108px，贴底右键必被裁。
     做法：挂载后量真实尺寸，先按光标摆放；下方放不下就翻到光标上方；最后统一钳进视口。
     只要桌宠本身在视口内，菜单就完整可见。 */
  var MENU_MARGIN = 8;
  var MENU_FALLBACK_W = 180;
  var MENU_FALLBACK_H = 340; /* 10 项（开小游戏 + 尺寸项）：投喂/戳/夸夸 + 3 个游戏 + 尺寸 + 回到原位/设置/关闭 */
  function placeMenu(anchorX, anchorY, menuW, menuH, viewW, viewH, margin) {
    var gap = margin === undefined ? MENU_MARGIN : margin;
    var width = menuW > 1 ? menuW : MENU_FALLBACK_W;
    var height = menuH > 1 ? menuH : MENU_FALLBACK_H;
    var left = anchorX;
    var top = anchorY;
    if (top + height + gap > viewH) {
      var above = anchorY - height - gap;
      top = above >= gap ? above : viewH - height - gap;
    }
    if (left + width + gap > viewW) left = viewW - width - gap;
    if (left < gap) left = gap;
    if (top < gap) top = gap;
    return { left: Math.round(left), top: Math.round(top) };
  }

  function showContextMenu(x, y) {
    var old = doc.querySelector("[data-dsh-whale-context]");
    if (old) old.remove();
    var menu = doc.createElement("div");
    menu.setAttribute("data-dsh-whale-context", "true");
    var items = [
      { label: "投喂小点心", action: function () { var out = applyGrowth({ type: "feed" }, Date.now(), 0); applyQuestSignal("feed", 1); burst("🍰"); showMood("eat", 3000); var line = say("interact", "feed"); if (line) showLine(line); if (out.unlocks.length) announceUnlocks(out.unlocks); } },
      { label: "戳一下", action: function () { applyGrowth({ type: "poke" }, Date.now(), 0); burst("💢"); showMood("angry", 3000); var line = say("interact", "poke"); if (line) showLine(line); } },
      { label: "夸夸 鲸鱼娘", action: function () { applyGrowth({ type: "praise" }, Date.now(), 0); burst("✨"); showMood("tail-swing", 3000, true); var line = say("interact", "praise"); if (line) showLine(line); } }
    ];
    if (readPref("game")) {
      items.push({ label: "小游戏：戳泡泡", action: function () { openGame(); } });
      items.push({ label: "小游戏：接点心", action: function () { openCatchGame(); } });
      items.push({ label: "小游戏：鲸鱼翻翻乐", action: function () { openMemoryGame(); } });
    }
    items.push(
      { label: "桌宠尺寸 ⇄ 切换 (小/中/大/自适应)", action: function () {
        var cur = 0;
        try { cur = Number(root.localStorage.getItem("whale-moe:customSize")) || 0; } catch (e) { /* storage blocked */ }
        var next = 120;
        if (cur === 120) next = 150;
        else if (cur === 150) next = 200;
        else if (cur === 200) next = 0;
        else next = 120;
        try {
          if (next > 0) root.localStorage.setItem("whale-moe:customSize", String(next));
          else root.localStorage.removeItem("whale-moe:customSize");
        } catch (e) {}
        reconcile();
      } },
      { label: "回到原位", action: function () { try { root.localStorage.removeItem("whale-moe:floatX"); root.localStorage.removeItem("whale-moe:floatY"); } catch (e) { /* ignore */ } reconcile(); } },
      { label: "打开看板娘设置", action: function () {
        /* DSH 新版设置入口是纯图标按钮(无文本),旧版是文本“设置”按钮:
           按 结构 slot → settings.trigger 宿主按钮 → 文本兜底 的顺序查找。 */
        var btn = doc.querySelector('[data-slot="sidebar.settings"] button');
        if (!btn) {
          var trigger = doc.querySelector('[data-slot="settings.trigger"]');
          btn = trigger && trigger.closest ? trigger.closest("button") : null;
        }
        if (!btn) btn = [...doc.querySelectorAll("button")].find(function (n) { return (n.textContent || "").trim() === "设置"; });
        if (btn) btn.click();
      } },
      { label: "关闭菜单", action: function () { menu.remove(); } }
    );
    for (var i = 0; i < items.length; i += 1) {
      (function (item) {
        var btn = doc.createElement("button");
        btn.type = "button";
        btn.textContent = item.label;
        btn.addEventListener("click", function (event) { event.stopPropagation(); item.action(); menu.remove(); });
        menu.appendChild(btn);
      })(items[i]);
    }
    doc.body.appendChild(menu);
    /* 先挂载量尺寸再定位：CSS 里宽度固定、高度由菜单项决定，量一次即可（同步 reflow）。 */
    var menuRect = typeof menu.getBoundingClientRect === "function" ? menu.getBoundingClientRect() : null;
    var place = placeMenu(x, y, menuRect ? menuRect.width : 0, menuRect ? menuRect.height : 0, root.innerWidth, root.innerHeight, MENU_MARGIN);
    menu.style.left = place.left + "px";
    menu.style.top = place.top + "px";
    doc.addEventListener("pointerdown", function closer(event) {
      if (!menu.contains(event.target)) { menu.remove(); doc.removeEventListener("pointerdown", closer, true); }
    }, true);
  }

  /* ---------- interactions ---------- */

  var patHistory = [];
  var celebrateUntil = 0;
  var pressStartedAt = 0;
  var moodTimer = null;
  var lastTripleAt = 0;
  var lastPatProcessedAt = 0;
  var lastPatSpeechAt = 0;
  var lastBalanceLowAt = 0;
  var MIMO_TTS_EVENT = "dsh-whale-musume:interaction-line";
  var IDLE_ACTION_POOL = ["daily-eat", "daily-coffee", "daily-stretch", "daily-pajama", "daily-shower", "cool-shades", "meme-smug", "daily-picnic", "daily-cooking", "daily-fishing", "daily-painting", "daily-gaming", "tail-swing", "meme-music"];
  function showMood(kind, duration, animate) {
    var rootNode = doc.querySelector("[data-dsh-whale-root]");
    if (!rootNode) return;
    memory.moodPose = kind;
    memory.moodUntil = Date.now() + (duration || 3000);
    memory.moodAnimate = animate === true;
    schedule();
    if (moodTimer) { root.clearTimeout(moodTimer); moodTimer = null; }
    moodTimer = root.setTimeout(function () {
      moodTimer = null;
      memory.moodPose = "";
      memory.moodUntil = 0;
      memory.moodAnimate = false;
      schedule();
    }, duration || 3000);
  }

  function fxAt(x, y, kind) {
    if (motionReduced() || !readPref("particles")) return;
    var span = doc.createElement("span");
    span.setAttribute("data-dsh-whale-fx", "true");
    span.className = kind;
    span.style.left = Math.round(x) + "px";
    span.style.top = Math.round(y) + "px";
    doc.body.appendChild(span);
    span.addEventListener("animationend", function () { span.remove(); }, { once: true });
    root.setTimeout(function () { span.remove(); }, 1300);
  }

  function resolveHitZone(clientX, clientY, rootNode) {
    var rect = rootNode.getBoundingClientRect();
    if (rect.width <= 1) return "head";
    var activeSrc = layerState.loaded[layerState.active] || "";
    var poseSet = /-peek\.webp/.test(activeSrc) ? "peek" : "full";
    var nx = (clientX - rect.left) / rect.width;
    var ny = (clientY - rect.top) / rect.height;
    var zone = core.hitZone(nx, ny, poseSet);
    rootNode.setAttribute("data-dsh-whale-zone", zone);
    return zone;
  }

  function emitInteractionLine(text) {
    if (!text) return;
    try {
      root.dispatchEvent(new root.CustomEvent(MIMO_TTS_EVENT, { detail: { text: text } }));
    } catch (e) {
      /* 可选 bundle 桥接不可用时静默跳过。 */
    }
  }

  function showInteractionLine(line) {
    if (!line) return;
    showLine(line);
    emitInteractionLine(localizeLine(line));
  }

  function bellyReact(now) {
    applyGrowth({ type: "belly" }, now, 0);
    showMood("react-belly", 2600, true);
    emojiBurst(["💫", "✨"]);
    var line = say("interact", "belly");
    if (line) showInteractionLine(line);
    reconcile();
  }

  function tailReact(now) {
    applyGrowth({ type: "tail" }, now, 0);
    showMood("react-tail", 2600, true);
    emojiBurst(["🌀", "💨"]);
    var line = say("interact", "tail");
    if (line) showInteractionLine(line);
    reconcile();
  }

  function patMascot(zone) {
    var now = Date.now();
    if (now < celebrateUntil) return;
    var busyNow = BUSY_STATES[memory.state.state] === 1;
    /* 分区反应:非忙态下肚皮/尾巴/头各有专属反应;忙态一律 work-pat/work-ram */
    if (!busyNow && readPref("zones") && zone === "tail") { tailReact(now); return; }
    if (!busyNow && readPref("zones") && zone === "belly") { bellyReact(now); return; }
    patHistory = patHistory.filter(function (t) { return now - t < 2000; });
    patHistory.push(now);
    if (patHistory.length >= 3 && now - lastTripleAt >= 2600) {
      patHistory = [];
      lastTripleAt = now;
      lastPatProcessedAt = now;
      celebrateUntil = now + 2200;
      memory.celebrationVisible = false;
      spawnParticles(12, now);
      showMood("star", 2200);
      var trip = applyGrowth({ type: "triple" }, now, 0);
      if (readPref("chat")) emitInteractionLine(localizeLine("诶嘿～最喜欢主人啦！"));
      if (trip.unlocks.length) announceUnlocks(trip.unlocks);
      var node = doc.querySelector("[data-dsh-whale-root]");
      if (node && !motionReduced()) {
        var motionNode = node.querySelector("[data-dsh-whale-motion]");
        if (motionNode) {
          motionNode.classList.add("dsh-whale-spin");
          root.setTimeout(function () { motionNode.classList.remove("dsh-whale-spin"); }, 850);
        }
      }
    } else {
      /* rapid-fire clicks: keep pose/particle feedback but skip growth and
         speech churn so the bubble never stutters 诶嘿诶嘿 repeatedly */
      var rapid = now - lastPatProcessedAt < 450;
      lastPatProcessedAt = now;
      showMood(busyNow ? (Math.random() < 0.5 ? "work-pat" : "work-ram") : (zone === "head" ? "react-head" : "blush"), busyNow ? 2400 : 2600, true);
      emojiBurst(busyNow ? ["💻", "💦", "✨"] : ["💖", "✨", "⭐"]);
      if (rapid) { reconcile(); return; }
      addUsageStat("pat", 1);
      var pat = applyGrowth({ type: "pat" }, now, usageStats.pat);
      applyQuestSignal("pat", 1);
      if (now - lastPatSpeechAt >= 2500) {
        lastPatSpeechAt = now;
        var patLine = say("interact", "pat");
        if (patLine) showInteractionLine(patLine);
      }
      if (pat.unlocks.length) announceUnlocks(pat.unlocks);
    }
    reconcile();
  }

  function showLineNow(line) {
    var rootNode = ensureRoot();
    var bubble = rootNode.querySelector("[data-dsh-whale-bubble]");
    var text = rootNode.querySelector("[data-dsh-whale-bubble-text]");
    if (!bubble || !text) return;
    var wasHidden = bubble.hidden;
    bubble.classList.remove("dsh-whale-out");
    if (memory.bubbleOutTimer) { root.clearTimeout(memory.bubbleOutTimer); memory.bubbleOutTimer = null; }
    typeBubble(text, localizeLine(line));
    bubble.hidden = false;
    memory.bubbleHideAt = Date.now() + 4500;
    if (wasHidden) bubble.classList.add("dsh-whale-pop");
  }

  function scheduleNext() {
    if (nextTimer) root.clearTimeout(nextTimer);
    nextTimer = root.setTimeout(function () {
      nextTimer = null;
      var next = memory.pendingLine;
      memory.pendingLine = "";
      if (next) showLineNow(next);
    }, 160);
  }

  function showLine(line) {
    var rootNode = ensureRoot();
    var bubble = rootNode.querySelector("[data-dsh-whale-bubble]");
    var text = rootNode.querySelector("[data-dsh-whale-bubble-text]");
    if (!bubble || !text) return;
    /* single-slot queue: never restart the typewriter or stack timers */
    if (!bubble.hidden && (typingTimer || nextTimer)) {
      if (typingTimer) {
        root.clearTimeout(typingTimer);
        typingTimer = null;
        text.textContent = memory.currentTypingLine;
        memory.currentTypingLine = "";
      }
      memory.pendingLine = line;
      scheduleNext();
      return;
    }
    memory.pendingLine = "";
    showLineNow(line);
  }

  function announceUnlocks(ids) {
    var label = core.ACHIEVEMENTS.filter(function (a) { return ids.indexOf(a.id) !== -1; }).map(function (a) { return a.name; }).join("、");
    if (!label) return;
    if (!BUSY_STATES[memory.state.state]) showMood("achievement", 3500, true);
    burst("🏅");
    showLine("成就达成：" + label + "！");
    journalAdd("achievement", "解锁成就：" + label);
    announceLive("解锁成就：" + label);
  }

  function spawnParticles(count, now) {
    if (!readPref("particles") || motionReduced()) return;
    var current = doc.querySelectorAll("[data-dsh-whale-particle]").length;
    count = Math.max(0, Math.min(count, PARTICLE_MAX - current));
    var kinds = ["dot", "spark", "heart"];
    for (var i = 0; i < count; i += 1) {
      var span = doc.createElement("span");
      span.setAttribute("data-dsh-whale-particle", "true");
      span.className = "dsh-particle-" + kinds[(now + i) % kinds.length];
      var rootNode = ensureRoot();
      var rect = rootNode.getBoundingClientRect();
      var drift = Math.round((Math.random() - 0.5) * 30);
      span.style.left = Math.round(rect.left + rect.width / 2 + drift) + "px";
      span.style.top = Math.round(rect.top + rect.height * 0.35) + "px";
      span.style.setProperty("--wm-drift", drift + "px");
      doc.body.appendChild(span);
      span.addEventListener("animationend", function () { span.remove(); }, { once: true });
      root.setTimeout(function () { span.remove(); }, 1100);
    }
  }

  function motionReduced() {
    try { return root.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
  }

  /* ---------- mini game: bubble pop ---------- */

  var gameStats = null;
  var gameState = null;
  var gameOpen = false;
  var gamePausedFlag = false;
  var gameTimer = null;
  var gameCursor = 0;

  function loadGameStats() {
    try {
      var raw = root.localStorage.getItem("whale-moe:gameStats");
      gameStats = raw ? JSON.parse(raw) : { plays: 0, wins: 0, best: 0, comboMax: 0, today: "", playsToday: 0, highscore: false };
    } catch (e) {
      gameStats = { plays: 0, wins: 0, best: 0, comboMax: 0, today: "", playsToday: 0, highscore: false };
    }
    return gameStats;
  }
  function saveGameStats() {
    try { root.localStorage.setItem("whale-moe:gameStats", JSON.stringify(gameStats)); } catch (e) { /* ignore */ }
  }
  function dayKeyOf(now) {
    var d = new Date(typeof now === "number" ? now : Date.now());
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }

  function gamePaused() {
    if (!gameOpen) return true;
    if (doc.hidden) return true;
    return false;
  }

  function gamePanel() {
    return doc.querySelector("[data-dsh-whale-game]");
  }

  function closeGame() {
    gameOpen = false;
    if (gameTimer) { root.clearInterval(gameTimer); gameTimer = null; }
    var panel = gamePanel();
    if (panel) panel.remove();
    schedule();
  }

  function ensureGamePanel() {
    var existing = gamePanel();
    if (existing) {
      existing.focus();
      return existing;
    }
    var panel = doc.createElement("div");
    panel.setAttribute("data-dsh-whale-game", "true");
    panel.setAttribute("role", "region");
    panel.setAttribute("aria-label", "小游戏：戳泡泡");
    panel.setAttribute("tabindex", "-1");
    panel.innerHTML = "";
    var head = doc.createElement("div");
    head.setAttribute("data-dsh-whale-game-head", "true");
    var score = doc.createElement("span");
    score.setAttribute("data-dsh-whale-game-score", "true");
    score.textContent = "得分 0";
    var time = doc.createElement("span");
    time.setAttribute("data-dsh-whale-game-time", "true");
    time.textContent = "30s";
    var combo = doc.createElement("span");
    combo.setAttribute("data-dsh-whale-game-combo", "true");
    combo.textContent = "";
    var best = doc.createElement("span");
    best.setAttribute("data-dsh-whale-game-best", "true");
    best.textContent = "最佳 " + (gameStats ? gameStats.best : 0);
    head.appendChild(score);
    head.appendChild(time);
    head.appendChild(combo);
    head.appendChild(best);
    panel.appendChild(head);
    var grid = doc.createElement("div");
    grid.setAttribute("data-dsh-whale-game-grid", "true");
    for (var i = 0; i < core.GAME.GRID * core.GAME.GRID; i += 1) {
      (function (cell) {
        var btn = doc.createElement("button");
        btn.type = "button";
        btn.setAttribute("data-dsh-whale-cell", String(cell));
        btn.setAttribute("aria-label", "第 " + (cell + 1) + " 格");
        btn.addEventListener("pointerdown", function (event) {
          event.preventDefault();
          event.stopPropagation();
          onGamePop(cell);
        });
        grid.appendChild(btn);
      })(i);
    }
    panel.appendChild(grid);
    var paused = doc.createElement("div");
    paused.setAttribute("data-dsh-whale-game-paused", "true");
    paused.textContent = "⏸ 已暂停";
    paused.hidden = true;
    panel.appendChild(paused);
    doc.body.appendChild(panel);
    panel.addEventListener("keydown", onGameKeydown);
    panel.focus();
    return panel;
  }

  function gamePauseBadge(on, reason) {
    var badge = doc.querySelector("[data-dsh-whale-game-paused]");
    if (!badge) return;
    badge.hidden = !on;
    if (on) badge.textContent = reason === "hidden" ? "⏸ 页面已隐藏，回来继续" : "⏸ 已暂停";
  }

  function openGame() {
    if (!readPref("game")) return;
    if (gameOpen) return;
    if (detectView() === "settings") return; /* 看板娘在设置页隐藏，无入口;此处防御 */
    if (catchOpen) closeCatchGame();
    if (memoryOpen) closeMemoryGame();
    loadGameStats();
    gameState = core.gameNewState(Date.now(), Math.random);
    gameOpen = true;
    gamePausedFlag = false;
    gameCursor = 0;
    var panel = ensureGamePanel();
    var oldOverlay = panel.querySelector("[data-dsh-whale-game-overlay]");
    if (oldOverlay) oldOverlay.remove();
    gamePauseBadge(false);
    showMood("game-think", 5000, true);
    gameTimer = root.setInterval(gameTickLoop, 250);
    schedule();
  }

  function renderGamePanel() {
    var panel = gamePanel();
    if (!panel || !gameState) return;
    var score = panel.querySelector("[data-dsh-whale-game-score]");
    var time = panel.querySelector("[data-dsh-whale-game-time]");
    var combo = panel.querySelector("[data-dsh-whale-game-combo]");
    var best = panel.querySelector("[data-dsh-whale-game-best]");
    if (score) score.textContent = "得分 " + gameState.score;
    if (time) time.textContent = Math.ceil(gameState.remainingMs / 1000) + "s";
    if (combo) combo.textContent = gameState.combo > 1 ? "连击 x" + gameState.combo : "";
    if (best) best.textContent = "最佳 " + (gameStats ? gameStats.best : 0);
    var cells = panel.querySelectorAll("[data-dsh-whale-cell]");
    for (var i = 0; i < cells.length; i += 1) {
      var bubble = gameState.board[i];
      cells[i].textContent = "";
      cells[i].removeAttribute("data-dsh-whale-bubble-kind");
      cells[i].classList.remove("dsh-whale-cursor");
      if (bubble) {
        cells[i].setAttribute("data-dsh-whale-bubble-kind", bubble.kind);
        cells[i].textContent = bubble.kind === "star" ? "⭐" : (bubble.kind === "bomb" ? "💣" : "");
        cells[i].setAttribute("aria-label", "第 " + (i + 1) + " 格，" + (bubble.kind === "bomb" ? "炸弹" : "泡泡"));
      } else {
        cells[i].setAttribute("aria-label", "第 " + (i + 1) + " 格");
      }
      if (i === gameCursor) cells[i].classList.add("dsh-whale-cursor");
    }
  }

  function gameTickLoop() {
    if (!gameOpen || !gameState) return;
    var now = Date.now();
    if (gamePaused()) {
      if (!gamePausedFlag) { gamePausedFlag = true; gamePauseBadge(true, "hidden"); }
      return;
    }
    if (gamePausedFlag) { gamePausedFlag = false; gamePauseBadge(false); }
    var out = core.gameTick(gameState, now, Math.random);
    gameState = out.state;
    renderGamePanel();
    if (gameState.status === "ended") endGame(core.gameResult(gameState));
  }

  function onGamePop(cell) {
    if (!gameOpen || !gameState || gameState.status !== "playing") return;
    if (gamePaused()) return;
    var now = Date.now();
    var out = core.gamePop(gameState, cell, now, Math.random);
    gameState = out.state;
    if (out.hit) {
      var btn = doc.querySelector('[data-dsh-whale-cell="' + cell + '"]');
      if (btn) {
        var rect = btn.getBoundingClientRect();
        fxAt(rect.left + rect.width / 2, rect.top + rect.height / 2, "fx-ripple");
      }
      if (out.kind === "star") spawnParticles(6, now);
      if (out.kind === "bomb") showMood("game-cheat", 2200, true);
      if (out.combo >= 5) showMood("game-happy", 2000, true);
    }
    renderGamePanel();
  }

  function onGameKeydown(event) {
    if (!gameOpen) return;
    var key = event.key;
    if (key === "Escape") { event.preventDefault(); closeGame(); return; }
    if (key === "ArrowUp" || key === "ArrowDown" || key === "ArrowLeft" || key === "ArrowRight") {
      event.preventDefault();
      var g = core.GAME.GRID;
      var row = Math.floor(gameCursor / g);
      var col = gameCursor % g;
      if (key === "ArrowUp") row = (row + g - 1) % g;
      if (key === "ArrowDown") row = (row + 1) % g;
      if (key === "ArrowLeft") col = (col + g - 1) % g;
      if (key === "ArrowRight") col = (col + 1) % g;
      gameCursor = row * g + col;
      renderGamePanel();
      return;
    }
    if (key === "Enter" || key === " ") { event.preventDefault(); onGamePop(gameCursor); }
  }

  function settleGame(panel, result, againFn, closeFn, extraText) {
    loadGameStats();
    gameStats.plays = (gameStats.plays || 0) + 1;
    var today = dayKeyOf(Date.now());
    if (gameStats.today !== today) { gameStats.today = today; gameStats.playsToday = 0; }
    gameStats.playsToday = (gameStats.playsToday || 0) + 1;
    if (result.grade === "win") gameStats.wins = (gameStats.wins || 0) + 1;
    if (result.comboMax > (gameStats.comboMax || 0)) gameStats.comboMax = result.comboMax;
    var rewardAllowed = core.gameRewardAllowed(gameStats, Date.now());
    if (result.score > (gameStats.best || 0)) {
      gameStats.best = result.score;
      gameStats.highscore = true;
      if (rewardAllowed) applyGrowth({ type: "high-score" }, Date.now(), 0);
    }
    saveGameStats();
    var unlocks = core.evaluateGameAchievements(growth ? growth.achievements : [], gameStats);
    if (unlocks.length) {
      growth.achievements = growth.achievements.concat(unlocks);
      saveGrowth();
      announceUnlocks(unlocks);
    }
    if (rewardAllowed) {
      var out = applyGrowth({ type: core.gameReward(result.grade) }, Date.now(), 0);
      if (out.leveledUp) onBondLevelUp();
    }
    showMood(result.grade === "win" ? "game-win" : (result.grade === "draw" ? "game-happy" : "game-lose"), 3400, true);
    if (panel) {
      var overlay = doc.createElement("div");
      overlay.setAttribute("data-dsh-whale-game-overlay", "true");
      var titleText = result.grade === "win" ? "🎉 大胜利！" : (result.grade === "draw" ? "及格！" : "再接再厉～");
      var line = doc.createElement("div");
      line.textContent = titleText + " 得分 " + result.score + " · 最佳 " + gameStats.best + " · 最高连击 " + result.comboMax + (extraText ? " · " + extraText : "") + (rewardAllowed ? "" : "（今日奖励已达上限）");
      overlay.appendChild(line);
      if (unlocks.length) {
        var ach = doc.createElement("div");
        ach.textContent = "🏅 新成就解锁！";
        overlay.appendChild(ach);
      }
      var again = doc.createElement("button");
      again.type = "button";
      again.textContent = "再玩一局";
      again.addEventListener("click", function (event) { event.stopPropagation(); againFn(); });
      var close = doc.createElement("button");
      close.type = "button";
      close.textContent = "关闭";
      close.addEventListener("click", function (event) { event.stopPropagation(); closeFn(); });
      overlay.appendChild(again);
      overlay.appendChild(close);
      panel.appendChild(overlay);
    }
  }

  function endGame(result) {
    if (!gameOpen) return;
    gameOpen = false;
    if (gameTimer) { root.clearInterval(gameTimer); gameTimer = null; }
    settleGame(gamePanel(), result, function () { openGame(); }, function () { closeGame(); });
  }

  /* ---------- mini game 2: catch the snacks ---------- */

  var catchState = null;
  var catchOpen = false;
  var catchTimer = null;

  function catchPanel() {
    return doc.querySelector("[data-dsh-whale-catch]");
  }
  function closeCatchGame() {
    catchOpen = false;
    if (catchTimer) { root.clearInterval(catchTimer); catchTimer = null; }
    var panel = catchPanel();
    if (panel) panel.remove();
    schedule();
  }
  function ensureCatchPanel() {
    var existing = catchPanel();
    if (existing) { existing.focus(); return existing; }
    var panel = doc.createElement("div");
    panel.setAttribute("data-dsh-whale-catch", "true");
    panel.setAttribute("role", "region");
    panel.setAttribute("aria-label", "小游戏：接点心");
    panel.setAttribute("tabindex", "-1");
    var head = doc.createElement("div");
    head.setAttribute("data-dsh-whale-catch-head", "true");
    var score = doc.createElement("span");
    score.setAttribute("data-dsh-whale-catch-score", "true");
    score.textContent = "得分 0";
    var time = doc.createElement("span");
    time.setAttribute("data-dsh-whale-catch-time", "true");
    time.textContent = "30s";
    var combo = doc.createElement("span");
    combo.setAttribute("data-dsh-whale-catch-combo", "true");
    combo.textContent = "";
    var best = doc.createElement("span");
    best.setAttribute("data-dsh-whale-catch-best", "true");
    best.textContent = "最佳 " + (gameStats ? gameStats.best : 0);
    head.appendChild(score);
    head.appendChild(time);
    head.appendChild(combo);
    head.appendChild(best);
    panel.appendChild(head);
    var arena = doc.createElement("div");
    arena.setAttribute("data-dsh-whale-catch-arena", "true");
    var basket = doc.createElement("div");
    basket.setAttribute("data-dsh-whale-catch-basket", "true");
    basket.textContent = "🧺";
    arena.appendChild(basket);
    panel.appendChild(arena);
    var paused = doc.createElement("div");
    paused.setAttribute("data-dsh-whale-catch-paused", "true");
    paused.textContent = "⏸ 页面已隐藏，回来继续";
    paused.hidden = true;
    panel.appendChild(paused);
    doc.body.appendChild(panel);
    panel.addEventListener("keydown", onCatchKeydown);
    arena.addEventListener("pointermove", function (event) {
      if (!catchOpen || !catchState) return;
      var rect = arena.getBoundingClientRect();
      if (rect.width <= 1) return;
      var x = (event.clientX - rect.left) / rect.width;
      catchState = core.catchMove(catchState, x);
      renderCatchPanel();
    });
    panel.focus();
    return panel;
  }
  function renderCatchPanel() {
    var panel = catchPanel();
    if (!panel || !catchState) return;
    var score = panel.querySelector("[data-dsh-whale-catch-score]");
    var time = panel.querySelector("[data-dsh-whale-catch-time]");
    var combo = panel.querySelector("[data-dsh-whale-catch-combo]");
    var best = panel.querySelector("[data-dsh-whale-catch-best]");
    var arena = panel.querySelector("[data-dsh-whale-catch-arena]");
    var basket = panel.querySelector("[data-dsh-whale-catch-basket]");
    if (score) score.textContent = "得分 " + catchState.score;
    if (time) time.textContent = Math.ceil(catchState.remainingMs / 1000) + "s";
    if (combo) combo.textContent = catchState.combo > 1 ? "连击 x" + catchState.combo : "";
    if (best) best.textContent = "最佳 " + (gameStats ? gameStats.best : 0);
    if (basket) basket.style.left = (catchState.basketX * 100) + "%";
    var existing = arena.querySelectorAll("[data-dsh-whale-catch-item]");
    for (var i = 0; i < existing.length; i += 1) existing[i].remove();
    for (var j = 0; j < catchState.items.length; j += 1) {
      var item = catchState.items[j];
      var span = doc.createElement("span");
      span.setAttribute("data-dsh-whale-catch-item", "true");
      span.className = "dsh-whale-catch-" + item.kind;
      span.textContent = item.kind === "star" ? "⭐" : (item.kind === "bomb" ? "💣" : "🍰");
      span.style.left = (item.x * 100) + "%";
      span.style.top = (item.y * 100) + "%";
      arena.appendChild(span);
    }
  }
  function catchPaused() {
    return !catchOpen || doc.hidden;
  }
  function catchTickLoop() {
    if (!catchOpen || !catchState) return;
    var pausedBadge = doc.querySelector("[data-dsh-whale-catch-paused]");
    if (catchPaused()) {
      if (pausedBadge) pausedBadge.hidden = false;
      return;
    }
    if (pausedBadge) pausedBadge.hidden = true;
    var out = core.catchTick(catchState, Date.now(), Math.random);
    catchState = out.state;
    for (var i = 0; i < out.events.length; i += 1) {
      if (out.events[i].kind === "caught" && out.events[i].item === "bomb") showMood("game-cheat", 2200, true);
    }
    renderCatchPanel();
    if (catchState.status === "ended") endCatchGame(core.catchResult(catchState));
  }
  function onCatchKeydown(event) {
    if (!catchOpen) return;
    var key = event.key;
    if (key === "Escape") { event.preventDefault(); closeCatchGame(); return; }
    if (key === "ArrowLeft" || key === "ArrowRight") {
      event.preventDefault();
      var step = key === "ArrowLeft" ? -0.07 : 0.07;
      catchState = core.catchMove(catchState, catchState.basketX + step);
      renderCatchPanel();
    }
  }
  function openCatchGame() {
    if (!readPref("game")) return;
    if (catchOpen) return;
    if (detectView() === "settings") return;
    if (gameOpen) closeGame();
    if (memoryOpen) closeMemoryGame();
    loadGameStats();
    catchState = core.catchNewState(Date.now(), Math.random);
    catchOpen = true;
    ensureCatchPanel();
    showMood("game-think", 5000, true);
    catchTimer = root.setInterval(catchTickLoop, 100);
    schedule();
  }
  function endCatchGame(result) {
    if (!catchOpen) return;
    catchOpen = false;
    if (catchTimer) { root.clearInterval(catchTimer); catchTimer = null; }
    settleGame(catchPanel(), result, function () { openCatchGame(); }, function () { closeCatchGame(); }, "接到 " + result.caught + " 个");
  }

  /* ---------- mini game 3: memory match (whale memory) ---------- */

  var MEMORY_COLS = 4;
  var memoryState = null;
  var memoryOpen = false;
  var memoryTimer = null;
  var memoryCursor = 0;
  var memoryStats = null;

  function memoryPanel() {
    return doc.querySelector("[data-dsh-whale-memory]");
  }

  function loadMemoryStats() {
    loadGameStats();
    if (!gameStats.memory || typeof gameStats.memory !== "object") {
      gameStats.memory = { plays: 0, wins: 0, perfect: 0, best: 0, comboMax: 0 };
    }
    memoryStats = gameStats.memory;
    return memoryStats;
  }

  function closeMemoryGame() {
    memoryOpen = false;
    if (memoryTimer) { root.clearInterval(memoryTimer); memoryTimer = null; }
    var panel = memoryPanel();
    if (panel) panel.remove();
    schedule();
  }

  function ensureMemoryPanel() {
    var existing = memoryPanel();
    if (existing) { existing.focus(); return existing; }
    var panel = doc.createElement("div");
    panel.setAttribute("data-dsh-whale-memory", "true");
    panel.setAttribute("role", "region");
    panel.setAttribute("aria-label", "小游戏：鲸鱼翻翻乐");
    panel.setAttribute("tabindex", "-1");
    var head = doc.createElement("div");
    head.setAttribute("data-dsh-whale-memory-head", "true");
    var score = doc.createElement("span");
    score.setAttribute("data-dsh-whale-memory-score", "true");
    score.textContent = "得分 0";
    var time = doc.createElement("span");
    time.setAttribute("data-dsh-whale-memory-time", "true");
    time.textContent = "60s";
    var best = doc.createElement("span");
    best.setAttribute("data-dsh-whale-memory-best", "true");
    best.textContent = "最佳 " + (memoryStats ? memoryStats.best : 0);
    head.appendChild(score);
    head.appendChild(time);
    head.appendChild(best);
    panel.appendChild(head);
    var sub = doc.createElement("div");
    sub.setAttribute("data-dsh-whale-memory-sub", "true");
    var pairs = doc.createElement("span");
    pairs.setAttribute("data-dsh-whale-memory-pairs", "true");
    pairs.textContent = "配对 0/8";
    var moves = doc.createElement("span");
    moves.setAttribute("data-dsh-whale-memory-moves", "true");
    moves.textContent = "步数 0";
    sub.appendChild(pairs);
    sub.appendChild(moves);
    panel.appendChild(sub);
    var grid = doc.createElement("div");
    grid.setAttribute("data-dsh-whale-memory-grid", "true");
    for (var i = 0; i < core.MEMORY.PAIRS * 2; i += 1) {
      var btn = doc.createElement("button");
      btn.type = "button";
      btn.setAttribute("data-dsh-whale-memory-card", String(i));
      btn.setAttribute("aria-label", "第 " + (i + 1) + " 张牌，未翻开");
      var back = doc.createElement("span");
      back.setAttribute("data-dsh-whale-memory-back", "true");
      back.textContent = "🐚";
      var img = doc.createElement("img");
      img.setAttribute("data-dsh-whale-memory-face", "true");
      img.alt = "";
      img.hidden = true;
      img.draggable = false;
      btn.appendChild(img);
      btn.appendChild(back);
      (function (index) {
        btn.addEventListener("click", function (event) {
          event.stopPropagation();
          memoryCursor = index;
          onMemoryFlip(index);
        });
      })(i);
      grid.appendChild(btn);
    }
    panel.appendChild(grid);
    var paused = doc.createElement("div");
    paused.setAttribute("data-dsh-whale-memory-paused", "true");
    paused.textContent = "⏸ 页面已隐藏，回来继续";
    paused.hidden = true;
    panel.appendChild(paused);
    doc.body.appendChild(panel);
    panel.addEventListener("keydown", onMemoryKeydown);
    panel.focus();
    return panel;
  }

  function renderMemoryPanel() {
    var panel = memoryPanel();
    if (!panel || !memoryState) return;
    var score = panel.querySelector("[data-dsh-whale-memory-score]");
    var time = panel.querySelector("[data-dsh-whale-memory-time]");
    var best = panel.querySelector("[data-dsh-whale-memory-best]");
    var pairs = panel.querySelector("[data-dsh-whale-memory-pairs]");
    var moves = panel.querySelector("[data-dsh-whale-memory-moves]");
    if (score) score.textContent = "得分 " + memoryState.score;
    if (time) time.textContent = Math.ceil(memoryState.remainingMs / 1000) + "s";
    if (best) best.textContent = "最佳 " + (memoryStats ? memoryStats.best : 0);
    if (pairs) pairs.textContent = "配对 " + memoryState.matched + "/" + core.MEMORY.PAIRS;
    if (moves) moves.textContent = "步数 " + memoryState.moves;
    var cards = panel.querySelectorAll("[data-dsh-whale-memory-card]");
    for (var i = 0; i < cards.length; i += 1) {
      var card = memoryState.cards[i];
      var btn = cards[i];
      var shown = !!(card && (card.flipped || card.matched));
      btn.classList.toggle("dsh-whale-memory-flipped", shown);
      btn.classList.toggle("dsh-whale-memory-matched", !!(card && card.matched));
      btn.classList.toggle("dsh-whale-cursor", i === memoryCursor);
      var img = btn.querySelector("[data-dsh-whale-memory-face]");
      var back = btn.querySelector("[data-dsh-whale-memory-back]");
      if (img) {
        if (shown) {
          var url = poseUrl(card.face);
          if (img.getAttribute("src") !== url) img.src = url;
          img.hidden = false;
        } else {
          img.hidden = true;
        }
      }
      if (back) back.textContent = card && card.matched ? "✓" : "🐚";
      btn.setAttribute("aria-pressed", shown ? "true" : "false");
      btn.setAttribute("aria-label", "第 " + (i + 1) + " 张牌，" + (card && card.matched ? "已配对" : (shown ? "已翻开" : "未翻开")));
    }
  }

  function memoryPaused() {
    return !memoryOpen || doc.hidden;
  }

  function openMemoryGame() {
    if (!readPref("game")) return;
    if (memoryOpen) return;
    if (detectView() === "settings") return; /* 设置页没有看板娘，防御性挡住入口 */
    if (gameOpen) closeGame();
    if (catchOpen) closeCatchGame();
    loadMemoryStats();
    memoryState = core.memoryNewState(Date.now(), Math.random, core.MEMORY_FACES);
    memoryOpen = true;
    memoryCursor = 0;
    var panel = ensureMemoryPanel();
    var oldOverlay = panel.querySelector("[data-dsh-whale-memory-overlay]");
    if (oldOverlay) oldOverlay.remove();
    var paused = panel.querySelector("[data-dsh-whale-memory-paused]");
    if (paused) paused.hidden = true;
    renderMemoryPanel();
    showMood("game-think", 5000, true);
    memoryTimer = root.setInterval(memoryTickLoop, 100);
    schedule();
  }

  function memoryTickLoop() {
    if (!memoryOpen || !memoryState) return;
    var pausedBadge = doc.querySelector("[data-dsh-whale-memory-paused]");
    if (memoryPaused()) {
      if (pausedBadge) pausedBadge.hidden = false;
      return;
    }
    if (pausedBadge) pausedBadge.hidden = true;
    var out = core.memoryTick(memoryState, Date.now());
    memoryState = out.state;
    renderMemoryPanel();
    if (memoryState.status === "ended") endMemoryGame(core.memoryResult(memoryState));
  }

  function onMemoryFlip(index) {
    if (memoryPaused() || !memoryState || memoryState.status !== "playing") return;
    var now = Date.now();
    var out = core.memoryFlip(memoryState, index, now);
    memoryState = out.state;
    if (out.event === "match" || out.event === "win") {
      var btn = doc.querySelector('[data-dsh-whale-memory-card="' + index + '"]');
      if (btn) {
        var rect = btn.getBoundingClientRect();
        fxAt(rect.left + rect.width / 2, rect.top + rect.height / 2, "fx-ripple");
      }
      if (out.combo >= 3) showMood("game-happy", 1800, true);
    }
    if (out.event === "mismatch") {
      var panel = memoryPanel();
      if (panel) {
        panel.classList.add("dsh-whale-memory-shake");
        root.setTimeout(function () { panel.classList.remove("dsh-whale-memory-shake"); }, 420);
      }
    }
    if (out.event === "timeout" || memoryState.status === "ended") {
      endMemoryGame(core.memoryResult(memoryState));
      return;
    }
    renderMemoryPanel();
  }

  function onMemoryKeydown(event) {
    if (!memoryOpen) return;
    var key = event.key;
    if (key === "Escape") { event.preventDefault(); closeMemoryGame(); return; }
    /* 焦点在某一格上时，方向键从这一格开始移动；Enter 也只翻这一格。
       preventDefault 会阻止按钮的原生 click，避免一次按键翻两张。 */
    var focused = event.target && typeof event.target.getAttribute === "function"
      ? event.target.getAttribute("data-dsh-whale-memory-card")
      : null;
    if (focused !== null && focused !== "") memoryCursor = Number(focused) | 0;
    if (key === "ArrowUp" || key === "ArrowDown" || key === "ArrowLeft" || key === "ArrowRight") {
      event.preventDefault();
      var row = Math.floor(memoryCursor / MEMORY_COLS);
      var col = memoryCursor % MEMORY_COLS;
      if (key === "ArrowUp") row = (row + MEMORY_COLS - 1) % MEMORY_COLS;
      if (key === "ArrowDown") row = (row + 1) % MEMORY_COLS;
      if (key === "ArrowLeft") col = (col + MEMORY_COLS - 1) % MEMORY_COLS;
      if (key === "ArrowRight") col = (col + 1) % MEMORY_COLS;
      memoryCursor = row * MEMORY_COLS + col;
      renderMemoryPanel();
      return;
    }
    if (key === "Enter" || key === " ") { event.preventDefault(); onMemoryFlip(memoryCursor); }
  }

  function memoryOverlay(panel, result, againFn, closeFn) {
    var overlay = doc.createElement("div");
    overlay.setAttribute("data-dsh-whale-memory-overlay", "true");
    var title = doc.createElement("div");
    title.textContent = result.grade === "win" ? "🎉 全部配对！" : (result.grade === "draw" ? "记住了大半！" : "再记一记～");
    title.style.fontWeight = "700";
    overlay.appendChild(title);
    var detail = doc.createElement("div");
    detail.textContent = "配对 " + result.matched + "/" + core.MEMORY.PAIRS + " · 步数 " + result.moves +
      " · 最高连击 " + result.comboMax + " · 得分 " + result.score +
      (result.grade === "win" && result.moves === core.MEMORY.PAIRS ? " · 零失误！" : "");
    overlay.appendChild(detail);
    var bestLine = doc.createElement("div");
    bestLine.textContent = "最佳 " + (memoryStats ? memoryStats.best : 0);
    bestLine.style.color = "var(--dsw-alias-label-secondary, #666)";
    overlay.appendChild(bestLine);
    var again = doc.createElement("button");
    again.type = "button";
    again.textContent = "再玩一局";
    again.addEventListener("click", function (event) { event.stopPropagation(); againFn(); });
    var close = doc.createElement("button");
    close.type = "button";
    close.textContent = "关闭";
    close.addEventListener("click", function (event) { event.stopPropagation(); closeFn(); });
    overlay.appendChild(again);
    overlay.appendChild(close);
    panel.appendChild(overlay);
  }

  function endMemoryGame(result) {
    if (!memoryOpen) return;
    memoryOpen = false;
    if (memoryTimer) { root.clearInterval(memoryTimer); memoryTimer = null; }
    var panel = memoryPanel();
    loadMemoryStats();
    var today = dayKeyOf(Date.now());
    gameStats.plays = (gameStats.plays || 0) + 1;
    if (gameStats.today !== today) { gameStats.today = today; gameStats.playsToday = 0; }
    gameStats.playsToday = (gameStats.playsToday || 0) + 1;
    if (result.grade === "win") gameStats.wins = (gameStats.wins || 0) + 1;
    if (result.comboMax > (gameStats.comboMax || 0)) gameStats.comboMax = result.comboMax;
    var memory = gameStats.memory;
    memory.plays = (memory.plays || 0) + 1;
    if (result.grade === "win") memory.wins = (memory.wins || 0) + 1;
    if (result.grade === "win" && result.moves === core.MEMORY.PAIRS) memory.perfect = (memory.perfect || 0) + 1;
    if (result.comboMax > (memory.comboMax || 0)) memory.comboMax = result.comboMax;
    var rewardAllowed = core.gameRewardAllowed(gameStats, Date.now());
    if (result.score > (memory.best || 0)) {
      memory.best = result.score;
      if (rewardAllowed) applyGrowth({ type: "high-score" }, Date.now(), 0);
    }
    saveGameStats();
    var unlocks = core.evaluateGameAchievements(growth ? growth.achievements : [], gameStats)
      .concat(core.evaluateMemoryAchievements(growth ? growth.achievements : [], memory));
    var fresh = [];
    for (var i = 0; i < unlocks.length; i += 1) {
      if (fresh.indexOf(unlocks[i]) === -1 && growth && growth.achievements.indexOf(unlocks[i]) === -1) fresh.push(unlocks[i]);
    }
    if (fresh.length) {
      growth.achievements = growth.achievements.concat(fresh);
      saveGrowth();
      announceUnlocks(fresh);
    }
    if (rewardAllowed) {
      var out = applyGrowth({ type: core.gameReward(result.grade) }, Date.now(), 0);
      if (out.leveledUp) onBondLevelUp();
    }
    showMood(result.grade === "win" ? "game-win" : (result.grade === "draw" ? "game-happy" : "game-lose"), 3400, true);
    if (panel) memoryOverlay(panel, result, function () { openMemoryGame(); }, function () { closeMemoryGame(); });
  }

  /* ---------- state plumbing ---------- */

  var growth = null;
  var dialogueCounters = { daily: {}, work: {}, interact: {}, keyword: {}, bond: {}, context: {}, meme: {} };
  var keywordScanTimer = null;
  var lastChatCount = 0;
  var lastCodeCount = 0;

  /* 读取数值型偏好：0 是合法值（例如心情/饱食度真的归零），不能用 `|| 默认值`
     把 0 吞掉——导入存档时这个区别会被放大。 */
  function readStoredNumber(key, fallback) {
    try {
      var raw = root.localStorage.getItem("whale-moe:" + key);
      if (raw === null || raw === "") return fallback;
      var n = Number(raw);
      return Number.isFinite(n) ? n : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function loadGrowth() {
    try {
      var since = root.localStorage.getItem("whale-moe:companionSince");
      if (since === null) {
        since = String(Date.now());
        try { root.localStorage.setItem("whale-moe:companionSince", since); } catch (e) { /* ignore */ }
      }
      growth = {
        mood: readStoredNumber("mood", core.DEFAULT_GROWTH.mood),
        affinity: readStoredNumber("affinity", 0),
        satiety: readStoredNumber("satiety", core.DEFAULT_GROWTH.satiety),
        lastSignin: root.localStorage.getItem("whale-moe:lastSignin") || "",
        signinStreak: readStoredNumber("signinStreak", 0),
        achievements: (root.localStorage.getItem("whale-moe:achievements") || "").split(",").filter(Boolean),
        level: readStoredNumber("level", 1),
        companionSince: Number(since) || Date.now()
      };
    } catch (e) { growth = Object.assign({}, core.DEFAULT_GROWTH, { companionSince: Date.now() }); }
  }
  function saveGrowth() {
    try {
      root.localStorage.setItem("whale-moe:mood", String(Math.round(growth.mood)));
      root.localStorage.setItem("whale-moe:affinity", String(Math.round(growth.affinity)));
      root.localStorage.setItem("whale-moe:satiety", String(Math.round(growth.satiety)));
      root.localStorage.setItem("whale-moe:lastSignin", growth.lastSignin);
      root.localStorage.setItem("whale-moe:signinStreak", String(growth.signinStreak));
      root.localStorage.setItem("whale-moe:achievements", growth.achievements.join(","));
      root.localStorage.setItem("whale-moe:level", String(growth.level));
      if (growth.companionSince) root.localStorage.setItem("whale-moe:companionSince", String(growth.companionSince));
    } catch (e) { /* storage unavailable */ }
  }
  function syncCompanionAchievements(now) {
    if (!growth || !growth.companionSince) return;
    var days = Math.max(0, Math.floor((now - growth.companionSince) / 86400000));
    var tiers = [{ id: "day1", days: 1 }, { id: "day7", days: 7 }, { id: "day30", days: 30 }, { id: "day100", days: 100 }, { id: "day365", days: 365 }];
    var unlocks = tiers.filter(function (tier) { return days >= tier.days && growth.achievements.indexOf(tier.id) === -1; }).map(function (tier) { return tier.id; });
    if (unlocks.length) {
      growth.achievements = growth.achievements.concat(unlocks);
      saveGrowth();
      announceUnlocks(unlocks);
    }
  }

  var usageStats = null;
  var USAGE_TIERS = Object.freeze({
    "first-tool": { key: "tools", min: 1 },
    "tools-10": { key: "tools", min: 10 },
    "tools-50": { key: "tools", min: 50 },
    "tools-100": { key: "tools", min: 100 },
    "first-code": { key: "code", min: 1 },
    "code-20": { key: "code", min: 20 },
    "first-success": { key: "successes", min: 1 },
    "success-10": { key: "successes", min: 10 },
    "first-failure": { key: "failures", min: 1 },
    "fail-10": { key: "failures", min: 10 },
    "messages-100": { key: "messages", min: 100 },
    "messages-500": { key: "messages", min: 500 },
    "keyword-master": { key: "keywords", min: 10 }
  });
  function loadUsageStats() {
    try {
      usageStats = JSON.parse(root.localStorage.getItem("whale-moe:usageStats") || "null") || { tools: 0, code: 0, successes: 0, failures: 0, messages: 0, keywords: 0 };
    } catch (e) { usageStats = { tools: 0, code: 0, successes: 0, failures: 0, messages: 0, keywords: 0 }; }
  }
  function saveUsageStats() {
    try { root.localStorage.setItem("whale-moe:usageStats", JSON.stringify(usageStats)); } catch (e) { /* ignore */ }
  }
  function addUsageStat(key, amount) {
    if (!usageStats) loadUsageStats();
    usageStats[key] = (usageStats[key] || 0) + amount;
    saveUsageStats();
    var unlocks = [];
    for (var id in USAGE_TIERS) {
      var tier = USAGE_TIERS[id];
      if (usageStats[tier.key] >= tier.min && (!growth || growth.achievements.indexOf(id) === -1)) unlocks.push(id);
    }
    if (unlocks.length) {
      if (growth) growth.achievements = growth.achievements.concat(unlocks);
      saveGrowth();
      announceUnlocks(unlocks);
    }
  }
  function applyGrowth(event, now, pats) {
    var out = core.computeGrowth(growth, event, now, pats);
    growth = out.growth;
    saveGrowth();
    if (out.leveledUp) onBondLevelUp();
    return out;
  }
  function say(bank, event) {
    if (!readPref("chat")) return "";
    dialogueCounters[bank] = dialogueCounters[bank] || {};
    dialogueCounters[bank][event] = (dialogueCounters[bank][event] || 0) + 1;
    var line = core.pickDialogue(bank, event, dialogueCounters[bank][event], Math.random);
    if (growth && (bank === "interact" || bank === "work")) {
      var tier = core.moodTier(growth.mood);
      if (tier === "low" && Math.random() < 0.15) {
        line = core.pickDialogue("bond", "low-mood", dialogueCounters[bank][event], Math.random);
      } else if (tier === "high" && Math.random() < 0.15) {
        line = core.pickDialogue("bond", "high-mood", dialogueCounters[bank][event], Math.random);
      }
    }
    return line;
  }

  /* ---------- daily quests / weekly signin / bond ---------- */

  var quests = null;
  var weekSignin = null;

  function loadQuests() {
    try {
      var raw = root.localStorage.getItem("whale-moe:quests");
      quests = raw ? JSON.parse(raw) : null;
    } catch (e) { quests = null; }
    return quests;
  }
  function saveQuests() {
    try { root.localStorage.setItem("whale-moe:quests", JSON.stringify(quests)); } catch (e) { /* ignore */ }
  }
  function loadWeekSignin() {
    try {
      var raw = root.localStorage.getItem("whale-moe:weekSignin");
      weekSignin = raw ? JSON.parse(raw) : null;
    } catch (e) { weekSignin = null; }
    return weekSignin;
  }
  function saveWeekSignin() {
    try { root.localStorage.setItem("whale-moe:weekSignin", JSON.stringify(weekSignin)); } catch (e) { /* ignore */ }
  }
  function refreshQuestsIfNeeded(now) {
    if (!quests) loadQuests();
    var refreshed = core.refreshQuests(quests, now, Math.random);
    if (refreshed !== quests) { quests = refreshed; saveQuests(); }
  }
  function applyQuestSignal(metric, amount) {
    if (!quests) loadQuests();
    var out = core.computeQuests(quests, { metric: metric, amount: amount }, Date.now());
    quests = out.quests;
    saveQuests();
    return out;
  }
  function claimQuestById(id) {
    if (!quests) loadQuests();
    var out = core.claimQuest(quests, id, Date.now());
    quests = out.quests;
    saveQuests();
    if (!out.claimed) return false;
    applyGrowth({ type: "quest" }, Date.now(), 0);
    if (out.newlyAll) applyGrowth({ type: "questAll" }, Date.now(), 0);
    var unlocks = core.evaluateQuestAchievements(growth, quests, weekSignin);
    if (unlocks.length) {
      growth.achievements = growth.achievements.concat(unlocks);
      saveGrowth();
      announceUnlocks(unlocks);
    }
    burst("🎯");
    if (!BUSY_STATES[memory.state.state]) showMood("daily-done", 3200, true);
    if (!BUSY_STATES[memory.state.state] && readPref("chat") && bubbleFree()) {
      showChatLine(core.pickDialogue("daily", "signin", 0, Math.random));
    }
    root.dispatchEvent(new CustomEvent("whale-moe-prefs-change", { detail: { key: "quests", value: 1 } }));
    return true;
  }
  function syncWeekSignin(now) {
    if (!weekSignin) loadWeekSignin();
    var out = core.computeWeekSignin(weekSignin, dayKeyOf(now), now);
    weekSignin = out.weekSignin;
    saveWeekSignin();
    if (out.milestoneHit === "7") {
      applyGrowth({ type: "weekly" }, now, 0);
      var unlocks = core.evaluateQuestAchievements(growth, quests, weekSignin);
      if (unlocks.length) {
        growth.achievements = growth.achievements.concat(unlocks);
        saveGrowth();
        announceUnlocks(unlocks);
      }
    }
    return out.milestoneHit;
  }
  function applyBadge(id) {
    try { root.localStorage.setItem("whale-moe:badge", String(id || "")); } catch (e) { /* ignore */ }
    root.dispatchEvent(new CustomEvent("whale-moe-prefs-change", { detail: { key: "badge", value: id || "" } }));
  }
  function maybeFestival(now) {
    var pose = core.festivalKey(now);
    if (!pose) return;
    var today = dayKeyOf(now);
    try {
      if (root.localStorage.getItem("whale-moe:festivalShown") === today) return;
      root.localStorage.setItem("whale-moe:festivalShown", today);
    } catch (e) { /* ignore */ }
    if (!BUSY_STATES[memory.state.state]) showMood(pose, 7000, true);
    if (readPref("chat")) {
      var line = core.pickDialogue("daily", "holiday", 0, Math.random);
      if (line) showChatLine(line);
    }
  }
  function onBondLevelUp() {
    if (!growth) return;
    var unlocks = core.bondUnlocks(growth.level);
    if (unlocks.action && IDLE_ACTION_POOL.indexOf("wink") === -1) IDLE_ACTION_POOL.push("wink");
    var line = "";
    if (growth.level >= 7 && unlocks.egg) line = say("bond", "l7");
    else if (growth.level >= 5 && unlocks.badge) line = say("bond", "l5");
    else if (unlocks.action) line = say("bond", "l3");
    /* 自称/称呼替换统一在 showLineNow 内做一次，此处不再重复 localizeLine。 */
    if (line && !BUSY_STATES[memory.state.state] && readPref("chat")) showLine(line);
    journalAdd("bond", "羁绊达到 Lv." + growth.level + "（" + title() + "的" + selfName() + "）");
    if (!BUSY_STATES[memory.state.state]) showMood("levelup", 4200, true);
  }
  function keywordsEnabled() {
    try { return root.localStorage.getItem("whale-moe:keywords") === "1"; } catch (e) { return false; }
  }
  function title() {
    try { var t = root.localStorage.getItem("whale-moe:title"); return t && t.trim() ? t.trim() : "主人"; } catch (e) { return "主人"; }
  }
  /* 看板娘的自称（对应「如何称呼我」的另一半）：留空或异常时回落「鲸鱼娘」。
     台词库里 363 处自称都在这里统一替换，不逐条改写。 */
  function selfName() {
    try {
      var n = root.localStorage.getItem("whale-moe:selfName");
      if (!n || !n.trim()) return "鲸鱼娘";
      var v = n.trim();
      return v.length > 12 ? v.slice(0, 12) : v;
    } catch (e) { return "鲸鱼娘"; }
  }
  function localizeLine(line) {
    if (core && typeof core.applyNames === "function") return core.applyNames(line, title(), selfName());
    return String(line).split("主人").join(title()).split("鲸鱼娘").join(selfName());
  }
  function isNight(now) {
    var h = new Date(now || Date.now()).getHours();
    var nightOn = true;
    try { nightOn = root.localStorage.getItem("whale-moe:night") !== "0"; } catch (e) { /* default on */ }
    return nightOn && (h >= 22 || h < 6);
  }

  var STATE_HOLD_MS = Object.freeze({ success: 3000, failure: 3500, curious: 2500, tool: 1200, thinking: 1200 });
  /* Minimum "flinch" duration for a fresh error so the mascot reacts visibly
     even if the conversation resumes immediately; after that it keeps or drops
     the error pose based on whether the conversation moved on. */
  var ERROR_MIN_MS = 3000;
  /* After a fresh page load, DSH mounts conversation history asynchronously,
     so error nodes can surface AFTER the whale's first baseline pass. Treat
     every error node seen within this window as historical, so a reload never
     starts in the error pose. */
  var SETTLE_MS = 10000;
  var STATE_CHIP = Object.freeze({ thinking: "思考中", tool: "工作中", success: "完成", failure: "出错", curious: "好奇" });
  var BUSY_STATES = Object.freeze({ thinking: 1, tool: 1, success: 1, failure: 1 });

  function holdSignals(signals, now) {
    if (!signals.error && !signals.tool && !signals.thinking && now < memory.stateHoldUntil) {
      if (memory.lastEventState === "failure") signals.error = true;
      else if (memory.lastEventState === "success") signals.successAt = now;
      else if (memory.lastEventState === "curious") signals.curiousAt = now;
    }
    return signals;
  }

  function blinkOnce() {
    var rootNode = doc.querySelector("[data-dsh-whale-root]");
    if (!rootNode || motionReduced() || memory.state.state !== "idle") return;
    var layer = rootNode.querySelector("[data-dsh-whale-layer].dsh-whale-active");
    if (!layer) return;
    layer.style.transition = "opacity 120ms ease";
    layer.style.opacity = "0.94";
    root.setTimeout(function () { layer.style.opacity = ""; }, 140);
    root.setTimeout(function () { layer.style.transition = ""; }, 400);
  }
  root.DshWhaleMoeBlink = blinkOnce;
  root.DshWhaleMoeMood = showMood;

  function showChip(label, persist) {
    var rootNode = doc.querySelector("[data-dsh-whale-root]");
    if (!rootNode || motionReduced()) return;
    var old = rootNode.querySelector("[data-dsh-whale-chip]");
    if (old) old.remove();
    var chip = doc.createElement("span");
    chip.setAttribute("data-dsh-whale-chip", "true");
    chip.textContent = label;
    rootNode.appendChild(chip);
    if (!persist) root.setTimeout(function () { chip.remove(); }, 2200);
  }

  var memory = {
    view: "home",
    viewChangedAt: -Infinity,
    lastInteractionAt: Date.now(),
    toolWasActive: false,
    toolSeenAt: 0,
    /* 桌面端 0.2.0-rc.2 实测：初始 0 会被 collectSignals 的「首次下沿」分支
       当成刚消失的工作信号（memory.toolGoneAt = now），冷启动头 4 秒摆出
       running 并说工具台词。初始值取远期过去，使首屏稳定停在待机姿势。 */
    toolGoneAt: -1,
    toolRawSeen: false,
    thinkingSeenAt: 0,
    thinkingGoneAt: -1,
    thinkingRawSeen: false,
    lastSuccessAt: -Infinity,
    state: { state: "idle", lastSpeechAt: -Infinity },
    idleTick: 0,
    idlePoseIndex: 0,
    idlePoseFor: 9000,
    lastIdlePoseAt: 0,
    nextIdleMicroAt: 0,
    nextIdleActionAt: 0,
    failureStreak: 0,
    lastGrowthTick: 0,
    stateHoldUntil: 0,
    lastEventState: "",
    moodPose: "",
    moodUntil: 0,
    moodAnimate: false,
    celebrationVisible: false,
    currentTypingLine: "",
    pendingLine: "",
    bubbleOutTimer: null,
    lastPoseSrc: "",
    lastLine: "",
    bubbleHideAt: 0,
    errorBaseline: null,
    errorSeenAt: 0,
    bootedAt: 0,
    failed: false
  };

  function errorVisible() {
    memory.lastErrorMatches = [];
    var baseline = memory.errorBaseline;
    var firstPass = baseline === null;
    if (firstPass) baseline = memory.errorBaseline = [];
    var now = Date.now();
    if (!memory.bootedAt) memory.bootedAt = now;
    var settling = (now - memory.bootedAt) < SETTLE_MS;
    var live = [];
    for (var i = 0; i < SIGNAL_BANKS.error.length; i += 1) {
      var nodes = doc.querySelectorAll(SIGNAL_BANKS.error[i]);
      for (var j = 0; j < nodes.length; j += 1) {
        var n = nodes[j];
        /* Historical DSH log clusters carry data-state="error" for a failed
           step that already finished; they are records, not live failures. */
        if (typeof n.closest === "function" && n.closest('[class*="dshLogCluster"]')) continue;
        /* First pass + loading settle window: seed every error node seen during
           the initial load as history, so a reload never opens in the error
           pose (DSH mounts conversation history after the first reconcile). */
        if (firstPass || settling) { if (baseline.indexOf(n) === -1) baseline.push(n); continue; }
        if (baseline.indexOf(n) !== -1) continue;
        if (!isVisible(n)) continue;
        var meaningful = n.getAttribute("role") === "alert"
          || n.getAttribute("aria-invalid") === "true"
          || (n.textContent || "").trim().length > 0;
        if (!meaningful) continue;
        memory.lastErrorMatches.push({
          sel: SIGNAL_BANKS.error[i],
          tag: n.tagName,
          cls: String(n.className).slice(0, 120),
          txt: (n.textContent || "").trim().slice(0, 80),
          role: n.getAttribute("role"),
          ariaInvalid: n.getAttribute("aria-invalid")
        });
        live.push(n);
      }
    }

    if (live.length === 0) { memory.errorSeenAt = 0; return false; }
    if (!memory.errorSeenAt) memory.errorSeenAt = now;

    /* Moved on = the conversation advanced past the error: a new thinking or
       tool burst started after the error, or a success completed after it.
       Only genuine NEW starts count, never the lingering busy debounce of the
       erroring tool itself, so a stall after the error keeps the error pose. */
    var movedOn = (memory.thinkingSeenAt > memory.errorSeenAt)
      || (memory.toolSeenAt > memory.errorSeenAt)
      || (memory.lastSuccessAt > memory.errorSeenAt);

    /* Inside the minimum window, flinch even if work resumed instantly. */
    if (now - memory.errorSeenAt < ERROR_MIN_MS) return true;

    /* Past the minimum window: on moved-on, re-baseline the error as history. */
    if (movedOn) {
      for (var m = 0; m < live.length; m += 1) baseline.push(live[m]);
      memory.errorSeenAt = 0;
      return false;
    }
    return true;
  }

  function toolVisible() {
    for (var i = 0; i < SIGNAL_BANKS.tool.length; i += 1) {
      var nodes = doc.querySelectorAll(SIGNAL_BANKS.tool[i]);
      for (var j = 0; j < nodes.length; j += 1) {
        /* 0.2.0-rc.2：工具卡就是 [data-tool]，状态在同一元素上（running/preparing/
           error/ok）。旧版曾用「在 [data-slot=conversation.chat.node] 内的
           data-state="running" 一律视为历史卡片」来兜底，但现在
           data-state="running" 只出现在「正在跑的推理块」上、收尾会翻成 "ok"，
           那个排除反而会把所有运行中的工具卡过滤掉（并降级成 thinking），故已移除。
           历史失败卡片仍由 errorVisible() 的「出错后对话是否继续推进」规则翻篇。 */
        if (isVisible(nodes[j])) return true;
      }
    }
    return false;
  }

  function collectSignals() {
    var now = Date.now();
    var view = detectView();
    var rawTool = toolVisible();
    var rawThinking = anyVisible(SIGNAL_BANKS.thinking);
    /* 消抖：信号必须连续存在 300ms 才算数；消失后按场景保持——
       主页 4s、工作台 8s。工作台的工具面板在任务间会短暂空白，
       拉长保持时间让工作姿势在整段工作期间钉住，不再反复切换。 */
    var goneHold = view === "workbench" ? 8000 : 4000;
    var wasRawTool = memory.toolRawSeen;
    if (rawTool) {
      if (!memory.toolSeenAt) memory.toolSeenAt = now;
      memory.toolRawSeen = true;
    } else {
      memory.toolSeenAt = 0;
      /* 只在下沿记录“开始消失的时刻”，中间回来又消失则重新起算 */
      if (wasRawTool || !memory.toolGoneAt) memory.toolGoneAt = now;
      memory.toolRawSeen = false;
    }
    var wasRawThinking = memory.thinkingRawSeen;
    if (rawThinking) {
      if (!memory.thinkingSeenAt) memory.thinkingSeenAt = now;
      memory.thinkingRawSeen = true;
    } else {
      memory.thinkingSeenAt = 0;
      if (wasRawThinking || !memory.thinkingGoneAt) memory.thinkingGoneAt = now;
      memory.thinkingRawSeen = false;
    }
    /* 关键：信号短暂消失又回来时，seenAt 会归零重算。不能因此把
       active 直接打回 false —— 只要没离开满 goneHold，就一直钉在工作态。 */
    var toolActive = rawTool
      ? (now - memory.toolSeenAt >= 300 || (memory.toolGoneAt !== 0 && now - memory.toolGoneAt < goneHold))
      : memory.toolGoneAt !== 0 && now - memory.toolGoneAt < goneHold;
    var thinkingActive = rawThinking
      ? (now - memory.thinkingSeenAt >= 300 || (memory.thinkingGoneAt !== 0 && now - memory.thinkingGoneAt < goneHold))
      : memory.thinkingGoneAt !== 0 && now - memory.thinkingGoneAt < goneHold;
    var errorActive = errorVisible();
    memory.lastErrorActive = errorActive;
    if (view === "workbench" && memory.toolWasActive && !toolActive && !errorActive) memory.lastSuccessAt = now;
    memory.toolWasActive = toolActive;
    var dense = countVisible(SIGNAL_BANKS.code) >= 3;
    /* Workbench uses exactly two moods: busy (tool/thinking/success/failure)
       vs calm (idle rotation). The old "waiting" sweat pose no longer fires. */
    return {
      view: view,
      waiting: false,
      thinking: thinkingActive,
      tool: toolActive,
      successAt: anyVisible(SIGNAL_BANKS.success) ? now : memory.lastSuccessAt,
      error: errorActive,
      curiousAt: memory.viewChangedAt,
      lastInteraction: memory.lastInteractionAt,
      denseCode: dense
    };
  }

  /* ── 找回入口 ────────────────────────────────────────────────────────────
     关掉看板娘后她会彻底离开 DOM，此前没有任何把她叫回来的途径（issue #5）。
     这里在左下角留一枚唤回按钮，仅在「用户主动关闭」时出现；因所在页面而
     自动隐藏的场景（设置页等）不打扰，重新打开开关后按钮自动消失。 */
  var recallNode = null;

  function ensureRecall() {
    if (recallNode && recallNode.parentNode) return recallNode;
    if (!doc.body) return null;
    var btn = doc.createElement("button");
    btn.setAttribute("data-dsh-whale-recall", "true");
    btn.type = "button";
    btn.title = "把" + selfName() + "唤回来";
    btn.setAttribute("aria-label", "把" + selfName() + "唤回来");
    btn.textContent = "🐋";
    var st = btn.style;
    st.position = "fixed";
    st.left = "18px";
    st.bottom = "18px";
    st.zIndex = "2147483000";
    st.width = "38px";
    st.height = "38px";
    st.borderRadius = "50%";
    st.border = "1px solid rgba(128,128,128,.35)";
    st.background = "rgba(255,255,255,.14)";
    st.cursor = "pointer";
    st.fontSize = "17px";
    st.lineHeight = "1";
    st.opacity = "0.5";
    st.transition = "opacity .18s ease, transform .18s ease";
    btn.addEventListener("mouseenter", function () { st.opacity = "1"; st.transform = "scale(1.08)"; });
    btn.addEventListener("mouseleave", function () { st.opacity = "0.5"; st.transform = "scale(1)"; });
    btn.addEventListener("click", function () {
      try { root.localStorage.setItem("whale-moe:pet", "1"); } catch (e) { /* storage blocked */ }
      try { root.dispatchEvent(new CustomEvent("whale-moe-prefs-change", { detail: { key: "pet", value: true } })); } catch (e) { /* ignore */ }
      hideRecall();
    });
    doc.body.appendChild(btn);
    recallNode = btn;
    return btn;
  }

  function showRecall() {
    ensureRecall();
  }

  function hideRecall() {
    if (recallNode && recallNode.parentNode) recallNode.parentNode.removeChild(recallNode);
    recallNode = null;
  }

  function render(computed) {
    var petOff = !readPref("pet");
    if (petOff || !computed || computed.state === "hidden") {
      removeRoot();
      if (doc.body) doc.body.removeAttribute(VIEW_ATTR);
      root.__dshWhaleMoeDebug = { state: "hidden", pose: null, line: "", view: memory.view };
      if (petOff) showRecall(); else hideRecall();
      return;
    }
    hideRecall();
    var rootNode = ensureRoot();
    /* 主题只在变化时写入，避免每帧都探测 */
    var theme = detectTheme();
    if (theme !== memory.theme) {
      memory.theme = theme;
      applyTheme(rootNode);
    }
    var frame = rootNode.querySelector("[data-dsh-whale-frame]");
    var bubble = rootNode.querySelector("[data-dsh-whale-bubble]");
    var bubbleText = rootNode.querySelector("[data-dsh-whale-bubble-text]");
    var view = memory.view;

    /* layout routing */
    var layout = resolveLayout(view, computed);
    var moodActive = memory.moodUntil > Date.now() && !!memory.moodPose;
    /* 工作态优先级最高：只要在忙，情绪姿势一律让位给 running，
       只有点击互动专用的 work-pat/work-ram 可以短暂覆盖。 */
    var moodAllowed = BUSY_STATES[computed.state] !== 1 || memory.moodPose === "work-pat" || memory.moodPose === "work-ram";
    if (!layout || layout.hidden) {
      rootNode.style.display = "none";
    } else {
      if (moodActive && moodAllowed) {
        layout.src = ASSET_ROOT + "dsh-whale-state-" + memory.moodPose + ".webp";
      }
      if (layout.anchor) placeAnchored(rootNode, layout);
      else placeAt(rootNode, layout.x, layout.y, layout.w, layout.h);
      /* 贴边时校正弹出层方向（issue #18）：读取刚写入的样式，避免与钳制逻辑重复计算 */
      applyPopupDirection(
        rootNode,
        parseFloat(rootNode.style.left) || 0,
        parseFloat(rootNode.style.top) || 0,
        layout.w,
        layout.h
      );
      rootNode.style.width = layout.w + "px";
      rootNode.style.height = layout.h + "px";
      frame.style.width = layout.w + "px";
      frame.style.height = layout.h + "px";
      frame.style.cursor = layout.kind === "float" ? "grab" : "pointer";
      rootNode.setAttribute("data-dsh-whale-mode", layout.kind);
      if (layout.kind === "mini") rootNode.setAttribute("data-dsh-whale-dense", "true");
      else rootNode.removeAttribute("data-dsh-whale-dense");
      /* 忙闲视觉：工作中持续亮状态签 + 光晕，空闲立即撤掉 */
      if (BUSY_STATES[computed.state] === 1) {
        rootNode.setAttribute("data-dsh-whale-busy", "true");
        var chipNow = rootNode.querySelector("[data-dsh-whale-chip]");
        if (!chipNow || chipNow.textContent !== STATE_CHIP[computed.state]) showChip(STATE_CHIP[computed.state], true);
      } else {
        rootNode.removeAttribute("data-dsh-whale-busy");
        var idleChip = rootNode.querySelector("[data-dsh-whale-chip]");
        if (idleChip) idleChip.remove();
      }
    }
    if (!layout.hidden) setPose(layout.src, true, moodActive ? memory.moodAnimate : true);

    /* celebration override: 3 quick pats — type once, then keep the finished
       bubble stable so repeated renders/reconciles can never re-jump it */
    if (Date.now() < celebrateUntil && view !== "settings" && readPref("chat")) {
      var celebLine = localizeLine("诶嘿～最喜欢主人啦！");
      if (!memory.celebrationVisible) {
        memory.celebrationVisible = true;
        memory.lastLine = celebLine;
        typeBubble(bubbleText, celebLine);
        bubble.hidden = false;
        memory.bubbleHideAt = Date.now() + 4500;
        bubble.classList.remove("dsh-whale-pop");
        void bubble.offsetWidth;
        bubble.classList.add("dsh-whale-pop");
      }
      return;
    }
    if (memory.celebrationVisible) memory.celebrationVisible = false;

    /* speech: only meaningful workbench events speak */
    var eventStates = { failure: 1, success: 1, tool: 1, thinking: 1, curious: 1 };
    if (computed.speak && readPref("chat") && view === "workbench" && eventStates[computed.state] && !typingTimer) {
      typeBubble(bubbleText, computed.line);
      bubble.hidden = false;
      memory.bubbleHideAt = Date.now() + 4500;
      if (!motionReduced() && computed.line !== memory.lastLine) {
        bubble.classList.remove("dsh-whale-pop");
        void bubble.offsetWidth;
        bubble.classList.add("dsh-whale-pop");
      }
    } else {
      /* keep the current manual line until its expiry; never force-hide here,
         otherwise showLine() lines flicker for a single frame */
    }
    if (!bubble.hidden && Date.now() > memory.bubbleHideAt && !typingTimer && !nextTimer) {
      if (!memory.bubbleOutTimer) {
        bubble.classList.add("dsh-whale-out");
        memory.bubbleOutTimer = root.setTimeout(function () {
          memory.bubbleOutTimer = null;
          bubble.hidden = true;
          bubble.classList.remove("dsh-whale-out");
        }, 200);
      }
    }

    /* error shake + success sparkle + ADV attention burst + growth/dialogue, only on state change */
    if (computed.state !== memory.state.state) {
      if (STATE_HOLD_MS[computed.state]) {
        memory.lastEventState = computed.state;
        memory.stateHoldUntil = Date.now() + STATE_HOLD_MS[computed.state];
      }
      if (STATE_CHIP[computed.state]) showChip(STATE_CHIP[computed.state], BUSY_STATES[computed.state] === 1);
      if (computed.state === "failure") {
        memory.failureStreak += 1;
        addUsageStat("failures", 1);
        applyQuestSignal("failure", 1);
        applyGrowth({ type: "failure" }, Date.now(), 0);
        burst("！");
        if (view === "workbench" && workSpeechAllowed(Date.now(), workSpeechMode())) {
          var fLine = pickWorkSpeechLine("failure");
          if (fLine) showChatLine(fLine);
        }
        if (!motionReduced()) {
          rootNode.classList.remove("dsh-whale-shake");
          void rootNode.offsetWidth;
          rootNode.classList.add("dsh-whale-shake");
          rootNode.addEventListener("animationend", function handler() { rootNode.classList.remove("dsh-whale-shake"); rootNode.removeEventListener("animationend", handler); });
        }
      }
      if (computed.state === "success") {
        memory.failureStreak = 0;
        addUsageStat("successes", 1);
        applyQuestSignal("success", 1);
        applyGrowth({ type: "success" }, Date.now(), 0);
        burst("★");
        spawnParticles(12, Date.now());
        if (view === "workbench" && workSpeechAllowed(Date.now(), workSpeechMode())) {
          var sLine = pickWorkSpeechLine("success");
          if (sLine) showChatLine(sLine);
        }
      }
      if (computed.state === "tool" || computed.state === "thinking") {
        addUsageStat("tools", 1);
        applyQuestSignal("tool", 1);
        if (isNight(Date.now()) && growth && growth.achievements.indexOf("night-work") === -1) {
          growth.achievements.push("night-work");
          saveGrowth();
          announceUnlocks(["night-work"]);
        }
        burst("…");
        if (view === "workbench" && workSpeechAllowed(Date.now(), workSpeechMode())) {
          var tLine = pickWorkSpeechLine(computed.state === "tool" ? "tool" : "thinking");
          if (tLine) showChatLine(tLine);
        }
      }
    }

    memory.state = computed;
    memory.lastLine = computed.line;
    root.__dshWhaleMoeDebug = { state: computed.state, pose: computed.pose, line: computed.line, view: view, mode: readMode(), layout: layout.kind, failed: memory.failed, errorMatches: memory.lastErrorMatches, errorActive: memory.lastErrorActive, lastEventState: memory.lastEventState, stateHoldUntil: memory.stateHoldUntil, holdLeft: Math.max(0, memory.stateHoldUntil - Date.now()), moodPose: memory.moodPose, moodUntil: memory.moodUntil, moodAnimate: memory.moodAnimate, layers: { active: layerState.active, loaded: layerState.loaded, gen: layerState.gen, pendingSwap: layerState.pendingSwap, pendingSince: layerState.pendingSince }, toolWasActive: memory.toolWasActive, lastSuccessAt: memory.lastSuccessAt, toolGoneAt: memory.toolGoneAt, toolSeenAt: memory.toolSeenAt, at: Date.now(), idleChat: { nextAt: idleChat.nextAt, lastGreetAt: idleChat.lastGreetAt, lastGreetBucket: idleChat.lastGreetBucket }, workSpeech: { mode: workSpeech.mode || workSpeechMode(), nextAt: workSpeech.nextAt, lastAt: workSpeech.lastAt, left: Math.max(0, workSpeech.nextAt - Date.now()) }, weather: weatherSummary() };
  }

  /* 待机 base 稳定为 idle-cute；情绪动作只由随机低频的 showMood 覆盖。
     拖拽中显示“被拎起来”并交给 CSS 左右摇摆。 */
  /* ── 工具类型细分（v1.7.0）────────────────────────────────────────────
     复用已有的 work-* 立绘，把常见的工具动作映射到对应姿态。
     只在确实读到工具卡片文本时切换；识别不了就回落到通用 running，
     绝不因为猜错而乱切姿势。可用设置面板的「工具细分」开关关闭。 */
  var TOOL_POSES = Object.freeze([
    { id: "deploy", pose: "work-deploy", words: ["deploy", "rollout", "发布", "上线"] },
    { id: "test", pose: "work-review", words: ["test", "vitest", "jest", "pytest", "测试", "跑测试"] },
    { id: "debug", pose: "work-debug", words: ["debug", "traceback", "报错", "修 bug", "fix bug"] },
    { id: "search", pose: "work-idea", words: ["search", "grep", "glob", "ripgrep", "搜索", "查找"] },
    { id: "write", pose: "work-meeting", words: ["write", "edit", "patch", "写入", "编辑", "修改文件"] },
    { id: "bash", pose: "work-slack-phone", words: ["bash", "shell", "terminal", "npm ", "pnpm ", "git ", "命令"] },
    { id: "review", pose: "work-review", words: ["review", "diff", "评审", "审查"] },
    { id: "plan", pose: "work-idea", words: ["plan", "todo", "计划"] }
  ]);

  function toolPoseEnabled() {
    try { return root.localStorage.getItem("whale-moe:toolPose") !== "0"; } catch (e) { return true; }
  }

  function detectToolPose() {
    if (!toolPoseEnabled()) return "";
    try {
      var nodes = doc.querySelectorAll('[data-role="tool"], [data-tool="true"], [data-tool-card="true"], [data-running], [data-state="ongoing"]');
      if (!nodes || !nodes.length) return "";
      /* 取最后一个：通常是最新的那个工具 */
      var node = nodes[nodes.length - 1];
      var text = String(node.textContent || "").toLowerCase();
      if (text.length < 2 || text.length > 4000) return "";
      for (var i = 0; i < TOOL_POSES.length; i += 1) {
        var entry = TOOL_POSES[i];
        for (var j = 0; j < entry.words.length; j += 1) {
          if (text.indexOf(entry.words[j]) !== -1) return entry.pose;
        }
      }
    } catch (e) { /* ignore */ }
    return "";
  }

  function statePose(computed, view) {
    if (dragState && dragState.moved) return "pick-up";
    /* 忙时情绪让位：running 优先，仅点击互动专用的两个姿势可覆盖 */
    var busy = BUSY_STATES[computed.state] === 1;
    var moodOk = !busy || memory.moodPose === "work-pat" || memory.moodPose === "work-ram";
    if (memory.moodUntil > Date.now() && memory.moodPose && moodOk) return memory.moodPose;
    if (computed.state === "idle") return "idle-cute";
    if (computed.state === "tool") {
      var tp = detectToolPose();
      if (tp) return tp;
    }
    return computed.pose;
  }

  function peekSize(id, fallbackW, fallbackH) {
    var cal = root.__dshWhalePeekCalibration || {};
    var c = cal[id];
    if (!c || !c.bboxW || !c.bboxH || !c.w) return { w: fallbackW, h: fallbackH };
    var w = Math.round(fallbackH * (c.bboxW / c.bboxH));
    if (w < 24) w = 24;
    return { w: w, h: fallbackH, padLeftRatio: c.padLeft / c.w };
  }

  function resolveLayout(view, computed) {
    var vw = root.innerWidth;
    var vh = root.innerHeight;
    if (view === "settings") {
      /* A genuine settings panel or on-screen dialog should only compact the
         mascot. Hiding it made a valid installation look broken. */
      var miniW = 120;
      var miniH = 120;
      return {
        hidden: false, kind: "mini", w: miniW, h: miniH,
        src: ASSET_ROOT + "dsh-whale-state-" + statePose(computed, "home") + ".webp",
        x: vw - miniW - 16,
        y: vh - miniH - 16
      };
    }
    var mode = readMode();
    var effective = mode === "auto" ? (view === "home" ? "bar" : "side") : mode;
    var dense = computed.mode === "mini";

    if (effective === "bar") {
      var composer = findComposerSurface();
      if (!composer || !isVisible(composer)) return { hidden: true, src: "", kind: "bar", w: 0, h: 0 };
      var crect = composer.getBoundingClientRect();
      var barSize = peekSize("home-peek", 128, 104);
      return {
        hidden: false, kind: "bar", anchor: composer,
        w: barSize.w, h: barSize.h,
        src: ASSET_ROOT + "dsh-whale-home-peek.webp",
        left: crect.right - barSize.w - 6,
        top: crect.top - barSize.h + 16
      };
    }

    if (effective === "side") {
      var sidebar = firstVisible('[data-slot="sidebar"] > *') || firstVisible('[data-slot="sidebar"]') || firstVisible('[data-slot="sidebar.workspaces"]');
      if (!sidebar || !isVisible(sidebar)) return { hidden: true, src: "", kind: "side", w: 0, h: 0 };
      var srect = sidebar.getBoundingClientRect();
      /* 忙闲两态：工作区有任务在跑 → 完整“工作中”立绘；空闲 → 探头 */
      var busy = BUSY_STATES[computed.state] === 1;
      if (view === "workbench" && busy) {
        return {
          hidden: false, kind: "side", anchor: sidebar,
          w: 112, h: 112, padLeftRatio: 0.5,
          src: ASSET_ROOT + "dsh-whale-state-" + statePose(computed, view) + ".webp",
          left: srect.right - 56 - 8,
          top: srect.bottom - 112 - 96
        };
      }
      var sideSize = peekSize("workbench-peek", 148, 112);
      return {
        hidden: false, kind: "side", anchor: sidebar,
        w: sideSize.w, h: sideSize.h,
        src: ASSET_ROOT + "dsh-whale-workbench-peek.webp",
        left: srect.right - Math.round(sideSize.w * (sideSize.padLeftRatio || 0.5)) - 8,
        top: srect.bottom - sideSize.h - 96
      };
    }

    if (effective === "float") {
      var saved = readFloatPos();
      var rawSize = null;
      try { rawSize = root.localStorage.getItem("whale-moe:customSize"); } catch (e) { /* storage blocked */ }
      var fw = core.resolveFloatSize(rawSize, vw);
      var fh = fw;
      /* during an active drag, keep the live pointer position; never snap back */
      var fx = saved ? saved.x : vw - fw - 20;
      var fy = saved ? saved.y : vh - fh - 20;
      if (dragState && dragState.node) {
        fx = parseFloat(dragState.node.style.left) || fx;
        fy = parseFloat(dragState.node.style.top) || fy;
      }
      return {
        hidden: false, kind: "float", w: fw, h: fh,
        src: ASSET_ROOT + "dsh-whale-state-" + statePose(computed, view) + ".webp",
        x: clamp(fx, 8, vw - fw - 8),
        y: clamp(fy, 8, vh - fh - 8)
      };
    }

    /* mini corner */
    var mw = 64;
    var mh = 64;
    return {
      hidden: false, kind: "mini", w: mw, h: mh,
      src: ASSET_ROOT + "dsh-whale-state-" + statePose(computed, view) + ".webp",
      x: vw - mw - 14,
      y: vh - mh - 14
    };
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function placeAnchored(rootNode, layout) {
    var rect = layout.anchor.getBoundingClientRect();
    var left = layout.left !== undefined ? layout.left : rect.right - layout.w - 10;
    var top = layout.top !== undefined ? layout.top : rect.top;
    left = clamp(left, 8, root.innerWidth - layout.w - 8);
    top = clamp(top, 8, root.innerHeight - layout.h - 8);
    rootNode.style.display = "block";
    rootNode.style.left = Math.round(left) + "px";
    rootNode.style.top = Math.round(top) + "px";
  }

  function placeAt(rootNode, x, y, width, height) {
    rootNode.style.display = "block";
    rootNode.style.left = Math.round(clamp(x, 8, root.innerWidth - width - 8)) + "px";
    rootNode.style.top = Math.round(clamp(y, 8, root.innerHeight - height - 8)) + "px";
  }

  /* ── 视口边界校正（issue #18）─────────────────────────────────────────────
     气泡（max-width 250）与偏好面板（宽 196）都挂在桌宠中心（left:50% +
     translateX(-50%)），桌宠贴边时弹出层会有一半在屏幕外；贴顶时向上弹出同样出屏。
     这里在每次渲染后按桌宠的实际视口位置写两枚懒标记（只在贴边时写、离开即删），
     CSS 依据标记换锚定边。阈值取弹出层半宽的上界（125px）与"向上弹出所需高度"
     （220px），两种情况都能覆盖。 */
  function applyPopupDirection(rootNode, left, top, width, height) {
    if (!rootNode || !rootNode.setAttribute) return;
    var iw = root.innerWidth || 0;
    var ih = root.innerHeight || 0;
    if (!iw || !ih) return;
    var centerX = left + width / 2;
    var POPUP_HALF = 125;
    var POPUP_ABOVE = 220;
    var align = centerX < POPUP_HALF ? "left" : (iw - centerX < POPUP_HALF ? "right" : null);
    var valign = top < POPUP_ABOVE ? "below" : null;
    if (align) rootNode.setAttribute("data-dsh-whale-align", align);
    else rootNode.removeAttribute("data-dsh-whale-align");
    if (valign) rootNode.setAttribute("data-dsh-whale-valign", valign);
    else rootNode.removeAttribute("data-dsh-whale-valign");
    if (align) {
      /* 小三角对回桌宠中心：左对齐时从左缘量，右对齐时从右缘量 */
      var anchorFromCenter = (width / 2) + (align === "left" ? left : (iw - left - width));
      var anchorPx = clamp(anchorFromCenter, 12, 234);
      try { rootNode.style.setProperty("--dsh-whale-anchor", Math.round(anchorPx) + "px"); } catch (e) { /* stub 无此 API 时忽略 */ }
    } else {
      try { rootNode.style.removeProperty("--dsh-whale-anchor"); } catch (e) { /* ignore */ }
    }
  }

  /* ---------- reconcile / lifecycle ---------- */

  function safeReconcile() {
    try {
      reconcile();
    } catch (error) {
      if (!memory.failed) {
        memory.failed = true;
        if (root.console && root.console.warn) root.console.warn("[dsh-whale-moe] presenter disabled after error:", error);
      }
      root.__dshWhaleMoeDebug = { state: "hidden", pose: null, line: "", view: memory.view, failed: true, error: String(error) };
      if (observer) observer.disconnect();
      removeRoot();
      if (doc.body) doc.body.removeAttribute(VIEW_ATTR);
    }
  }

  function reconcile() {
    if (!doc.body) return;
    var view = detectView();
    var now = Date.now();
    if (!growth) loadGrowth();
    syncCompanionAchievements(now);
    refreshQuestsIfNeeded(now);
    if (!memory.lastGrowthTick) { memory.lastGrowthTick = now; applyGrowth({ type: "signin" }, now, 0); applyQuestSignal("signin", 1); syncWeekSignin(now); maybeFestival(now); }
    else if (now - memory.lastGrowthTick >= 60000) {
      var deltaMin = (now - memory.lastGrowthTick) / 60000;
      memory.lastGrowthTick = now;
      applyGrowth({ type: "tick", deltaMin: deltaMin }, now, 0);
    }
    if (isNight(now)) doc.body.setAttribute("data-dsh-whale-night", "true");
    else doc.body.removeAttribute("data-dsh-whale-night");
    var codeNow = countVisible(SIGNAL_BANKS.code);
    if (codeNow > lastCodeCount) { addUsageStat("code", codeNow - lastCodeCount); applyQuestSignal("code", codeNow - lastCodeCount); }
    lastCodeCount = codeNow;
    var chatNow = countVisible(SIGNAL_BANKS.chat);
    if (chatNow > lastChatCount) {
      addUsageStat("messages", chatNow - lastChatCount);
      applyQuestSignal("messages", chatNow - lastChatCount);
      if (keywordsEnabled()) scheduleKeywordScan();
    }
    lastChatCount = chatNow;
    if (view !== memory.view) {
      memory.view = view;
      memory.viewChangedAt = now;
    }
    var signals = holdSignals(collectSignals(), now);
    var computed = core.computeState(memory.state, signals, now, Math.random);
    render(computed);
    weatherFxReconcile(computed);
    if (readPref("pet")) idleChatTick(now);
    refreshBalance(now);
    maybeAnnounceBalance(now);
    tickProactive(now, computed);
    if (readPref("pet")) {
      if (doc.body) doc.body.setAttribute(VIEW_ATTR, view);
      doc.documentElement.setAttribute(VIEW_ATTR, view);
    }
  }

  var KEYWORD_POSES = Object.freeze({
    kyun: "meme-kyun", omg: "meme-omg", doge: "meme-doge", sike: "meme-sike",
    worship: "meme-worship", peace: "meme-peace", doubt: "meme-doubt",
    wakuwaku: "meme-wakuwaku", smilepain: "meme-smile-pain", ojisan: "meme-ojisan",
    deploy: "work-deploy", meeting: "work-meeting", review: "work-review",
    bugtalk: "work-debug", ddl: "work-deadline", cake: "work-boss",
    slack: "work-slack-phone", crazy: "abstract", cheer: "bold", flag: "bold",
    tired: "work-sleep"
  });

  function scheduleKeywordScan() {
    root.__dshWhaleMoeKeywordScans = (root.__dshWhaleMoeKeywordScans || 0) + 1;
    if (keywordScanTimer) root.clearTimeout(keywordScanTimer);
    keywordScanTimer = root.setTimeout(function () {
      keywordScanTimer = null;
      root.__dshWhaleMoeKeywordRuns = (root.__dshWhaleMoeKeywordRuns || 0) + 1;
      var nodes = doc.querySelectorAll('[data-slot="conversation.chat.node"]');
      for (var i = nodes.length - 1; i >= 0; i -= 1) {
        var text = (nodes[i].textContent || "").slice(0, 2000);
        if (!text) continue;
        var id = core.matchKeyword(text, keywordsEnabled());
        root.__dshWhaleMoeKeywordMatched = id;
        if (!id) continue;
        var line = say("keyword", id);
        root.__dshWhaleMoeKeywordLine = line;
        if (KEYWORD_POSES[id]) showMood(KEYWORD_POSES[id], 3000, true);
        if (line) {
          addUsageStat("keywords", 1);
          applyQuestSignal("keyword", 1);
          showLine(line);
        }
        if (id === "thanks") {
          var out = applyGrowth({ type: "thanks" }, Date.now(), 0);
          if (out.unlocks.length) burst("🏅");
        }
        break;
      }
    }, 500);
  }

  var observer = null;
  var scheduled = false;
  function schedule() {
    root.__dshWhaleMoeScheduleCalls = (root.__dshWhaleMoeScheduleCalls || 0) + 1;
    root.__dshWhaleMoeScheduleSkipped = (root.__dshWhaleMoeScheduleSkipped || 0) + (scheduled || memory.failed ? 1 : 0);
    if (scheduled || memory.failed) return;
    scheduled = true;
    root.setTimeout(function () {
      scheduled = false;
      safeReconcile();
    }, DEBOUNCE_MS);
  }

  /* ---------- weather service (Open-Meteo, no key required) ---------- */
  var WEATHER_REFRESH_MIN = 30 * 60000;
  var WEATHER_REFRESH_MAX = 60 * 60000;
  var WEATHER_DATA_MS = 2 * 3600000;
  var recentLines = [];
  var weatherState = {
    city: readWeather("weatherCity"),
    key: readWeather("weatherKey"),
    coords: readCoords(),
    current: null,
    fetchedAt: 0,
    lastToldKind: "",
    nextRefreshAt: 0,
    retryAt: 0,
    status: ""
  };

  function readWeather(key) {
    try { return root.localStorage.getItem("whale-moe:" + key) || ""; } catch (e) { return ""; }
  }
  function readCoords() {
    try {
      var lat = root.localStorage.getItem("whale-moe:weatherLat");
      var lon = root.localStorage.getItem("whale-moe:weatherLon");
      if (lat === null || lon === null) return null;
      return { lat: Number(lat), lon: Number(lon) };
    } catch (e) { return null; }
  }
  function writeCoords(coords) {
    try {
      if (coords) {
        root.localStorage.setItem("whale-moe:weatherLat", String(coords.lat));
        root.localStorage.setItem("whale-moe:weatherLon", String(coords.lon));
      } else {
        root.localStorage.removeItem("whale-moe:weatherLat");
        root.localStorage.removeItem("whale-moe:weatherLon");
      }
    } catch (e) { /* storage unavailable */ }
  }

  function weatherJson(url, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      var timer = root.setTimeout(function () {
        if (ctrl) ctrl.abort();
        reject(new Error("weather timeout"));
      }, timeoutMs || 7000);
      root.fetch(url, { signal: ctrl ? ctrl.signal : undefined, headers: { Accept: "application/json" } }).then(function (res) {
        if (!res.ok) throw new Error("weather http " + res.status);
        return res.json();
      }).then(function (json) {
        root.clearTimeout(timer);
        resolve(json);
      }).catch(function (error) {
        root.clearTimeout(timer);
        reject(error);
      });
    });
  }

  function weatherKeyParam() {
    var key = readWeather("weatherKey").trim();
    return key ? "&apikey=" + encodeURIComponent(key) : "";
  }

  function geocodeCity(city) {
    var url = "https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(city) + "&count=1&language=zh&format=json" + weatherKeyParam();
    return weatherJson(url, 8000).then(function (json) {
      if (!json || !json.results || !json.results.length) throw new Error("city not found");
      return { lat: Number(json.results[0].latitude), lon: Number(json.results[0].longitude), name: json.results[0].name || city };
    });
  }

  function fetchWeather(city, key) {
    var useCity = (city || readWeather("weatherCity")).trim();
    if (!useCity) return Promise.reject(new Error("no city"));
    var cached = weatherState.coords;
    var coordsP = cached ? Promise.resolve(cached) : geocodeCity(useCity);
    return coordsP.then(function (coords) {
      weatherState.coords = coords;
      writeCoords(coords);
      var url = "https://api.open-meteo.com/v1/forecast?latitude=" + coords.lat + "&longitude=" + coords.lon + "&current=temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m&timezone=auto" + weatherKeyParam();
      return weatherJson(url, 8000).then(function (json) {
        if (!json || !json.current) throw new Error("no current weather");
        weatherState.current = {
          temp: Number(json.current.temperature_2m),
          code: String(json.current.weather_code),
          wind: Number(json.current.wind_speed_10m || 0),
          humidity: Number(json.current.relative_humidity_2m || 0)
        };
        weatherState.fetchedAt = Date.now();
        weatherState.retryAt = 0;
        weatherState.nextRefreshAt = weatherState.fetchedAt + WEATHER_REFRESH_MIN + Math.floor(Math.random() * (WEATHER_REFRESH_MAX - WEATHER_REFRESH_MIN));
        weatherState.status = "ok";
        schedule();
        return weatherState.current;
      });
    });
  }

  function weatherEnsure(force) {
    var now = Date.now();
    var city = readWeather("weatherCity").trim();
    if (!city) return Promise.resolve(null);
    if (weatherState.city !== city || weatherState.key !== readWeather("weatherKey")) {
      weatherState.city = city;
      weatherState.key = readWeather("weatherKey");
      weatherState.coords = null;
      writeCoords(null);
    }
    var fresh = weatherState.current && now - weatherState.fetchedAt < WEATHER_DATA_MS;
    if (force || (!fresh && now >= weatherState.nextRefreshAt && now >= weatherState.retryAt)) {
      return fetchWeather(city).catch(function () {
        weatherState.status = "error";
        weatherState.retryAt = now + 60 * 60000;
        return null;
      });
    }
    return Promise.resolve(weatherState.current);
  }

  function weatherSummary() {
    if (!weatherState.current) return null;
    var w = core.weatherText(weatherState.current.code);
    return { temp: weatherState.current.temp, emoji: w.emoji, label: w.label, kind: w.kind, wind: weatherState.current.wind };
  }

  function weatherLine(now, counter) {
    var summary = weatherSummary();
    if (!summary) return "";
    var line = core.pickDialogueAvoidRecent("weather", summary.kind, counter || 0, Math.random, recentLines);
    if (!line) return "";
    var tail = " · 现在 " + Math.round(summary.temp) + "°C " + summary.label;
    return line + tail;
  }

  function weatherChangedSinceTold() {
    var summary = weatherSummary();
    return summary && summary.kind !== weatherState.lastToldKind;
  }

  root.__dshWhaleMoeWeather = weatherState;
  root.DshWhaleMoeWeatherTest = function (city, key) {
    var useCity = (city || readWeather("weatherCity")).trim();
    if (!useCity) return Promise.reject(new Error("请先填写城市"));
    var beforeCoords = weatherState.coords;
    var beforeKey = weatherState.key;
    if (key !== undefined && key !== null) {
      try { root.localStorage.setItem("whale-moe:weatherKey", String(key)); } catch (e) {}
    }
    weatherState.coords = null;
    return fetchWeather(useCity, key || "").then(function () {
      var s = weatherSummary();
      return "✅ 已连通：" + useCity + " " + Math.round(s.temp) + "°C " + s.label;
    }).catch(function (error) {
      weatherState.coords = beforeCoords;
      weatherState.key = beforeKey;
      throw error;
    });
  };

  /* ---------- weather visual fx (gated canvas layer) ----------
     rAF 门控例外(相对文件头 "no ambient rAF" 约定):
     仅在 motion/flash kind 激活 && 特效开关开 && 城市已填 && 天气新鲜(<2h)
     && 非 forced-colors && 非 reduced-motion && 页面可见时运行;
     任一条件翻转即 weatherFxStop() 取消循环并摘除节点,不养常驻循环。 */

  var WEATHER_FX_PARTICLE_MAX = 160;
  var weatherFxState = {
    canvas: null, ctx: null, rafId: 0, kind: "", mode: "", intensity: 1,
    particles: [], lastFrame: 0, nextFlashAt: 0, flashUntil: 0,
    running: false, busy: false, staticOnly: false, dpr: 1, frameMs: 0
  };

  function forcedColorsActive() {
    try { return root.matchMedia("(forced-colors: active)").matches; } catch (e) { return false; }
  }
  function weatherFxCurrent() {
    if (!weatherState.current) return null;
    return core.weatherFx(weatherState.current.code, weatherState.current.temp, weatherState.current.wind);
  }
  function weatherFxGate(computed) {
    var enabled = readPref("weatherFx")
      && readWeather("weatherCity").trim().length > 0
      && weatherState.current
      && Date.now() - weatherState.fetchedAt < WEATHER_DATA_MS
      && !forcedColorsActive();
    var staticOnly = false;
    if (enabled && motionReduced()) { staticOnly = true; }
    var busy = !!(computed && BUSY_STATES[computed.state] === 1);
    return { enabled: enabled, busy: busy, staticOnly: staticOnly };
  }
  function ensureFxLayer() {
    var existing = doc.querySelector("[data-dsh-whale-weather-fx]");
    if (existing) {
      weatherFxState.canvas = existing;
      weatherFxState.ctx = existing.getContext("2d");
      return existing;
    }
    var canvas = doc.createElement("canvas");
    canvas.setAttribute("data-dsh-whale-weather-fx", "true");
    doc.body.appendChild(canvas);
    weatherFxState.canvas = canvas;
    weatherFxState.ctx = canvas.getContext("2d");
    return canvas;
  }
  function weatherFxSize() {
    var canvas = weatherFxState.canvas;
    if (!canvas || !weatherFxState.ctx) return;
    var dpr = Math.min(root.devicePixelRatio || 1, 1.5);
    var w = root.innerWidth;
    var h = root.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    weatherFxState.dpr = dpr;
  }
  function weatherFxSeedParticles(spec) {
    var pool = [];
    var count = Math.min(WEATHER_FX_PARTICLE_MAX, spec.count | 0);
    for (var i = 0; i < count; i += 1) {
      pool.push({
        x: Math.random() * root.innerWidth,
        y: Math.random() * root.innerHeight,
        phase: Math.random() * Math.PI * 2,
        speed: spec.speed * (0.85 + Math.random() * 0.3),
        length: spec.length || 0,
        size: spec.size || 2,
        opacity: spec.opacity * (0.7 + Math.random() * 0.5)
      });
    }
    return pool;
  }
  function weatherFxDrawStatic(spec) {
    var ctx = weatherFxState.ctx;
    var w = weatherFxState.canvas.width;
    var h = weatherFxState.canvas.height;
    var dpr = weatherFxState.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, root.innerWidth, root.innerHeight);
    var tint = spec.tint || "";
    if (tint === "dim") {
      ctx.fillStyle = "rgba(120,130,150," + (spec.opacity || 0.05) + ")";
      ctx.fillRect(0, 0, root.innerWidth, root.innerHeight);
    } else if (tint === "warm") {
      ctx.fillStyle = "rgba(255,190,110," + (spec.opacity || 0.05) + ")";
      ctx.fillRect(0, 0, root.innerWidth, root.innerHeight);
    } else if (tint === "frost") {
      var grad = ctx.createRadialGradient(root.innerWidth / 2, root.innerHeight / 2, Math.min(w, h) / 4, root.innerWidth / 2, root.innerHeight / 2, Math.max(w, h) / 2);
      grad.addColorStop(0, "rgba(200,220,255,0)");
      grad.addColorStop(1, "rgba(200,220,255," + (spec.opacity || 0.1) + ")");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, root.innerWidth, root.innerHeight);
    }
  }
  function weatherFxDrawMotion(spec, ts, dim) {
    var ctx = weatherFxState.ctx;
    var w = root.innerWidth;
    var h = root.innerHeight;
    var dpr = weatherFxState.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var kind = weatherFxState.kind;
    var busyDim = dim || 1;
    for (var i = 0; i < weatherFxState.particles.length; i += 1) {
      var p = weatherFxState.particles[i];
      var drift = spec.drift || 0;
      if (kind === "rain") {
        p.y += p.speed / 60;
        p.x += (spec.windDrift || 0) * 0.4 + Math.sin(p.phase) * 2;
        if (p.y > h + 20) { p.y = -20; p.x = Math.random() * w; }
        ctx.strokeStyle = "rgba(180,200,230," + (p.opacity * busyDim) + ")";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - 2, p.y - (p.length || 14));
        ctx.stroke();
      } else if (kind === "snow") {
        p.y += p.speed / 60;
        p.x += Math.sin(p.phase + ts / 800) * drift / 30;
        if (p.y > h + 10) { p.y = -10; p.x = Math.random() * w; }
        ctx.fillStyle = "rgba(255,255,255," + (p.opacity * busyDim) + ")";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size || 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === "wind") {
        p.x += p.speed / 60;
        p.y += Math.sin(p.phase) * 0.6;
        if (p.x > w + 160) { p.x = -160; p.y = Math.random() * h; }
        ctx.strokeStyle = "rgba(220,230,245," + (p.opacity * busyDim) + ")";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - (p.length || 60), p.y + 2);
        ctx.stroke();
      } else if (kind === "fog" || kind === "hot") {
        p.x += p.speed / 60;
        if (p.x > w + 200) { p.x = -200; p.y = Math.random() * h; }
        var gradX = p.x;
        var grad = ctx.createLinearGradient(gradX - 160, 0, gradX + 160, 0);
        var color = kind === "hot" ? "255,220,160" : "225,230,240";
        grad.addColorStop(0, "rgba(" + color + ",0)");
        grad.addColorStop(0.5, "rgba(" + color + "," + (p.opacity * busyDim) + ")");
        grad.addColorStop(1, "rgba(" + color + ",0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }
    }
  }
  function weatherFxLoop(ts) {
    if (doc.hidden) { weatherFxStop(); return; }
    var spec = weatherFxCurrent();
    var gate = weatherFxGate(memory.state);
    if (!gate.enabled || !spec) { weatherFxStop(); return; }
    var dim = gate.busy ? 0.6 : 1;
    var intensity = gate.busy ? Math.max(1, spec.intensity - 1) : spec.intensity;
    var now = Date.now();
    if (spec.mode === "static" || gate.staticOnly) {
      if (weatherFxState.staticOnly !== true) {
        weatherFxState.staticOnly = true;
        weatherFxDrawStatic({ tint: spec.params.tint, opacity: spec.params.opacity * dim });
      }
    } else {
      weatherFxState.staticOnly = false;
      weatherFxDrawMotion(spec.params, now, dim);
      if (spec.kind === "thunder" && spec.params.flash) {
        if (!weatherFxState.nextFlashAt) weatherFxState.nextFlashAt = now + spec.params.flash.minMs + Math.random() * (spec.params.flash.maxMs - spec.params.flash.minMs);
        if (now >= weatherFxState.nextFlashAt && now >= weatherFxState.flashUntil) {
          weatherFxState.flashUntil = now + 140;
          weatherFxState.nextFlashAt = now + spec.params.flash.minMs + Math.random() * (spec.params.flash.maxMs - spec.params.flash.minMs);
        }
        if (now < weatherFxState.flashUntil) {
          var ctx = weatherFxState.ctx;
          ctx.setTransform(weatherFxState.dpr, 0, 0, weatherFxState.dpr, 0, 0);
          ctx.fillStyle = "rgba(255,255,255," + (spec.params.flash.opacity * dim) + ")";
          ctx.fillRect(0, 0, root.innerWidth, root.innerHeight);
        }
      }
    }
    weatherFxState.rafId = root.requestAnimationFrame(weatherFxLoop);
  }
  function weatherFxStart(spec) {
    if (weatherFxState.running && weatherFxState.kind === spec.kind && weatherFxState.intensity === spec.intensity) return;
    weatherFxStop();
    ensureFxLayer();
    weatherFxSize();
    weatherFxState.kind = spec.kind;
    weatherFxState.mode = spec.mode;
    weatherFxState.intensity = spec.intensity;
    weatherFxState.particles = (spec.mode === "motion") ? weatherFxSeedParticles(spec.params) : [];
    weatherFxState.staticOnly = false;
    weatherFxState.running = true;
    weatherFxState.lastFrame = Date.now();
    weatherFxState.rafId = root.requestAnimationFrame(weatherFxLoop);
  }
  function weatherFxStop() {
    if (weatherFxState.rafId) { root.cancelAnimationFrame(weatherFxState.rafId); weatherFxState.rafId = 0; }
    weatherFxState.running = false;
    weatherFxState.particles = [];
    weatherFxState.nextFlashAt = 0;
    weatherFxState.flashUntil = 0;
    var nodes = doc.querySelectorAll("[data-dsh-whale-weather-fx]");
    for (var i = 0; i < nodes.length; i += 1) nodes[i].remove();
    weatherFxState.canvas = null;
    weatherFxState.ctx = null;
  }
  function weatherFxReconcile(computed) {
    var gate = weatherFxGate(computed);
    var spec = weatherFxCurrent();
    if (!gate.enabled || !spec) { weatherFxStop(); return; }
    if (!weatherFxState.running || weatherFxState.kind !== spec.kind || weatherFxState.intensity !== spec.intensity) {
      weatherFxStart(spec);
    }
    if (weatherFxState.busy !== gate.busy) weatherFxState.busy = gate.busy;
  }
  root.__dshWhaleMoeWeatherFxDebug = {
    get running() { return weatherFxState.running; },
    get kind() { return weatherFxState.kind; },
    get intensity() { return weatherFxState.intensity; },
    get busy() { return weatherFxState.busy; },
    get particles() { return weatherFxState.particles.length; }
  };

  /* ---------- work speech scheduler（工作态台词两档，issue #24） ----------

     工作态（thinking / tool / success / failure）原来每跳一次状态就弹一句：一个十几分钟的
     长任务能刷几十条，而且内容全部来自固定语料，与正在做的事无关。现在改成两档 + 一个随机
     冷却窗口，窗口之内只允许说一句：

       · 话痨 chatty（默认）：15–40 秒
       · 安静 quiet：90–240 秒

     空闲时的问候 / 天气 / 话题闲聊（idleChatTick）完全不受影响；总开关「台词气泡」优先级
     最高，关掉就一句都不说。窗口内先通过的那条会把 nextAt 推后，因此同一次状态跳变里的
     第二条会被自然挡住，不需要额外去重逻辑。 */
  var WORK_SPEECH_MODE_CHATTY = "chatty";
  var WORK_SPEECH_MODE_QUIET = "quiet";
  var WORK_SPEECH_WINDOWS = { chatty: [15000, 40000], quiet: [90000, 240000] };
  var workSpeech = { mode: "", nextAt: 0, lastAt: 0 };

  function workSpeechMode() {
    return readPrefText("workSpeech", WORK_SPEECH_MODE_CHATTY) === WORK_SPEECH_MODE_QUIET ? WORK_SPEECH_MODE_QUIET : WORK_SPEECH_MODE_CHATTY;
  }
  function workSpeechWindow(mode) {
    return WORK_SPEECH_WINDOWS[mode] || WORK_SPEECH_WINDOWS[WORK_SPEECH_MODE_CHATTY];
  }
  function workSpeechAllowed(now, mode, rand) {
    var chosen = mode === WORK_SPEECH_MODE_QUIET ? WORK_SPEECH_MODE_QUIET : WORK_SPEECH_MODE_CHATTY;
    /* 切档立即生效：清掉上一档遗留的等待窗口，否则从「安静」切回「话痨」要干等几分钟。 */
    if (workSpeech.mode !== chosen) { workSpeech.mode = chosen; workSpeech.nextAt = 0; }
    if (now < workSpeech.nextAt) return false;
    var span = workSpeechWindow(chosen);
    var roll = typeof rand === "function" ? rand() : Math.random();
    workSpeech.nextAt = now + span[0] + Math.floor(roll * (span[1] - span[0]));
    workSpeech.lastAt = now;
    return true;
  }
  /* 工作态取词：thinking / tool 优先按当前任务话题取（与 idleChatTick 同一套组合），
     成功 / 出错仍用各自语料——那两句带信息量，不该被话题化掉。 */
  function pickWorkSpeechLine(state) {
    if (!readPref("chat")) return "";
    if (state === "thinking" || state === "tool") {
      var topic = latestTaskTopic();
      if (topic && topic !== "general") {
        var topicLine = core.pickDialogueAvoidRecent("context", topic, 0, Math.random, recentLines);
        if (topicLine) return topicLine;
      }
      return say("work", state === "tool" ? "tool" : "thinking");
    }
    if (state === "failure") return say("work", memory.failureStreak >= 3 ? "gentle" : "failure");
    if (state === "success") return say("work", "success");
    return "";
  }

  /* ---------- idle chat scheduler (5-8 min, context-aware) ---------- */
  var IDLE_CHAT_MIN = 5 * 60000;
  var IDLE_CHAT_MAX = 8 * 60000;
  var GREET_GAP_MS = 3 * 3600000;
  var idleChat = {
    nextAt: Date.now() + IDLE_CHAT_MIN + Math.floor(Math.random() * (IDLE_CHAT_MAX - IDLE_CHAT_MIN)),
    lastGreetAt: -Infinity,
    lastGreetBucket: ""
  };

  function rememberLine(line) {
    if (!line) return;
    recentLines.push(line);
    if (recentLines.length > 12) recentLines.shift();
  }

  function latestTaskTopic() {
    try {
      var nodes = doc.querySelectorAll('[data-slot="conversation.chat.node"]');
      if (!nodes.length) return "general";
      var last = nodes[nodes.length - 1];
      var text = (last.textContent || "").slice(0, 1200);
      return core.classifyTask(text);
    } catch (e) { return "general"; }
  }

  function bubbleFree() {
    try {
      var bubble = doc.querySelector("[data-dsh-whale-bubble]");
      return !bubble || bubble.hidden || !(bubble.textContent || "").trim();
    } catch (e) { return true; }
  }

  function showChatLine(line) {
    if (!line) return;
    rememberLine(line);
    showLine(line);
  }

  /* ── 余额关心（v1.6.0）────────────────────────────────────────────────
     数据来自本机余额代理（dsh-statusbar 的 balance-proxy，默认 3020）。
     代理只监听 127.0.0.1、不回显密钥，上游请求在服务端完成，因此浏览器侧
     依然只访问本机，不违背「无外部请求」的承诺。
     默认关闭；代理未运行或取不到数据时静默失败，不弹错、不刷日志。 */
  var BALANCE_ENDPOINT = "http://127.0.0.1:3020/balance";
  var BALANCE_POLL_MS = 60000;           /* 与代理侧缓存时长对齐 */
  var BALANCE_ANNOUNCE_MS = 30 * 60 * 1000;
  var BALANCE_CALM_ANNOUNCE_MS = 6 * 60 * 60 * 1000;  /* 充裕时几乎不提 */
  var balanceState = {
    at: 0, ok: false, amount: null, currency: "CNY",
    tier: "unknown", announcedAt: 0, pending: false
  };

  function balanceEnabled() {
    try { return root.localStorage.getItem("whale-moe:balance") === "1"; } catch (e) { return false; }
  }

  function applyBalancePayload(data) {
    if (!data || data.ok !== true) { balanceState.ok = false; return; }
    var list = data.balances;
    if (!list || !list.length) { balanceState.ok = false; return; }
    var b = core.pickBalanceAccount(list, "CNY") || {};
    var amount = Number(b.totalBalance);
    if (!isFinite(amount)) { balanceState.ok = false; return; }
    balanceState.ok = true;
    balanceState.amount = amount;
    balanceState.currency = b.currency || "CNY";
    balanceState.tier = core.balanceTier(amount);
    root.__dshWhaleMoeBalance = {
      ok: true, amount: amount,
      currency: balanceState.currency,
      tier: balanceState.tier
    };
    /* 沿用既有的低余额通道（立绘 + 成就），只是判定改由真实金额得出 */
    if (balanceState.tier === "critical" || balanceState.tier === "empty") {
      try { root.localStorage.setItem("dsh.balance.low", "1"); } catch (e) { /* ignore */ }
    } else {
      try { root.localStorage.removeItem("dsh.balance.low"); } catch (e) { /* ignore */ }
    }
  }

  function refreshBalance(now) {
    if (!balanceEnabled()) return;
    if (balanceState.pending) return;
    if (now - balanceState.at < BALANCE_POLL_MS) return;
    balanceState.at = now;
    balanceState.pending = true;
    var done = function () { balanceState.pending = false; };
    try {
      root.fetch(BALANCE_ENDPOINT, { cache: "no-store", credentials: "omit" })
        .then(function (res) {
          if (!res || !res.ok) throw new Error("balance-unavailable");
          return res.json();
        })
        .then(function (data) { applyBalancePayload(data); done(); })
        .catch(function () { balanceState.ok = false; done(); });
    } catch (e) {
      balanceState.ok = false;
      done();
    }
  }

  /* 播报：只在待机时开口，充裕时极少提，避免变成噪音。 */
  function maybeAnnounceBalance(now) {
    if (!balanceEnabled() || !balanceState.ok) return false;
    if (memory.state.state !== "idle" || !bubbleFree()) return false;
    var tier = balanceState.tier;
    if (tier === "unknown") return false;
    var gap = (tier === "good" || tier === "rich") ? BALANCE_CALM_ANNOUNCE_MS : BALANCE_ANNOUNCE_MS;
    if (now - balanceState.announcedAt < gap) return false;
    var line = core.pickDialogue("balance", tier, 0, Math.random);
    if (!line) return false;
    balanceState.announcedAt = now;
    showChatLine(line);
    return true;
  }

  /* ── 素材预加载（v1.6.0）──────────────────────────────────────────────
     立绘 90+ 张，冷启动后第一次切到冷门姿势会有一帧空白或迟滞。
     策略：首屏只预载最常用的几张，其余在空闲时段每隔 120ms 取一张，
     避免一次性发起几十个请求抢带宽。失败静默，不影响正常显示。 */
  var POSE_PRELOAD_CORE = ["idle-cute", "running", "success", "failure", "thinking"];
  var POSE_PRELOAD_EXTRA = [
    "work-deploy", "work-meeting", "work-review", "work-debug", "work-deadline",
    "work-boss", "work-slack-phone", "work-sleep", "work-idea", "work-celebrate",
    "balance-low", "waiting", "curious", "blush", "eat", "joy"
  ];
  var preloadState = { core: false, rest: false, seen: null };

  function poseUrl(name) {
    if (!name) return "";
    return ASSET_ROOT + "dsh-whale-state-" + name + ".webp" + POSE_VERSION;
  }

  function preloadPose(name) {
    if (!name) return;
    if (!preloadState.seen) preloadState.seen = {};
    if (preloadState.seen[name]) return;
    preloadState.seen[name] = 1;
    try {
      var img = new Image();
      if ("decoding" in img) img.decoding = "async";
      img.src = poseUrl(name);
    } catch (e) { /* 预取失败无所谓，正常显示路径仍会加载 */ }
  }

  function preloadCore() {
    if (preloadState.core) return;
    preloadState.core = true;
    for (var i = 0; i < POSE_PRELOAD_CORE.length; i += 1) preloadPose(POSE_PRELOAD_CORE[i]);
  }

  function preloadRest() {
    if (preloadState.rest) return;
    preloadState.rest = true;
    var names = POSE_PRELOAD_EXTRA.slice();
    try {
      var poses = (core && core.POSES) || {};
      for (var k in poses) {
        if (!Object.prototype.hasOwnProperty.call(poses, k)) continue;
        var v = poses[k];
        if (typeof v !== "string") continue;
        if (names.indexOf(v) === -1) names.push(v);
      }
    } catch (e) { /* 取不到就只预热内置的额外列表 */ }
    var idx = 0;
    var step = function () {
      if (idx >= names.length) return;
      preloadPose(names[idx]);
      idx += 1;
      root.setTimeout(step, 120);
    };
    root.setTimeout(step, 600);
  }

  function schedulePreload() {
    preloadCore();
    var kick = function () { preloadRest(); };
    if (typeof root.requestIdleCallback === "function") {
      try { root.requestIdleCallback(function () { root.setTimeout(kick, 1200); }, { timeout: 5000 }); return; } catch (e) { /* fall through */ }
    }
    root.setTimeout(kick, 2500);
  }

  /* ── 主动关怀（v1.8.0）────────────────────────────────────────────────
     四条触发线：久坐、深夜、卡住、回来。铁律是"陪着，不是指挥"——
     工作态绝不插嘴，问候类仍遵守深夜免打扰（深夜劝休息属于关怀，保留）。 */
  var PROACTIVE = Object.freeze({
    longWorkMs: 25 * 60 * 1000,
    nightWorkMs: 10 * 60 * 1000,
    stuckMs: 8 * 60 * 1000,
    awayMs: 3 * 60 * 1000,
    minGapMs: 15 * 60 * 1000
  });
  var proactiveState = {
    lastAt: 0, lastKind: "", awayAt: 0,
    busySince: 0, stuckSince: 0, lastSignature: ""
  };

  function proactiveEnabled() {
    try { return root.localStorage.getItem("whale-moe:proactive") !== "0"; } catch (e) { return true; }
  }

  function isLateNightHours(now) {
    var h = new Date(now).getHours();
    return h >= 23 || h < 6;
  }

  function sayProactive(kind, now) {
    if (!proactiveEnabled()) return false;
    if (now - proactiveState.lastAt < PROACTIVE.minGapMs) return false;
    if (memory.state.state !== "idle" || !bubbleFree()) return false;
    var line = core.pickDialogue("proactive", kind, 0, Math.random);
    if (!line) return false;
    proactiveState.lastAt = now;
    proactiveState.lastKind = kind;
    showChatLine(line);
    return true;
  }

  function tickProactive(now, computed) {
    if (!proactiveEnabled()) return;
    var busy = BUSY_STATES[computed.state] === 1;
    if (busy) {
      if (!proactiveState.busySince) proactiveState.busySince = now;
    } else {
      /* 转入待机：连续忙碌够久就说一句，说完即清零避免反复 */
      if (proactiveState.busySince && now - proactiveState.busySince > PROACTIVE.longWorkMs) {
        proactiveState.busySince = 0;
        sayProactive("long-work", now);
        return;
      }
      proactiveState.busySince = 0;
    }
    /* 深夜关怀：正在忙，且已过 23 点或凌晨 */
    if (busy && isLateNightHours(now) && proactiveState.busySince &&
        now - proactiveState.busySince > PROACTIVE.nightWorkMs) {
      if (sayProactive("late-night", now)) proactiveState.busySince = now;
      return;
    }
    /* 卡住：同一状态长时间没有推进 */
    var sig = computed.state + "|" + (memory.view || "");
    if (sig !== proactiveState.lastSignature) {
      proactiveState.lastSignature = sig;
      proactiveState.stuckSince = now;
    } else if (computed.state !== "idle" && proactiveState.stuckSince &&
               now - proactiveState.stuckSince > PROACTIVE.stuckMs) {
      proactiveState.stuckSince = now;
      sayProactive("stuck", now);
    }
  }

  function watchComeback() {
    doc.addEventListener("visibilitychange", function () {
      if (doc.hidden) {
        proactiveState.awayAt = Date.now();
        return;
      }
      var away = proactiveState.awayAt ? Date.now() - proactiveState.awayAt : 0;
      proactiveState.awayAt = 0;
      if (away > PROACTIVE.awayMs) {
        /* 稍等一下再说，避免页面刚恢复就抢话 */
        root.setTimeout(function () { sayProactive("welcome-back", Date.now()); }, 1200);
      }
    });
  }

  /* ── 无障碍（v1.8.0）──────────────────────────────────────────────────
     桌宠默认是纯装饰（aria-hidden），不给读屏用户添噪音。开启「无障碍」后：
     可 Tab 聚焦、Enter/Space 摸头、方向键微调位置，并用 aria-live 播报状态。
     默认关闭，开启与否都不影响她对其他人的表现。 */
  function a11yEnabled() {
    try { return root.localStorage.getItem("whale-moe:a11y") === "1"; } catch (e) { return false; }
  }

  function applyA11y(node) {
    if (!node) return;
    if (a11yEnabled()) {
      node.removeAttribute("aria-hidden");
      node.setAttribute("role", "button");
      node.setAttribute("tabindex", "0");
      node.setAttribute("aria-label", selfName() + "，按 Enter 摸头，方向键移动位置");
    } else {
      node.setAttribute("aria-hidden", "true");
      node.removeAttribute("role");
      node.removeAttribute("tabindex");
      node.removeAttribute("aria-label");
    }
  }

  function ensureLiveRegion(rootNode) {
    if (!rootNode || rootNode.querySelector("[data-dsh-whale-live]")) return;
    var live = doc.createElement("div");
    live.setAttribute("data-dsh-whale-live", "true");
    live.setAttribute("aria-live", "polite");
    live.setAttribute("aria-atomic", "true");
    live.style.cssText = "position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0";
    rootNode.appendChild(live);
  }

  function announceLive(text) {
    if (!a11yEnabled() || !text) return;
    var live = doc.querySelector("[data-dsh-whale-live]");
    if (live) live.textContent = String(text);
  }

  function onFrameKey(event) {
    if (!a11yEnabled()) return;
    var key = event.key;
    if (key === "Enter" || key === " " || key === "Spacebar") {
      event.preventDefault();
      addUsageStat("pat", 1);
      applyGrowth({ type: "pat" }, Date.now(), usageStats.pat);
      applyQuestSignal("pat", 1);
      burst("💗");
      showMood("blush", 2600, true);
      var line = say("interact", "pat");
      if (line) showLine(line);
      announceLive(selfName() + "被摸了摸头");
      return;
    }
    var step = event.shiftKey ? 40 : 12;
    var dx = key === "ArrowLeft" ? -step : (key === "ArrowRight" ? step : 0);
    var dy = key === "ArrowUp" ? -step : (key === "ArrowDown" ? step : 0);
    if (dx === 0 && dy === 0) return;
    event.preventDefault();
    var node = doc.querySelector("[data-dsh-whale-root]");
    if (!node) return;
    var width = node.getBoundingClientRect().width;
    var height = node.getBoundingClientRect().height;
    var left = parseFloat(node.style.left) || 0;
    var top = parseFloat(node.style.top) || 0;
    node.style.left = Math.round(clamp(left + dx, 8, Math.max(8, root.innerWidth - width - 8))) + "px";
    node.style.top = Math.round(clamp(top + dy, 8, Math.max(8, root.innerHeight - height - 8))) + "px";
    writeFloatPos(parseFloat(node.style.left), parseFloat(node.style.top));
  }

  /* ── 成长日记（v1.9.0）────────────────────────────────────────────────
     养成数据原本只能重置、不能回看。这里按时间记下关键节点（升级、羁绊、
     成就、首次互动），设置面板据此渲染一条时间线。只留在 localStorage，
     不上传；同一天同类事件只记一条，避免刷屏。 */
  var JOURNAL_MAX = 80;
  var JOURNAL_KEY = "whale-moe:journal";

  function readJournal() {
    try {
      var raw = root.localStorage.getItem(JOURNAL_KEY);
      if (!raw) return [];
      var list = JSON.parse(raw);
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }

  function writeJournal(list) {
    try {
      root.localStorage.setItem(JOURNAL_KEY, JSON.stringify(list.slice(-JOURNAL_MAX)));
    } catch (e) { /* 容量或隐私模式下失败都无所谓 */ }
  }

  function journalAdd(kind, text) {
    if (!text) return;
    var list = readJournal();
    var at = Date.now();
    var day = new Date(at).toDateString();
    for (var i = list.length - 1; i >= 0; i -= 1) {
      var e = list[i];
      if (e && e.kind === kind && e.text === text && new Date(e.at).toDateString() === day) return;
    }
    list.push({ at: at, kind: kind, text: text });
    writeJournal(list);
  }

  /* ── 主题适配（v1.9.0）────────────────────────────────────────────────
     跟随宿主明暗主题，只影响气泡/菜单这类 UI 元素，立绘本身不做滤镜，
     避免把画风改坏。识别不了时回落系统偏好。 */
  /* v2.2.0 适配桌面端：0.2.0-rc.2 的实际写入点（dsh-client-ui-theme/lib/index.js:55、
     dsh-client-ui-layout/lib/client.js:535-538）明暗只写在 <body> 的 data-ds-dark-theme 上，
     且**取值恒为空串**（存在=暗、不存在=亮，从不写 "true"/"false"）；<html> 上只有
     data-ds-theme-source（light|dark|system）。旧版 web 宿主的 data-theme / dark class /
     系统偏好全部保留为回落。 */
  function detectTheme() {
    try {
      var el = doc.documentElement;
      var body = doc.body;
      if (body && typeof body.hasAttribute === "function" && body.hasAttribute("data-ds-dark-theme")) return "dark";
      if (el && typeof el.hasAttribute === "function") {
        /* 兼容：若某版本把它写在 <html> 上（含 "true"/"false" 写法） */
        var dsDark = el.getAttribute("data-ds-dark-theme");
        if (dsDark !== null && dsDark !== "false") return "dark";
        var source = el.getAttribute("data-ds-theme-source");
        if (source === "dark" || source === "light") return source;
        var attr = el.getAttribute("data-theme") || el.getAttribute("data-dsh-theme") || el.getAttribute("data-ds-theme") || "";
        if (attr === "dark" || attr === "light") return attr;
        var cls = el.className;
        if (typeof cls === "string" && /(^|\s)dark(\s|$)/.test(cls)) return "dark";
      }
      if (root.matchMedia && root.matchMedia("(prefers-color-scheme: dark)").matches) return "dark";
    } catch (e) { /* ignore */ }
    return "light";
  }

  function applyTheme(node) {
    if (!node) return;
    node.setAttribute("data-wm-theme", detectTheme());
  }

  function maybeGreet(now) {
    if (now - idleChat.lastGreetAt < GREET_GAP_MS) return false;
    var bucket = core.greetBucket(new Date(now).getHours());
    if (bucket === "night") return false;
    idleChat.lastGreetAt = now;
    idleChat.lastGreetBucket = bucket;
    var line = core.pickDialogueAvoidRecent("greet", bucket, 0, Math.random, recentLines);
    var summary = weatherSummary();
    if (line && summary) line += " · 现在 " + Math.round(summary.temp) + "°C " + summary.label;
    showChatLine(line);
    return true;
  }

  function idleChatTick(now) {
    var city = readWeather("weatherCity").trim();
    var view = detectView();
    if (view === "settings" || memory.state.state !== "idle" || !readPref("chat") || !bubbleFree() || !readPref("pet")) return;
    if (now < idleChat.nextAt) return;

    idleChat.nextAt = now + IDLE_CHAT_MIN + Math.floor(Math.random() * (IDLE_CHAT_MAX - IDLE_CHAT_MIN));
    var line = "";
    var bucket = core.greetBucket(new Date(now).getHours());
    if (now - idleChat.lastGreetAt >= GREET_GAP_MS && bucket !== "night") {
      line = core.pickDialogueAvoidRecent("greet", bucket, 0, Math.random, recentLines);
      idleChat.lastGreetAt = now;
      idleChat.lastGreetBucket = bucket;
    } else if (city) {
      weatherEnsure(false).then(function () {
        if (memory.state.state !== "idle" || !bubbleFree() || !weatherChangedSinceTold()) return;
        var weatherNow = weatherLine(Date.now(), 0);
        if (weatherNow) {
          var summary = weatherSummary();
          weatherState.lastToldKind = summary ? summary.kind : "";
          var weatherPose = "";
          if (summary && weatherState.current) {
            var fxSpec = core.weatherFx(weatherState.current.code, weatherState.current.temp, weatherState.current.wind);
            var fxKind = fxSpec ? fxSpec.kind : summary.kind;
            if (fxKind === "rain") weatherPose = Math.random() < 0.3 ? "weather-rain-happy" : "weather-umbrella";
            else if (fxKind === "snow") weatherPose = "weather-snow";
            else if (fxKind === "cold") weatherPose = "weather-cold";
            else if (fxKind === "thunder") weatherPose = "weather-thunder";
            else if (fxKind === "hot") weatherPose = "daily-melt";
          }
          if (weatherPose) showMood(weatherPose, 6500, true);
          showChatLine(weatherNow);
        }
      });
    }
    if (!line) {
      var topic = latestTaskTopic();
      line = core.pickDialogueAvoidRecent("context", topic, 0, Math.random, recentLines);
    }
    if (!line && growth && growth.level >= 3 && Math.random() < 0.25) {
      var tier = core.moodTier(growth.mood);
      var bondEvent = growth.level >= 7 ? "l7" : (growth.level >= 5 ? "l5" : "l3");
      if (tier === "low") bondEvent = "low-mood";
      else if (tier === "high" && Math.random() < 0.5) bondEvent = "high-mood";
      line = core.pickDialogueAvoidRecent("bond", bondEvent, 0, Math.random, recentLines);
    }
    if (!line) {
      var memeBank = Math.random() < 0.5 ? "worker" : (Math.random() < 0.5 ? "slack" : "ddl");
      line = core.pickDialogueAvoidRecent("meme", memeBank, 0, Math.random, recentLines);
    }
    if (line) showChatLine(line);
  }

  root.__dshWhaleMoeIdleChat = idleChat;
  root.__dshWhaleMoeClaimQuest = claimQuestById;
  root.__dshWhaleMoeApplyBadge = applyBadge;
  root.__dshWhaleMoeMemoryState = function () { return memoryState; };

  function onUserActivity() {
    memory.lastInteractionAt = Date.now();
    schedule();
  }

  function start() {
    if (root.__dshWhaleMoeStarted) return;
    root.__dshWhaleMoeStarted = true;
    root.addEventListener("pointerdown", onUserActivity, true);
    root.addEventListener("keydown", onUserActivity, true);
    root.addEventListener("resize", schedule);
    root.addEventListener("storage", schedule);
    root.addEventListener("whale-moe-prefs-change", function (event) {
      var key = event && event.detail ? event.detail.key : "";
      if (key === "save-import") {
        /* 设置面板把存档写进 localStorage 后，表现层的内存副本必须重读，
           否则要刷新页面才看得到新等级/成就。 */
        loadGrowth();
        loadGameStats();
        loadUsageStats();
        reconcile();
        journalAdd("save", "导入了养成存档");
        showLine("存档已导入，鲸鱼娘还记得你。");
        return;
      }
      if (key === "growth-reset") {
        loadGrowth();
        loadGameStats();
        loadUsageStats();
        reconcile();
        return;
      }
      schedule();
    });
    root.addEventListener("visibilitychange", function () {
      if (doc.hidden) {
        if (gameOpen) { gamePausedFlag = true; gamePauseBadge(true, "hidden"); }
        weatherFxStop();
      } else {
        schedule();
      }
    });    try {
      fetch("https://suyihang15.com/assets/peek-calibration.json").then(function (r) { return r.json(); }).then(function (json) {
        root.__dshWhalePeekCalibration = json;
        schedule();
      }).catch(function () { /* fallback sizes */ });
    } catch (e) { /* fetch unavailable */ }
    if (!root.__dshWhaleMoeIdleTimer && !motionReduced()) {
      root.__dshWhaleMoeIdleTimer = root.setInterval(function () {
        var now = Date.now();
        var node = doc.querySelector("[data-dsh-whale-root]");
        if (node && memory.state.state === "idle") {
          /* 微动作：随机 18-28s 一次，幅度轻 */
          if (!memory.nextIdleMicroAt) memory.nextIdleMicroAt = now + 18000 + Math.floor(Math.random() * 10000);
          if (now >= memory.nextIdleMicroAt) {
            memory.nextIdleMicroAt = now + 18000 + Math.floor(Math.random() * 10000);
            var motionNode = node.querySelector("[data-dsh-whale-motion]");
            if (motionNode && !layerState.pendingSwap) {
              var cls = Math.random() < 0.5 ? "dsh-whale-hop" : "dsh-whale-squint";
              motionNode.classList.remove("dsh-whale-hop", "dsh-whale-squint");
              void motionNode.offsetWidth;
              motionNode.classList.add(cls);
              root.setTimeout(function () { motionNode.classList.remove("dsh-whale-hop", "dsh-whale-squint"); }, 900);
            }
          }
          /* 大动作：随机 35-60s 一次，无固定顺序，每张停留 4.2-5.8s。
             D7: 复活低频毒舌(teasing)——仅非工作台视图、待机态、按
             TEASE_CHANCE 概率触发，不进入状态机，工作态稳定规则不受影响。 */
          if (!memory.nextIdleActionAt) memory.nextIdleActionAt = now + 35000 + Math.floor(Math.random() * 25000);
          if (now >= memory.nextIdleActionAt) {
            memory.nextIdleActionAt = now + 35000 + Math.floor(Math.random() * 25000);
            var teasingView = detectView() !== "workbench";
            if (teasingView && Math.random() < core.TEASE_CHANCE * 4) {
              showMood("teasing", 3200, true);
              if (readPref("chat")) {
                var teaseLine = say("interact", "tease");
                if (teaseLine) showChatLine(teaseLine);
              }
            } else {
              showMood(IDLE_ACTION_POOL[Math.floor(Math.random() * IDLE_ACTION_POOL.length)], 4200 + Math.floor(Math.random() * 1600), true);
            }
          }
        }
        /* 工作状态保持 running 姿势稳定，不再随机切工作小剧场；
           低余额提示也只在不忙时露脸，免得打断工作态。 */
        try {
          var low = root.localStorage.getItem("dsh.balance.low") === "1";
          if (low && !BUSY_STATES[memory.state.state] && now - lastBalanceLowAt > 60000) {
            lastBalanceLowAt = now;
            showMood("balance-low", 5000, true);
          }
        } catch (e) { /* ignore */ }
        schedule();
      }, 3000);
    }
    root.addEventListener("dsh-whale-balance-low", function () {
      lastBalanceLowAt = Date.now();
      if (!BUSY_STATES[memory.state.state]) showMood("balance-low", 5000, true);
      if (growth && growth.achievements.indexOf("balance-low") === -1) {
        growth.achievements.push("balance-low");
        saveGrowth();
        announceUnlocks(["balance-low"]);
      }
    });
    var gazePending = false;
    root.addEventListener("pointermove", function (event) {
      if (gazePending || motionReduced()) return;
      var mode = readMode();
      if (mode !== "float" && mode !== "side") return;
      var node = doc.querySelector("[data-dsh-whale-root]");
      if (!node) return;
      gazePending = true;
      root.requestAnimationFrame(function () {
        gazePending = false;
        var rect = node.getBoundingClientRect();
        if (rect.width <= 1) return;
        var cx = rect.left + rect.width / 2;
        var cy = rect.top + rect.height / 2;
        var gx = clamp((event.clientX - cx) / Math.max(rect.width, 48) * 5, -4, 4);
        var gy = clamp((event.clientY - cy) / Math.max(rect.height, 48) * 4, -3, 3);
        node.style.setProperty("--wm-gaze-x", gx.toFixed(2) + "px");
        node.style.setProperty("--wm-gaze-y", gy.toFixed(2) + "px");
        node.style.setProperty("--wm-gaze-r", (gx * 0.3).toFixed(2) + "deg");
      });
    }, { passive: true });

    function init() {
      safeReconcile();
      observer = new root.MutationObserver(schedule);
      observer.observe(doc.documentElement, {
        attributes: true,
        childList: true,
        subtree: true
      });
    }
    if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init, { once: true });
    else init();
  }

  root.__dshWhaleMoeVersion = "2.5.3";
  root.__dshWhaleMoeDebug = { state: "boot", pose: null, line: "", view: "home" };
  start();
  schedulePreload();
  watchComeback();
})(typeof window === "undefined" ? null : window);
