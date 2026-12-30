/* ==========================================================================
   择时 · 核心算法
   1) 天文：太阳视黄经、24 节气时刻、均时差、真太阳时
   2) 命理：四柱排盘（真太阳时、立春分年、节气分月）
   3) 奇门：时家奇门拆补法起局（阴阳遁、符头定三元、九星八门八神）
   4) 评分：盘面生克 + 命局喜忌，输出 0–100
   口径说明：时辰地支按真太阳时归属；奇门由日干支与时辰起局，经度通过时辰交界间接影响局数，八字时柱同理。
   ========================================================================== */

/* ---------- 1. 天文基础 ---------- */

function toJD(y, m, d, hh) {
  var yy = y, mm = m;
  if (mm <= 2) { yy -= 1; mm += 12; }
  var A = Math.floor(yy / 100);
  var B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (yy + 4716)) + Math.floor(30.6001 * (mm + 1)) + d + B - 1524.5 + (hh || 0) / 24;
}

function jdToParts(jd) {
  var Z = Math.floor(jd + 0.5);
  var F = jd + 0.5 - Z;
  var A = Z;
  if (Z >= 2299161) {
    var alpha = Math.floor((Z - 1867216.25) / 36524.25);
    A = Z + 1 + alpha - Math.floor(alpha / 4);
  }
  var B = A + 1524;
  var C = Math.floor((B - 122.1) / 365.25);
  var D = Math.floor(365.25 * C);
  var E = Math.floor((B - D) / 30.6001);
  var day = B - D - Math.floor(30.6001 * E);
  var month = E < 14 ? E - 1 : E - 13;
  var year = month > 2 ? C - 4716 : C - 4715;
  var hh = F * 24;
  return {
    y: year, m: month, d: Math.floor(day),
    h: Math.floor(hh), min: Math.floor((hh - Math.floor(hh)) * 60)
  };
}

/* 太阳视黄经（度），Meeus 低精度公式 + 金星/木星等短周期摄动修正，
   精度约 ±0.001°（≈1.5 分钟），足以保证节气交节与时辰边界不错位 */
function sunLon(jd) {
  var T = (jd - 2451545.0) / 36525;
  var L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  var M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  var Mr = M * Math.PI / 180;
  var C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(Mr)
        + (0.019993 - 0.000101 * T) * Math.sin(2 * Mr)
        + 0.000289 * Math.sin(3 * Mr);
  var om = (125.04 - 1934.136 * T) * Math.PI / 180;
  var lon = L0 + C - 0.00569 - 0.00478 * Math.sin(om);
  /* 行星与月球引起的短周期摄动（Meeus 附录，单位：度） */
  var Aa = (351.52 + 22518.7541 * T) * Math.PI / 180;
  var Bb = (253.11 + 45036.8864 * T) * Math.PI / 180;
  var Cc = (157.23 + 32964.4678 * T) * Math.PI / 180;
  var Dd = (297.85 + 445267.1117 * T) * Math.PI / 180;
  var Ee = (252.08 + 20.190 * T) * Math.PI / 180;
  lon += 0.00134 * Math.cos(Aa) + 0.00154 * Math.cos(Bb) + 0.00200 * Math.cos(Cc)
       + 0.00179 * Math.sin(Dd) + 0.00178 * Math.sin(Ee);
  return ((lon % 360) + 360) % 360;
}

var TERMS = [
  { n: "小寒", deg: 285 }, { n: "大寒", deg: 300 }, { n: "立春", deg: 315 }, { n: "雨水", deg: 330 },
  { n: "惊蛰", deg: 345 }, { n: "春分", deg: 0 },   { n: "清明", deg: 15 },  { n: "谷雨", deg: 30 },
  { n: "立夏", deg: 45 },  { n: "小满", deg: 60 },  { n: "芒种", deg: 75 },  { n: "夏至", deg: 90 },
  { n: "小暑", deg: 105 }, { n: "大暑", deg: 120 }, { n: "立秋", deg: 135 }, { n: "处暑", deg: 150 },
  { n: "白露", deg: 165 }, { n: "秋分", deg: 180 }, { n: "寒露", deg: 195 }, { n: "霜降", deg: 210 },
  { n: "立冬", deg: 225 }, { n: "小雪", deg: 240 }, { n: "大雪", deg: 255 }, { n: "冬至", deg: 270 }
];

/* 求某年某节气的儒略日（UT）
   以当年 1 月 1 日太阳黄经为基准做「展开」：太阳一年走一圈，
   基准值约 280°，因此黄经 < 基准的节气（春分至冬至）落在第二圈。 */
var _termCache = {};
function findTermJD(year, deg) {
  var key = year + "_" + deg;
  if (_termCache[key] !== undefined) return _termCache[key];

  var jd0 = toJD(year, 1, 1, 0);
  var ref = sunLon(jd0);
  var target = (deg >= ref) ? deg : deg + 360;

  function cumLon(jd) {
    var days = jd - jd0;
    var expect = ref + days * 0.9856474;   // 太阳日均行度
    var L = sunLon(jd);
    while (L < expect - 180) L += 360;
    while (L > expect + 180) L -= 360;
    return L;
  }

  var lo = jd0, hi = jd0 + 366;
  for (var i = 0; i < 64; i++) {
    var mid = (lo + hi) / 2;
    if (cumLon(mid) < target) lo = mid; else hi = mid;
  }
  var result = (lo + hi) / 2;
  _termCache[key] = result;
  return result;
}

/* 某年 24 节气时刻（北京时间） */
function yearTerms(year) {
  var out = [];
  for (var i = 0; i < 24; i++) {
    var jd = findTermJD(year, TERMS[i].deg);
    out.push({ name: TERMS[i].n, deg: TERMS[i].deg, jd: jd, bj: jdToParts(jd + 8 / 24) });
  }
  return out;
}

/* 均时差（分钟） */
function equationOfTime(ms) {
  var bj = new Date(ms + 8 * 3600 * 1000);
  var start = Date.UTC(bj.getUTCFullYear(), 0, 1);
  var n = Math.floor((ms + 8 * 3600 * 1000 - start) / 86400000) + 1;
  var B = 2 * Math.PI * (n - 81) / 364;
  return 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
}

/* 世界时毫秒 → 真太阳时毫秒（先换算到当地标准时，再叠加经度时差与均时差）
   tz：当地标准时区偏移（小时，东八区=8）；基准经线 = tz×15° */
function toTrueSolar(ms, lon, tz) {
  tz = (tz == null ? 8 : tz);
  var std = ms + tz * 3600 * 1000;          // 当地标准时
  var lonFixMin = (lon - tz * 15) * 4;      // 经度时差：每度 4 分钟
  var eot = equationOfTime(ms);             // 均时差
  return std + (lonFixMin + eot) * 60 * 1000;
}

/* 真太阳时相对当地标准时的偏移（分钟）：经度时差 + 均时差 */
function solarOffset(ms, lon, tz) { tz = (tz == null ? 8 : tz); return (lon - tz * 15) * 4 + equationOfTime(ms); }

/* 某日某时辰「中点」对应的物理时刻（UTC ms）：
   时辰以真太阳时为准，标准时 = 目标真太阳时 − 经度时差 − 均时差。
   迭代三次求均时差（均时差本身随时刻微变），保证结果的真太阳时正好落在该时辰中点。 */
function slotMoment(y, m, d, midHour, lon, tz, dst) {
  tz = (tz == null ? 8 : tz);
  /* dst=1 表示钟表拨快一小时（夏令时）：当地标准时 = 钟表 −1h，故当天 0 点在 UTC 上再前移一小时。
     真太阳时只与经度、均时差有关，不因夏令时改变；夏令时改的是「钟表时间 ↔ 标准时」这一步。 */
  var base = Date.UTC(y, m - 1, d, 0, 0, 0) - (tz + (dst?1:0)) * 3600 * 1000;
  var target = midHour * 60;                     // 目标真太阳时刻（分钟）
  var ms = base + target * 60000;
  for (var i = 0; i < 3; i++) {
    var shift = solarOffset(ms, lon, tz);
    ms = base + (target - shift) * 60000;
  }
  return ms;
}

/* 择日年支（太岁/三煞/五黄/岁破用）：可独立于八字年柱。
   mode="lichun"（八字派，立春换年）| "dongzhi"（择日派，冬至换年） */
function dzeYearCalendar(ms, mode, tz) {
  tz = (tz == null ? 8 : tz);
  var jdNow = ms / 86400000 + 2440587.5;
  var d = new Date(ms + tz * 3600 * 1000);
  var Y = d.getUTCFullYear();
  if (mode === "dongzhi") {
    var dz = findTermJD(Y, 270);                 /* 当年冬至（在年末） */
    return (jdNow >= dz) ? Y + 1 : Y;            /* 冬至起为下一岁首 → 年份加一 */
  }
  var lc = findTermJD(Y, 315);
  return (jdNow < lc) ? Y - 1 : Y;
}
/* 择日年干支索引（0=甲子）：太岁/三煞/岁破/五黄统一走此口径，避免同一页面混用两套年 */
function dzeYearIndex(ms, mode, tz) {
  var y = dzeYearCalendar(ms, mode, tz);
  return ((y - 4) % 60 + 60) % 60;
}

/* ---------- 二十八宿值日（民俗参考，通书歌诀口径） ----------
   值日按 28 日一轮，锚点经多源核对：2026-12-11（星期五）＝亢宿；
   亢属金恰应星期五，28 日恰为 4 周，七曜与星期长期自洽，互为交叉验证。
   luck：+1 吉／0 平（歌诀两说并存，不妄断）／−1 凶。仅作 opt-in 软参考，不入核心分档。 */
var XIU_NAME = ["角","亢","氐","房","心","尾","箕","斗","牛","女","虚","危","室","壁","奎","娄","胃","昴","毕","觜","参","井","鬼","柳","星","张","翼","轸"];
var XIU_SEVEN = ["木","金","土","日","月","火","水"];
var XIU_ANIMAL = ["蛟","龙","貉","兔","狐","虎","豹","獬","牛","蝠","鼠","燕","猪","貐","狼","狗","雉","鸡","乌","猴","猿","犴","羊","獐","马","鹿","蛇","蚓"];
var XIU_LUCK = [ -1,-1, 1,-1,-1,-1,-1, -1,-1, 1, 1,-1, 1, 1, 1, 1, 1, 0, 1, 1, 1, -1, 1, 1, -1, 1, 1,-1 ]; /* 角…轸 */
var _XIU_ANCHOR = null;
function xiuIndex(y, m, d) {
  if (_XIU_ANCHOR == null) _XIU_ANCHOR = Math.floor(toJD(2026, 12, 11, 12));
  var jdn = Math.floor(toJD(y, m, d, 12));
  return ((jdn - _XIU_ANCHOR + 1) % 28 + 28) % 28;
}
function xiuOf(y, m, d) {
  var i = xiuIndex(y, m, d);
  return { idx: i, name: XIU_NAME[i], full: XIU_NAME[i] + XIU_SEVEN[i % 7] + XIU_ANIMAL[i], luck: XIU_LUCK[i] };
}

/* ---------- 2. 四柱 ---------- */

var GAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
var ZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

function ganzhiName(idx) { return GAN[idx % 10] + ZHI[idx % 12]; }
function gzIndex(name){ if(!name) return -1; var g=GAN.indexOf(name[0]), z=ZHI.indexOf(name[1]); if(g<0||z<0) return -1; for(var i=0;i<60;i++){ if(i%10===g && i%12===z) return i; } return -1; }

/* 儒略日 → 日干支序号（甲子=0） */
function dayGZ(jdn) { return ((jdn + 49) % 60 + 60) % 60; }

/* 取真太阳时对应的「年/月/日/时」四柱 */
function fourPillars(ms, lon, tz) {
  var tms = toTrueSolar(ms, lon, tz);
  var d = new Date(tms);
  var Y = d.getUTCFullYear(), M = d.getUTCMonth() + 1, D = d.getUTCDate();
  var HH = d.getUTCHours(), MM = d.getUTCMinutes();
  var clockMin = HH * 60 + MM;

  /* 用于与节气比较的物理时刻（UTC 儒略日），不是真太阳时 */
  var jdNow = ms / 86400000 + 2440587.5;

  /* ------- 年柱：立春为界 ------- */
  var lichun = findTermJD(Y, 315);
  var yearForGZ = (jdNow < lichun) ? Y - 1 : Y;
  var yGZ = ((yearForGZ - 4) % 60 + 60) % 60;

  /* ------- 月柱：十二节为界（按时间轴排序取最近的一个节） ------- */
  var JIE_DEG = [
    [315, 2], [345, 3], [15, 4], [45, 5], [75, 6], [105, 7],
    [135, 8], [165, 9], [195, 10], [225, 11], [255, 0], [285, 1]
  ];
  var cands = [];
  for (var yy = Y - 1; yy <= Y + 1; yy++) {
    for (var jj = 0; jj < JIE_DEG.length; jj++) {
      cands.push({ jd: findTermJD(yy, JIE_DEG[jj][0]), zhi: JIE_DEG[jj][1] });
    }
  }
  cands.sort(function (a, b) { return a.jd - b.jd; });
  var monthZhi = 1;
  for (var ci = 0; ci < cands.length; ci++) {
    if (jdNow >= cands[ci].jd) monthZhi = cands[ci].zhi;
    else break;
  }

  var yGan = yGZ % 10;
  var offset = ((monthZhi - 2) % 12 + 12) % 12;
  var yinGan = (yGan * 2 + 2) % 10;                 // 五虎遁：寅月天干
  var mGan = (yinGan + offset) % 10;

  /* ------- 日柱：23:00 换日 ------- */
  var dayStart = (clockMin >= 23 * 60) ? 1 : 0;
  var jdn = Math.floor(toJD(Y, M, D, 12) + 0.5) + dayStart;
  var dGZ = dayGZ(jdn);

  /* ------- 时柱：五鼠遁 ------- */
  var hourZhi = Math.floor(((clockMin + 60) % 1440) / 120) % 12;
  if (clockMin >= 23 * 60) hourZhi = 0;
  var dGan = dGZ % 10;
  var ziGan = (dGan * 2) % 10;
  var hGan = (ziGan + hourZhi) % 10;

  return {
    year: ganzhiName(yGZ), month: GAN[mGan] + ZHI[monthZhi],
    day: ganzhiName(dGZ), hour: GAN[hGan] + ZHI[hourZhi],
    yIdx: yGZ, mGan: mGan, mZhi: monthZhi, dIdx: dGZ, hGan: hGan, hZhi: hourZhi,
    trueSolar: { y: Y, m: M, d: D, h: HH, min: MM },
    jdNow: jdNow, yearForGZ: yearForGZ
  };
}

/* ---------- 3. 奇门（时家拆补法） ---------- */

var JU_TABLE = {
  "冬至": [1, 7, 4], "小寒": [2, 8, 5], "大寒": [3, 9, 6],
  "立春": [8, 5, 2], "雨水": [9, 6, 3], "惊蛰": [1, 7, 4],
  "春分": [3, 9, 6], "清明": [4, 1, 7], "谷雨": [5, 2, 8],
  "立夏": [4, 1, 7], "小满": [5, 2, 8], "芒种": [6, 3, 9],
  "夏至": [9, 3, 6], "小暑": [8, 2, 5], "大暑": [7, 1, 4],
  "立秋": [2, 5, 8], "处暑": [1, 4, 7], "白露": [9, 3, 6],
  "秋分": [7, 1, 4], "寒露": [6, 9, 3], "霜降": [5, 8, 2],
  "立冬": [6, 9, 3], "小雪": [5, 8, 2], "大雪": [4, 7, 1]
};

var STAR_OF = { 1: "天蓬", 2: "天芮", 3: "天冲", 4: "天辅", 5: "天禽", 6: "天心", 7: "天柱", 8: "天任", 9: "天英" };
var DOOR_OF = { 1: "休门", 2: "死门", 3: "伤门", 4: "杜门", 6: "开门", 7: "惊门", 8: "生门", 9: "景门" };
var WUXING_OF = { 1: "水", 2: "土", 3: "木", 4: "木", 5: "土", 6: "金", 7: "金", 8: "土", 9: "火" };
var GODS = ["值符", "螣蛇", "太阴", "六合", "白虎", "玄武", "九地", "九天"];

/* 符头定三元 */
var YUAN_UP = [0, 15, 30, 45];    // 甲子 己卯 甲午 己酉
var YUAN_MID = [50, 5, 20, 35];   // 甲寅 己巳 甲申 己亥
var YUAN_LOW = [40, 25, 10, 55];  // 甲辰 己丑 甲戌 己未

function yuanOfDay(dGZ) {
  for (var k = 0; k < 60; k++) {
    var idx = ((dGZ - k) % 60 + 60) % 60;
    if (idx % 10 === 0 || idx % 10 === 5) {
      if (YUAN_UP.indexOf(idx) >= 0) return 0;
      if (YUAN_MID.indexOf(idx) >= 0) return 1;
      if (YUAN_LOW.indexOf(idx) >= 0) return 2;
      return 1;
    }
  }
  return 0;
}

function nextPalace(p, yin) {
  if (!yin) return p === 9 ? 1 : p + 1;
  return p === 1 ? 9 : p - 1;
}
function moveSkip5(start, steps, yin) {
  var p = start;
  for (var i = 0; i < steps; i++) {
    do { p = nextPalace(p, yin); } while (p === 5);
  }
  return p;
}

/* 起局：返回完整盘面 */
function qimenPan(p) {
  var jd = p.jdNow;
  var beijingDate = jdToParts(jd + 8 / 24);
  var Y = beijingDate.y;

  /* 当前节气（按北京时间定局） */
  var terms = yearTerms(Y);
  var curTerm = null, prevTerm = null, nextTerm = null;
  var jdNow = jd;
  for (var i = 0; i < terms.length; i++) {
    if (jdNow >= terms[i].jd) { prevTerm = terms[i]; }
    else { nextTerm = terms[i]; break; }
  }
  if (!prevTerm) { /* 早于当年小寒，取上年冬至 */
    prevTerm = { name: "冬至", jd: findTermJD(Y - 1, 270) };
  }
  curTerm = prevTerm;

  /* 阴阳遁：冬至后至夏至前为阳遁，其余为阴遁 */
  var winterSolstice = findTermJD(Y, 270);
  var summerSolstice = findTermJD(Y, 90);
  var yang = (jdNow < summerSolstice) || (jdNow >= winterSolstice);

  var yuan = yuanOfDay(p.dIdx);
  var juNums = JU_TABLE[curTerm.name] || [1, 7, 4];
  var ju = juNums[yuan];

  /* 地盘：三奇六仪 */
  var earth = {}, stemPalace = {};
  var layout = ["戊", "己", "庚", "辛", "壬", "癸", "丁", "丙", "乙"];
  var pal = ju;
  for (var k = 0; k < 9; k++) {
    earth[pal] = layout[k];
    stemPalace[layout[k]] = pal;
    pal = nextPalace(pal, !yang);
  }

  /* 旬首 */
  /* 时干支序号：由日干与时支五鼠遁反推 */
  var hGZ = hourGZIndex(p);
  var xunStart = hGZ - (hGZ % 10);
  var xunStemMap = { 0: "戊", 10: "己", 20: "庚", 30: "辛", 40: "壬", 50: "癸" };
  var xunStem = xunStemMap[xunStart];

  var fuPalace = stemPalace[xunStem];
  var fuStar = STAR_OF[fuPalace === 5 ? 5 : fuPalace];
  var fuDoor = DOOR_OF[fuPalace === 5 ? 2 : fuPalace];

  /* 天盘：值符随时干 */
  var hourStem = p.hGan;
  var tianTargetStem = (hourStem === 0) ? xunStem : GAN[hourStem];
  var tianFuPalace = stemPalace[tianTargetStem] || fuPalace;
  if (tianFuPalace === 5) tianFuPalace = 2;

  /* ---- 转盘派布法：星、门、神 一律沿后天八卦环绕序，不走九宫数序 ---- */
  /* 后天八卦环绕序：坎1 → 艮8 → 震3 → 巽4 → 离9 → 坤2 → 兑7 → 乾6 */
  var RING = [1, 8, 3, 4, 9, 2, 7, 6];
  var starOrder = [STAR_OF[1], STAR_OF[8], STAR_OF[3], STAR_OF[4], STAR_OF[9], STAR_OF[2], STAR_OF[7], STAR_OF[6]];
  var tianStars = {};
  var fuStarIdx = starOrder.indexOf(fuStar === "天禽" ? "天芮" : fuStar);
  if (fuStarIdx < 0) fuStarIdx = 0;
  var startPos = RING.indexOf(tianFuPalace);
  if (startPos < 0) startPos = 1;
  /* 八星恒顺布：值符星落时干宫，其余按 蓬任冲辅英芮柱心 顺序顺行 */
  for (var j = 0; j < 8; j++) {
    tianStars[RING[(startPos + j) % 8]] = starOrder[(fuStarIdx + j) % 8];
  }

  /* 八门：值使门 从旬首宫起，按「时辰在本旬的序数-1」沿九宫数序数宫，
     阳遁顺数、阴遁逆数（过5照数，落在5则寄坤2）；
     例：甲辰旬己酉时（第6个时辰，数5位），旬首壬在1宫，阴遁逆数 → 9,8,7,6,5 → 寄2，休门落2宫。
         甲子旬癸酉时（第10个，数9位），旬首戊在9宫，阳遁顺数 → 绕回9宫，景门落9宫。
     定位后，余门按 休生伤杜景死惊开 沿环绕序顺布。 */
  var xunSteps = (hGZ % 10);
  var dPal = (fuPalace === 5 ? 2 : fuPalace);
  for (var s1 = 0; s1 < xunSteps; s1++) {
    dPal = yang ? (dPal % 9) + 1 : (dPal === 1 ? 9 : dPal - 1);
  }
  /* 中五宫照数（占一步），最终落在 5 时寄坤二 */
  if (dPal === 5) dPal = 2;
  var dStart = RING.indexOf(dPal);
  if (dStart < 0) dStart = 0;
  var doors = {};
  var doorOrder = [DOOR_OF[1], DOOR_OF[8], DOOR_OF[3], DOOR_OF[4], DOOR_OF[9], DOOR_OF[2], DOOR_OF[7], DOOR_OF[6]];
  var fuDoorIdx = doorOrder.indexOf(fuDoor);
  if (fuDoorIdx < 0) fuDoorIdx = 0;
  for (var m = 0; m < 8; m++) {
    doors[RING[(dStart + m) % 8]] = doorOrder[(fuDoorIdx + m) % 8];
  }

  /* 八神：值符落宫起，阳遁顺行、阴遁逆行（沿环绕序） */
  var gods = {};
  var gStart = RING.indexOf(tianFuPalace === 5 ? 2 : tianFuPalace);
  for (var n = 0; n < 8; n++) {
    var gp = yang ? (gStart + n) % 8 : ((gStart - n) % 8 + 8) % 8;
    gods[RING[gp]] = GODS[n];
  }

  /* 天盘干：随天盘九星，取该星原宫的地盘干 */
  var tianStems = {};
  for (var q1 = 0; q1 < 8; q1++) {
    var pp = [1, 2, 3, 4, 6, 7, 8, 9][q1];
    var st = tianStars[pp];
    var srcPal = 1;
    for (var q2 in STAR_OF) { if (STAR_OF[q2] === (st === "天禽" ? "天芮" : st)) { srcPal = Number(q2); break; } }
    tianStems[pp] = earth[srcPal] || "";
  }
  /* 天禽随天芮，另带中宫地盘干（该干在地盘只居中5，故它只会以天禽的形式出现在八宫里） */
  var qinPal = 0, _pn;
  for (_pn in tianStars) { if (tianStars[_pn] === "天芮") { qinPal = +_pn; break; } }
  var tianStemsExtra = {};
  if (qinPal) tianStemsExtra[qinPal] = earth[5] || "戊";   /* 天禽带的是中宫地盘干，并非恒为戊 */
  if (tianStars[2] === "天芮" || tianStars[2] === "天禽") tianStems[2] = earth[2] || tianStems[2];

  /* 日旬空亡 */
  /* 空亡：时空亡以「时干支」旬定（论盘主用）；日空亡以「日干支」旬定（并列参考） */
  var hourXunB = (hGZ - (hGZ % 10)) % 12;
  var kong = [ (hourXunB + 10) % 12, (hourXunB + 11) % 12 ];
  var dayXunB = (p.dIdx - (p.dIdx % 10)) % 12;
  var kongDay = [ (dayXunB + 10) % 12, (dayXunB + 11) % 12 ];

  return {
    term: curTerm.name, yuan: ["上元", "中元", "下元"][yuan],
    yinYang: yang ? "阳遁" : "阴遁", ju: ju,
    earth: earth, stemPalace: stemPalace,
    fuPalace: fuPalace, fuStar: fuStar, fuDoor: fuDoor,
    tianFuPalace: tianFuPalace, tianStars: tianStars, doors: doors, gods: gods,
    xunStem: xunStem, tianStems: tianStems, tianStemsExtra: tianStemsExtra, qinPal: qinPal,
    kongZhi: kong, kongDayZhi: kongDay,
    hGZ: hGZ, fuPalace: fuPalace
  };
}

