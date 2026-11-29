/* data.js — 事实、模型参数与文案集中管理（对应方案附录 B / C / D / E）
   全局命名空间 window.YB；不使用 ES Modules，以便 file:// 双击运行。 */
(function (g) {
  'use strict';
  var YB = g.YB = g.YB || {};

  YB.util = {
    clamp: function (v, a, b) { return v < a ? a : (v > b ? b : v); },
    lerp: function (a, b, t) { return a + (b - a) * t; },
    easeOut: function (t) { return 1 - Math.pow(1 - t, 3); },
    rand: function (a, b) { return a + Math.random() * (b - a); },
    fmt: function (n) { return Math.round(n).toLocaleString('zh-CN'); },
    $: function (id) { return document.getElementById(id); }
  };

  /* 真实时间线（附录 B-2 / D-5）。2021 无公开精确数量，只切字幕、不编造计数。 */
  var TIMELINE = [
    { year: 2002, n: 4,     display: '4',       text: '苍山西坡 · 野外仅发现 4 株' },
    { year: 2008, n: 5,     display: '5',       text: '补发现第 5 株；村民寄来两三千粒种子' },
    { year: 2009, n: 1600,  display: '1,600',   text: '突破种子育苗，育出实生苗 1600 余株' },
    { year: 2016, n: 50000, display: '50,000',  text: '12 个分布点找到 577 株野生个体，培育 5 万株幼苗' },
    { year: 2021, n: 50000, captionOnly: true,  text: '移出云南省极小种群名录，列入国家二级保护' },
    { year: 2024, n: 60000, display: '60,000+', text: '人工繁育累计 6 万余株，多地野外回归' }
  ];

  /* 催芽参数：中科院昆明植物所专利 CN101595831B */
  var OPT = { chill: [3, 8], warm: [15, 20], months: [3.5, 4.5], germMax: 46 };
  var COND_W = [0.35, 0.40, 0.25];

  /* 吹气识别：内置示例权重，仅做推理、不做在线训练（F-4 决策 2） */
  var BLOW_W = [1.6, 2.2, 1.2, -1.9];

  /* 栖息地评分：5 特征加权模型；12 个候选点对应 2016 年调查的 12 个分布点 */
  var SITE_W = [0.30, 0.20, 0.25, 0.15, 0.10];
  var FEATURE_NAMES = ['海拔适宜', '阴坡', '近溪流', '郁闭度', '低人为干扰'];

  /* 可复现随机源 mulberry32：URL 加 ?seed=数字 即可固定本次的候选点与地形 */
  function makeRng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var clamp = YB.util.clamp;

  /* 基准坐标只决定分布范围；每次进入第三幕在其附近抖动 */
  var BASE_SITES = [
    [.12, .22], [.26, .16], [.38, .30], [.20, .44], [.48, .20], [.58, .34],
    [.70, .22], [.82, .36], [.34, .56], [.62, .62], [.78, .70], [.16, .72]
  ];
  var RIDGE_BASE = [
    [[.02,.30],[.14,.18],[.27,.26],[.39,.13],[.52,.24],[.64,.15],[.79,.27],[.92,.19],[.98,.32]],
    [[.02,.52],[.13,.42],[.26,.50],[.38,.36],[.51,.47],[.63,.38],[.76,.52],[.89,.43],[.98,.55]],
    [[.02,.76],[.16,.66],[.30,.74],[.44,.62],[.58,.73],[.71,.64],[.85,.76],[.98,.68]]
  ];

  function makeTerrain(rng) {
    var patches = [];
    for (var i = 0; i < 34; i++) patches.push([rng(), rng(), .08 + rng() * .10]);
    return {
      ridges: RIDGE_BASE.map(function (line) {
        return line.map(function (p) {
          return [clamp(p[0] + (rng() - .5) * .02, .01, .99),
                  clamp(p[1] + (rng() - .5) * .12, .06, .90)];
        });
      }),
      // 起点 + 两段贝塞尔的控制点与终点，共 7 个归一化坐标
      river: [
        [.05, .88],
        [.30 + (rng() - .5) * .16, .70 + (rng() - .5) * .16],
        [.45 + (rng() - .5) * .14, .82 + (rng() - .5) * .14],
        [.62 + (rng() - .5) * .14, .60 + (rng() - .5) * .16],
        [.78 + (rng() - .5) * .14, .42 + (rng() - .5) * .18],
        [.88 + (rng() - .5) * .12, .50 + (rng() - .5) * .16],
        [.97, .34]
      ],
      patches: patches
    };
  }

  /* 适宜生境数量：与「4 株母树 → 4 粒种子 → 4 个培养舱」呼应，每次进入第三幕随机抽 4 处 */
  var SUITABLE_COUNT = 4;
  var SITES = BASE_SITES.map(function (p, i) {
    var good = [2, 5, 7, 10].indexOf(i) >= 0;   // randomize 之前的占位状态
    return {
      id: i + 1, u: p[0], v: p[1],
      f: good ? [.95, .92, .96, .90, .94] : [.55, .45, .50, .60, .70],
      score: 0, best: good
    };
  });
  var currentSeed = null;

  function scoreSite(s) {
    s.score = s.f.reduce(function (sum, v, k) { return sum + v * SITE_W[k]; }, 0);
  }
  SITES.forEach(scoreSite);

  /* 每次进入第三幕：从 12 个候选点中随机抽 4 处作为适宜生境，重排特征、抖动位置与地形。
     只改变教学模拟数据；模型权重、真实事实与叙事推进完全不变。 */
  function randomize(seed) {
    currentSeed = seed >>> 0;
    var rng = makeRng(currentSeed);
    // 无放回抽样：同一个 seed 下，4 处适宜点的编号完全确定
    var pool = SITES.map(function (_, i) { return i; });
    var picked = [];
    for (var n = 0; n < SUITABLE_COUNT; n++) {
      var j = Math.floor(rng() * pool.length);
      picked.push(pool[j]);
      pool.splice(j, 1);
    }
    SITES.forEach(function (s, i) {
      s.u = clamp(BASE_SITES[i][0] + (rng() - .5) * .05, .08, .92);
      s.v = clamp(BASE_SITES[i][1] + (rng() - .5) * .05, .10, .90);
      var good = picked.indexOf(i) >= 0;
      if (good) {
        s.f = [0, 0, 0, 0, 0].map(function () { return .86 + rng() * .13; });
      } else {
        var weak1 = Math.floor(rng() * 5);
        var weak2 = (weak1 + 1 + Math.floor(rng() * 4)) % 5;
        s.f = [0, 0, 0, 0, 0].map(function (_, k) {
          return (k === weak1 || k === weak2) ? .16 + rng() * .34 : .52 + rng() * .34;
        });
      }
      s.best = good;
      scoreSite(s);
    });
    return {
      seed: currentSeed, terrain: makeTerrain(rng),
      suitableIds: picked.map(function (i) { return SITES[i].id; }).sort(function (a, b) { return a - b; }),
      suitableCount: SUITABLE_COUNT
    };
  }

  var REFERENCES = [
    ['国家林业和草原局转载新华社《"植物大熊猫"漾濞槭的新生》，2024-05-22', 'https://www.forestry.gov.cn/c/www/dzwzbh/564424.jhtml'],
    ['国家林业和草原局《漾濞槭：从无人知晓到"植物界的大熊猫"》', 'https://www.forestry.gov.cn/c/www/zhzs/654026.jhtml'],
    ['中国科学院昆明植物研究所转载新华社报道，2024-05-30', 'https://www.kib.ac.cn/xwxc/cmsm/202405/t20240530_7176174.html'],
    ['《人民日报》《漾濞槭重生记》2019-03-26（中科院昆明分院转载）', 'https://kmb.cas.cn/mtsm/201903/t20190326_5261748.html'],
    ['新华网 COP15《孙卫邦：极小种群物种漾濞槭的保护之路》2022-12-16', 'https://www.xinhuanet.com/2022-12/16/c_1310684336.htm'],
    ['中科院昆明植物所专利《珍稀濒危植物漾濞槭种子育苗和栽培方法》CN101595831B', 'https://patents.google.com/patent/CN101595831B/zh'],
    ['Flora of China / eFloras：Acer yangbiense, Vol. 11, p. 548', 'http://www.efloras.org/florataxon.aspx?flora_id=2&taxon_id=250084010'],
    ['科普中国《漾濞槭：从无人知晓到"植物界的大熊猫"》', 'https://cloud.kepuchina.cn/newSearch/imgText?id=7334020476201897984'],
    ['科普中国《饱经风霜，处境艰难，这种树正面临"团灭"风险》', 'https://www.kepuchina.cn/article/articleinfo?ar_id=87090&business_type=100'],
    ['大理州人民政府《苍山分局开展漾濞槭采种工作》', 'https://www.dali.gov.cn/dlzrmzf/c101533/pc/content/1970020198588190720/content_1970020198588190720.html'],
    ['漾濞彝族自治县人民政府《五年"绿"动，漾濞"金"生》', 'https://www.yangbi.gov.cn/ybxrmzf/c102199/pc/content/2070304085444186112/content_2070304085444186112.html'],
    ['技术参考：MDN Web Audio API / Canvas 2D clip() / getUserMedia', 'https://developer.mozilla.org/']
  ];

  var FACT = [
    '什么是极小种群野生植物？ 种群数量极少、随时面临灭绝风险的物种。一种植物消失，常会牵连 10–30 种依赖它的生物。',
    '漾濞槭做对了什么？ 2002 年野外仅发现 4 株。二十余年里，科研人员完成资源调查、人工辅助授粉、种子休眠打破、遗传多样性研究，再经就地保护、近地保护、迁地保护与野外回归，累计繁育苗木 6 万余株；2016 年还在 12 个分布点新发现 577 株野生个体。',
    '结束了吗？ 还没有。2021 年它因完成抢救性保护而移出云南省极小种群名录，同年列入国家二级重点保护野生植物，IUCN 仍评估为濒危（EN）。保护，是让每一个物种都能自己活下去。'
  ];

  /* 每幕开场语音提示：只说明「这一页要做什么操作」。
     固定语音由 edge-tts 预生成为 assets/voice/<幕>.mp3，运行时只播放本地文件、不联网；
     文件缺失时回落到浏览器本地语音合成。静音键 M 同时关闭。 */
  var VOICE_HINTS = {
    boot: '欢迎来到《从 4 到 6 万，一粒翅果的重生》。请点击开始故事，或按空格键进入第一幕。',
    s1: '第一幕，绝境下的呼救。请对着麦克风吹气，把四片翅果送过绝境；也可以点击画面或按空格键。',
    s2: '第二幕，数字温床。请用左右方向键调整层积温度和变温温度，按 Tab 切换滑条，调出催芽条件。',
    s3: '第三幕，野外回归。请移动鼠标或方向键控制扫描圈，在十二个候选分布点中找出并种下全部四处适宜生境。',
    s4: '第四幕，万木成林。请看数字沿着真实年份生长，了解二十多年的科学保护。',
    end: '尾声，科普总结。右侧内容会自动滚动，请阅读漾濞槭的保护故事与参考资源。'
  };
  var VOICE_FILES = {
    boot: 'assets/voice/boot.mp3',
    s1: 'assets/voice/s1.mp3',
    s2: 'assets/voice/s2.mp3',
    s3: 'assets/voice/s3.mp3',
    s4: 'assets/voice/s4.mp3',
    end: 'assets/voice/end.mp3'
  };

  YB.data = {
    TIMELINE: TIMELINE,
    randomize: randomize,
    get currentSeed() { return currentSeed; },
    OPT: OPT,
    COND_W: COND_W,
    BLOW_W: BLOW_W,
    SITE_W: SITE_W,
    FEATURE_NAMES: FEATURE_NAMES,
    SITES: SITES,
    SUITABLE_COUNT: SUITABLE_COUNT,
    get BEST_SITES() { return SITES.filter(function (s) { return s.best; }); },
    get BEST_SITE() { var a = SITES.filter(function (s) { return s.best; }); return a[0] || null; },
    REFERENCES: REFERENCES,
    FACT: FACT,
    VOICE_HINTS: VOICE_HINTS,
    VOICE_FILES: VOICE_FILES,
    CHAPTERS: {
      boot: '序章',
      s1: '第一幕 · 绝境下的呼救',
      s2: '第二幕 · 数字温床',
      s3: '第三幕 · 野外回归',
      s4: '第四幕 · 万木成林',
      end: '尾声 · 科普总结'
    },

    /* 梯形模糊隶属函数 + 加权评分（附录 D-3） */
    membership: function (v, range, tol) {
      var lo = range[0], hi = range[1];
      if (v >= lo && v <= hi) return 1;
      var d = v < lo ? lo - v : v - hi;
      return Math.max(0, 1 - d / tol);
    },
    suitability: function (chill, warm, months) {
      var parts = [
        this.membership(chill, OPT.chill, 6),
        this.membership(warm, OPT.warm, 8),
        this.membership(months, OPT.months, 2)
      ];
      var score = COND_W[0] * parts[0] + COND_W[1] * parts[1] + COND_W[2] * parts[2];
      return {
        parts: parts,
        score: Math.round(score * 100),
        // 教学映射：以文献最高萌发率 46% 为上限，非科研预测
        germination: Math.round(OPT.germMax * score)
      };
    }
  };
})(window);
