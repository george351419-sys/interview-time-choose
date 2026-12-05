/* 五年分数分布标定：低/中分界=p50，中/高分界=p85。
 * 用法: node calibrate.js [起年-月-日] [止年-月-日]
 * 默认 2026-12-05 ~ 2031-12-04（未来五年）。 */
const A = require("./algo.js");

const LON = 121.47;
const ROLES = [
  { id: "hr", form: "remote" },
  { id: "lead", form: "remote" },
  { id: "peer", form: "remote" },
  { id: "exec", form: "remote" },
  { id: "pay", form: "remote" },
  { id: "group", form: "onsite" },
];

const start = process.argv[2] || "2026-12-05";
const end = process.argv[3] || "2031-12-04";

function parse(s) { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); }
function pct(arr, p) {
  const n = arr.length; if (!n) return NaN;
  const k = (n - 1) * p; const f = Math.floor(k), c = Math.ceil(k);
  if (f === c) return arr[k];
  return arr[f] + (arr[c] - arr[f]) * (k - f);
}

const buckets = {};
ROLES.forEach(r => (buckets[r.id] = []));

let day = parse(start);
const stop = parse(end);
let days = 0;
for (; day <= stop; day += 86400000) {
  days++;
  const d = new Date(day);
  const y = d.getUTCFullYear(), m = d.getUTCMonth(), dd = d.getUTCDate();
  for (let h = 0; h < 24; h += 2) {           // 每天 12 时辰
    const ms = A.slotMoment(y, m + 1, dd, h, LON);  // 该时辰（真太阳）中点，与页面同口径
    ROLES.forEach(r => {
      const w = A.sceneWeights(r.form, r.id, "cap", "");
      const res = A.scoreMoment(ms, LON, { weights: w, bias: 0, role: r.id });
      if (isFinite(res.score)) buckets[r.id].push(res.score);
    });
  }
}

console.log("样本天数", days, "每角色盘数", buckets.lead.length);
const out = {};
ROLES.forEach(r => {
  const a = buckets[r.id].sort((x, y) => x - y);
  const stat = {
    n: a.length, min: a[0], p10: Math.round(pct(a, .10)), p25: Math.round(pct(a, .25)),
    p50: Math.round(pct(a, .50)), p75: Math.round(pct(a, .75)), p85: Math.round(pct(a, .85)),
    p90: Math.round(pct(a, .90)), p95: Math.round(pct(a, .95)), max: a[a.length - 1],
  };
  out[r.id] = [stat.p50, stat.p85];
  console.log(r.id.padEnd(6), JSON.stringify(stat));
});
console.log("\nTIER_CAL =", JSON.stringify(out));