function hourGZIndex(p) {
  /* 由日干与时支推时干支序号 */
  var hGan = p.hGan, hZhi = p.hZhi;
  for (var i = 0; i < 60; i++) {
    if (i % 10 === hGan && i % 12 === hZhi) return i;
  }
  return 0;
}

/* ---------- 4. 评分 ---------- */

var SHENG = { "木": "火", "火": "土", "土": "金", "金": "水", "水": "木" };
var KE = { "木": "土", "土": "水", "水": "火", "火": "金", "金": "木" };

function relation(a, b) {
  if (a === b) return "同";
  if (SHENG[a] === b) return "生";   // a 生 b
  if (SHENG[b] === a) return "被生";
  if (KE[a] === b) return "克";      // a 克 b
  if (KE[b] === a) return "被克";
  return "同";
}

/* 地支藏干（本气/中气/余气），顺序固定 */
var ZHI_HIDE = {
  "子": ["癸"], "丑": ["己", "癸", "辛"], "寅": ["甲", "丙", "戊"], "卯": ["乙"],
  "辰": ["戊", "乙", "癸"], "巳": ["丙", "戊", "庚"], "午": ["丁", "己"], "未": ["己", "丁", "乙"],
  "申": ["庚", "壬", "戊"], "酉": ["辛"], "戌": ["戊", "辛", "丁"], "亥": ["壬", "甲"]
};
/* 藏干能量档：独气100 / 双藏70·30 / 三藏60·30·10 */
function zhiTierEnergy(zhi) {
  var n = (ZHI_HIDE[zhi] || []).length;
  if (n <= 1) return [100];
  if (n === 2) return [70, 30];
  return [60, 30, 10];
}

/* 增强扶抑旺衰（借鉴参考项目 F/K 能量法，本地离线简化版）：
   F=生扶（比劫+印），K=克泄耗（食伤+官杀+财）；
   天干三天干归 F/K（日干跳过），地支按藏干分层能量归 F/K，月令距离加权；
   得令时阈值上移、失令时下移。不做合化、从格、拔根。 */
function dayStrength(p) {
  var dzhiWX = ["水", "土", "木", "木", "土", "火", "火", "土", "金", "金", "土", "水"];
  var dGanWX = ["木", "木", "火", "火", "土", "土", "金", "金", "水", "水"];
  var me = dGanWX[p.dIdx % 10];
  function isF(wx) { return wx === me || SHENG[wx] === me; }

  var F = 0, K = 0;
  /* 天干：年干、月干、时干（日干自身不计），基础权重 40、通根折 0.7 */
  [p.yIdx % 10, p.mGan, p.hGan].forEach(function (gi) {
    var wx = dGanWX[gi];
    var e = 40 * 0.7;
    if (isF(wx)) F += e; else K += e;
  });
  /* 地支：年支、月支、日支、时支，藏干分层；月令距离权重最高 */
  var zhis = [p.yIdx % 12, p.mZhi, p.dIdx % 12, p.hZhi];
  var dist = [0.8, 1.3, 1.0, 0.7];
  zhis.forEach(function (z, i) {
    var hides = ZHI_HIDE[ZHI[z]] || [];
    var tiers = zhiTierEnergy(ZHI[z]);
    hides.forEach(function (g, pi) {
      var wx = dGanWX[GAN.indexOf(g)];
      var e = (tiers[pi] || 10) * dist[i];
      if (isF(wx)) F += e; else K += e;
    });
  });

  var ratio = F / (F + K);
  var moonWX = dzhiWX[p.mZhi];
  var deLing = (moonWX === me || SHENG[moonWX] === me);
  var threshold = deLing ? 0.55 : 0.45;
  return { me: me, ratio: ratio, strong: ratio > threshold, deLing: deLing };
}

/* 组合总分：0–100
   语义约定：relation(A,B) 中 A 为盘面对象（值符/开门/天辅），B 为「我」（日干落宫）。
   「生」= 对象生我，吉；「被生」= 我生对象，泄气；「克」= 对象克我，凶；
   「被克」= 我克对象，我能主导；「同」= 比和。 */
function shengWo(wx) {
  for (var k in SHENG) { if (SHENG[k] === wx) return k; }
  return wx;
}

/* 本命盘：旺衰扶抑 + 《穷通宝鉴》调候，按寒暑优先调候、其余从扶抑 */
function birthProfile(ms, lon, tz) {
  var p = fourPillars(ms, lon, tz);
  var ds = dayStrength(p);
  var dayGan = GAN[p.dIdx % 10];
  var mz = ZHI[p.mZhi];
  var row = (TIAOHOU[dayGan] || {})[mz] || null;
  var tiaoG = row ? (row.g || []) : [];
  var tiaoWX = tiaoG.map(function (g) { return GAN_WX[g]; });

  var yin = shengWo(ds.me);
  var wsFav = ds.strong
    ? [KE[ds.me], SHENG[ds.me], KE[ds.me] ? SHENG[KE[ds.me]] : ds.me]
    : [yin, ds.me];

  var cold = [11, 0, 1, 2].indexOf(p.mZhi) >= 0;
  var hot  = [5, 6, 7].indexOf(p.mZhi) >= 0;
  var primary, basis;

  if (cold && tiaoWX.indexOf("火") >= 0) {
    primary = "火"; basis = "调候：寒月取火暖局";
  } else if (hot && tiaoWX.indexOf("水") >= 0) {
    primary = "水"; basis = "调候：暑月取水润局";
  } else {
    primary = wsFav[0] || SHENG[ds.me] || ds.me;
    basis = ds.strong ? "扶抑：身旺取克泄耗" : "扶抑：身弱取印比生扶";
  }

  var favored = [primary].concat(tiaoWX.filter(function (w) { return w && w !== primary; }).slice(0, 1));
  return {
    pillars: p, me: ds.me, strong: ds.strong,
    xiyong: primary, favored: favored, basis: basis,
    tiaoG: tiaoG, tiaoWX: tiaoWX, dayGan: dayGan, monthZhi: mz
  };
}

/* ========== 奇门六因子评分（口径参考 qimendunjia-lifa） ========== */
var STAR_JI = { "天蓬": 58, "天任": 82, "天冲": 52, "天辅": 88, "天英": 55, "天芮": 26, "天柱": 28, "天心": 84, "天禽": 82 };
var DOOR_JI = { "休门": 85, "生门": 92, "伤门": 32, "杜门": 52, "景门": 78, "死门": 18, "惊门": 26, "开门": 90 };
var GOD_JI  = { "值符": 92, "螣蛇": 24, "太阴": 58, "六合": 86, "白虎": 26, "玄武": 22, "九地": 58, "九天": 78 };
var DOOR_WX = { "休门": "水", "生门": "土", "伤门": "木", "杜门": "木", "景门": "火", "死门": "土", "惊门": "金", "开门": "金" };
var STAR_WX = { "天蓬": "水", "天任": "土", "天冲": "木", "天辅": "木", "天英": "火", "天芮": "土", "天柱": "金", "天心": "金", "天禽": "土" };
var MONTH_WX = ["水", "土", "木", "木", "土", "火", "火", "土", "金", "金", "土", "水"];
var TIAOHOU = {"甲":{"寅":{"g":["丙","癸"],"ji":[],"seg":[]},"卯":{"g":["庚","戊"],"ji":[],"seg":[]},"辰":{"g":["庚","壬"],"ji":[],"seg":[]},"巳":{"g":["癸","丁"],"ji":[],"seg":[]},"午":{"g":["癸","丁","庚"],"ji":[],"seg":[]},"未":{"g":["丁","庚"],"ji":[],"seg":[]},"申":{"g":["丁","庚"],"ji":["丁"],"seg":[]},"酉":{"g":["丁","丙","庚"],"ji":[],"seg":[]},"戌":{"g":["丁","癸"],"ji":[],"seg":[]},"亥":{"g":["庚","丁","丙"],"ji":["壬"],"seg":[]},"子":{"g":["丁","庚","丙"],"ji":[],"seg":[]},"丑":{"g":["庚","丁"],"ji":[],"seg":[]}},"乙":{"寅":{"g":["丙","癸"],"ji":[],"seg":[]},"卯":{"g":["丙","癸"],"ji":["庚"],"seg":[]},"辰":{"g":["癸","丙"],"ji":["己","庚"],"seg":[]},"巳":{"g":["癸"],"ji":[],"seg":[]},"午":{"g":[],"ji":["戊","己"],"seg":[{"label":"上半月","gans":["癸"],"raw":"上半月 癸"},{"label":"下半月","gans":["丙","癸"],"raw":"下半月 丙、癸"}]},"未":{"g":["癸","丙"],"ji":[],"seg":[]},"申":{"g":["丙","癸"],"ji":[],"seg":[]},"酉":{"g":["丙","癸"],"ji":[],"seg":[]},"戌":{"g":["癸","辛"],"ji":["戊","丙"],"seg":[]},"亥":{"g":["丙","戊"],"ji":[],"seg":[]},"子":{"g":["丙"],"ji":["癸"],"seg":[]},"丑":{"g":["丙"],"ji":[],"seg":[]}},"丙":{"寅":{"g":["壬","庚"],"ji":[],"seg":[]},"卯":{"g":["壬"],"ji":[],"seg":[]},"辰":{"g":["壬","甲"],"ji":[],"seg":[]},"巳":{"g":["壬","庚"],"ji":["戊"],"seg":[]},"午":{"g":["壬","庚"],"ji":[],"seg":[]},"未":{"g":["壬","庚"],"ji":[],"seg":[]},"申":{"g":["壬"],"ji":[],"seg":[]},"酉":{"g":["壬"],"ji":[],"seg":[]},"戌":{"g":["甲","壬"],"ji":[],"seg":[]},"亥":{"g":[],"ji":[],"seg":[]},"子":{"g":["壬","戊"],"ji":[],"seg":[]},"丑":{"g":["壬"],"ji":[],"seg":[]}},"丁":{"寅":{"g":["甲","庚"],"ji":[],"seg":[]},"卯":{"g":["庚","甲"],"ji":["乙"],"seg":[]},"辰":{"g":["甲","庚"],"ji":[],"seg":[]},"巳":{"g":["甲","庚"],"ji":["癸"],"seg":[]},"午":{"g":["庚","壬"],"ji":[],"seg":[]},"未":{"g":["甲","壬"],"ji":[],"seg":[]},"申":{"g":["甲","庚","丙"],"ji":[],"seg":[]},"酉":{"g":["甲","丙","庚"],"ji":[],"seg":[]},"戌":{"g":["甲","庚"],"ji":[],"seg":[]},"亥":{"g":["甲","庚"],"ji":[],"seg":[]},"子":{"g":["甲","庚"],"ji":[],"seg":[]},"丑":{"g":["甲","庚"],"ji":[],"seg":[]}},"戊":{"寅":{"g":["丙","甲","癸"],"ji":[],"seg":[]},"卯":{"g":["丙","甲","癸"],"ji":[],"seg":[]},"辰":{"g":["甲","丙","癸"],"ji":[],"seg":[]},"巳":{"g":["甲","丙","癸"],"ji":[],"seg":[]},"午":{"g":["壬","甲","丙"],"ji":[],"seg":[]},"未":{"g":["癸","丙","甲"],"ji":[],"seg":[]},"申":{"g":["丙","癸","甲"],"ji":[],"seg":[]},"酉":{"g":["丙","癸"],"ji":["甲"],"seg":[]},"戌":{"g":["甲","癸"],"ji":["丙"],"seg":[]},"亥":{"g":["甲","丙"],"ji":[],"seg":[]},"子":{"g":["丙","甲"],"ji":[],"seg":[]},"丑":{"g":["丙","甲"],"ji":[],"seg":[]}},"己":{"寅":{"g":["丙"],"ji":["壬"],"seg":[]},"卯":{"g":["甲","癸","丙"],"ji":["壬"],"seg":[]},"辰":{"g":["丙","癸","甲"],"ji":[],"seg":[]},"巳":{"g":["癸","丙"],"ji":[],"seg":[]},"午":{"g":["癸","丙"],"ji":[],"seg":[]},"未":{"g":["癸","丙"],"ji":[],"seg":[]},"申":{"g":["癸","丙","辛"],"ji":[],"seg":[]},"酉":{"g":["癸","丙","辛"],"ji":[],"seg":[]},"戌":{"g":["癸","丙","辛","甲"],"ji":[],"seg":[]},"亥":{"g":["丙","甲"],"ji":["戊","癸"],"seg":[]},"子":{"g":["丙","甲"],"ji":[],"seg":[]},"丑":{"g":["丙","甲"],"ji":[],"seg":[]}},"庚":{"寅":{"g":["丙","甲","丁"],"ji":[],"seg":[]},"卯":{"g":["丁","甲","庚"],"ji":["丁"],"seg":[]},"辰":{"g":["甲","丁"],"ji":["庚"],"seg":[]},"巳":{"g":["壬","戊","丙"],"ji":[],"seg":[]},"午":{"g":["壬","癸"],"ji":[],"seg":[]},"未":{"g":["丁","甲"],"ji":[],"seg":[]},"申":{"g":["丁","甲"],"ji":["壬","癸"],"seg":[]},"酉":{"g":["丁","甲","丙"],"ji":[],"seg":[]},"戌":{"g":["甲","壬"],"ji":[],"seg":[]},"亥":{"g":["丁","丙","甲"],"ji":[],"seg":[]},"子":{"g":["丁","甲","丙"],"ji":[],"seg":[]},"丑":{"g":["丙","丁","甲"],"ji":[],"seg":[]}},"辛":{"寅":{"g":["己","壬","庚"],"ji":["甲"],"seg":[]},"卯":{"g":["壬"],"ji":["戊","己"],"seg":[]},"辰":{"g":["壬","甲"],"ji":[],"seg":[]},"巳":{"g":["壬"],"ji":["丙"],"seg":[]},"午":{"g":["壬","己"],"ji":[],"seg":[]},"未":{"g":["壬","庚"],"ji":["戊"],"seg":[]},"申":{"g":["壬"],"ji":["癸"],"seg":[]},"酉":{"g":["壬"],"ji":[],"seg":[]},"戌":{"g":["壬","甲"],"ji":[],"seg":[]},"亥":{"g":["壬","丙"],"ji":[],"seg":[]},"子":{"g":["壬","丙"],"ji":["癸","戊"],"seg":[]},"丑":{"g":["丙","壬","戊","己"],"ji":[],"seg":[]}},"壬":{"寅":{"g":["庚","丙"],"ji":[],"seg":[]},"卯":{"g":["戊","辛","庚"],"ji":["丙"],"seg":[]},"辰":{"g":["甲","庚"],"ji":[],"seg":[]},"巳":{"g":["壬","辛","庚"],"ji":["癸"],"seg":[]},"午":{"g":["癸","庚"],"ji":[],"seg":[]},"未":{"g":["辛","甲","癸"],"ji":[],"seg":[]},"申":{"g":["戊","丁"],"ji":[],"seg":[]},"酉":{"g":["甲","庚"],"ji":["戊"],"seg":[]},"戌":{"g":["甲","丙"],"ji":[],"seg":[]},"亥":{"g":["戊","丙","庚"],"ji":[],"seg":[]},"子":{"g":["戊","丙"],"ji":[],"seg":[]},"丑":{"g":["丙"],"ji":[],"seg":[]}},"癸":{"寅":{"g":["辛","丙"],"ji":[],"seg":[]},"卯":{"g":["庚","辛"],"ji":[],"seg":[]},"辰":{"g":[],"ji":[],"seg":[{"label":"清明后","gans":["丙"],"raw":"清明后 丙"},{"label":"谷雨后","gans":["丙","辛","甲"],"raw":"谷雨后 丙、辛、甲"}]},"巳":{"g":["辛","庚"],"ji":["丁"],"seg":[]},"午":{"g":["庚","辛"],"ji":[],"seg":[]},"未":{"g":["庚","辛"],"ji":["丁"],"seg":[]},"申":{"g":["丁"],"ji":[],"seg":[]},"酉":{"g":["辛","丙"],"ji":[],"seg":[]},"戌":{"g":["辛","甲"],"ji":["戊"],"seg":[]},"亥":{"g":["庚","辛"],"ji":["丁"],"seg":[]},"子":{"g":["丙","辛"],"ji":["壬","癸"],"seg":[]},"丑":{"g":["丙","壬"],"ji":[],"seg":[]}}};
var GAN_WX = { "甲": "木", "乙": "木", "丙": "火", "丁": "火", "戊": "土", "己": "土", "庚": "金", "辛": "金", "壬": "水", "癸": "水" };
/* 每宫所临地支：四正宫单支，四隅宫双支（如坤二临未、申） */
var PAL_ZHI = { 1:[0], 2:[7,8], 3:[3], 4:[4,5], 6:[10,11], 7:[9], 8:[1,2], 9:[6] };
function palZhis(pal) { return PAL_ZHI[pal] || []; }
/* 地支 → 本宫位（丁马等按地支落宫，不套驿马三合） */
var ZHI_PAL = {};
(function () { for (var _pk in PAL_ZHI) PAL_ZHI[_pk].forEach(function (z) { ZHI_PAL[z] = +_pk; }); })();

/* 六仪击刑宫：仪 → 刑宫（甲子戊刑震三、甲戌己刑坤二、甲申庚刑艮八、甲午辛刑离九、甲辰壬刑巽四、甲寅癸刑巽四）
   出处《遁甲演义》/《景祐遁甲符应经》：甲寅直符临四宫（寅刑巳） */
var JIXING = { "戊":3, "己":2, "庚":8, "辛":9, "壬":4, "癸":4 };
/* 六冲宫 */
var CHONG = { 1:9, 9:1, 2:8, 8:2, 3:7, 7:3, 4:6, 6:4, 5:2 };
/* 地支六冲（索引对冲）：子午、丑未、寅申、卯酉、辰戌、巳亥 */
var CHONG_ZHI = { 0:6, 6:0, 1:7, 7:1, 2:8, 8:2, 3:9, 9:3, 4:10, 10:4, 5:11, 11:5 };
/* 驿马（三合局）：申子辰马寅(8)、寅午戌马申(2)、亥卯未马巳(4)、巳酉丑马亥(6) */
var MA = { "申":8, "子":8, "辰":8, "寅":2, "午":2, "戌":2, "亥":4, "卯":4, "未":4, "巳":6, "酉":6, "丑":6 };
/* 驿马地支（与上表同源，标注用）：申子辰→寅，寅午戌→申，亥卯未→巳，巳酉丑→亥 */
var MA_ZHI = { "申":"寅", "子":"寅", "辰":"寅", "寅":"申", "午":"申", "戌":"申", "亥":"巳", "卯":"巳", "未":"巳", "巳":"亥", "酉":"亥", "丑":"亥" };
var XUN_FULL = ["甲子","甲戌","甲申","甲午","甲辰","甲寅"];
var DINGMA = { "甲子":"卯", "甲戌":"丑", "甲申":"亥", "甲午":"酉", "甲辰":"未", "甲寅":"巳" };
/* 天乙贵人（日干起）：贵人地支索引；甲戊庚牛羊、乙己鼠猴乡、丙丁猪鸡位、壬癸兔蛇藏、六辛逢马虎 */
var GUIREN = {
  "甲":[1,7], "戊":[1,7], "庚":[1,7], "乙":[0,8], "己":[0,8],
  "丙":[11,9], "丁":[11,9], "壬":[3,5], "癸":[3,5], "辛":[6,2]
};
/* 天马：按月建三合取马支（与按时支取的驿马分开，月马主远行、变动之机）
   申子辰月马寅(8)、寅午戌月马申(2)、亥卯未月马巳(4)、巳酉丑月马亥(6)，与 MA 同表、起法不同 */
/* 文昌（日干起）：甲巳 乙午 丙戊申 丁己酉 庚亥 辛子 壬寅 癸卯 */
var WENCHANG = { "甲":5, "乙":6, "丙":8, "戊":8, "丁":9, "己":9, "庚":11, "辛":0, "壬":2, "癸":3 };
/* 天德（月建起）：寅丁 卯申 辰壬 巳辛 午亥 未甲 申癸 酉寅 戌丙 亥乙 子巳 丑庚
   地支者可直接看是否临宫；天干者看本宫天/地盘干是否为该干 */
var TIANDE_PAL = { 2:"丁", 3:8, 4:"壬", 5:"辛", 6:11, 7:"甲", 8:"癸", 9:2, 10:"丙", 11:"乙", 0:5, 1:"庚" };
/* 十二长生：阳干顺行、阴干逆行，锚点为各自长生支 */
var CS_ANCHOR = { "甲":["亥",0], "丙":["寅",0], "戊":["寅",0], "庚":["巳",0], "壬":["申",0],
                  "乙":["午",1], "丁":["酉",1], "己":["酉",1], "辛":["子",1], "癸":["卯",1] };
var CS_STAGE = ["长生","沐浴","冠带","临官","帝旺","衰","病","死","墓","绝","胎","养"];

function twelveStage(stem, pal) {
  var zi = (PAL_ZHI[pal] || [])[0]; if (zi == null) return "";
  var a = CS_ANCHOR[stem]; if (!a) return "";
  var ai = ZHI.indexOf(a[0]);
  var off = a[1] === 1 ? ((ai - zi + 12) % 12) : ((zi - ai + 12) % 12);
  return CS_STAGE[off];
}

/* 经典格局：天盘干 + 地盘干 组合（吉格/凶格） */
function palacePatterns(tg, eg) {
  var out = [];
  if (tg === "戊" && eg === "丙") out.push({ n:"青龙返首", v:"吉", t:"贵人相助、谋事易成" });
  if (tg === "丙" && eg === "戊") out.push({ n:"飞鸟跌穴", v:"吉", t:"机遇临门、一举可得" });
  if (tg === "乙" && eg === "辛") out.push({ n:"青龙逃走", v:"凶", t:"失脱被动、计划易落空" });
  if (tg === "辛" && eg === "乙") out.push({ n:"白虎猖狂", v:"凶", t:"争斗冲突、易有伤损" });
  if (tg === "丁" && eg === "癸") out.push({ n:"朱雀投江", v:"凶", t:"口舌文书受阻、消息失实" });
  if (tg === "癸" && eg === "丁") out.push({ n:"螣蛇妖娇", v:"凶", t:"缠绕惊恐、反复难断" });
  return out;
}

/* 三诈五假（吉格组合）：三诈须三奇临宫 + 三吉门 + 太阴/九地/六合；五假各按门/仪/神组合。
   五假忌门迫与奇仪入墓（遇之变吉为凶），blocked=true 时不计。
   口径取《景祐遁甲符应经》与遁甲演义通行本：
   天假＝景门＋三奇＋九天；地假＝杜门＋丁/己/癸＋九地/太阴/六合；人假＝惊门＋丁(六壬)＋九天；
   神假（物假）＝伤门＋丁/己/癸＋九地/六合；鬼假＝死门＋丁/己/癸＋九地 */
