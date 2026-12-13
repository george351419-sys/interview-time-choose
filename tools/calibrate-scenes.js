/* 口径警示（2026-12）：本脚本在奇门分之上又叠加了 sceneBias（+3/−2/−1），而页面 evalDay 对入宅/嫁娶/阴宅的 bias 恒为 0，
 * 故「终分口径」会系统性偏高约 3 分、p85 偏高更多，不可再用它定分档线；
 * 页面口径请用 tools/calibrate-general.js --scene <scene> --method qimen 直接跑 evalDay。
 */
/* 入宅 / 嫁娶 五年分布独立标定：低/中分界=p50，中/高分界=p85。
 * 复刻前端 evalDay 的最终出分口径：奇门时辰分 + 日课 adj + 时辰冲主事 adj，
 * 钳制 30–94；日课带硬忌的日子封顶 45（低于各场景低/中分界）。样本为未来五年每天 12 时辰，
 * 主事人/新人取中性空盘（不填本命、坐山、生辰），避免把特定命局偏好写进通用分档线。
 * 用法: node tools/calibrate-scenes.js [起年-月-日] [止年-月-日]
 * 默认 2026-12-05 ~ 2031-12-04（与面试标定同一窗口）。 */
const A = require("../algo.js");

const LON = 121.47;
const SCENES = ["house", "bridal", "grave"];

const start = process.argv[2] || "2026-12-05";
const end = process.argv[3] || "2031-12-04";

function parse(s) { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); }
function pct(arr, p) {
  const n = arr.length; if (!n) return NaN;
  const k = (n - 1) * p; const f = Math.floor(k), c = Math.ceil(k);
  if (f === c) return arr[k];
  return arr[f] + (arr[c] - arr[f]) * (k - f);
}

/* 与前端非面试 bias 一致：上午阳气 +3，午后/晚间 -2，其余 -1 */
function sceneBias(h) { return (h >= 6 && h <= 12) ? 3 : (h >= 14 && h <= 20 ? -2 : -1); }

/* q = 奇门时辰分（与原面试 TIER_CAL 同一口径，不含日课 adj）；
 * f = 最终出分（含日课 adj、硬忌封顶 45），即前端 tierOf 实际所见；
 * 分档线只统计无硬忌的日子，否则中位数被封顶堆积拉低。 */
const buckets = {}, bucketsF = {};
SCENES.forEach(s => { buckets[s] = []; bucketsF[s] = []; });

let day = parse(start);
const stop = parse(end);
let days = 0;
for (; day <= stop; day += 86400000) {
  days++;
  const d = new Date(day);
  const y = d.getUTCFullYear(), m = d.getUTCMonth(), dd = d.getUTCDate();
  const ds = [y, String(m + 1).padStart(2, "0"), String(dd).padStart(2, "0")].join("-");
  for (let h = 0; h < 24; h += 2) {
    const ms = A.slotMoment(y, m + 1, dd, h, LON);
    SCENES.forEach(sc => {
      let opts;
      if (sc === "bridal") opts = { bride: null, groom: null, persons: [], folk: true, liyue: true };
      else if (sc === "grave") opts = { immortal: null, persons: [], sitDir: "", sitMount: "", deed: "安葬", folk: true, liyue: true };
      else opts = { persons: [], sitDir: "", sitMount: "", parentBirth: [], folk: true, liyue: true };
      const dr = A.dayRules(sc, ds, LON, opts);
      const w = A.sceneWeights("onsite", "lead", "cap", []);
      const res = A.scoreMoment(ms, LON, {
        bias: sceneBias(h), light: false, role: "lead",
        weights: w, dirPal: null, xiyong: null, me: null, strong: false
      });
      let slotAdj = 0;
      /* 通用时辰层（三场景同口径） */
      {
        const zhi = h / 2, chong = (zhi + 6) % 12;
        if (chong === dr.dayZhi) slotAdj -= 6;                        /* 日时相冲 */
        const sh = A.shichenShen(dr.dayZhi, zhi);
        slotAdj += sh[1] ? 2 : -3;                                    /* 值神黄道/黑道 */
        const gz = A.GUIREN[A.GAN[dr.dayGan]] || [];
        if (gz.includes(zhi)) slotAdj += 2;
        if (A.LU_ZHI[dr.dayGan] === zhi) slotAdj += 2;
        if (A.EMPOWER_ZHI[dr.dayGan] === zhi) slotAdj += 2;
        if (A.LIUHE[dr.dayZhi] === zhi) slotAdj += 1;
        else if (zhi === dr.dayZhi) slotAdj -= 1;          /* 日时伏吟（同支，非三合） */
        else if (sc !== "grave") {
          const sg0 = A.SANHE_GROUPS.find(g => g.includes(dr.dayZhi));
          if (sg0 && sg0.includes(zhi)) slotAdj += 1;      /* 三合须另两支相会 */
        }
      }
      if (sc === "grave") {
        const zhi = h / 2;
        if (sc === "grave" && dr) {
          const sg = A.SANHE_GROUPS.find(g => g.includes(dr.dayZhi));
          if (sg && sg.includes(zhi) && zhi !== dr.dayZhi) slotAdj += 1;   /* 安葬三合辅吉（同支为伏吟不计） */
        }
        if (opts.folk) { if ((h >= 14 && h <= 18) || h >= 20) slotAdj -= 2; }
      }
      let final = Math.max(30, Math.min(94, Math.round(res.score + dr.adj + slotAdj)));
      if (dr.blocked) final = Math.min(final, 45);   /* 封顶须低于低/中分界 46，硬忌日不得落入中档 */
      if (isFinite(res.score)) buckets[sc].push(res.score);
      /* 分档线只统计无硬忌的日子：封顶堆积不代表可用日的真实分布 */
      if (isFinite(final) && !dr.blocked) bucketsF[sc].push(final);
    });
  }
}

console.log("样本天数", days, "每场景盘数", buckets.house.length);
const out = {};
function statOf(a){ return {
  n:a.length, min:a[0], p10:Math.round(pct(a,.10)), p25:Math.round(pct(a,.25)),
  p50:Math.round(pct(a,.50)), p75:Math.round(pct(a,.75)), p85:Math.round(pct(a,.85)),
  p90:Math.round(pct(a,.90)), p95:Math.round(pct(a,.95)), max:a[a.length-1] };
}
SCENES.forEach(sc => {
  const aq = buckets[sc].slice().sort((x,y)=>x-y);
  const af = bucketsF[sc].slice().sort((x,y)=>x-y);
  const sq = statOf(aq), sf = statOf(af);
  out[sc] = [sf.p50, sf.p85];   /* 分档线作用于前端所见终分，取终分口径 */
  console.log(sc.padEnd(8), "奇门口径", JSON.stringify(sq));
  console.log("        ", "终分口径", JSON.stringify(sf));
});
console.log("\nTIER_CAL_SCENE =", JSON.stringify(out));