var GOOD_DOORS = ["休门", "生门", "开门"];
function zhaJiaPatterns(god, door, gans, blocked) {
  var out = [];
  if (blocked) return out;
  var hasQi = gans.some(function (g) { return g === "乙" || g === "丙" || g === "丁"; });
  var hasDing = gans.indexOf("丁") >= 0;
  var hasYi = gans.some(function (g) { return g === "丁" || g === "己" || g === "癸"; });
  /* 三诈：三奇临宫 + 三吉门 + 太阴/九地/六合 */
  if (hasQi && GOOD_DOORS.indexOf(door) >= 0) {
    if (god === "太阴") out.push({ n: "真诈", v: "吉", t: "三奇得使，贵人暗助，谋事易成" });
    else if (god === "九地") out.push({ n: "重诈", v: "吉", t: "三奇得使，稳扎稳打，先难后成" });
    else if (god === "六合") out.push({ n: "休诈", v: "吉", t: "三奇得使，和合相助，宜缓图" });
  }
  /* 五假 */
  if (door === "景门" && hasQi && god === "九天") out.push({ n: "天假", v: "吉", t: "宜公开进取、求名见贵" });
  else if (door === "杜门" && hasYi && ["九地", "太阴", "六合"].indexOf(god) >= 0) out.push({ n: "地假", v: "吉", t: "宜潜藏联络、暗中等候" });
  else if (door === "伤门" && hasYi && ["九地", "六合"].indexOf(god) >= 0) out.push({ n: "神假", v: "吉", t: "宜埋藏伏护、交易捕捉" });
  else if (door === "死门" && hasYi && god === "九地") out.push({ n: "鬼假", v: "吉", t: "宜借势待机、暗中布局" });
  else if (door === "惊门" && hasDing && god === "九天") out.push({ n: "人假", v: "吉", t: "宜设谋周旋、以言达意" });
  return out;
}

function monthStateScore(monthWX, srcWX) {
  if (monthWX === srcWX) return 100;
  if (SHENG[monthWX] === srcWX) return 90;
  if (SHENG[srcWX] === monthWX) return 50;
  if (KE[monthWX] === srcWX) return 0;
  return 30;
}

/* 用神五行与宫位五行的生克 → 0-100 */
function palaceWuxingScore(useWX, palWX) {
  if (!useWX || !palWX) return 50;
  if (KE[useWX] === palWX) return 62;      // 我克宫：努力有得
  if (KE[palWX] === useWX) return 8;       // 宫克我：多阻
  if (SHENG[useWX] === palWX) return 26;   // 我生宫：消耗
  if (SHENG[palWX] === useWX) return 92;   // 宫生我：得地
  return 78;                               // 比和：平顺
}

/* 前往方位：八方向 → 九宫；仅现场面试且用户选了方向时启用 */
var DIR_PAL = { "北":1, "东北":8, "东":3, "东南":4, "南":9, "西南":2, "西":7, "西北":6 };

function dirScore(q, dir) {
  var pal = DIR_PAL[dir];
  if (!pal) return null;
  var star = q.tianStars[pal] || "", door = q.doors[pal] || "";
  return 0.6 * (DOOR_JI[door] || 50) + 0.4 * (STAR_JI[star] || 50);
}

/* 单个宫位的六因子分 */
/* ===================== 面试场景权重 ===================== */
/* 通用比例（天地人主导法）放到"面试"这一具体事件上要重排：
   天时=这场对话本身的分量与对方当下的势
   地利=场所、奔波、坐向（远程面试没有空间差，几乎作废）
   人和=人与人的通道是否打开，面试本质是沟通
   神助=隐性助力、贵人、对方主观好恶
   格局=流程、材料、审批链的结构性顺逆
   周期=迟滞、拖延、反复（入墓、空亡、伏吟） */
var SCENE_BASE = { 天时:0.26, 地利:0.16, 人和:0.28, 神助:0.12, 格局:0.12, 周期:0.06 };
var ROLE_ADJ = {
  hr:   { 天时:-0.03, 地利:0.00, 人和:-0.05, 神助:-0.02, 格局:0.08, 周期:0.02 },
  lead: { 天时:0.02, 地利:0.00, 人和:0.05, 神助:-0.02, 格局:-0.03, 周期:-0.02 },
  exec: { 天时:0.04, 地利:0.00, 人和:-0.04, 神助:0.07, 格局:-0.06, 周期:-0.01 },
  pay:  { 天时:-0.05, 地利:0.06, 人和:0.02, 神助:0.02, 格局:0.00, 周期:-0.03 },
  /* 同级交叉面：只问"能不能一起干活"，流程与迟滞都不重要 */
  peer: { 天时:-0.02, 地利:0.00, 人和:0.06, 神助:0.03, 格局:-0.05, 周期:-0.02 },
  /* 群面/无领导：多人同场，靠存在感与位置，跟流程无关 */
  group:{ 天时:0.02, 地利:0.04, 人和:0.08, 神助:0.03, 格局:-0.10, 周期:-0.07 }
};
var TOPIC_ADJ = {
  cap:  { 天时:-0.01, 地利:0.00, 人和:0.02, 神助:-0.01, 格局:0.01, 周期:-0.01 },
  fit:  { 天时:-0.02, 地利:0.00, 人和:0.02, 神助:0.04, 格局:-0.02, 周期:-0.02 },
  will: { 天时:0.00, 地利:-0.02, 人和:0.01, 神助:-0.03, 格局:0.01, 周期:0.03 },
  pay:  { 天时:-0.03, 地利:0.03, 人和:0.02, 神助:-0.03, 格局:-0.01, 周期:0.02 }
};
/* ===================== 面试说明 → 权重调整 ===================== */
/* 自由文本无法直接进算法，先解析成"读到了什么 + 各因子该加多少"，
   再交给权重层归一。这一步是本地规则，同一句话永远同一个结果。 */
var NOTE_RULES = [
  { re:/现场|实操|写代码|手撕|白板|coding|做题|机试|上机|case|演示|demo/gi, tag:"现场动手",
    w:{人和:0.06, 天时:0.03, 格局:0.02, 神助:-0.02},
    why:"有现场动手或演示，看的是临场状态与表达，不是提前背好的稿子" },
  { re:/peer|同级|交叉|研发同学|未来同事|平级/gi, tag:"同级交叉",
    w:{人和:0.05, 神助:0.04, 格局:-0.04},
    why:"同级主要判断跟你合不合得来、好不好共事，流程细节不重要" },
  { re:/群面|无领导|小组|多人/gi, tag:"多人同场",
    w:{人和:0.05, 地利:0.04, 神助:0.03, 格局:-0.07},
    why:"多人同场靠被看见的位置和存在感，很难靠流程分" },
  { re:/笔试|测评|问卷|性格测试/gi, tag:"笔试测评",
    w:{格局:0.07, 周期:0.02, 人和:-0.04, 神助:-0.03},
    why:"笔试测评是静态输出，看的是一板一眼的完整度" },
  { re:/英文|英文面|外语|英语/gi, tag:"外语表达",
    w:{人和:0.05, 天时:0.02},
    why:"外语面表达成本更高，通道是否畅通更关键" },
  { re:/汇报|讲方案|讲思路|作品集|PPT|方案/gi, tag:"讲方案",
    w:{人和:0.03, 天时:0.03, 格局:0.02},
    why:"要讲东西，气势与结构比回答更重要" },
  { re:/压力|打压|挑战|刁难|质疑/gi, tag:"压力面",
    w:{神助:0.05, 天时:0.02, 人和:-0.03},
    why:"压力面拼的是不被带走的定力，不是话说得多顺" },
  { re:/老板|高管|CEO|CTO|创始人|VP|总裁|终面/gi, tag:"高层拍板",
    w:{神助:0.05, 天时:0.03, 格局:-0.04},
    why:"高层看的印象与意愿，流程细节他不关心" },
  { re:/谈薪|薪资|薪酬|offer|年包|package|涨薪/gi, tag:"谈条件",
    w:{地利:0.04, 人和:0.02, 天时:-0.03},
    why:"谈条件靠现场压场与话术节奏，不靠撞时机" },
  { re:/长时间|半天|一整天|三个小时|3小时|两小时|2小时|多轮/gi, tag:"长时段",
    w:{周期:0.06, 天时:0.02},
    why:"时间拉长，后半程掉状态和被打断的风险都上升" },
  { re:/视频|远程|线上|zoom|腾讯会议|飞书会议/gi, tag:"线上进行",
    w:{地利:-0.12, 人和:0.05, 天时:0.04, 神助:0.03},
    why:"线上不共用空间，地利基本作废，权重让给沟通通道" },
  { re:/面对面|现场面|到公司|办公室|线下/gi, tag:"到场见面",
    w:{地利:0.10, 人和:-0.03},
    why:"到场见面，场地、奔波与坐向重新变得重要" },
  { re:/直属|主管|汇报线|业务负责人|带队/gi, tag:"直属主管",
    w:{人和:0.04, 天时:0.02, 格局:-0.03},
    why:"直属主管要判断你能不能干活，专业问答就是主战场" },
  { re:/背调|资料|材料|表格|简历|离职证明/gi, tag:"材料流程",
    w:{格局:0.06, 周期:0.02},
    why:"材料与流程占比高，容易在细节上出岔" }
];

function noteAdj(text) {
  var w = {}, tags = [], seen = {}, i, k;
  if (!text) return { w: w, tags: tags };
  for (i = 0; i < NOTE_RULES.length; i++) {
    var r = NOTE_RULES[i];
    r.re.lastIndex = 0;
    var m = text.match(r.re);
    if (!m || seen[r.tag]) continue;
    seen[r.tag] = 1;
    var hit = m[0];
    tags.push({ tag: r.tag, hit: hit, why: r.why });
    for (k in r.w) w[k] = (w[k] || 0) + r.w[k];
  }
  return { w: w, tags: tags };
}

/* 前端直接勾选规则标签（不经文本正则），按标签取权重 */
function noteAdjTags(tagArr) {
  var w = {}, tags = [], seen = {};
  (tagArr || []).forEach(function (t) {
    for (var i = 0; i < NOTE_RULES.length; i++) {
      var r = NOTE_RULES[i];
      if (r.tag === t && !seen[t]) {
        seen[t] = 1;
        tags.push({ tag: r.tag, why: r.why });
        for (var k in r.w) w[k] = (w[k] || 0) + r.w[k];
      }
    }
  });
  return { w: w, tags: tags };
}

var W_KEYS = ["天时","地利","人和","神助","格局","周期"];

function sceneWeights(form, role, topic, noteText) {
  var w = {}, i;
  for (i = 0; i < 6; i++) w[W_KEYS[i]] = SCENE_BASE[W_KEYS[i]];
  var ra = ROLE_ADJ[role] || {}, ta = TOPIC_ADJ[topic] || {};
  for (i = 0; i < 6; i++) w[W_KEYS[i]] += (ra[W_KEYS[i]] || 0) + (ta[W_KEYS[i]] || 0);
  var na = (Array.isArray(noteText) ? noteAdjTags(noteText) : noteAdj(noteText)).w, sumAdj = 0, kk;
  for (kk in na) sumAdj += Math.abs(na[kk]);
  if (sumAdj > 0.14) { var sf = 0.14 / sumAdj; for (kk in na) na[kk] *= sf; }   /* 说明解读的总影响力设上限，避免被一段话带跑 */
  for (i = 0; i < 6; i++) w[W_KEYS[i]] += (na[W_KEYS[i]] || 0);
  if (form === "remote") {
    /* 远程不共用空间：地利让位给"沟通通道"与"时段势能" */
    var move = w["地利"] - 0.01;
    w["地利"] = 0.01;
    w["人和"] += move * 0.30;
    w["天时"] += move * 0.35;
    w["神助"] += move * 0.20;
    w["格局"] += move * 0.15;
  }
  /* 地板：任何一项都不至于被压到无声；远程地利单独留 1% 表示"作废" */
  for (i = 0; i < 6; i++) {
    var floor = (W_KEYS[i] === "地利" && form === "remote") ? 0.01 : 0.05;
    if (w[W_KEYS[i]] < floor) w[W_KEYS[i]] = floor;
  }
  var sum = 0;
  for (i = 0; i < 6; i++) sum += w[W_KEYS[i]];
  var out = {};
  for (i = 0; i < 6; i++) out[W_KEYS[i]] = w[W_KEYS[i]] / sum;
  /* 软上限：任何单项不超过 42%，避免一段说明把排序压成单因子 */
  if (out["人和"] > 0.42) {
    var ex = out["人和"] - 0.42, rest = 0;
    out["人和"] = 0.42;
    for (i = 0; i < 6; i++) if (W_KEYS[i] !== "人和") rest += out[W_KEYS[i]];
    for (i = 0; i < 6; i++) if (W_KEYS[i] !== "人和") out[W_KEYS[i]] += ex * (out[W_KEYS[i]] / rest);
  }
  return out;
}

function palaceScore(q, p, pal, useWX, w) {
  if (pal === 5) pal = 2;
  var star = q.tianStars[pal] || "";
  var door = q.doors[pal] || "";
  var god = q.gods[pal] || "";
  var palWX = WUXING_OF[pal];
  var mWX = MONTH_WX[p.mZhi];

  var starWX = STAR_WX[star] || "土";
  var tian = 0.65 * (STAR_JI[star] || 50) + 0.35 * monthStateScore(mWX, starWX);

  /* 地利三项：宫对我的生克（40%）＋ 月令对宫的旺衰（35%）＋ 前往方位（25%，仅现场） */
  var dayWX = GAN_WX[p.dIdx % 10];
  var relScore = palaceWuxingScore(dayWX, palWX);
  var monthScore = monthStateScore(mWX, palWX);
  var dirS = useWX ? null : null;
  var di, diParts = { rel: relScore, month: monthScore, dir: null };
  if (arguments.length > 5 && arguments[5] && arguments[5].dirPal) {
    var ds = dirScore(q, arguments[5].dirPal);
    if (ds !== null) { diParts.dir = Math.round(ds); di = 0.40 * relScore + 0.35 * monthScore + 0.25 * ds; }
    else { di = 0.55 * relScore + 0.45 * monthScore; }
  } else {
    di = 0.55 * relScore + 0.45 * monthScore;
  }

  /* 门宫四等（《奇门法窍》《烟波钓叟歌》《景祐遁甲符应经》口径）
     迫：门克宫 → 吉门吉减去、凶门祸更重（整体下压）
     制：宫克门 → 吉事不吉、凶事不凶（双向向 50 收敛）
     和：门生宫 → 吉门更吉、凶门得生祸难避（放大离差）
     义：宫生门 → 同上，幅度略小 */
  var doorBase = DOOR_JI[door] || 50;
  var dwx = DOOR_WX[door];
  var doorRel = "";
  if (KE[dwx] === palWX) { doorBase = doorBase * 0.62; doorRel = "门迫"; }
  else if (KE[palWX] === dwx) { doorBase = 50 + (doorBase - 50) * 0.74; doorRel = "宫制"; }
  else if (SHENG[dwx] === palWX) { doorBase = 50 + (doorBase - 50) * 1.10; doorRel = "和"; }
  else if (SHENG[palWX] === dwx) { doorBase = 50 + (doorBase - 50) * 1.05; doorRel = "义"; }
  if (doorBase > 99) doorBase = 99; if (doorBase < 3) doorBase = 3;
  var ren = doorBase;

  var shen = GOD_JI[god] || 50;
  var shenNote = [], geNote = [];
  var zhiList = palZhis(pal);

  /* 天乙贵人：日干贵人地支临本宫 → 神助加分并标注 */
  var dayGanName = GAN[p.dIdx % 10];
  var guiZhi = GUIREN[dayGanName] || [];
  var hasGuiren = zhiList.some(function (z) { return guiZhi.indexOf(z) >= 0; });
  if (hasGuiren) { shen += 8; shenNote.push("天乙贵人临宫"); }
  /* 文昌：日干文昌地支临本宫，利文书、表达 */
  var wcZhi = WENCHANG[dayGanName];
  var hasWenchang = wcZhi != null && zhiList.indexOf(wcZhi) >= 0;
  if (hasWenchang) { shen += 5; shenNote.push("文昌临宫"); }
  /* 天德（地支部分）：月建天德为地支时，临本宫即命中；天干部分须等三干定义后再判，见下方 */
  var td = TIANDE_PAL[p.mZhi];
  var hasTiande = false;
  if (typeof td === "number") hasTiande = zhiList.indexOf(td) >= 0;
  if (hasTiande) { shen += 5; shenNote.push("天德临宫"); }
  /* 天马（月马）临宫：主变动、远方之机 */
  var tianmaPal = MA[ZHI[p.mZhi]];
  var hasTianma = (tianmaPal === pal);
  if (hasTianma) { shen += 4; shenNote.push("天马临宫（月马）"); }

  /* 格局：三奇临宫、三奇得使（三奇临值使门）、经典吉/凶格 */
  var ge = 50;
  var tianGan = (q.tianStems || {})[pal] || "";
  /* 天禽随天芮所带的中宫地盘干：一并纳入格局 / 三奇 / 入墓 / 击刑判定 */
  var extraGan = (q.tianStemsExtra || {})[pal] || "";
  var earthGan = (q.earth || {})[pal] || "";
  /* 天德（天干部分）：月建天德为天干时，本宫天盘干/地盘干/寄干任一为该干即命中 */
  if (!hasTiande && td && (tianGan === td || earthGan === td || extraGan === td)) {
    shen += 5; shenNote.push("天德临宫");
  }
  if (shen > 96) shen = 96;
  var pats = palacePatterns(tianGan, earthGan);
  if (extraGan) {
    palacePatterns(extraGan, earthGan).forEach(function (pt) {
      if (!pats.some(function (x) { return x.n === pt.n; })) pats.push(pt);
    });
  }
  var _ruMu = { "乙":10, "丙":10, "戊":10, "丁":1, "己":1, "庚":1, "辛":4, "壬":4, "癸":7 };
  var jiaBlocked = doorRel === "门迫" || [tianGan, extraGan].filter(Boolean).some(function (g) { return zhiList.indexOf(_ruMu[g]) >= 0; });
  zhaJiaPatterns(god, door, [tianGan, extraGan].filter(Boolean), jiaBlocked).forEach(function (pt) {
    if (!pats.some(function (x) { return x.n === pt.n; })) pats.push(pt);
  });
  var sanQi = ["乙", "丙", "丁"];
  var isMinePal = !!(arguments[5] && arguments[5].isMine);
  /* 三奇临宫：日干宫（我宫）+12；对方宫三奇只作「对方得奇」参考，减半 +6 */
  if (sanQi.indexOf(tianGan) >= 0 || sanQi.indexOf(extraGan) >= 0) { ge += isMinePal ? 12 : 6; geNote.push(isMinePal ? "三奇临宫" : "三奇临宫（用神宫）"); }
  /* 三奇得使：《奇门法窍》——三奇在天盘、所临之门正是值使门（并非「三奇临值符宫」） */
  if (door === q.fuDoor && (sanQi.indexOf(tianGan) >= 0 || sanQi.indexOf(extraGan) >= 0)) { ge += 8; geNote.push("三奇得使"); }
  pats.forEach(function (pt) {
    geNote.push(pt.n + (pt.v === "吉" ? "（吉）" : "（凶）"));
    ge += (pt.v === "吉" ? 10 : -12);
  });
  if (ge > 92) ge = 92; if (ge < 10) ge = 10;

  /* 周期：旬空（分真空/半假空/假空）、入墓（分真墓/假墓）、伏吟 */
  var zhou = 62, zhouNote = [];
  var kongStatus = "", muStatus = "";
  var kong = q.kongZhi || [];
  var dayZhi = p.dIdx % 12, monthZhi = p.mZhi;
  var maPalHere = MA[ZHI[p.hZhi]];

  /* ---- 真假空亡：填实（日/月支临空亡支）、冲实（日/月支冲空亡支）、驿马本宫/对宫解救 ---- */
  var kongHere = zhiList.filter(function (z) { return kong.indexOf(z) >= 0; });
  if (kongHere.length) {
    var rescuedKong = kongHere.filter(function (z) {
      var byFill = (dayZhi === z || monthZhi === z);
      var byClash = (dayZhi === CHONG_ZHI[z] || monthZhi === CHONG_ZHI[z]);
      var byMa = (maPalHere === pal || maPalHere === CHONG[pal]);
      return byFill || byClash || byMa;
    });
    var kStatus = rescuedKong.length === kongHere.length ? "假空" : (rescuedKong.length > 0 ? "半假空" : "真空");
    kongStatus = kStatus;
    var kCut = kStatus === "真空" ? 12 : (kStatus === "半假空" ? 8 : 4);
    zhou -= kCut;
    var kWhy = kStatus === "真空" ? "日、月支既未填实冲实，也无驿马解救"
      : "空亡支 " + rescuedKong.map(function (z) { return ZHI[z]; }).join("、") + " 得填实、冲实或驿马解救";
    zhouNote.push(kStatus + "：" + kWhy);
  }

  /* 伏吟（星在本宫）：旬首落中五时值符寄坤二，星为天禽随天芮，按寄宫比较 */
  var fuPalEff = q.fuPalace === 5 ? 2 : q.fuPalace;
  var starHere = (q.fuPalace === 5 && star === "天芮") ? q.fuStar : star;
  if (starHere === q.fuStar && pal === fuPalEff) { zhou -= 6; zhouNote.push("伏吟"); }

  /* 入墓（通行口诀：乙丙戊入乾戌、丁己庚入艮丑、辛壬入巽辰、癸入坤未），值为此地支索引；
     假墓：日/月支临冲墓之支，墓库被冲开，被困之力减轻。 */
  var ruMu = { "乙":10, "丙":10, "戊":10, "丁":1, "己":1, "庚":1, "辛":4, "壬":4, "癸":7 };
  var MU_RESCUE = { "乙":4, "丙":4, "戊":4, "丁":7, "己":7, "庚":7, "辛":10, "壬":10, "癸":1 };
  var muGan = [tianGan, extraGan].filter(Boolean).find(function (g) { return ruMu[g] != null && zhiList.indexOf(ruMu[g]) >= 0; });
  if (muGan) {
    var rescueZhi = MU_RESCUE[muGan];
    var muRescued = rescueZhi != null && (dayZhi === rescueZhi || monthZhi === rescueZhi);
    muStatus = muRescued ? "假墓" : "真墓";
    zhou -= muRescued ? 3 : 8;
    zhouNote.push(muRescued ? "假墓：" + ZHI[rescueZhi] + "冲开墓库，被困之力减轻" : "真入墓：墓库未被冲开，受困明显");
  }
  var jixingHere = [tianGan, extraGan].filter(Boolean).some(function (g) { return JIXING[g] === pal; });
  if (jixingHere) { zhou -= 8; zhouNote.push("六仪击刑"); }
  var cs = twelveStage(tianGan, pal) || (extraGan ? twelveStage(extraGan, pal) : "");
  if (zhou < 10) zhou = 10;

  if (!w) w = { "天时":0.25, "地利":0.25, "人和":0.25, "神助":0.10, "格局":0.10, "周期":0.05 };
  var total = w["天时"]*tian + w["地利"]*di + w["人和"]*ren + w["神助"]*shen + w["格局"]*ge + w["周期"]*zhou;
  return {
    total: Math.round(total),
    f: { 天时: Math.round(tian), 地利: Math.round(di), 人和: Math.round(ren), 神助: Math.round(shen), 格局: Math.round(ge), 周期: Math.round(zhou) },
    star: star, door: door, god: god, gan: tianGan, notes: geNote.concat(zhouNote),
    doorRel: doorRel, diParts: diParts, pats: pats, cs: cs,
    jixing: jixingHere, kongStatus: kongStatus, muStatus: muStatus,
    tianma: hasTianma, wenchang: hasWenchang, tiande: hasTiande, guiren: hasGuiren,
    tianParts: { star: star, starBase: Math.round(STAR_JI[star]||50), month: Math.round(monthStateScore(mWX, starWX)) },
    shenBase: GOD_JI[god]||50, shenNote: shenNote, geNote: geNote, zhouNote: zhouNote
  };
}

/* 按角色取用神（问什么看什么）：
   hr   → 值使门（流程关卡、执行推进）
   lead → 开门（职务、事业、能力）
   peer → 月干（同辈，占同辈看月干）
   exec → 值符（领导、拍板）
   pay  → 生门（财）
   group→ 六合（多人聚合）
   取到哪一宫，就以那一宫为「对方」，并在计分时剔除该用神自身那一项（坐标不当分数）。 */
/* 干支序号（甲子=0）→ 旬首六仪：甲子戊、甲戌己、甲申庚、甲午辛、甲辰壬、甲寅癸 */
function gzIndexOf(gan, zhi) {
  if (gan == null || zhi == null || gan < 0 || zhi < 0) return -1;
  for (var i = 0; i < 60; i++) { if (i % 10 === gan && i % 12 === zhi) return i; }
  return -1;
}
function xunInstrument(gzIdx) {
  if (gzIdx == null || gzIdx < 0) return "戊";
  return ({ 0: "戊", 10: "己", 20: "庚", 30: "辛", 40: "壬", 50: "癸" })[gzIdx - (gzIdx % 10)] || "戊";
}

/* 非面试（择日）场景按事体取用神：
   入宅（阳宅）→ 生门（阳宅房屋）；嫁娶 → 六合（婚姻状态）；阴宅 → 死门（坟墓地气）。
   面试场景仍按角色取：开门/值使/月干/值符/生门/六合。 */
var SCENE_USE = {
  house:  ["door", "生门"],
  bridal: ["god", "六合"],
  grave:  ["door", "死门"],
  onboard:["door", "开门"]
};
function useGodPalace(q, p, role, scene) {  var MAP = {
    hr: ["door", "值使"], lead: ["door", "开门"], peer: ["stem", "月干"],
    exec: ["god", "值符"], pay: ["door", "生门"], group: ["god", "六合"]
  };
  var spec = (scene && scene !== "interview") ? (SCENE_USE[scene] || MAP.lead) : (MAP[role] || SCENE_USE[scene] || MAP.lead), t = spec[0], which = spec[1];
  var pal = 0, label = "", k;
  if (t === "door") {
    var want = which === "值使" ? q.fuDoor : which;
    for (k in q.doors) { if (q.doors[k] === want) { pal = +k; break; } }
    label = which === "值使" ? ("值使" + q.fuDoor) : which;
  } else if (t === "god") {
    if (which === "值符") { pal = q.tianFuPalace; label = "值符"; }
    else { for (k in q.gods) { if (q.gods[k] === which) { pal = +k; break; } } label = which; }
  } else if (t === "stem") {
    var ch = GAN[p.mGan];
    /* 甲不显于九宫，按该月干支所在旬的旬首仪代（甲子戊、甲戌己、甲申庚、甲午辛、甲辰壬、甲寅癸） */
    if (ch === "甲") ch = xunInstrument(gzIndexOf(p.mGan, p.mZhi));
    var ts = q.tianStems || {};
    for (k in ts) { if (ts[k] === ch) { pal = +k; break; } }
    if (!pal && q.stemPalace[ch]) pal = q.stemPalace[ch];
    label = "月干" + GAN[p.mGan] + (GAN[p.mGan] === "甲" ? "（遁" + ch + "）" : "");
  }
  if (!pal || pal === 5) { pal = (q.tianFuPalace === 5 ? 2 : q.tianFuPalace); label += "（寄宫）"; }
  var drop = t === "door" ? "人和" : (t === "god" ? "神助" : null);
  return { pal: pal, type: t, which: which, label: label, drop: drop };
}

function scoreMoment(ms, lon, opts) {
  opts = opts || {};
  var p = fourPillars(ms, lon);
  var q = qimenPan(p);
  var ds = dayStrength(p);

  /* 日干为求测人，取「加临」之宫，即天盘日干所在宫；
     不能取地盘日干宫——对方宫（值符/值使/门/神）都在天盘层，
     一边天盘一边地盘就是混层比。 */
  var myStem = GAN[p.dIdx % 10];
  /* 甲日无甲可用：甲常隐于六仪，按旬首之仪代（甲子戊/甲戌己/甲申庚/甲午辛/甲辰壬/甲寅癸） */
  if (myStem === "甲") {
    var _xs = p.dIdx - (p.dIdx % 10);
    myStem = ({ 0: "戊", 10: "己", 20: "庚", 30: "辛", 40: "壬", 50: "癸" })[_xs] || "戊";
  }
  var myPal = 0, _k, _ts = q.tianStems || {};
  for (_k in _ts) { if (_ts[_k] === myStem) { myPal = +_k; break; } }
  if (!myPal && q.tianStemsExtra) { for (_k in q.tianStemsExtra) { if (q.tianStemsExtra[_k] === myStem) { myPal = +_k; break; } } }
  if (!myPal) myPal = q.stemPalace[myStem] || (p.dIdx % 9 + 1);
  if (myPal === 5) myPal = 2;
  var use = useGodPalace(q, p, opts.role || null, opts.scene || null);
  var fuPal = use.pal;

  var useWX = opts.me ? null : WUXING_OF[myPal];
  var w = opts.weights || sceneWeights("remote", "lead", "cap");
  var mine = palaceScore(q, p, myPal, null, w, Object.assign({}, opts, { isMine: true }));
  /* 用神既然用来定位对方宫（值符落宫），其自身吉凶（神助恒 92）不再计分，
     否则等于「坐标当成分数」：该因子在对方宫里是常数，只抬基线、不含信息。
     其余五项按原比例重新归一。 */
  var dropF = use.drop, ow = {}, s2 = 0, kk;
  for (kk in w) { if (kk === dropF) { ow[kk] = 0; } else { ow[kk] = w[kk]; s2 += w[kk]; } }
  for (kk in ow) { if (kk !== dropF) ow[kk] = ow[kk] / s2; }
  var other = palaceScore(q, p, fuPal, null, ow, null);

  /* 日干与用神同宫时不再按 0.62/0.38 拆（拆了也是同一个数），直接用本宫总分 */
  /* 日干与用神同宫：只算一次，且同样剔除用神项，避免把「值符=贵人」既算成我的助力、又算成对方的坐标 */
  var raw;
  if (myPal === fuPal) {
    var sameSc = palaceScore(q, p, myPal, null, ow, { isMine: true });
    raw = sameSc.total;
    mine = sameSc;
  } else {
    raw = 0.62 * mine.total + 0.38 * other.total;
  }
  var score = 55 + (raw - 55) * 1.55;
  /* 局面修正：以宫论宫（日干落宫 vs 用神落宫，主流取法：宫为地、为体）
     另取天盘干做一层校验：干同向则加固，干与宫相反则减半 */
  var relType = relation(WUXING_OF[fuPal], WUXING_OF[myPal]);
  var REL_ADJ = { "生": 4, "被克": 3, "同": 1, "被生": -3, "克": -5 };
  var relAdj = REL_ADJ[relType] || 0;
  var fuStem = (q.tianStems || {})[fuPal] || "";
  var stemRel = (fuStem && GAN_WX[fuStem]) ? relation(GAN_WX[fuStem], GAN_WX[myStem]) : "";
  /* 干与宫同向：正向关系加固 +2（吉上加吉）；负向关系按 ×1.4 比例放大（凶象被印证、更确定），
     用乘法而非固定扣分，弱负向（泄气）不会跳到受克档；干与宫相反则基础分 ×0.6 折半。 */
  if (stemRel === relType) {
    if (relAdj > 0) relAdj += 2;
    else if (relAdj < 0) relAdj = Math.round(relAdj * 1.4);
  }
  else if (stemRel) relAdj = Math.round(relAdj * 0.6);
  score += relAdj;

  /* 盘面级结构：伏吟（值符归本宫）、反吟（值符落对冲宫）；旬首在中五时按寄宫坤二比较 */
  var fuPal0 = q.fuPalace === 5 ? 2 : q.fuPalace;
  var fuyin = q.tianFuPalace === fuPal0;
  var fanyin = CHONG[fuPal0] === q.tianFuPalace && !fuyin;

  /* 值使门落宫 → 门反吟 / 门伏吟 / 玉女守门（须先于结构硬伤计算） */
  var zhishiPal = 0, _dk;
  for (_dk in q.doors) { if (q.doors[_dk] === q.fuDoor) { zhishiPal = +_dk; break; } }
  /* 门反吟/门伏吟按值使门的「本宫」比较：旬首落中五时值使门本宫为坤二（寄宫），不是五 */
  var doorFanyin = zhishiPal > 0 && CHONG[fuPal0] === zhishiPal;
  var doorFuyin = zhishiPal > 0 && zhishiPal === fuPal0;
  var jadeGirl = q.stemPalace["丁"] === zhishiPal;

  /* 结构硬伤：仅真空/真墓重扣，半假空减半，假空/假墓不直扣（已在周期因子内分级减分） */
  var hardAdj = 0;
  var mN = mine.notes.join(","), oN = other.notes.join(",");
  function kongCut(st) { return st === "真空" ? 1 : (st === "半假空" ? 0.5 : 0); }
  var samePal = (myPal === fuPal);   /* 同宫时对方宫就是我宫，硬伤只扣一次 */
  hardAdj -= 6 * kongCut(mine.kongStatus);
  if (!samePal) hardAdj -= 3 * kongCut(other.kongStatus);
  if (mN.indexOf("伏吟") >= 0 || oN.indexOf("伏吟") >= 0) hardAdj -= 6;
  if (fanyin) hardAdj -= 5;
  if (doorFanyin) hardAdj -= 3;
  if (mine.muStatus === "真墓") hardAdj -= 4;
  if (mine.jixing) hardAdj -= 4;
  if (!samePal && other.jixing) hardAdj -= 2;
  score += hardAdj;

  /* 马星：驿马按时支三合；丁马按日/时旬首 */
  var maPal = MA[ZHI[p.hZhi]];
  var tianmaPal = MA[ZHI[p.mZhi]];   /* 天马（月马）落宫 */
  /* 丁马按日干支所在旬首（与上游 dingMa 口径一致） */
  var dayXunHeadIdx = Math.floor(p.dIdx / 10);
  var dingZhi = DINGMA[XUN_FULL[dayXunHeadIdx]] || "";
  var dingPal = dingZhi ? ZHI_PAL[ZHI.indexOf(dingZhi)] : null;

  var bias = opts.bias || 0;
  score += bias;
  var xiyongAdj = 0;

  /* 命局喜忌：时支五行落在喜用一侧加成 */
  if (opts.xiyong) {
    var hourWX = MONTH_WX[p.hZhi];
    if (hourWX === opts.xiyong) { score += 8; xiyongAdj = 8; }               /* 时支即喜用：喜用临位 */
    else if (KE[hourWX] === opts.xiyong) { score -= 8; xiyongAdj = -8; }     /* 时支克喜用：忌神当令 */
    else if (SHENG[hourWX] === opts.xiyong) { score += 4; xiyongAdj = 4; }   /* 时支生喜用：间接助力 */
    else if (SHENG[opts.xiyong] === hourWX) { score -= 4; xiyongAdj = -4; }  /* 喜用去生时支：泄气 */
  }

  score = Math.max(30, Math.min(94, Math.round(score)));
  return {
    score: score, pillars: p, qimen: q, strength: ds,
    detail: {
      mine: mine, other: other, myPal: myPal, fuPal: fuPal, use: use, myStem: myStem,
      hourWX: MONTH_WX[p.hZhi], xiyong: opts.xiyong || null,
      rel: relation(WUXING_OF[fuPal], WUXING_OF[myPal]),
      myWX: WUXING_OF[myPal], fuWX: WUXING_OF[fuPal],
      facts: {
        fuyin: fuyin, fanyin: fanyin, doorFuyin: doorFuyin, doorFanyin: doorFanyin,
        maPal: maPal, maZhi: MA_ZHI[ZHI[p.hZhi]] || "", dingPal: dingPal, dingZhi: dingZhi,
        kongDayZhi: q.kongDayZhi,
        jadeGirl: jadeGirl,
        patsMine: mine.pats, patsOther: other.pats,
        csMine: mine.cs, csOther: other.cs,
        jixingMine: mine.jixing, jixingOther: other.jixing,
        tianmaPal: tianmaPal, tianmaMine: mine.tianma, tianmaOther: other.tianma,
        wenchangMine: mine.wenchang, tiandeMine: mine.tiande
      }
    },
    calc: {
      w: w, ow: ow, mineTotal: mine.total, otherTotal: other.total,
      raw: Math.round(raw * 10) / 10, bias: bias, xiyongAdj: xiyongAdj, final: Math.round(score),
      relAdj: relAdj, relType: relType, stemRel: stemRel, doorRel: mine.doorRel, use: use, hardAdj: hardAdj
    }
  };
}

/* ---------- 5. 日课择日规则（入宅 / 嫁娶） ---------- */

/* 农历换算 1900–2100（bit-packed 年历，标准万年历算法） */
var LUNAR_INFO = [
0x04bd8,0x04ae0,0x0a570,0x054d5,0x0d260,0x0d950,0x16554,0x056a0,0x09ad0,0x055d2,
0x04ae0,0x0a5b6,0x0a4d0,0x0d250,0x1d255,0x0b540,0x0d6a0,0x0ada2,0x095b0,0x14977,
0x04970,0x0a4b0,0x0b4b5,0x06a50,0x06d40,0x1ab54,0x02b60,0x09570,0x052f2,0x04970,
0x06566,0x0d4a0,0x0ea50,0x06e95,0x05ad0,0x02b60,0x186e3,0x092e0,0x1c8d7,0x0c950,
0x0d4a0,0x1d8a6,0x0b550,0x056a0,0x1a5b4,0x025d0,0x092d0,0x0d2b2,0x0a950,0x0b557,
0x06ca0,0x0b550,0x15355,0x04da0,0x0a5b0,0x14573,0x052b0,0x0a9a8,0x0e950,0x06aa0,
0x0aea6,0x0ab50,0x04b60,0x0aae4,0x0a570,0x05260,0x0f263,0x0d950,0x05b57,0x056a0,
0x096d0,0x04dd5,0x04ad0,0x0a4d0,0x0d4d4,0x0d250,0x0d558,0x0b540,0x0b6a0,0x195a6,
0x095b0,0x049b0,0x0a974,0x0a4b0,0x0b27a,0x06a50,0x06d40,0x0af46,0x0ab60,0x09570,
0x04af5,0x04970,0x064b0,0x074a3,0x0ea50,0x06b58,0x055c0,0x0ab60,0x096d5,0x092e0,
0x0c960,0x0d954,0x0d4a0,0x0da50,0x07552,0x056a0,0x0abb7,0x025d0,0x092d0,0x0cab5,
0x0a950,0x0b4a0,0x0baa4,0x0ad50,0x055d9,0x04ba0,0x0a5b0,0x15176,0x052b0,0x0a930,
0x07954,0x06aa0,0x0ad50,0x05b52,0x04b60,0x0a6e6,0x0a4e0,0x0d260,0x0ea65,0x0d530,
0x05aa0,0x076a3,0x096d0,0x04afb,0x04ad0,0x0a4d0,0x1d0b6,0x0d250,0x0d520,0x0dd45,
0x0b5a0,0x056d0,0x055b2,0x049b0,0x0a577,0x0a4b0,0x0aa50,0x1b255,0x06d20,0x0ada0,
0x14b63,0x09370,0x049f8,0x04970,0x064b0,0x168a6,0x0ea50,0x06b20,0x1a6c4,0x0aae0,
0x0a2e0,0x0d2e3,0x0c960,0x0d557,0x0d4a0,0x0da50,0x05d55,0x056a0,0x0a6d0,0x055d4,
0x052d0,0x0a9b8,0x0a950,0x0b4a0,0x0b6a6,0x0ad50,0x055a0,0x0aba4,0x0a5b0,0x052b0,
0x0b273,0x06930,0x07337,0x06aa0,0x0ad50,0x14b55,0x04b60,0x0a570,0x054e4,0x0d160,
0x0e968,0x0d520,0x0daa0,0x16aa6,0x056d0,0x04ae0,0x0a9d4,0x0a2d0,0x0d150,0x0f252,
0x0d520];
function _leapMonth(y){ return LUNAR_INFO[y-1900] & 0xf; }
function _leapDays(y){ var lm=_leapMonth(y); if(!lm) return 0; return (LUNAR_INFO[y-1900] & 0x10000)?30:29; }
function _monthDays(y,m){ return (LUNAR_INFO[y-1900] & (0x10000>>m))?30:29; }
function _lunarYearDays(y){ var s=348,i; for(i=1;i<=12;i++){ if(_monthDays(y,i)===30) s+=1; } return s+_leapDays(y); }
function lunarFromDate(y,m,d){
  var offset = Math.floor((Date.UTC(y,m-1,d) - Date.UTC(1900,0,31))/86400000);
  var i=1900, temp=0;
  for(; i<2101 && offset>0; i++){ temp=_lunarYearDays(i); offset-=temp; }
  if(offset<0){ offset+=temp; i--; }
  var year=i, lm=_leapMonth(year), isLeap=false, month=1, k;
  for(k=1;k<=13 && offset>0;k++){
    if(lm>0 && k===lm+1 && !isLeap){ --k; isLeap=true; temp=_leapDays(year); }
    else temp=_monthDays(year,k);
    if(isLeap && k===lm+1) isLeap=false;
    offset-=temp;
  }
  if(offset===0 && lm>0 && k===lm+1){ if(isLeap){isLeap=false;} else {isLeap=true; --k;} }
  if(offset<0){ offset+=temp; --k; }
  month=k;
  return { year:year, month:month, day:offset+1, leap:isLeap };
}

/* 十二建星：以月建起「建」，日支顺行 */
var JIAN_STAR = ["建","除","满","平","定","执","破","危","成","收","开","闭"];
var JIAN_JI = { "除":1,"危":1,"定":1,"执":1,"成":1,"开":1 };
var JIAN_BAD = { "破":1,"闭":1 };
/* 嫁娶专用：周堂八位、八专、四忌四穷 */
var ZHOUTANG = ["夫","姑","堂","翁","第","灶","妇","厨"];   /* 《协纪辨方书》卷三十五：乾翁坎第艮灶震妇巽厨离夫坤姑兑堂；大月自夫顺数、小月自妇逆数 */
var BAZHUAN = ["甲寅","乙卯","丁未","己未","庚申","辛酉","戊戌","癸丑"];
var YUEYAN_Z = {2:10,3:9,4:8,5:7,6:6,7:5,8:4,9:3,10:2,11:1,0:0,1:11};   /* 月厌：正月起戌逆行 */
/* 阴宅月令凶神（与入宅般移层同源，起例据《协纪辨方书》义例；月支索引：寅=2…丑=1） */
var YUEXING_M = {2:5,3:0,4:4,5:8,6:6,7:1,8:2,9:9,10:7,11:11,0:3,1:10};  /* 月建相刑 */
var YUEYAN_M  = {2:10,3:9,4:8,5:7,6:6,7:5,8:4,9:3,10:2,11:1,0:0,1:11}; /* 正月起戌逆行十二辰 */
var JIESHA_M  = {2:11,6:11,10:11, 11:8,3:8,7:8, 8:5,0:5,4:5, 5:2,9:2,1:2};   /* 月三合绝辰 */
var ZAISHA_M  = {2:0,6:0,10:0, 11:9,3:9,7:9, 8:6,0:6,4:6, 5:3,9:3,1:3};       /* 月三合胎辰 */
var YUESHA_M  = {2:1,3:10,4:7,5:4,6:1,7:10,8:7,9:4,10:1,11:10,0:7,1:4};       /* 正月起丑逆行四季 */
var DASHI_M   = {2:3,6:3,10:3, 11:0,3:0,7:0, 8:9,0:9,4:9, 5:6,9:6,1:6};       /* 月三合沐浴 */
var TIANLI_M  = {2:9,6:9,10:9, 11:6,3:6,7:6, 8:3,0:3,4:3, 5:0,9:0,1:0};       /* 月三合死辰 */
var GUIJI_M   = {2:1,8:1,5:1,11:1, 0:2,6:2,3:2,9:2, 4:0,10:0,1:0,7:0};        /* 孟丑仲寅季子 */
var WANGWANG_M= {2:2,3:5,4:8,5:11,6:3,7:6,8:9,9:0,10:4,11:7,0:10,1:1};        /* 正月寅二月巳… */
var SIFEI_M = {2:["庚申","辛酉"],3:["庚申","辛酉"],4:["庚申","辛酉"], 5:["壬子","癸亥"],6:["壬子","癸亥"],7:["壬子","癸亥"], 8:["甲寅","乙卯"],9:["甲寅","乙卯"],10:["甲寅","乙卯"], 11:["丙午","丁巳"],0:["丙午","丁巳"],1:["丙午","丁巳"]}; /* 四时死气干支 */
var WUMU_M = {2:"乙未",3:"乙未", 5:"丙戌",6:"丙戌", 8:"辛丑",9:"辛丑", 11:"壬辰",0:"壬辰", 4:"戊辰",7:"戊辰",10:"戊辰",1:"戊辰"}; /* 旺干临墓 */
var SIJI_GAN = [0,2,6,8];      /* 春甲子、夏丙子、秋庚子、冬壬子（寅卯辰/巳午未/申酉戌/亥子丑） */
var SIQIONG_GAN = [1,3,7,9];   /* 春乙亥、夏丁亥、秋辛亥、冬癸亥 */
function _seasonIdx(monthZ){ return Math.floor((((monthZ-2)%12)+12)%12/3)%4; }
function _seasonName(i){ return ["春","夏","秋","冬"][i]; }
/* 农历月大小（29/30） */
function lunarMonthDays(y,m,d){
  var l=lunarFromDate(y,m,d);
  for(var k=1;k<=31;k++){
    var t=new Date(Date.UTC(y,m-1,d+k));
    var nl=lunarFromDate(t.getUTCFullYear(), t.getUTCMonth()+1, t.getUTCDate());
    if(nl.month!==l.month || nl.leap!==l.leap) return l.day + k - 1;
  }
  return 30;
}
/* 农历年月日 → 公历日期：在该年附近逐日反查 lunarFromDate，返回 {y,m,d} 或 null */
function lunarToSolar(ly,lm,ld,leap){
  leap = !!leap;
  if(ly<1900||ly>2100) return null;
  var start=Date.UTC(ly-1,11,20), end=Date.UTC(ly+1,1,10);
  for(var ms=start; ms<=end; ms+=86400000){
    var dt=new Date(ms), y=dt.getUTCFullYear(), m=dt.getUTCMonth()+1, d=dt.getUTCDate();
    var l=lunarFromDate(y,m,d);
    if(l.year===ly && l.month===lm && l.day===ld && !!l.leap===leap) return {y:y,m:m,d:d};
  }
  return null;
}
/* 周堂位索引：大月顺数、小月逆数，均自初一（夫）起 */
function zhoutangIndex(y,m,d){
  var l=lunarFromDate(y,m,d);
  var len=lunarMonthDays(y,m,d);
  var big=(len===30);
  var k=(l.day-1)%8;
  /* 协纪卷三十五：大月自「夫」起初一顺行（夫姑堂翁第灶妇厨）；小月自「妇」起初一逆行（妇灶第翁堂姑夫厨） */
  var idx = big ? k : ((6 - k + 8)%8);
  return idx;
}
function jianStar(monthZhi, dayZhi){ var k=((dayZhi-monthZhi)%12+12)%12; return { name:JIAN_STAR[k], idx:k, ji:!!JIAN_JI[JIAN_STAR[k]], bad:!!JIAN_BAD[JIAN_STAR[k]] }; }

/* 合婚关系 */
var LIUHE = {0:1,1:0,2:11,11:2,3:10,10:3,4:9,9:4,5:8,8:5,6:7,7:6};
var SANHE_GROUPS = [[0,8,4],[2,6,10],[11,3,7],[5,9,1]];
var LIUHAI = {0:7,7:0,1:6,6:1,2:5,5:2,3:4,4:3,8:11,11:8,9:10,10:9};
function _sanhe(a,b){ return SANHE_GROUPS.some(function(g){ return g.indexOf(a)>=0 && g.indexOf(b)>=0; }); }

/* 女命行嫁月表（新娘生年地支 → 农历月 1..12） */
var DAYI_MONTH = { 0:[6,12],6:[6,12],1:[5,11],7:[5,11],2:[2,8],8:[2,8],3:[1,7],9:[1,7],4:[4,10],10:[4,10],5:[3,9],11:[3,9] };
var XIAOLI_MONTH = { 0:[1,7],6:[1,7],1:[4,10],7:[4,10],2:[3,9],8:[3,9],3:[6,12],9:[6,12],4:[5,11],10:[5,11],5:[2,8],11:[2,8] };
var FANG_MONTH = {
  0:{wenggu:[2,8],fumu:[3,9],fuzhu:[4,10],funshen:[5,11]}, 6:{wenggu:[2,8],fumu:[3,9],fuzhu:[4,10],funshen:[5,11]},
  1:{wenggu:[3,9],fumu:[2,8],fuzhu:[1,7],funshen:[6,12]}, 7:{wenggu:[3,9],fumu:[2,8],fuzhu:[1,7],funshen:[6,12]},
  2:{wenggu:[4,10],fumu:[5,11],fuzhu:[6,12],funshen:[1,7]}, 8:{wenggu:[4,10],fumu:[5,11],fuzhu:[6,12],funshen:[1,7]},
  3:{wenggu:[5,11],fumu:[4,10],fuzhu:[3,9],funshen:[2,8]}, 9:{wenggu:[5,11],fumu:[4,10],fuzhu:[3,9],funshen:[2,8]},
  4:{wenggu:[6,12],fumu:[1,7],fuzhu:[2,8],funshen:[3,9]}, 10:{wenggu:[6,12],fumu:[1,7],fuzhu:[2,8],funshen:[3,9]},
  5:{wenggu:[1,7],fumu:[6,12],fuzhu:[5,11],funshen:[4,10]}, 11:{wenggu:[1,7],fumu:[6,12],fuzhu:[5,11],funshen:[4,10]}
};

/* 三煞方位（年支三合 → 所坐忌支） */
var SISHA_ZHI = {
  0:[5,6,7],8:[5,6,7],4:[5,6,7],
  11:[8,9,10],3:[8,9,10],7:[8,9,10],
  2:[11,0,1],6:[11,0,1],10:[11,0,1],
  5:[2,3,4],9:[2,3,4],1:[2,3,4]
};
/* 三煞所忌二十四山：劫煞/灾煞/岁煞（三支）＋ 坐煞（两干）。
   四维卦山乾坤艮巽不在三煞山列——三煞起于地支三合冲局，正线卦宫不坐支煞；
   兼针（兼戌/兼亥）才随所兼之支论，工具不录兼针度数，故卦山不判三煞。 */
var SISHA_MOUNT = {
  0:["巳","午","未","丙","丁"], 8:["巳","午","未","丙","丁"], 4:["巳","午","未","丙","丁"],
  11:["申","酉","戌","庚","辛"], 3:["申","酉","戌","庚","辛"], 7:["申","酉","戌","庚","辛"],
  2:["亥","子","丑","壬","癸"], 6:["亥","子","丑","壬","癸"], 10:["亥","子","丑","壬","癸"],
  5:["寅","卯","辰","甲","乙"], 9:["寅","卯","辰","甲","乙"], 1:["寅","卯","辰","甲","乙"]
};
/* 三煞「所在方位」文案（煞在这一方，不是坐向方） */
function _sanshaDir(yearZ){
  var g=(SISHA_ZHI[yearZ]||[])[0];
  if(g===5) return "南";
  if(g===8) return "西";
  if(g===11) return "北";
  if(g===2) return "东";
  return "";
}
/* 房屋坐向（八方位）→ 对应地支候选 */
var DIR_ZHI = { "北":[0], "东北":[1,2], "东":[3], "东南":[4,5], "南":[6], "西南":[7,8], "西":[9], "西北":[10,11] };

/* 三娘煞农历日；杨公忌 [月,日] */
var SANNiang_DAY = [3,7,13,18,22,27];
var YANGGONG = [[1,13],[2,11],[3,9],[4,7],[5,5],[6,3],[7,1],[7,29],[8,27],[9,25],[10,23],[11,21],[12,19]];

/* 十恶大败日（歌诀十位）：甲辰、乙巳、壬申、丙申、丁亥、庚辰、辛巳、戊戌、己丑、癸亥 */
var SHI_E = ["甲辰","乙巳","壬申","丙申","丁亥","庚辰","辛巳","戊戌","己丑","癸亥"];   /* 十恶大败：甲辰乙巳与壬申，丙申丁亥及庚辰，戊戌癸亥加辛巳，己丑都来十位神 */
/* 红沙日：按节气月支孟仲季——四孟（寅巳申亥）忌酉、四仲（卯午酉子）忌巳、四季（辰未戌丑）忌丑 */
var HONGSHA_ZHI = { 2:9,5:9,8:9,11:9, 3:5,6:5,9:5,0:5, 4:1,7:1,10:1,1:1 };
/* 喜神方位（日干 → 八方）：甲己艮东北、乙庚乾西北、丙辛坤西南、丁壬离正南、戊癸巽东南 */
var XISHEN_DIR = { 0:"东北",5:"东北", 1:"西北",6:"西北", 2:"西南",7:"西南", 3:"正南",8:"正南", 4:"东南",9:"东南" };
/* 日财神方位（以日干起）：甲东北、乙东、丙戊东南、丁己南、庚西南、辛西、壬西北、癸北 */
var CAISHEN_DIR = { 0:"东北",1:"正东",2:"东南",3:"正南",4:"东南",5:"正南",6:"西南",7:"正西",8:"西北",9:"正北" };

/* 阴阳不将日：《协纪辨方书》卷四义例二逐月列名（厌前干配厌后支为不将）。
   键为月支索引（寅2 卯3 辰4 巳5 午6 未7 申8 酉9 戌10 亥11 子0 丑1），值为该月不将日干支名数组。 */
var BUJIANG = {
  2:["辛亥","辛丑","辛卯","庚子","庚寅","己亥","己丑","己卯","丁亥","丁丑","丁卯","丙子","丙寅"],
  3:["庚戌","庚子","庚寅","己亥","己丑","丁亥","丁丑","丙戌","丙子","丙寅","乙亥","乙丑"],
  4:["己酉","己亥","己丑","丁酉","丁亥","丁丑","丙戌","丙子","乙酉","乙亥","乙丑","甲戌","甲子"],
  5:["丁酉","丁亥","丙申","丙戌","丙子","乙酉","乙亥","甲申","甲戌","甲子","戊申","戊戌","戊子"],
  6:["丙申","丙戌","乙未","乙酉","乙亥","甲申","甲戌","戊申","戊戌","癸未","癸酉","癸亥"],
  7:["乙未","乙酉","甲午","甲申","甲戌","戊午","戊申","戊戌","癸未","癸酉","壬午","壬申","壬戌"],
  8:["乙巳","乙未","乙酉","甲午","甲申","戊午","戊申","癸巳","癸未","癸酉","壬午","壬申"],
  9:["甲辰","甲午","甲申","戊辰","戊午","戊申","癸巳","癸未","壬辰","壬午","壬申","辛巳","辛未"],
  10:["戊辰","戊午","癸卯","癸巳","癸未","壬辰","壬午","辛卯","辛巳","辛未","庚辰","庚午"],
  11:["癸卯","癸巳","壬寅","壬辰","壬午","辛卯","辛巳","庚寅","庚辰","庚午","己卯","己巳"],
  0:["壬寅","壬辰","辛丑","辛卯","辛巳","庚寅","庚辰","己丑","己卯","己巳","丁丑","丁卯","丁巳"],
  1:["辛丑","辛卯","庚子","庚寅","庚辰","己丑","己卯","丁丑","丁卯","丙子","丙寅","丙辰"]
};
/* 天德贵人（月支 → 干/支）：正丁二申宫，三壬四辛同，五亥六甲上，七癸八寅逢，九丙十居乙，子巳丑庚中 */
var TIANDE = {
  2:{gan:3,zhi:null}, 3:{gan:null,zhi:8}, 4:{gan:8,zhi:null}, 5:{gan:7,zhi:null},
  6:{gan:null,zhi:11}, 7:{gan:0,zhi:null}, 8:{gan:9,zhi:null}, 9:{gan:null,zhi:2},
  10:{gan:2,zhi:null}, 11:{gan:1,zhi:null}, 0:{gan:null,zhi:5}, 1:{gan:6,zhi:null}
};
/* 月德贵人（月支三合局 → 干）：寅午戌丙、申子辰壬、亥卯未甲、巳酉丑庚 */
var YUEDE_GAN = { 2:2,6:2,10:2, 8:8,0:8,4:8, 11:0,3:0,7:0, 5:6,9:6,1:6 };
/* 五合干（天德合 / 月德合）：甲己、乙庚、丙辛、丁壬、戊癸 */
var WUHE_GAN = {0:5,5:0,1:6,6:1,2:7,7:2,3:8,8:3,4:9,9:4};
/* 天喜（季节月支 → 日支）：春戌、夏丑、秋辰、冬未 */
var TIANXI_ZHI = { 2:10,3:10,4:10, 5:1,6:1,7:1, 8:4,9:4,10:4, 11:7,0:7,1:7 };
/* 日级天马（日支三合 → 驿马支）：申子辰寅、寅午戌申、巳酉丑亥、亥卯未巳 */
var RIMA_ZHI = { 8:2,0:2,4:2, 2:8,6:8,10:8, 5:11,9:11,1:11, 11:5,3:5,7:5 };
/* 天赦日（四季大吉，诸事不忌）：春戊寅、夏甲午、秋戊申、冬甲子。按节气月支取四季 */
var TIAN_SHE = { 2:"戊寅",3:"戊寅",4:"戊寅", 5:"甲午",6:"甲午",7:"甲午", 8:"戊申",9:"戊申",10:"戊申", 11:"甲子",0:"甲子",1:"甲子" };

/* ===== 阴宅（安葬/破土/迁坟/立碑）专项 ===== */
/* 八煞（墓龙八煞）：坐山二十四山 → 所忌地支。
   坎龙(辰)坤兔(卯)震山猴(申)巽鸡(酉)乾马(午)兑蛇(巳)艮虎(寅)离猪(亥) */
var BASHA_ZHI = {
  "壬":4,"子":4,"癸":4,            /* 坎 → 辰（坎龙） */
  "未":3,"坤":3,"申":3,            /* 坤 → 卯 */
  "甲":8,"卯":8,"乙":8,            /* 震 → 申 */
  "辰":9,"巽":9,"巳":9,            /* 巽 → 酉 */
  "戌":6,"乾":6,"亥":6,            /* 乾 → 午 */
  "庚":5,"酉":5,"辛":5,            /* 兑 → 巳 */
  "丑":2,"艮":2,"寅":2,            /* 艮 → 寅 */
  "丙":11,"午":11,"丁":11          /* 离 → 亥 */
};
/* 劫煞（按坐山所在三合局）：寅午戌亥、亥卯未申、申子辰巳、巳酉丑寅 */
var JIESHA_GROUP = { 2:11,6:11,10:11, 11:8,3:8,7:8, 0:5,8:5,4:5, 5:2,9:2,1:2 };
/* 重丧日：农历月 → 所忌天干。正七甲庚、二八乙辛、三六九十二戊己、四十丙壬、五十一丁癸 */
var ZHONGSANG_GAN = {
  1:[0,6], 7:[0,6], 2:[1,7], 8:[1,7],
  3:[4,5], 6:[4,5], 9:[4,5], 12:[4,5],
  4:[2,8], 10:[2,8], 5:[3,9], 11:[3,9]
};
/* 三丧日：季节月 → 所忌地支。春辰、夏未、秋戌、冬丑 */
var SANSANG_ZHI = { 1:4,2:4,3:4, 4:7,5:7,6:7, 7:10,8:10,9:10, 10:1,11:1,12:1 };
/* 复日：农历月 → 所忌天干。正甲、二乙、三戊、四丙、五丁、六己、七庚、八辛、九戊、十壬、十一癸、十二己 */
var FURI_GAN = { 1:0,2:1,3:4,4:2,5:3,6:5,7:6,8:7,9:4,10:8,11:9,12:5 };
/* 重日：巳、亥二支 */
var CHONGRI_ZHI = [5,11];
/* 鸣吠日（安葬大吉，郭璞金鸡鸣玉犬吠）：庚寅壬寅丙午庚午壬午 甲申丙申庚申壬申 乙酉丁酉己酉辛酉癸酉 */
var MINGFEI_RI = ["庚寅","壬寅","丙午","庚午","壬午","甲申","丙申","庚申","壬申","乙酉","丁酉","己酉","辛酉","癸酉"];
/* 鸣吠对日（破土/启攒吉）：丙子庚子壬子 甲寅丙寅 乙卯丁卯辛卯癸卯 甲午 */
var MINGFEI_DUI = ["丙子","庚子","壬子","甲寅","丙寅","乙卯","丁卯","辛卯","癸卯","甲午"];
/* 入殓吉时（《协纪辨方书》卷三十五附录，六十甲子日 → 时辰支索引）。
   校读：原文「己」按「巳」、日出=卯、日入=酉；附录按语称其术士所传、入殓自成礼制，仅作软参考。 */
var RUINIAN_TIME = {
  "甲子":[8,9], "乙丑":[3], "丙寅":[11,0], "丁卯":[2,3,6], "戊辰":[5,8], "己巳":[5,6,8],
  "庚午":[4,5], "辛未":[5,6,1,7], "壬申":[7,8,11], "癸酉":[4,8], "甲戌":[9], "乙亥":[9,11],
  "丙子":[3], "丁丑":[2,3], "戊寅":[4,5], "己卯":[5,8], "庚辰":[5,8], "辛巳":[5,7,1],
  "壬午":[5,7], "癸未":[1,7], "甲申":[9,11], "乙酉":[8,9], "丙戌":[10,11], "丁亥":[5,7],
  "戊子":[2,8], "己丑":[1,7], "庚寅":[1,8], "辛卯":[1,7], "壬辰":[9], "癸巳":[1,7],
  "甲午":[5,7], "乙未":[9], "丙申":[3], "丁酉":[2,3,4], "戊戌":[5,8], "己亥":[5,8],
  "庚子":[10,11], "辛丑":[1,2], "壬寅":[11,0], "癸卯":[1,7], "甲辰":[2,8], "乙巳":[11,0],
  "丙午":[2,3], "丁未":[11,0], "戊申":[2,8], "己酉":[5,8], "庚戌":[5,8], "辛亥":[5,7],
  "庚申":[4,5], "辛酉":[2,8], "壬戌":[1,2], "癸亥":[5,8],
  "壬子":[4,10], "癸丑":[1,7], "甲寅":[2,8,9], "乙卯":[8,9], "丙辰":[5,11], "丁巳":[11,0],
  "戊午":[5,8], "己未":[6,8]
};
/* 阴宅事项宜忌条目（规则派生的静态参考，非逐日通书；宜/忌汇总已编码规则） */
var GRAVE_GUIDE = {
  "动土": { yi:"宜鸣吠对日、天德月德、成日开日；先避太岁三煞方，再择日", ji:"忌月破岁破、月建土府、土符地囊、坐山犯三煞、日辰冲坐山；不动棺，重丧三丧与冲仙命只作慎忌" },
  "破土": { yi:"宜鸣吠对日、天德月德、黄道吉时；避重丧三丧复日重日、日时相冲", ji:"忌月破岁破、三煞八煞劫煞，午后夜间不宜动土" },
  "安葬": { yi:"宜鸣吠日、天德月德、贵人/日禄/帝旺时；避冲仙命", ji:"忌重丧三丧复日、三煞八煞、日时相冲，夜间不宜下葬" },
  "迁坟": { yi:"宜鸣吠对日、三合六合时；避冲仙命", ji:"忌重日重丧、三煞，夜间不宜迁坟" },
  "启攒": { yi:"宜鸣吠对日（丙寅丁卯丙子辛丑甲午庚子癸卯壬子甲寅乙卯）、天德月德、三合六合时；避冲旧墓坐山与仙命", ji:"忌月建月破、平日收日、劫煞灾煞月煞、月刑月害月厌、四废五墓、复日重日、重丧三丧；夜间不宜启攒" },
  "修墓": { yi:"宜鸣吠对日、天德月德、成日开日；修整择日同修造动土，清扫避月破与冲山即可", ji:"修整忌月建土府、土符地囊、月破岁破、三煞占山、日辰冲坐山；清扫不动土，只硬避月破、日辰冲坐山，三煞/岁破只作提示" },
  "立碑": { yi:"宜天德月德、成日开日、鸣吠对日；先看坐山是否犯三煞岁破，再择日时", ji:"新碑/换碑按动土：忌坐山犯三煞、岁破、日冲坐山、取土落煞方；修碑只补碑体不动碑座，三煞岁破只作提示（日冲坐山仍忌）；改向另须看新向首是否临岁破方（三煞可向不可坐，向煞方不忌）" },
  "入殓": { yi:"宜入殓吉时（附录表）、三合六合时；天赦三合日时", ji:"忌月破、重日、三丧、重丧、复日、六冲" }
};
/* 阴府太岁（坐山 → 所忌合化天干对 [干a,干b]）：年/月/日三干同见两干为「犯化气全」，单干有制。
   正阴府：子丙辛、午丁壬、卯戊癸、酉乙庚、艮巽甲己、坤丙辛、乾乙庚、兑离丁壬；傍阴府：甲丁壬、寅丁壬、乙戊癸、申丙辛、丙甲己、巳乙庚、丁乙庚、亥戊癸、庚戊癸、辰丙辛、辛甲己、戌丁壬、壬乙庚、丑乙庚、癸丙辛、未戊癸。 */
var YINFU_PAIR = {
  "子":[2,7],"午":[3,8],"卯":[4,9],"酉":[1,6],"艮":[0,5],"巽":[0,5],"坤":[2,7],"乾":[1,6],"兑":[3,8],"离":[3,8],
  "甲":[3,8],"寅":[3,8],"乙":[4,9],"申":[2,7],"丙":[0,5],"巳":[1,6],"丁":[1,6],"亥":[4,9],
  "庚":[4,9],"辰":[2,7],"辛":[0,5],"戌":[3,8],"壬":[1,6],"丑":[1,6],"癸":[2,7],"未":[4,9]
};
/* 方位金神（年干 → 所忌支方，参考；主忌修方动土，开山立向从轻） */
var JINSHEN_ZHI = {
  0:[6,7,8,9],5:[6,7,8,9], 1:[4,5],6:[4,5], 2:[0,1,2,3,6,7],7:[0,1,2,3,6,7],
  3:[2,3,10,11],8:[2,3,10,11], 4:[0,1,8,9],9:[0,1,8,9]
};
/* 日禄支（日干 → 禄支）：甲禄寅、乙禄卯、丙戊禄巳、丁己禄午、庚禄申、辛禄酉、壬禄亥、癸禄子 */
var LU_ZHI = [2,3,5,6,5,6,8,9,11,0];
/* 帝旺支（日干 → 帝旺支）：阳干顺行、阴干逆行，临官（禄）后一辰 */
var EMPOWER_ZHI = [3,2,6,5,6,5,9,8,0,11];
/* 地支五行（补龙扶泄用） */
var ZHI_WUXING = {0:"水",1:"土",2:"木",3:"木",4:"土",5:"火",6:"火",7:"土",8:"金",9:"金",10:"土",11:"水"};
var WUXING_SHENG = {"木":"火","火":"土","土":"金","金":"水","水":"木"};
var WUXING_KE = {"木":"土","土":"水","水":"火","火":"金","金":"木"};
/* 八方位 → 八卦五行（乾金、坤土、震木、巽木、坎水、离火、艮土、兑金）；来龙方位据此转五行 */
var DIR_WUXING = {"北":"水","东北":"土","东":"木","东南":"木","南":"火","西南":"土","西":"金","西北":"金"};
function dirWx(dir){ return DIR_WUXING[dir] || ""; }
/* 巡山罗睺（岁前一位，前星太子，忌立向、开山从轻）：年支 → 所临二十四山 */
var XUNLUO_MOUNTAIN = {0:"癸",1:"艮",2:"甲",3:"乙",4:"巽",5:"丙",6:"丁",7:"坤",8:"庚",9:"辛",10:"乾",11:"壬"};
/* 穿山罗睺（年干五虎遁甲干所临，参考）：甲己戌、乙庚申、丙辛午、丁壬辰、戊癸子寅 */
var CHUANLUO_MOUNTAIN = {0:["戌"],5:["戌"], 1:["申"],6:["申"], 2:["午"],7:["午"], 3:["辰"],8:["辰"], 4:["子","寅"],9:["子","寅"]};
/* 坐山罗睺（卦位，参考）：年支 → 所属卦；坐山归卦相同即为罗睺年。
   亥子乾、丑未艮、寅震、卯离、巳午坤、辰兑、戌巽、申酉坎。 */
var LUOSHA_GUA_ZHI = {11:"乾",0:"乾", 1:"艮",7:"艮", 2:"震", 3:"离", 5:"坤",6:"坤", 4:"兑", 10:"巽", 8:"坎",9:"坎"};
var MOUNTAIN_GUA = {
  "戌":"乾","乾":"乾","亥":"乾", "壬":"坎","子":"坎","癸":"坎",
  "丑":"艮","艮":"艮","寅":"艮", "甲":"震","卯":"震","乙":"震",
  "辰":"巽","巽":"巽","巳":"巽", "丙":"离","午":"离","丁":"离",
  "未":"坤","坤":"坤","申":"坤", "庚":"兑","酉":"兑","辛":"兑"
};
/* 补龙：来龙五行与支五行的关系——扶（比和/支生龙）、泄（龙生支/龙克支）、克（支克龙） */
function longRelWx(lw, dw){
  if(!dw || !lw) return "";
  if(lw===dw) return "扶";
  if(WUXING_SHENG[dw]===lw) return "扶";            /* 支生龙 */
  if(WUXING_SHENG[lw]===dw || WUXING_KE[lw]===dw) return "泄";  /* 龙生支 / 龙克支，气泄出 */
  if(WUXING_KE[dw]===lw) return "克";              /* 支克龙 */
  return "";
}
function longRel(lw, zhi){ return longRelWx(lw, ZHI_WUXING[zhi]); }
/* 六十甲子纳音五行（按六十甲子序，两两一纳音）：[纳音名, 五行] */
var NAYIN_PAIRS = [
  ["海中金","金"],["炉中火","火"],["大林木","木"],["路旁土","土"],["剑锋金","金"],["山头火","火"],
  ["涧下水","水"],["城头土","土"],["白蜡金","金"],["杨柳木","木"],["泉中水","水"],["屋上土","土"],
  ["霹雳火","火"],["松柏木","木"],["长流水","水"],["沙中金","金"],["山下火","火"],["平地木","木"],
  ["壁上土","土"],["金箔金","金"],["覆灯火","火"],["天河水","水"],["大驿土","土"],["钗钏金","金"],
  ["桑柘木","木"],["大溪水","水"],["沙中土","土"],["天上火","火"],["石榴木","木"],["大海水","水"]
];
var NAYIN_WX = [];
for(var _ni=0;_ni<30;_ni++){ NAYIN_WX.push(NAYIN_PAIRS[_ni][1]); NAYIN_WX.push(NAYIN_PAIRS[_ni][1]); }
function nayinWx(gzIdx){ return NAYIN_WX[((gzIdx%60)+60)%60] || ""; }
/* 黄黑道十二值神（《协纪辨方书》卷七引《考原》）：青龙、明堂、天刑、朱雀、金匮、天德、
   白虎、玉堂、天牢、玄武、司命、勾陈顺行；青龙、明堂、金匮、天德、玉堂、司命为黄道。
   日起时：子午日申时起青龙、丑未戌、寅申子、卯酉寅、辰戌辰、巳亥午。 */
var SHICHEN_SHEN_NAME = ["青龙","明堂","天刑","朱雀","金匮","天德","白虎","玉堂","天牢","玄武","司命","勾陈"];
var SHICHEN_SHEN_HUANG = [1,1,0,0,1,1,0,1,0,0,1,0];
var QINGLONG_START = {0:8,6:8, 1:10,7:10, 2:0,8:0, 3:2,9:2, 4:4,10:4, 5:6,11:6};
/* 按日支起青龙，取该时辰值神：[值神名, 是否黄道] */
function shichenShen(dayZhi, hourZhi){
  var st=QINGLONG_START[((dayZhi%12)+12)%12];
  if(st==null) return [null,1];
  var k=(((hourZhi-st)%12)+12)%12;
  return [SHICHEN_SHEN_NAME[k], SHICHEN_SHEN_HUANG[k]];
}
/* 旧固定表（仅作兜底，日支缺失时退回子日口径） */
var SHICHEN_SHEN = {};
for(var _si=0;_si<12;_si++){ SHICHEN_SHEN[_si]=shichenShen(0,_si); }
/* 坐山归支 → 劫煞支（取坐山归支所在三合局） */
function _jieshaZhi(sitZ){
  for(var i=0;i<sitZ.length;i++){ if(JIESHA_GROUP[sitZ[i]]!=null) return JIESHA_GROUP[sitZ[i]]; }
  return null;
}

/* 二十四山：[山名, 归支索引组, 八方位]。
   纯三山（壬子癸/甲卯乙/丙午丁/庚酉辛）归中宫一支；四卦山（艮巽坤乾）兼辖两侧邻支，
   故归支为两支，供三煞/太岁/岁破/五黄按山家所临方位判定。 */
var MOUNTAINS = [
  ["壬",[0],"北"],["子",[0],"北"],["癸",[0],"北"],
  ["丑",[1],"东北"],["艮",[1,2],"东北"],["寅",[2],"东北"],
  ["甲",[3],"东"],["卯",[3],"东"],["乙",[3],"东"],
  ["辰",[4],"东南"],["巽",[4,5],"东南"],["巳",[5],"东南"],
  ["丙",[6],"南"],["午",[6],"南"],["丁",[6],"南"],
  ["未",[7],"西南"],["坤",[7,8],"西南"],["申",[8],"西南"],
  ["庚",[9],"西"],["酉",[9],"西"],["辛",[9],"西"],
  ["戌",[10],"西北"],["乾",[10,11],"西北"],["亥",[11],"西北"]
];
function _mountainZhi(name){
  for(var i=0;i<MOUNTAINS.length;i++){ if(MOUNTAINS[i][0]===name) return MOUNTAINS[i][1].slice(); }
  return null;
}
/* 流年五黄所落支方：21 世纪入中星 = 9 - (年后两位各位和 mod 9)，0 作 9；流年星逆飞洛书 */
function _fiveYellowZhi(Y){
  var s=Y%100, sum=Math.floor(s/10)+(s%10);
  var center=9-(sum%9); if(center===0) center=9;
  var k=((center-5)%9+9)%9;
  var FLY=[[],[4,5],[3],[7,8],[0],[6],[1,2],[9],[10,11]];
  return FLY[k]||[];
}

function _bujiang(monthZhi, ganI, zhiI){
  var row = BUJIANG[monthZhi];
  return !!row && row.indexOf(GAN[ganI]+ZHI[zhiI])>=0;
}

/* 四离四绝：四立/二分二至「前一日」。tz 默认东八区；入职场景按报到地时区传入 */
function _isLiJue(y, m, d, tz){
  var targets = { "四绝":[315,45,135,225], "四离":[0,90,180,270] };
  var t = Date.UTC(y, m-1, d);
  for(var kind in targets){
    for(var i=0;i<targets[kind].length;i++){
      for(var yy=y-1; yy<=y+1; yy++){
        var jd=findTermJD(yy,targets[kind][i]);
        var bj=jdToParts(jd + (tz==null?8:tz)/24);     /* 交节时刻换算成当地日期 */
        var termDay=Date.UTC(bj.y, bj.m-1, bj.d);
        if(t === termDay - 86400000) return kind;
      }
    }
  }
  return "";
}

function dayRules(scene, dateStr, lon, opts){
  opts = opts || {};
  var y=+dateStr.slice(0,4), m=+dateStr.slice(5,7), d=+dateStr.slice(8,10);
  var ms=slotMoment(y,m,d,12,lon||120,opts.tz,opts.dst);
  var p=fourPillars(ms, lon||120, opts.tz);
  /* 太岁/三煞/岁破/五黄所用「择日年」可与八字年柱解耦（立春派 / 冬至派） */
  var dzeIdx = (opts.yearMode==="dongzhi") ? dzeYearIndex(ms,"dongzhi") : p.yIdx;
  var yearZ=dzeIdx%12, monthZ=p.mZhi, dayZ=p.dIdx%12;
  var yearGan=dzeIdx%10, dayGan=p.dIdx%10;
  var lunar=lunarFromDate(y,m,d);
  var jian=jianStar(monthZ, dayZ);
  /* 农历月规则取「农历月」，闰月不折算、按本月计（与八字月柱按节气分月彻底分离）：
     - 八字月柱（行嫁月/月破/建除/红沙等术数项）由 p.mZhi 按十二节给出；
     - 农历月禁忌（杨公忌/重丧/鬼月/三娘煞）取 lunar.month，闰六月的日子仍算六月。 */
  var effMonth=lunar.month;
  var leapMonth=!!lunar.leap;

  var bad=[], good=[], notes=[], zt=null;
  var adj=0, blocked=false, hardCount=0;
  /* items[]：结构化规则条目，供上层按「规则 ID 去重 + A/B/C 分级」复核
     level: A＝硬忌（事不可为）B＝宜慎（可化解须写明）C＝民俗参考（不影响可用性）
     id 缺省用 label，显式传入可让同一规则在不同来源只计一次 */
  var items=[];
  function addItem(id,label,level,delta){
    for(var i=0;i<items.length;i++) if(items[i].id===id) return;   /* 同 ID 去重 */
    items.push({id:id,label:label,level:level,delta:delta});
  }
  /* 同 ID 已计过则不再重复扣/加：按「规则族 ID」去重，保证 hardCount、adj、bad 与 items 一致 */
  function _hasItem(id){ for(var i=0;i<items.length;i++) if(items[i].id===id) return true; return false; }
  function hard(label,id){ id=id||label; if(_hasItem(id)) return; bad.push(label); blocked=true; hardCount++; adj-=14; notes.push("忌："+label); addItem(id,label,"A",-14); }
  function soft(label,id){ id=id||label; if(_hasItem(id)) return; bad.push(label); adj-=6; notes.push("慎："+label); addItem(id,label,"B",-6); }
  function good_(label,id){ id=id||label; if(_hasItem(id)) return; good.push(label); adj+=6; notes.push("吉："+label); addItem(id,label,"G",6); }
  /* 嫁娶一般法：三娘煞/十恶大败/红沙/杨公忌属民俗或「百事」泛忌，协纪并不作嫁娶硬性不可用，
     故降为提示（B 级软忌）；硬忌只留月破、岁破、四离四绝。
     周堂依《协纪辨方书》卷三十五按语「遇翁姑夫妇则凶，殊为非理……第勿拘忌可耳」，
     默认不设硬忌；仅在 opts.ztStrict（民俗严格周堂）下才把值夫/妇作硬忌。 */
  /* 十恶大败／红沙／杨公忌／三娘煞属「百事」泛忌或民俗，协纪不作嫁娶、造葬的绝对不可用；
     嫁娶一般法与阴宅三法（一般/综合/奇门）一律降为 B 级软忌。 */
  function minorHard(label,id){ if((opts.softMarryMinor && scene==="bridal") || (opts.graveGeneral && scene==="grave")) soft(label,id); else hard(label,id); }

  /* 1) 冲本命（主事人 / 新人 / 父母） */
  var persons=opts.persons||[];
  persons.forEach(function(z){
    if(z==null||isNaN(z)) return;
    if(CHONG_ZHI[dayZ]!==z) return;
    /* 嫁娶一般法：新人年支相冲只作粗层提示（用户口径「不能仅凭一个生肖相冲判整天不可用」），
       与八字层的夫妻宫/日主判断分开；入宅户主、阴宅仙命仍按硬忌。 */
    if(scene==="bridal" && opts.softBrideClash) soft("日冲新人年支（婚嫁粗层忌，可改时辰或由新人避席）");
    else hard("日冲属"+ZHI[z]+"本命");
  });
  /* 阴宅：日冲仙命（亡者生年）单列。
     修墓不动棺（培土/砌筑/清扫），只扰坟不迁骨，日冲仙命降为重扣软忌，不判全天不可用。 */
  if(scene==="grave" && opts.immortal!=null && !isNaN(opts.immortal) && CHONG_ZHI[dayZ]===opts.immortal){
    /* 不动棺的两项（修墓、动土）：只扰坟不迁骨，日冲仙命降为重扣软忌 */
    var _noGuan = opts.graveGeneral && (opts.matter==="修墓" || opts.matter==="动土");
    if(_noGuan) soft("日冲仙命（亡者属"+ZHI[opts.immortal]+"；"+opts.matter+"不动棺，作慎忌）","chong_imm_xiu");
    else hard("日冲仙命（亡者属"+ZHI[opts.immortal]+"）");
  }

  /* 2) 月破 / 岁破 */
  if(CHONG_ZHI[dayZ]===monthZ) hard("月破日（日支冲月令）");
  if(CHONG_ZHI[dayZ]===yearZ) hard("岁破日（日支冲太岁）");

  /* 3) 建星 */
  /* 建星「破」即月破（日支冲月令），上文已按硬忌计，不重复扣分 */
  /* 建除吉凶由 B 维建除分承担（平/收/闭 已计 0 分），不再在 F 维重复软扣；
     「破」即月破，已按硬忌计。嫁娶场景不再另出平/收/闭的 B 级扣分项。 */
  /* 阴宅一般法没有独立建除维度，建除吉凶只能落在通书层：黑道五日（建满平收闭）全部计软扣，
     权重由 UI 侧 _graveSoftW 按等第给定；破即月破，已作硬忌，不重复计。
     入宅/嫁娶有独立建除分（GEN_JIAN_B），保持原口径，不在此加扣。 */
  var JIAN_HEI = {建:1,满:1,平:1,收:1,闭:1};
  if(jian.name==="破"){ /* 月破硬忌已计 */ }
  else if(opts && opts.graveGeneral && JIAN_HEI[jian.name]) soft(jian.name+"日","jian_"+jian.name);
  else if(jian.bad && scene!=="bridal") soft(jian.name+"日","jian_"+jian.name);
  else if(jian.ji) good_(jian.name+"日");

  /* 4) 民俗忌日（opts.folk 关闭后不再计入；四离四绝属术数，始终保留） */
  if(opts.folk !== false){
    /* 三娘煞只忌嫁娶，不入宅 */
    if(scene==="bridal" && SANNiang_DAY.indexOf(lunar.day)>=0) minorHard("三娘煞（农历"+lunar.day+"日）");
    var yg=YANGGONG.some(function(a){ return a[0]===effMonth && a[1]===lunar.day; });
    if(yg) minorHard("杨公忌日");
    if(lunar.day===1||lunar.day===15) soft("朔望日（农历"+(lunar.day===1?"初一":"十五")+"）");
    if(effMonth===7) soft("鬼月（农历七月，部分家庭避办喜事）");
    var mmdd=("0"+m).slice(-2)+"-"+("0"+d).slice(-2);
    if((opts.parentBirth||[]).indexOf(mmdd)>=0) soft("恰逢父母生日，民俗避办喜事");
    /* 阴宅大忌：重丧日 / 三丧日 / 复日 / 重日 */
    if(scene==="grave"){
      var zs=ZHONGSANG_GAN[effMonth]||[];
      /* 修墓不办丧（不动棺、不出殡）：重丧/三丧属葬事专忌，此处降为软忌提示 */
      var _xiuMu = (opts.graveGeneral && (opts.matter==="修墓" || opts.matter==="动土"));
      var _zsHit = zs.indexOf(dayGan)>=0;
      if(_zsHit){
        if(_xiuMu) soft("重丧日（农历"+effMonth+"月忌"+GAN[dayGan]+"日；"+opts.matter+"不办丧，作提示）","zhongsang");
        else hard("重丧日（农历"+effMonth+"月忌"+GAN[dayGan]+"日）");
      }
      if(dayZ===SANSANG_ZHI[effMonth]){
        if(_xiuMu) soft("三丧日（季节忌"+ZHI[SANSANG_ZHI[effMonth]]+"日；"+opts.matter+"不办丧，作提示）","sansang");
        else hard("三丧日（季节忌"+ZHI[SANSANG_ZHI[effMonth]]+"日）");
      }
      if(dayGan===FURI_GAN[effMonth]){
        if(_zsHit){
          /* 同源惩罚去重：复日单干表被重丧双干表完全包含，同日既中重丧又中复日时，
             原始命中保留展示，但不再额外扣软忌（规则独立保留、同源惩罚去重、原始命中全部展示） */
          addItem("furi","复日（与重丧同日，同源不重复扣分）","B",0);
          for(var _fi2=0;_fi2<items.length;_fi2++){ if(items[_fi2].id==="furi") items[_fi2].ref=true; }
          notes.push("慎：复日（与重丧同日，原始命中保留，同源不重复扣分）");
        } else soft("复日（凶事所忌，红喜可用）");
      }
      if(CHONGRI_ZHI.indexOf(dayZ)>=0) soft("重日（巳/亥日，主重复，葬仪宜避）");
    }
  }
  var lj=_isLiJue(y,m,d);
  if(lj) hard(lj+"日（节气前一日）");

  /* 4b) 十恶大败 / 红沙 / 不将 / 喜神方位 */
  var dayGZname=GAN[dayGan]+ZHI[dayZ];
  if(SHI_E.indexOf(dayGZname)>=0) minorHard("十恶大败日（"+dayGZname+"）");
  var hs=HONGSHA_ZHI[monthZ];
  if(hs!=null && dayZ===hs) minorHard("红沙日（"+ZHI[monthZ]+"月忌"+ZHI[hs]+"日）");
  var bj=_bujiang(monthZ, dayGan, dayZ);
  if(bj && scene==="bridal") good_("不将日（嫁娶阴阳相配）");
  var xs=XISHEN_DIR[dayGan]||"";
  var cs=CAISHEN_DIR[dayGan]||"";

  /* 4c) 日级吉神：天德 / 天德合 / 月德 / 月德合 / 天喜 / 日天马 */
  var td=TIANDE[monthZ], ydg=YUEDE_GAN[monthZ];
  if(td && (dayGan===td.gan || dayZ===td.zhi)) good_("天德贵人");
  if(td && td.gan!=null && dayGan===WUHE_GAN[td.gan]) good_("天德合");
  else if(td && td.zhi!=null && LIUHE[td.zhi]===dayZ) good_("天德合");
  if(ydg!=null && dayGan===ydg) good_("月德贵人");
  if(ydg!=null && dayGan===WUHE_GAN[ydg]) good_("月德合");
  if(dayZ===TIANXI_ZHI[monthZ] && scene!=="grave") good_("天喜临日");   /* 天喜为般移/嫁娶吉神，不入造葬吉神表 */
  /* 日天马：以月支三合局起驿马，日支逢之（申子辰月寅日、寅午戌月申日、亥卯未月巳日、巳酉丑月亥日） */
  if(dayZ===RIMA_ZHI[monthZ]) good_("日天马（月将驿马临日）");
  /* 天赦日：四季各一日，通书称「诸事不忌」，最宜安葬修造 */
  if(TIAN_SHE[monthZ]===dayGZname) good_("天赦日（四季大吉）");

  /* 5) 嫁娶专属 */
  if(scene==="bridal"){
    var bride=opts.bride, groom=opts.groom;
    if(bride!=null && !isNaN(bride) && opts.liyue !== false){
      var dm=DAYI_MONTH[bride]||[], xl=XIAOLI_MONTH[bride]||[], fz=FANG_MONTH[bride]||{};
      if(dm.indexOf(effMonth)>=0) good_("新娘大利月（农历"+effMonth+"月）");
      else if(xl.indexOf(effMonth)>=0) good_("新娘小利月（农历"+effMonth+"月）");
      else if((fz.fuzhu||[]).indexOf(effMonth)>=0){
        if(opts.softFang) soft("妨夫主月（民间通书说，协纪不收；可另择或按民俗化解）"); else hard("妨夫主月，不宜嫁娶");
      }
      else if((fz.funshen||[]).indexOf(effMonth)>=0){
        if(opts.softFang) soft("妨女身月（民间通书说，协纪不收；可另择或按民俗化解）"); else hard("妨女身月，不宜嫁娶");
      }
      else if((fz.wenggu||[]).indexOf(effMonth)>=0) soft("妨翁姑月，迎送时翁姑回避可解");
      else if((fz.fumu||[]).indexOf(effMonth)>=0) soft("妨父母月，女方父母不送亲可解");
    }
    /* 协纪卷十一嫁娶「宜」列三合、六合，指日辰与月建相合（非仅新人互合） */
    if(LIUHE[monthZ]===dayZ) good_("日与月建六合");
    else if(dayZ!==monthZ && _sanhe(monthZ, dayZ)) good_("日与月建三合");
    if(bride!=null && !isNaN(bride) && CHONG_ZHI[monthZ]===bride) soft("月令冲新娘本命，宜另择月份");
    if(bride!=null && groom!=null && !isNaN(bride) && !isNaN(groom)){
      if(LIUHE[bride]===groom) good_("新人年支六合");
      else if(_sanhe(bride,groom)) good_("新人年支三合局半合");
      else if(CHONG_ZHI[bride]===groom) soft("新人年支六冲（生肖粗层，宜看整局而非单断）");
      else if(LIUHAI[bride]===groom) soft("新人年支相害");
    }
  }

  /* 5b) 嫁娶专项（v6.2）：周堂、八专、四忌四穷、月害、厌对、亥日
     ——《协纪辨方书》卷十一「嫁娶」「结婚姻」「纳采问名」分别列宜忌，本层只实装嫁娶。 */
  if(scene==="bridal"){
    /* 嫁娶周堂：八位「夫、妇、翁、姑、堂、厨、灶、第」，大月自初一起顺数、小月逆数。
       值夫、妇之日不用；值翁、姑而翁姑在世者回避；值堂/厨/灶/第为可用。 */
    var ztIdx = zhoutangIndex(y,m,d);
    if(ztIdx!=null){
      var ztName = ZHOUTANG[ztIdx];
      zt = { idx: ztIdx, name: ztName };
      /* 默认协纪口径：周堂值夫/妇不硬筛（按语谓不必拘忌）；严格周堂开关下才作硬忌 */
      if(ztName==="夫"||ztName==="妇"){
        if(opts.ztStrict) hard("嫁娶周堂值"+ztName+"日（民俗严格周堂）","zt_"+ztName);
        else soft("周堂值"+ztName+"（协纪按语：遇夫妇不必拘忌，民俗参考）","zt_"+ztName);
      }
      else if(ztName==="翁"||ztName==="姑"){
        var alive = ztName==="翁" ? (opts.wengu==="both"||opts.wengu==="gu") : (opts.wengu==="both"||opts.wengu==="weng");
        if(alive) soft("嫁娶周堂值"+ztName+"日（"+(ztName==="翁"?"丈夫父亲":"丈夫母亲")+"在世宜回避，可另择或由长辈避席）","zt_"+ztName);
        else good_("嫁娶周堂值"+ztName+"日（"+(ztName==="翁"?"丈夫父亲":"丈夫母亲")+"已不在，不忌）");
      }
      else if(["堂","厨","灶","第"].indexOf(ztName)>=0) good_("嫁娶周堂值"+ztName+"日（周堂可用）");
    }
    /* 八专日：甲寅乙卯丁未己未庚申辛酉戊戌癸丑（阴阳同居、主不吉） */
    if(BAZHUAN.indexOf(dayGZname)>=0) soft("八专日（"+dayGZname+"）");
    /* 四忌 / 四穷：四时忌干临子日 / 四时穷干临亥日 */
    var sIdx = _seasonIdx(monthZ);
    if(SIJI_GAN[sIdx]===dayGan && dayZ===0) soft("四忌日（"+_seasonName(sIdx)+"月忌"+GAN[dayGan]+"子日）");
    if(SIQIONG_GAN[sIdx]===dayGan && dayZ===11) soft("四穷日（"+_seasonName(sIdx)+"月忌"+GAN[dayGan]+"亥日）");
    /* 月害 / 厌对：月建相害之支 / 月厌对冲之支 */
    if(LIUHAI[monthZ]===dayZ) soft("月害日（"+ZHI[monthZ]+"月害"+ZHI[dayZ]+"）");
    if(CHONG_ZHI[YUEYAN_Z[monthZ]]===dayZ) soft("厌对日（月厌对冲）");
    /* 亥日：协纪嫁娶忌神列「亥日」 */
    if(dayZ===11) soft("亥日（嫁娶忌神所列）");
  }

  /* 5c) 阴宅月令凶神（r4）：只对造葬七事项生效（入殓不涉月令土煞，不套用）。
     起例与入宅般移层同源，权重由 UI 侧 _graveSoftW 按标签分级（8/6/5），
     覆盖：月刑、月厌、四废、五墓、大时、天吏、往亡、归忌、月劫煞、月灾煞、月煞。
     适用矩阵：除入殓外的动土/破土/启攒/安葬/迁坟/立碑/修墓（含修整与清扫）均按日课避开；
     月三煞以日支为凭，非坐山方位煞，不动土事项同按日课计，不因不动土而豁免。 */
  if(scene==="grave" && opts.graveGeneral && opts.matter!=="入殓"){
    if(YUEXING_M[monthZ]===dayZ) soft("月刑日（月建相刑）","yuexing");
    if(YUEYAN_M[monthZ]===dayZ) soft("月厌日（正月起戌逆行）","yueyan");
    if(CHONG_ZHI[YUEYAN_M[monthZ]]===dayZ) soft("厌对日（月厌对冲）","yandui");
    if(LIUHAI[monthZ]===dayZ) soft("月害日（月建相害之支）","yuehai");
    if(SIFEI_M[monthZ] && SIFEI_M[monthZ].indexOf(dayGZname)>=0) soft("四废日（四时死气干支）","sifei");
    if(WUMU_M[monthZ]===dayGZname) soft("五墓日（旺干临墓）","wumu");
    if(DASHI_M[monthZ]===dayZ) soft("大时日（月三合沐浴）","dashi");
    if(TIANLI_M[monthZ]===dayZ) soft("天吏日（月三合死辰）","tianli");
    if(WANGWANG_M[monthZ]===dayZ) soft("往亡日（月支往亡）","wangwang");
    if(GUIJI_M[monthZ]===dayZ) soft("归忌日（孟丑仲寅季子）","guiji");
    if(JIESHA_M[monthZ]===dayZ) soft("月劫煞日（月三合绝辰，重忌）","yuejiesha");
    if(ZAISHA_M[monthZ]===dayZ) soft("月灾煞日（月三合胎辰，重忌）","yuezaisha");
    if(YUESHA_M[monthZ]===dayZ) soft("月煞日（正月起丑逆行四季，重忌）","yuesha");
  }

  /* 6) 坐山扶山：入宅 / 阴宅共用三煞 / 太岁 / 岁破 / 五黄 */
  if(scene==="house" || scene==="grave"){
    /* 入殓属丧仪、不涉墓地方位：即使表单里残留坐山值，也不进入方位类忌（否则会误判三煞/岁破/冲山） */
    var noGeom = (scene==="grave" && opts.graveGeneral && opts.matter==="入殓");
    var sitZ=[];
    var mountName="";
    if(!noGeom){
      if(opts.sitMount){ mountName=opts.sitMount; var mz=_mountainZhi(opts.sitMount); if(mz) sitZ=mz; }
      else if(opts.sitDir){ sitZ=DIR_ZHI[opts.sitDir]||[]; }
    }
    var forbid=SISHA_ZHI[yearZ]||[];
    var mountForbid=SISHA_MOUNT[yearZ]||[];
    var faceZ=sitZ.map(function(z){ return CHONG_ZHI[z]; });   /* 坐山的朝向 */
    /* 事项分级：修造＝真动土，三煞/岁破为硬忌；入宅/安床＝迁入布置，非破土，降为民俗提示。
       古籍原意「三煞可向不可坐、太岁可坐不可向」皆就动土修方而言，入宅不宜按动土论硬忌。 */
    var act = opts.houseAct || "入宅";
    /* 阴宅不动土的三类：入殓（不涉方位）、修墓·清扫（只清不清）、立碑·修碑/改向（碑座不动，只补碑体或调向） */
    var _steleNoDirt = (opts.matter==="立碑" && (opts.steleType==="修碑" || opts.steleType==="改向"));
    var isXiu = (scene==="grave" && !(opts.graveGeneral && (opts.matter==="入殓" || (opts.matter==="修墓" && opts.repairType==="清扫") || _steleNoDirt))) || (scene==="house" && act==="修造");
    /* 非动土情形的提示措辞：按事项点明「谁不动土」，不串成「入宅非破土」 */
    var softWhy = (scene==="grave")
      ? (opts.matter==="立碑" ? (opts.steleType==="改向" ? "立碑·改向只调碑向、不动碑座" : "立碑·修碑只补碑体、不动碑座")
         : (opts.matter==="入殓" ? "入殓不涉方位" : "修墓·清扫不动土"))
      : (act+"非破土");
    var sanshaHit = false;
    if(opts.sitMount){
      /* 二十四山：按山名查三煞山列（三支＋两干）；卦山兼支不参与命中 */
      if(mountForbid.indexOf(opts.sitMount)>=0){
        sanshaHit = true;
        if(isXiu) hard("坐「"+opts.sitMount+"」山犯三煞（今年三煞在"+_sanshaDir(yearZ)+"）","sansha");
        else if(scene==="grave") notes.push("说明：今年三煞在"+_sanshaDir(yearZ)+"，坐「"+opts.sitMount+"」山占煞方，但"+softWhy+"，三煞占山不忌、不扣分");
        else soft("坐「"+opts.sitMount+"」山犯三煞（今年三煞在"+_sanshaDir(yearZ)+"；"+softWhy+"，作提示）","sansha");
      }
    } else if(sitZ.length && sitZ.some(function(z){ return forbid.indexOf(z)>=0; })){
      sanshaHit = true;
      if(isXiu) hard("坐山犯三煞（今年三煞在"+_sanshaDir(yearZ)+"）","sansha");
      else if(scene==="grave") notes.push("说明：今年三煞在"+_sanshaDir(yearZ)+"，坐山占煞方，但"+softWhy+"，三煞占山不忌、不扣分");
      else soft("坐山犯三煞（今年三煞在"+_sanshaDir(yearZ)+"；"+softWhy+"，作提示）","sansha");
    }
    /* 立碑类型：只装碑体与拆除改向不是一回事——改向要另看向首；换碑/修碑涉开挖，按动土看占方 */
    if(scene==="grave" && !noGeom && opts.matter==="立碑" && opts.steleType){
      var st=opts.steleType;
      if(st==="改向"){
        /* 改向看的是「新向首」，不是旧坐山的朝向——旧朝向本就是被改掉的那个，拿它判会张冠李戴。
           新向可是卦山（乾坤艮巽）正线或支山；三煞只判支山与两干山（SISHA_MOUNT），卦山按正线不坐支煞。 */
        var nf = opts.steleNewMount || "";
        if(nf){
          /* 「三煞可向不可坐」：向首临三煞方不忌，只留说明，不扣分；真正忌的是「太岁可坐不可向」——
             新向临岁破方（冲太岁）才是改向该避的，按 B 级重扣，可换个向避开。 */
          if(mountForbid.indexOf(nf)>=0)
            notes.push("说明：改向后新向首「"+nf+"」在年三煞方（"+_sanshaDir(yearZ)+"），三煞可向不可坐，向煞方本身不忌，只须确认碑座坐山未犯三煞");
          var nz = _mountainZhi(nf) || [];
          if(nz.indexOf(CHONG_ZHI[yearZ])>=0)
            soft("改向后新向首「"+nf+"」临岁破方（太岁可坐不可向；宜另择向或缓至来年）","stele_face_suipo");
          notes.push("说明：已按流年岁破方核对改向后新向首「"+nf+"」；向首度数仍须现场罗经核定");
          if(opts.sitMount && CHONG_ZHI[_mountainZhi(opts.sitMount)[0]]===_mountainZhi(nf)[0])
            notes.push("提示：所选新向与原碑向相同（原坐山"+opts.sitMount+"→向"+nf+"），等于未改向，请确认是否选错");
        } else {
          notes.push("说明：立碑类型为「改向」，未填新向首，工具无法核对新向三煞/岁破，须现场罗盘核定后自行避煞");
        }
      }
      if(st==="换碑")
        notes.push("说明：立碑类型为「换碑」，需拆旧碑、重筑碑座，按动土核三煞占山/占方与取土方位");
      else if(st==="修碑")
        notes.push("说明：立碑类型为「修碑」，只补碑体、不动碑座以下；三煞占山/岁破不忌、不扣分（只在说明里列出），也不核取土方位");
      else if(st==="改向")
        notes.push("说明：立碑类型为「改向」，碑座保留只调碑向；三煞/岁破占山不忌、不扣分，新向首须核是否临岁破方");
    }
    /* 占方（施工/取土方位）：三煞「可向不可坐」，动土取土落在煞方同样受制——《造葬权法》把取土方向单列。
       与「占山」各记一条、互不替代。但占方是可避的（换个方向取土即可），故只作重扣，不判全天不可用：
       否则一方犯煞就废掉整年，等于把「取土宜忌」当成「安葬忌日」，与原典分寸不符。 */
    if(scene==="grave" && !noGeom && opts.workDir && isXiu){
      var wdz=DIR_ZHI[opts.workDir]||[];
      if(wdz.some(function(z){ return forbid.indexOf(z)>=0; }))
        soft("施工/取土方位犯年三煞（"+opts.workDir+"方属今年三煞"+_sanshaDir(yearZ)+"；改取土方位可避）","sansha_fang");
      if(wdz.indexOf(CHONG_ZHI[yearZ])>=0)
        soft("施工/取土方位临岁破方（"+opts.workDir+"方冲太岁；改取土方位可避）","suipo_fang");
    }
    /* 太岁：可坐不可向——坐太岁不动土即可，朝向太岁为忌 */
    /* 太岁可坐不可向：坐太岁不忌，只有「向太岁」才是忌，故坐山临太岁只记说明、不扣分 */
    if(sitZ.indexOf(yearZ)>=0){
      if(scene==="grave") notes.push("说明：坐山临太岁方（今年太岁在"+ZHI[yearZ]+"），太岁可坐不可向，坐太岁不忌、不扣分");
      else soft("坐山临太岁方，宜静不宜大兴动土","taisui_sit");
    }
    var poHit = sitZ.indexOf(CHONG_ZHI[yearZ])>=0;
    if(poHit){
      if(isXiu) hard("坐山临岁破方（冲太岁）","suipo");
      else if(scene==="grave") notes.push("说明：坐山临岁破方（冲太岁），但"+softWhy+"，碑座/坟体不动，不忌岁破、不扣分");
      else soft("坐山临岁破方（冲太岁；"+softWhy+"，作提示）","suipo");
    }
    else if(faceZ.indexOf(yearZ)>=0){
      if(isXiu) hard((scene==="grave"?"朝向":"大门朝向")+"太岁方（今年太岁在"+ZHI[yearZ]+"）","taisui_face");
      else if(scene==="grave") notes.push("说明：朝向太岁方（今年太岁在"+ZHI[yearZ]+"），但"+softWhy+"，碑向/坟向不动，不作硬忌");
      else soft("大门朝向太岁方（今年太岁在"+ZHI[yearZ]+"；"+act+"作提示，择日迎入可避）","taisui_face");
    }
    /* 五黄与太岁同口径换年：选立春派按立春、选冬至派按冬至，避免同页出现两套「年」 */
    var fy = dzeYearCalendar(ms, opts.yearMode, opts.tz);
    var five=_fiveYellowZhi(fy);
    if(sitZ.length && sitZ.some(function(z){ return five.indexOf(z)>=0; })){
      if(scene==="grave") notes.push("说明：坐山临流年五黄方（参考项，民俗方位提示，不扣分）");
      else soft("坐山临流年五黄方（参考，宜静不宜动）");
    }
    /* 日辰冲坐山：日支冲坐山归支——与具体日子相关的坐向忌（非仅流年），入宅/修造/安葬俱忌。
       搬家（移徙）以择吉进门、避主事生肖冲合为主，坐向只作方位参考，故冲坐山降为提示，不判硬忌。 */
    if(sitZ.length && sitZ.indexOf(CHONG_ZHI[dayZ])>=0){
      if(act==="搬家"||act==="开业") soft("日辰冲坐山（"+ZHI[dayZ]+"日冲坐山；"+(act==="开业"?"开业":"搬家")+"坐向仅作参考，作提示）","chong_shan");
      else hard("日辰冲坐山（"+ZHI[dayZ]+"日冲坐山，宜避）");
    }

    /* 阴宅坐山专项：八煞、劫煞 */
    if(scene==="grave"){
      /* 八煞 / 劫煞：山家重忌，但非《协纪》绝对不可用条，三法一律按 P2 重扣（B 级），不判全天不可用
         入殓不涉坐山（noGeom），不判山家忌 */
      if(!noGeom && opts.sitMount && BASHA_ZHI[opts.sitMount]!=null && dayZ===BASHA_ZHI[opts.sitMount]){
        if(opts.graveGeneral) soft("坐山犯八煞（"+opts.sitMount+"山忌"+ZHI[BASHA_ZHI[opts.sitMount]]+"日，重忌）","basha");
        else hard("坐山犯八煞（"+opts.sitMount+"山忌"+ZHI[BASHA_ZHI[opts.sitMount]]+"日）");
      }
      var js=_jieshaZhi(sitZ);
      if(js!=null && dayZ===js){
        if(opts.graveGeneral){
          /* 三煞已按占山判过（含劫煞/灾煞/岁煞三方），此时劫煞是同一煞气系，只记说明不再扣分 */
          if(sanshaHit) notes.push("慎：坐山已犯年三煞，劫煞日（"+ZHI[js]+"）并入三煞计，不重复扣分");
          else soft("坐山犯劫煞（忌"+ZHI[js]+"日，重忌）","jiesha");
        } else hard("坐山犯劫煞（忌"+ZHI[js]+"日）");
      }

      /* 鸣吠日 / 鸣吠对日（入殓吉时与安葬不同源，不套此表） */
      if(opts.deed!=="入殓" && !(opts.graveGeneral && opts.matter==="立碑")){
        if(MINGFEI_RI.indexOf(dayGZname)>=0) good_("鸣吠日（安葬大吉）");
        else if(MINGFEI_DUI.indexOf(dayGZname)>=0) good_("鸣吠对日（破土/启攒吉）");
      }
      /* 四忌 / 四穷：四时忌干临子日、四时穷干临亥日。协纪归入安葬专忌，一般法按 P1 硬忌处理；
         仅安葬为专忌（三法同口径：graveGeneral 恒真），其余事项只作软提示 */
      var _si = _seasonIdx(monthZ);
      if(SIJI_GAN[_si]===dayGan && dayZ===0){
        if(opts.graveGeneral && opts.matter==="安葬") hard("四忌日（"+_seasonName(_si)+"月忌"+GAN[dayGan]+"子日，安葬专忌）","siji");
        else soft("四忌日（"+_seasonName(_si)+"月忌"+GAN[dayGan]+"子日）","siji");
      }
      if(SIQIONG_GAN[_si]===dayGan && dayZ===11){
        if(opts.graveGeneral && opts.matter==="安葬") hard("四穷日（"+_seasonName(_si)+"月忌"+GAN[dayGan]+"亥日，安葬专忌）","siqiong");
        else soft("四穷日（"+_seasonName(_si)+"月忌"+GAN[dayGan]+"亥日）","siqiong");
      }
      /* 破土 / 动土：月建、土府为动土所忌（P2 扣分），启攒同破土口径 */
      if(opts.graveGeneral && (opts.matter==="破土"||opts.matter==="动土"||opts.matter==="迁坟"||opts.matter==="启攒")){
        /* 建日＝日支与月建同支，建除层已按「建日」计扣（动土类升为重忌 8），此处只留说明不重复扣分 */
        if(dayZ===monthZ) notes.push("建日动土：月建当值，建除层已按建日计扣，不重复扣分");
      }
      /* 阴府太岁：坐山所忌合化对，年/月/日三干同见两干为犯化气全（单干有制，作软提示） */
      if(!noGeom && opts.sitMount && YINFU_PAIR[opts.sitMount]){
        var pr=YINFU_PAIR[opts.sitMount], stems=[yearGan,p.mGan,dayGan];
        if(stems.indexOf(pr[0])>=0 && stems.indexOf(pr[1])>=0)
          soft("坐山犯阴府化气全（"+opts.sitMount+"山忌"+GAN[pr[0]]+GAN[pr[1]]+"两干同见，单干有制）");
      }
      /* 方位金神：坐山临金神方（参考，主忌修方动土） */
      if(!noGeom && sitZ.length && (JINSHEN_ZHI[yearGan]||[]).some(function(z){ return sitZ.indexOf(z)>=0; }))
        soft("坐山临金神方（参考，主忌修方动土）");
      /* 巡山罗睺（岁前一位，忌立向；开山从轻）/ 穿山罗睺（参考，年干遁甲所临） */
      var xlName=XUNLUO_MOUNTAIN[yearZ];
      if(!noGeom && opts.sitMount===xlName) soft("坐山临巡山罗睺（岁前一位，忌立向，开山宜慎）");
      var cl=CHUANLUO_MOUNTAIN[yearGan]||[];
      if(!noGeom && opts.sitMount && cl.indexOf(opts.sitMount)>=0) soft("坐山临穿山罗睺（参考，年干遁甲所临之山）");
      /* 坐山罗睺（卦位，参考）：年支卦与坐山卦同宫 */
      if(!noGeom && opts.sitMount && MOUNTAIN_GUA[opts.sitMount] && LUOSHA_GUA_ZHI[yearZ]===MOUNTAIN_GUA[opts.sitMount])
        soft("坐山临坐山罗睺（卦位，参考；年支与坐山同卦）");
      /* 补龙扶泄：年/月/日地支 + 年柱/日柱/分金纳音同参；时支扶泄在时辰层叠加 */
      if(!noGeom && opts.longWuxing){
        var rels=[yearZ,monthZ,dayZ].map(function(z){ return longRel(opts.longWuxing,z); });
        rels.push(longRelWx(opts.longWuxing, nayinWx(p.yIdx)));
        rels.push(longRelWx(opts.longWuxing, nayinWx(p.dIdx)));
        if(opts.fenjin){ var fi=gzIndex(opts.fenjin); if(fi>=0) rels.push(longRelWx(opts.longWuxing, nayinWx(fi))); }
        var fu=rels.filter(function(r){return r==="扶";}).length;
        var xie=rels.filter(function(r){return r==="泄";}).length;
        var ke=rels.filter(function(r){return r==="克";}).length;
        if(ke>0) soft("四柱克龙（"+ke+"处克来龙"+opts.longWuxing+"，气受克）");
        else if(xie>=2) soft("四柱泄龙（"+xie+"处泄来龙"+opts.longWuxing+"，气散）");
        else if(fu>=1 && xie===0 && ke===0) good_("四柱扶龙（"+fu+"处比和/生扶来龙"+opts.longWuxing+"）");
        else if(fu>=1) soft("四柱扶泄相抵（宜另择生扶之课）");
      }
    }
  }

  /* 二十八宿值日（通书民俗参考，不属《协纪辨方书》般移宜忌条目）：opt-in，仅软提示 */
  var xiu=null;
  if(opts.optXiu){
    xiu=xiuOf(y,m,d);
    if(xiu.luck>0) good_("值"+xiu.full+"宿（民俗吉宿，参考）","xiu");
    else if(xiu.luck<0) soft("值"+xiu.full+"宿（民俗凶宿，参考）","xiu");
    /* luck===0：歌诀有吉凶两说，只显示不加减 */
  }

  /* 九丑日：不列日忌。《协纪辨方书·奏议》明言「九丑出于六壬……每日各有一时为九丑，乃选时之法，
     而通书误以选时为选日……并非此十日皆为九丑日也……应改正」。故本工具不将九丑列为日课忌日，
     仅在说明文档记录该立场，避免照抄通书误忌。 */

  adj=Math.max(-30, Math.min(18, Math.round(adj)));
  return {
    scene:scene, lunar:lunar, effMonth:effMonth, leapMonth:leapMonth, jian:jian,
    yearZhi:yearZ, monthZhi:monthZ, dayZhi:dayZ, yearMode:(opts.yearMode||"lichun"),
    act:(opts.houseAct||"入宅"), xiu:xiu, items:items, zhoutang:zt,
    bad:bad, good:good, notes:notes, adj:adj, blocked:blocked, hardCount:hardCount,
    bujiang:bj, xishen:xs, caishen:cs, dayGan:dayGan, dayGZ:dayGZname,
    immortal: opts.immortal!=null && !isNaN(opts.immortal) ? opts.immortal : null,
    yIdx: p.yIdx, mIdx: gzIndexOf(p.mGan, p.mZhi), yGan: p.yIdx%10,
    clashZhi: persons.filter(function(z){ return z!=null && !isNaN(z) && CHONG_ZHI[dayZ]===z; })
  };
}


/* ===================== 入职择时 v1.0（方案 v0.3） ===================== */
/* 所有表均以《协纪辨方书》卷十/卷十一「上官赴任」为主；补充项标 secondary。
   分值为工程初值，不是古籍原文规定。 */
var OB_B = { "开":15, "建":12, "成":6, "定":6, "除":6, "执":3, "危":3, "满":0, "平":0, "收":0, "闭":0, "破":0 };
var OB_TIANYUAN = {2:"乙亥",3:"甲戌",4:"乙酉",5:"丙申",6:"丁未",7:"戊午",8:"己巳",9:"庚辰",10:"辛卯",11:"壬寅",0:"癸丑",1:"甲子"};
var OB_YUEEN = {2:2,3:3,4:6,5:5,6:4,7:7,8:8,9:9,10:6,11:1,0:0,1:7};
var OB_SIXIANG = {2:[2,3],3:[2,3],4:[2,3], 5:[4,5],6:[4,5],7:[4,5], 8:[8,9],9:[8,9],10:[8,9], 11:[0,1],0:[0,1],1:[0,1]};
var OB_SHIDE = {2:6,3:6,4:6, 5:4,6:4,7:4, 8:0,9:0,10:0, 11:2,0:2,1:2};
var OB_MINRI = {2:6,3:6,4:6, 5:9,6:9,7:9, 8:0,9:0,10:0, 11:3,0:3,1:3};
var OB_LIN = {2:6,3:11,4:8,5:1,6:10,7:3,8:0,9:5,10:2,11:7,0:4,1:9};
var OB_WANG = [2,5,8,11];   /* 王日：春寅 夏巳 秋申 冬亥 */
var OB_GUAN = [3,6,9,0];    /* 官日：春卯 夏午 秋酉 冬子 */
var OB_XIANG = [5,8,11,2];  /* 相日：春巳 夏申 秋亥 冬寅 */
var OB_SHOU = [9,0,3,6];    /* 守日：春酉 夏子 秋卯 冬午 */
var OB_PO = {0:9,9:0,6:3,3:6,4:1,1:4,10:7,7:10,2:11,11:2,5:8,8:5}; /* 六破 */
var OB_SELF_XING = [4,6,9,11]; /* 辰午酉亥自刑 */
/* 标定版本与分位（V1.0 工程初值，由 tools/calibrate-onboard.js 生成；上线前可重跑） */
var OB_CAL_VER = "cal-onboard-v1.1.1";
var OB_CAL = {
  none:   [0.1, 11.2, 24.0],   /* 无生辰：样本 P20/P50/P85（P20 实际为 0，下沿取 0.1 以保留零分日的最低档） */
  zodiac: [3.2, 12.2, 25.4],   /* 仅生肖（M=3） */
  full:   [13.8, 20.1, 29.7]   /* V1.0 完整本命（M=22）；v1.2 分项四舍五入对账后重标 */
};
var OB_GRADE_RANK = { "谨慎选择":1, "一般":2, "推荐":3, "优先推荐":4 };
var OB_RANK_GRADE = { 1:"谨慎选择", 2:"一般", 3:"推荐", 4:"优先推荐" };

function obIsXing(a, b){
  if (a === b) return OB_SELF_XING.indexOf(a) >= 0;
  if ((a === 0 && b === 3) || (a === 3 && b === 0)) return true;          /* 子卯 */
  if ([2,5,8].indexOf(a) >= 0 && [2,5,8].indexOf(b) >= 0) return true;   /* 寅巳申 */
  if ([1,10,7].indexOf(a) >= 0 && [1,10,7].indexOf(b) >= 0) return true; /* 丑戌未 */
  return false;
}
function obStemRel(a, b){
  if (a === b) return { coef:0.7, label:"比和" };
  if (WUHE_GAN[a] === b) return { coef:0.8, label:"天干五合" };
  if ((a === 0 && b === 6) || (a === 6 && b === 0) ||
      (a === 1 && b === 7) || (a === 7 && b === 1) ||
      (a === 2 && b === 8) || (a === 8 && b === 2) ||
      (a === 3 && b === 9) || (a === 9 && b === 3)) return { coef:0.0, label:"天干相冲" };
  var wa = GAN_WX[GAN[a]], wb = GAN_WX[GAN[b]];
  if (SHENG[wa] === wb || SHENG[wb] === wa) return { coef:0.7, label:"相生" };
  if (KE[wa] === wb || KE[wb] === wa) return { coef:0.25, label:"相克" };
  return { coef:0.5, label:"平" };
}
function obStemCoef(a, b){ return obStemRel(a, b).coef; }
function obBranchRel(dayZ, natalZ, natalSet){
  var dz = dayZ, nz = natalZ;
  if (CHONG_ZHI[dz] === nz) return { coef:0.0, label:"六冲" };
  if (dz === nz) return OB_SELF_XING.indexOf(dz) >= 0 ? { coef:0.25, label:"自刑" } : { coef:0.8, label:"同支" };
  if (obIsXing(dz, nz)) return { coef:0.25, label:"相刑" };
  if (LIUHAI[dz] === nz) return { coef:0.25, label:"相害" };
  if (OB_PO[dz] === nz) return { coef:0.20, label:"相破" };
  if (LIUHE[dz] === nz) return { coef:0.90, label:"六合" };
  /* 三合：命局 + 日支并集 */
  var g = null;
  for (var i=0;i<SANHE_GROUPS.length;i++){
    if (SANHE_GROUPS[i].indexOf(dz) >= 0 && SANHE_GROUPS[i].indexOf(nz) >= 0) { g = SANHE_GROUPS[i]; break; }
  }
  if (g){
    var set = {};
    (natalSet || []).forEach(function(x){ set[x] = 1; });
    set[dz] = 1;
    if (g.every(function(x){ return !!set[x]; })) return { coef:1.0, label:"三合全" };
    var wang = [0,6,3,9].filter(function(x){ return g.indexOf(x) >= 0; })[0];
    return (dz === wang || nz === wang) ? { coef:0.70, label:"半合" } : { coef:0.50, label:"拱合" };
  }
  var a = ZHI_WUXING[dz], b = ZHI_WUXING[nz];
  if (SHENG[a] === b || SHENG[b] === a) return { coef:0.65, label:"相生" };
  if (KE[a] === b || KE[b] === a) return { coef:0.50, label:"相克（按平）" };
  return { coef:0.50, label:(a === b ? "平（同五行）" : "平") };
}
function obBranchCoef(dayZ, natalZ, natalSet){ return obBranchRel(dayZ, natalZ, natalSet).coef; }

function obDedupBad(bad){
  var byGroup = {}, out = [];
  (bad || []).forEach(function(it){
    var k = it.group || it.name;
    if (!byGroup[k] || Math.abs(it.delta) > Math.abs(byGroup[k].delta)) byGroup[k] = it;
  });
  Object.keys(byGroup).forEach(function(k){ out.push(byGroup[k]); });
  return out;
}

/* 单日入课：B+G+W−F；不含个人八字。
   opts: {tz, dst, folkStrict} */
function onboardDayRules(dateStr, lon, opts){
  opts = opts || {};
  var y = +dateStr.slice(0,4), m = +dateStr.slice(5,7), d = +dateStr.slice(8,10);
  var tz = (opts.tz == null ? 8 : opts.tz);
  var ms = slotMoment(y, m, d, 12, lon || 120, tz, opts.dst ? 1 : 0);
  var p = fourPillars(ms, lon || 120, tz);
  var mz = p.mZhi, dz = p.dIdx % 12, dg = p.dIdx % 10, yz = p.yIdx % 12;
  var dayGZ = GAN[dg] + ZHI[dz];
  var jian = jianStar(mz, dz);
  var season = _seasonIdx(mz);
  var lunar = lunarFromDate(y, m, d);

  var good = [], bad = [], hard = [], notes = [], folk = [];
  var B = OB_B[jian.name] || 0;

  function addGood(name, w, source) {
    if (good.some(function(x){ return x.name === name; })) return;
    good.push({ name:name, w:w, source:source || "协纪·上官赴任" });
  }
  function addBad(name, delta, o) {
    o = o || {};
    if (bad.some(function(x){ return x.name === name; })) return;
    bad.push({ name:name, delta:delta || 0, severity:o.severity || "重忌B", major:o.major !== false,
      group:o.group || name, cap:o.cap || null, source:o.source || "协纪·上官赴任" });
  }

  /* 通用吉神 G（15，封顶） */
  var td = TIANDE[mz], ydg = YUEDE_GAN[mz];
  if (td && ((td.gan != null && dg === td.gan) || (td.zhi != null && dz === td.zhi))) addGood("天德", 5);
  if (td && ((td.gan != null && dg === WUHE_GAN[td.gan]) || (td.zhi != null && LIUHE[td.zhi] === dz))) addGood("天德合", 4);
  if (ydg != null && dg === ydg) addGood("月德", 5);
  if (ydg != null && dg === WUHE_GAN[ydg]) addGood("月德合", 4);
  if (TIAN_SHE[mz] === dayGZ) addGood("天赦", 4);
  if (OB_TIANYUAN[mz] === dayGZ) addGood("天愿", 4);
  if (OB_YUEEN[mz] === dg) addGood("月恩", 3);
  if (OB_SIXIANG[mz] && OB_SIXIANG[mz].indexOf(dg) >= 0) addGood("四相", 3);
  if (OB_SHIDE[mz] === dz) addGood("时德", 3);
  var G = Math.min(15, good.reduce(function(a,x){ return a + x.w; }, 0));

  /* 赴任专用 W（20，封顶） */
  var W0 = good.length;
  if (dz === OB_WANG[season]) addGood("王日", 4);
  if (dz === OB_GUAN[season]) addGood("官日", 4);
  if (dz === OB_SHOU[season]) addGood("守日", 4);
  if (dz === OB_XIANG[season]) addGood("相日", 4);
  if (dz === OB_LIN[mz]) addGood("临日", 4);
  if (jian.name === "除") addGood("吉期", 3);
  if (TIANXI_ZHI[mz] === dz) addGood("天喜", 3);
  if (RIMA_ZHI[mz] === dz) addGood("驿马", 4, "星历考原·上官赴任（补充项）");
  if (OB_MINRI[mz] === dz) addGood("民日", 3, "星历考原·上官赴任（补充项）");
  var W = Math.min(20, good.slice(W0).reduce(function(a,x){ return a + x.w; }, 0));

  /* A 级硬忌：月破、往亡、四离、四绝 */
  if (jian.name === "破" || CHONG_ZHI[dz] === mz) {
    hard.push({ name:"月破", delta:0, group:"month_break", auto:true, source:"协纪·上官赴任" });
  }
  if (WANGWANG_M[mz] === dz) hard.push({ name:"往亡", delta:0, group:"wangwang", auto:true, source:"协纪·上官赴任" });
  var lj = _isLiJue(y, m, d, tz);
  if (lj) hard.push({ name:lj, delta:0, group:(lj === "四离" ? "si_li" : "si_jue"), auto:true, source:"协纪·卷十" });

  /* B 级重忌：岁破 −6；三煞各 −5；刑厌/四废/五墓 −4；大时/天吏 −3 */
  if (CHONG_ZHI[dz] === yz) addBad("岁破", -6, { group:"year_break" });
  if (JIESHA_M[mz] === dz) addBad("劫煞", -5, { group:"month_sha" });
  if (ZAISHA_M[mz] === dz) addBad("灾煞", -5, { group:"month_sha" });
  if (YUESHA_M[mz] === dz) addBad("月煞", -5, { group:"month_sha" });
  if (YUEXING_M[mz] === dz) addBad("月刑", -4, { group:"month_xing" });
  if (YUEYAN_M[mz] === dz) addBad("月厌", -4, { group:"month_yan" });
  if (SIFEI_M[mz] && SIFEI_M[mz].indexOf(dayGZ) >= 0) addBad("四废", -4, { group:"si_fei" });
  if (WUMU_M[mz] === dayGZ) addBad("五墓", -4, { group:"wu_mu" });
  if (DASHI_M[mz] === dz) addBad("大时", -3, { group:"day_officer" });
  if (TIANLI_M[mz] === dz) addBad("天吏", -3, { group:"day_officer" });

  /* 同源去重：同组只留最高扣分，最多计 1 个重忌 */
  bad = obDedupBad(bad);
  var majorCount = bad.filter(function(x){ return x.major; }).length;
  var F = bad.reduce(function(a,x){ return a + x.delta; }, 0);

  /* 建除忌：满平收闭 0 分 + 最高推荐；不占 F 重忌数 */
  var gradeCap = null;
  if (["满","平","收","闭"].indexOf(jian.name) >= 0) gradeCap = "推荐";

  /* 民俗：默认只提示；严格模式同组最多 −2 */
  if (SHI_E.indexOf(dayGZ) >= 0) folk.push({ name:"十恶大败", source:"民俗" });
  if (HONGSHA_ZHI[mz] === dz) folk.push({ name:"红沙", source:"民俗" });
  if (lunar && (lunar.day === 1 || lunar.day === 15)) folk.push({ name:"农历"+(lunar.day===1?"初一":"十五"), source:"民俗" });
  if (opts.folkStrict && folk.length) F -= 2;

  var D = Math.round(Math.max(0, Math.min(50, B + G + W + F)) * 10) / 10;
  var excludeAuto = hard.length > 0;
  return {
    date:dateStr, y:y, m:m, d:d, tz:tz, lunar:lunar, pillars:p,
    yearZhi:yz, monthZhi:mz, dayZhi:dz, dayGan:dg, dayGZ:dayGZ, jian:jian.name,
    B:B, G:G, W:W, F:F, D:D, good:good, bad:bad, hard:hard, folk:folk,
    majorCount:majorCount, gradeCap:gradeCap, excludeAuto:excludeAuto, notes:notes
  };
}

/* 喜用系数：V1.0 只用现有的 primary/favored 与强弱推忌，不用“重点忌神”0 系数 */
function obWxCoefInfo(w, prof){
  if (!prof) return { coef:0.5, label:"中性" };
  if (w === prof.xiyong) return { coef:1.0, label:"喜用" };
  if ((prof.favored || []).indexOf(w) >= 0) return { coef:0.85, label:"次喜" };
  var me = prof.me;
  var taboo = [];
  if (prof.strong){
    taboo = [shengWo(me), me];
  } else {
    var ctrl = "";
    for (var k in KE) if (KE[k] === me) ctrl = k;
    taboo = [ctrl, KE[me], SHENG[me]].filter(Boolean);
  }
  return taboo.indexOf(w) >= 0 ? { coef:0.20, label:"忌神" } : { coef:0.5, label:"中性" };
}
function obWxCoef(w, prof){ return obWxCoefInfo(w, prof).coef; }
function obRound1(x){ return Math.round(x * 10) / 10; }

/* 本命适配：V1.0 可用 M=22（喜用10+日柱6+年柱3+月柱3）；仅生肖 M=3；无生辰 M=0 */
function onboardBirthScore(prof, dr, mode, zodiac){
  var out = { P:0, M:0, details:[], clashYear:false, clashDay:false, mode:mode || "none" };
  if (mode === "none" || (!prof && mode !== "zodiac")) {
    if (mode === "zodiac" && zodiac != null && zodiac !== "" && !isNaN(+zodiac)) {
      var z = +zodiac;
      var zR = obBranchRel(dr.dayZhi, z, [z]);
      var c = zR.coef;
      out.P = Math.round(3 * c * 10) / 10;
      out.M = 3;
      out.details.push({ key:"year", label:"日支与生肖年支", score:out.P, max:3, coef:c, base:3,
        rel:"日支"+ZHI[dr.dayZhi]+" vs 生肖"+ZHI[z]+"·"+zR.label });
      out.clashYear = CHONG_ZHI[z] === dr.dayZhi;
      return out;
    }
    return out;
  }
  if (mode === "zodiac"){
    var zz = zodiac;
    if ((zz === "" || zz == null || isNaN(+zz)) && prof) zz = prof.pillars.yIdx % 12;
    if (zz !== "" && zz != null && !isNaN(+zz)){
      var zzI = +zz, zR2 = obBranchRel(dr.dayZhi, zzI, [zzI]);
      var c2 = zR2.coef;
      out.P = Math.round(3 * c2 * 10) / 10; out.M = 3;
      out.details.push({ key:"year", label:"日支与生肖年支", score:out.P, max:3, coef:c2, base:3,
        rel:"日支"+ZHI[dr.dayZhi]+" vs 生肖"+ZHI[zzI]+"·"+zR2.label });
      out.clashYear = CHONG_ZHI[zzI] === dr.dayZhi;
    }
    return out;
  }
  if (!prof) return out;
  var pp = prof.pillars;
  var natalSet = [pp.yIdx % 12, pp.mZhi, pp.dIdx % 12];
  var ny = pp.yIdx % 12, nm = pp.mZhi, nd = pp.dIdx % 12;
  var ng = pp.yIdx % 10, nmg = pp.mGan, ndg = pp.dIdx % 10;

  /* 1) 喜用神 10：日干 5；日支主气 3；其他藏干 2（无其他则并入主气=5） */
  var dgWx = GAN_WX[GAN[dr.dayGan]];
  var dgI = obWxCoefInfo(dgWx, prof), dgC = dgI.coef;
  var hidden = ZHI_HIDE[ZHI[dr.dayZhi]] || [];
  var mainCoef = 0, otherCoef = 0;
  var mainWx = hidden[0] ? GAN_WX[hidden[0]] : "";
  var mainI = obWxCoefInfo(mainWx, prof);
  /* 先算每项并各自四舍五入到 1 位，再由分项相加得到小计与 P，保证页面逐项能加平 */
  var xyParts = [{ label:"日干"+GAN[dr.dayGan]+"·"+dgWx, base:5, coef:dgC, coefWhy:dgI.label, score:obRound1(5*dgC) }];
  if (hidden.length <= 1) {
    mainCoef = mainI.coef;
    xyParts.push({ label:"日支"+ZHI[dr.dayZhi]+"藏干·"+mainWx, base:5, coef:mainCoef, coefWhy:mainI.label, score:obRound1(5*mainCoef) });
  } else {
    mainCoef = mainI.coef;
    var others = hidden.slice(1).map(function(g){ return obWxCoef(GAN_WX[g], prof); });
    otherCoef = others.reduce(function(a,b){ return a + b; }, 0) / others.length;
    xyParts.push({ label:"日支"+ZHI[dr.dayZhi]+"主气·"+mainWx, base:3, coef:mainCoef, coefWhy:mainI.label, score:obRound1(3*mainCoef) });
    xyParts.push({ label:"日支"+ZHI[dr.dayZhi]+"余气（均系）", base:2, coef:Math.round(otherCoef*1000)/1000, coefWhy:"余气均值", score:obRound1(2*otherCoef) });
  }
  var xiyongScore = obRound1(xyParts.reduce(function(a,p){ return a + p.score; }, 0));
  out.details.push({ key:"xiyong", label:"喜用适配（日干+日支藏干）", score:xiyongScore, max:10, parts:xyParts });

  /* 2) 日柱 6：干 2 + 支 4 */
  var dsR = obStemRel(dr.dayGan, ndg);
  var dbR = obBranchRel(dr.dayZhi, nd, natalSet);
  var dsC = dsR.coef, dbC = dbR.coef;
  var dayP1 = obRound1(2*dsC), dayP2 = obRound1(4*dbC);
  var dayScore = obRound1(dayP1 + dayP2);
  out.details.push({ key:"day", label:"本命日柱", score:dayScore, max:6, parts:[
    {label:"天干"+GAN[dr.dayGan]+" vs 本命"+GAN[ndg]+"·"+dsR.label, base:2, score:dayP1, coef:dsC},
    {label:"地支"+ZHI[dr.dayZhi]+" vs 本命"+ZHI[nd]+"·"+dbR.label, base:4, score:dayP2, coef:dbC}] });

  /* 3) 年柱 3：只年支 */
  var yR = obBranchRel(dr.dayZhi, ny, natalSet);
  var yC = yR.coef;
  var yScore = obRound1(3*yC);
  out.details.push({ key:"year", label:"本命年支（生肖）", score:yScore, max:3, coef:yC,
    rel:"日支"+ZHI[dr.dayZhi]+" vs 年支"+ZHI[ny]+"·"+yR.label, base:3 });

  /* 4) 月柱 3：干 1 + 支 2 */
  var msR = obStemRel(dr.dayGan, nmg);
  var mbR = obBranchRel(dr.dayZhi, nm, natalSet);
  var msC = msR.coef, mbC = mbR.coef;
  var mP1 = obRound1(1*msC), mP2 = obRound1(2*mbC);
  var mScore = obRound1(mP1 + mP2);
  out.details.push({ key:"month", label:"本命月柱", score:mScore, max:3, parts:[
    {label:"月干 vs "+GAN[nmg]+"·"+msR.label, base:1, score:mP1, coef:msC},
    {label:"月支 vs "+ZHI[nm]+"·"+mbR.label, base:2, score:mP2, coef:mbC}] });

  out.P = obRound1(xiyongScore + dayScore + yScore + mScore);
  out.M = 22;
  out.clashYear = CHONG_ZHI[ny] === dr.dayZhi;
  out.clashDay = CHONG_ZHI[nd] === dr.dayZhi;
  out.basis = { me:prof.me, strong:!!prof.strong, xiyong:prof.xiyong, favored:(prof.favored || []).slice() };
  return out;
}

function obGradeFromN(n, cal){
  if (n >= cal[2]) return "优先推荐";
  if (n >= cal[1]) return "推荐";
  if (n >= cal[0]) return "一般";
  return "谨慎选择";
}
function obApplyCaps(grade, caps){
  var r = OB_GRADE_RANK[grade] || 1;
  caps.forEach(function(c){ if (c && OB_GRADE_RANK[c] != null) r = Math.min(r, OB_GRADE_RANK[c]); });
  return OB_RANK_GRADE[r] || grade;
}

/* 仅算非时辰分 N 与基础等级（标定/无窗口时用） */
function onboardDateBase(dateStr, lon, opts){
  opts = opts || {};
  var dr = onboardDayRules(dateStr, lon, opts);
  var bs = onboardBirthScore(opts.prof || null, dr, opts.birthMode || "none", opts.zodiac);
  var M = bs.M, P = bs.P;
  var N = M > 0 || P > 0 ? 80 * (dr.D + P) / (50 + M) : 80 * dr.D / 50;
  N = Math.round(N * 10) / 10;
  var cal = OB_CAL[opts.birthMode || "none"] || OB_CAL.none;
  var baseGrade = obGradeFromN(N, cal);
  return { dr:dr, bs:bs, P:P, M:M, N:N, baseGrade:baseGrade };
}

/* 时辰在报到地钟表时间的起止（分钟，0–1440）；按现有真太阳时口径 */
function obSlotClock(zhi, dateStr, lon, tz, dst){
  var y = +dateStr.slice(0,4), m = +dateStr.slice(5,7), d = +dateStr.slice(8,10);
  tz = (tz == null ? 8 : tz);
  var ms = slotMoment(y, m, d, zhi * 2, lon, tz, dst ? 1 : 0);
  var bj = new Date(ms + (tz + (dst?1:0)) * 3600 * 1000);
  var mid = bj.getUTCHours() * 60 + bj.getUTCMinutes();
  var start = ((mid - 60) % 1440 + 1440) % 1440;
  var end = ((mid + 60) % 1440 + 1440) % 1440;
  return { start:start, end:end, mid:mid };
}
function obFmtMin(m){ m = ((m % 1440) + 1440) % 1440; return (m<10?"0":"")+Math.floor(m/60)+":"+(m%60<10?"0":"")+(m%60); }
function _obSegs(s, e){
  s = ((s % 1440) + 1440) % 1440;
  e = ((e % 1440) + 1440) % 1440;
  if (e > s) return [[s, e]];
  if (e === s) return [[0, 1440]];
  return [[s, 1440], [0, e]];
}
function obOverlap(a1,a2,b1,b2){
  /* a 为时辰（可能跨午夜），b 为用户窗口（b2 可 >1440 表示跨到次日）；
     两端都拆成 [0,1440) 上的线性段，避免跨午夜时辰被整体平移后漏算。 */
  var as = _obSegs(a1, a2);
  var bStart = ((b1 % 1440) + 1440) % 1440, len = b2 - b1;
  var bs = (bStart + len <= 1440) ? [[bStart, bStart + len]] : [[bStart, 1440], [0, bStart + len - 1440]];
  var total = 0;
  as.forEach(function(a){
    bs.forEach(function(b){
      var lo = Math.max(a[0], b[0]), hi = Math.min(a[1], b[1]);
      if (hi > lo) total += hi - lo;
    });
  });
  return total;
}
function obClockInSlot(min, c){
  var m = ((min % 1440) + 1440) % 1440;
  if (c.start <= c.end) return m >= c.start && m < c.end;
  return m >= c.start || m < c.end;
}

/* 计算某日窗口内各时辰的 Q20 与重叠分钟（奇门只精确到时辰，不再聚合为“当天奇门分”）
   opts: {tz,dst, startMin,endMin, fixedMin:null|minutes} */
function onboardSlots(dateStr, lon, opts){
  opts = opts || {};
  var tz = (opts.tz == null ? 8 : opts.tz);
  var startMin = (opts.startMin == null ? 420 : opts.startMin);
  var endMin = (opts.endMin == null ? 660 : opts.endMin);
  if (endMin <= startMin) endMin += 1440;
  var winLen = endMin - startMin;
  var need = Math.min(30, winLen);
  var y = +dateStr.slice(0,4), m = +dateStr.slice(5,7), d = +dateStr.slice(8,10);
  var out = [];
  for (var z=0; z<12; z++){
    var c = obSlotClock(z, dateStr, lon, tz, opts.dst);
    var overlap = obOverlap(c.start, c.end, startMin, endMin);
    var isHit = opts.fixedMin != null && obClockInSlot(opts.fixedMin, c);
    if (overlap <= 0 && !isHit) continue;
    var ms = slotMoment(y, m, d, z * 2, lon, tz, opts.dst ? 1 : 0);
    var r = scoreMoment(ms, lon, { bias:0, light:false, role:"lead", scene:"onboard",
      weights: sceneWeights("onsite","lead","cap",[]), dirPal:null, xiyong:null, me:null });
    var q20 = Math.max(0, Math.min(20, (r.score - 30) / 64 * 20));
    var eligible = isHit ? true : (overlap >= need);
    out.push({ zhi:z, name:SLOT_NAME[z], clock:c, clockT:obFmtMin(c.start)+"–"+obFmtMin(c.end),
      overlap:Math.round(overlap), eligible:eligible, fixed:isHit, q30:r.score, q:Math.round(q20*10)/10,
      scoreObj:r });
  }
  /* 固定时刻优先用命中的时支（即使它不在窗口重叠列表里）；否则列出有效时辰，由时辰排行逐时比较 */
  var hitSlot = out.filter(function(x){ return x.fixed; })[0] || null;
  var valid = hitSlot ? [hitSlot] : out.filter(function(x){ return x.eligible; });
  var fallback = false;
  if (!valid.length && out.length) {
    valid = out.slice().sort(function(a,b){ return b.overlap - a.overlap; });
    fallback = true;
  }
  return { slots:out, valid:valid,
    fallback:fallback, startMin:startMin, endMin:endMin, winLen:winLen, hitSlot:hitSlot };
}

/* 整合单日：只算日课本命分 N（0–80），不把奇门聚合进日期；等级由 N 与硬忌/重忌/个人冲/建除忌限档决定。
   奇门 Q 只在时辰层计算，时辰总分 = N + 该时辰 Q。 */
function onboardScoreDate(dateStr, lon, opts){
  opts = opts || {};
  var base = onboardDateBase(dateStr, lon, opts);
  var fixedDate = !!opts.fixedDate;
  var caps = [];
  if (base.dr.gradeCap) caps.push(base.dr.gradeCap);
  if (base.dr.hard.length) caps.push("谨慎选择");   /* A 级硬忌：自动选日排除；固定日不淘汰但不得高推 */
  if (base.dr.majorCount >= 1) caps.push("推荐");
  if (base.dr.majorCount >= 2) caps.push("一般");
  if (base.dr.majorCount >= 3) caps.push("谨慎选择");
  if (base.bs.clashDay) caps.push("一般");
  if (base.bs.clashYear) caps.push(fixedDate ? "谨慎选择" : "谨慎选择");
  var grade = obApplyCaps(base.baseGrade, caps);
  var excludeAuto = !fixedDate && (base.dr.excludeAuto || base.bs.clashYear);
  var qr = onboardSlots(dateStr, lon, opts);
  return {
    date:dateStr, dr:base.dr, bs:base.bs, P:base.P, M:base.M, N:base.N,
    baseGrade:base.baseGrade, grade:grade, excludeAuto:excludeAuto,
    fixedHard:base.dr.hard.length > 0, fixedClash:base.bs.clashYear || base.bs.clashDay,
    qr:qr
  };
}

/* 判断日期是否命中硬忌/个人冲时，固定日期仍展示时段；调用方按 fixedDate 决定是否剔除 */
var SLOT_NAME = ["子时","丑时","寅时","卯时","辰时","巳时","午时","未时","申时","酉时","戌时","亥时"];

/* ---------- 导出 ---------- */
if (typeof module !== "undefined" && module.exports) {
  module.exports = { toJD, jdToParts, sunLon, yearTerms, findTermJD, fourPillars, dzeYearIndex, dzeYearCalendar, xiuOf, zhoutangIndex, lunarMonthDays, ZHOUTANG, BAZHUAN, xiuIndex, XIU_NAME, XIU_LUCK, qimenPan, scoreMoment, sceneWeights, noteAdj, noteAdjTags, NOTE_RULES, relation, DIR_PAL, birthProfile, ganzhiName, dayGZ, slotMoment, solarOffset, fiveYellowZhi: _fiveYellowZhi, GAN, ZHI, dayRules, lunarFromDate, jianStar, DAYI_MONTH, XIAOLI_MONTH, LIUHE, SANHE_GROUPS, LIUHAI, SISHA_ZHI, SISHA_MOUNT, DIR_ZHI, SHI_E, HONGSHA_ZHI, XISHEN_DIR, BUJIANG, MOUNTAINS, TIANDE, TIANDE_PAL, YUEDE_GAN, TIANXI_ZHI, RIMA_ZHI, BASHA_ZHI, JIESHA_GROUP, ZHONGSANG_GAN, SANSANG_ZHI, FURI_GAN, CHONGRI_ZHI, SHICHEN_SHEN, shichenShen, QINGLONG_START, SHICHEN_SHEN_NAME, SHICHEN_SHEN_HUANG, MINGFEI_RI, MINGFEI_DUI, YINFU_PAIR, JINSHEN_ZHI, LU_ZHI, EMPOWER_ZHI, ZHI_WUXING, GUIREN, XUNLUO_MOUNTAIN, CHUANLUO_MOUNTAIN, LUOSHA_GUA_ZHI, MOUNTAIN_GUA, GRAVE_GUIDE, gzIndex, longRel, longRelWx, dirWx, DIR_WUXING, nayinWx, NAYIN_WX, RUINIAN_TIME, TIAN_SHE, SANHE_GROUPS, onboardDayRules, onboardBirthScore, onboardDateBase, onboardSlots, onboardScoreDate, OB_CAL, OB_CAL_VER, obGradeFromN, obApplyCaps, obSlotClock, obStemRel, obBranchRel, obStemCoef, obBranchCoef, obWxCoef, obWxCoefInfo, obDedupBad, OB_B, OB_PO, _isLiJue };
}
