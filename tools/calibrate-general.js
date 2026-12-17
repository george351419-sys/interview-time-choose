/* 入宅「一般择时法」全量标定 + 权重敏感性分析
   用法：
     node tools/calibrate-general.js            五年分布（2026-12-01 ~ 2031-12-31），输出分位与建议分档线
     node tools/calibrate-general.js --weights  额外跑 60/40、65/35、70/30 三档权重，比较排序稳定性
   说明：每天 12 个时辰全量，不填坐向、不填家人（中性），只考察日课＋时辰结构分，
   与线上默认口径一致；分值为工程权重，非吉凶概率。 */
const fs = require("fs"), vm = require("vm");
const html = fs.readFileSync(__dirname + "/../index.html", "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/g).pop().replace(/<\/?script>/g, "");

const VIEW = { innerHTML: "" };
const sandbox = {
  window: { scrollTo(){}, addEventListener(){} },
  document: { getElementById(id){ return id==="view" ? VIEW : null; }, querySelectorAll(){ return []; }, createElement(){ return { click(){}, classList:{add(){}}, style:{} }; } },
  location: { hash:"" },
  localStorage: { _d:{}, getItem(k){return this._d[k]||null;}, setItem(k,v){this._d[k]=v;}, removeItem(k){delete this._d[k];} },
  console, Date, Math, JSON, Number, String, Array, Object, isNaN, parseInt, parseFloat
};
sandbox.global = sandbox;
vm.createContext(sandbox);
vm.runInContext(script, sandbox);

function pct(sorted, p) { return sorted[Math.min(sorted.length-1, Math.floor(sorted.length*p))]; }

const SCENE = (process.argv.includes("--scene") ? process.argv[process.argv.indexOf("--scene")+1] : "house");
function run(startStr, endStr) {
  const S = sandbox.S;
  S.scene = SCENE; S.method = process.argv.includes("--method") ? process.argv[process.argv.indexOf("--method")+1] : "general";
  S.hostZhi = ""; S.familyZhi = []; S.childZhi = []; S.members = [{role:"spouse",zhi:"",date:"",time:""}];
  S.sitDir = ""; S.sitMount = ""; S.houseAct = process.argv.includes("--act") ? process.argv[process.argv.indexOf("--act")+1] : "入宅"; S.optXiu = false; S.optFolk = true;
  /* 嫁娶：不填新人信息（中性基线），大利月/不将/周堂照常生效 */
  S.brideZhi = ""; S.groomZhi = ""; S.brideBirth = {date:"",time:"",city:""}; S.groomBirth = {date:"",time:"",city:""};
  S.mact = "仪式"; S.wengu = "both";
  /* 阴宅事项：--deed 安葬|入殓|立碑|动土（缺省取页面默认事项） */
  if (process.argv.includes("--deed")) S.deed = process.argv[process.argv.indexOf("--deed")+1];
  if (process.argv.includes("--stage")) S.stage = process.argv[process.argv.indexOf("--stage")+1];
  if (process.argv.includes("--repair")) S.repairType = process.argv[process.argv.indexOf("--repair")+1];
  if (process.argv.includes("--stele")) S.steleType = process.argv[process.argv.indexOf("--stele")+1];
  /* --grave-profile：填一套代表性阴宅剖面（坐山子·来龙东北·仙命午·主祭未·孝属子·分金甲子），
     使四维权重真正起作用；不填时补龙/扶山/相主全部剔权、只剩通书，各事项分布会退化成同一条线。 */
  if (process.argv.includes("--grave-profile")) {
    S.sitMount = "子"; S.sitDir = "北"; S.sitWxMode = "shan"; S.longDir = "东北";
    S.immortalZhi = "6"; S.graveHostZhi = "7"; S.mournerZhi = ["0"]; S.fenjin = "甲子"; S.workDir = "东南";
  }
  S.cand = (S.houseAct==="搬家") ? [4,5,6,7,8,9,10,11] : [0,1,2,3,4,5,6,7,8,9,10,11];
  const out = [];
  const d = new Date(startStr + "T00:00:00Z"), end = new Date(endStr + "T00:00:00Z");
  while (d <= end) {
    const ds = d.toISOString().slice(0,10);
    sandbox._dayCache = {};
    const rows = sandbox.evalDay(ds, 120, false, null);
    rows.forEach(r => out.push(r.score));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

const T0 = Date.now();
const Y0 = process.argv.includes("--y0") ? process.argv[process.argv.indexOf("--y0")+1] : "2026-12-01";
const Y1 = process.argv.includes("--y1") ? process.argv[process.argv.indexOf("--y1")+1] : "2031-12-31";
const base = run(Y0, Y1);
base.sort((a,b)=>a-b);
console.log("scene", SCENE, "n", base.length, "用时", ((Date.now()-T0)/1000).toFixed(0)+"s");
console.log("p10", pct(base,0.10), "p25", pct(base,0.25), "p50", pct(base,0.50),
            "p75", pct(base,0.75), "p85", pct(base,0.85), "p95", pct(base,0.95), "max", base[base.length-1]);

/* 分档线建议：中档取 p50、高优先取 p85（与 v5 协议一致），四舍五入到整数。
   注意：阴宅大量日子带硬忌（被压进 25–45 不可用带），会把整体 p50 拉低；
   TIER_CAL_GENERAL.grave 的口径是「正常日（未 BLOCKED）终分 p50/p85」，故另算一遍正常日分位。 */
console.log("建议分档线 [中档, 高优先] =", [Math.round(pct(base,0.50)), Math.round(pct(base,0.85))]);

/* 正常日（未 BLOCKED 日与辰）口径：所有场景一律输出，供分档线定线使用 */
{
  const okArr = [];
  const d2 = new Date(Y0 + "T00:00:00Z"), e2 = new Date(Y1 + "T00:00:00Z");
  while (d2 <= e2) {
    const ds = d2.toISOString().slice(0,10);
    sandbox._dayCache = {};
    sandbox.evalDay(ds, 120, false, null).forEach(r => {
      if (r.dateStatus !== "BLOCKED" && r.hourStatus !== "BLOCKED") okArr.push(r.score);
    });
    d2.setUTCDate(d2.getUTCDate() + 1);
  }
  okArr.sort((a,b)=>a-b);
  console.log("正常日 n", okArr.length, "p50", pct(okArr,0.50), "p75", pct(okArr,0.75), "p85", pct(okArr,0.85), "p95", pct(okArr,0.95));
  console.log("建议分档线（正常日口径，全部场景采用）= [", Math.round(pct(okArr,0.50)), ",", Math.round(pct(okArr,0.85)), "]");
}

if (process.argv.includes("--weights")) {
  console.log("\n=== 权重敏感性（同一批日子、不同日/时合成比例）===");
  const store = {};
  [ [60,40], [65,35], [70,30] ].forEach(([dw,hw]) => {
    const S = sandbox.S; S.dayW = dw; S.hourW = 100-dw;
    const arr = run("2026-12-01", "2030-12-31");
    store[dw] = arr;
    const s = arr.slice().sort((a,b)=>a-b);
    console.log(dw+"/"+hw, "p50", pct(s,0.50), "p85", pct(s,0.85), "均值", (arr.reduce((a,b)=>a+b,0)/arr.length).toFixed(2));
  });
  /* 排序稳定性：逐格差值统计 + 十年内「前三推荐」重合度（按同一日子内 12 时辰比较） */
  const a = store[60], b = store[65], c = store[70];
  let maxd = 0, sum = 0;
  for (let i = 0; i < a.length; i++) { const d1 = Math.abs(a[i]-c[i]); maxd = Math.max(maxd, d1); sum += d1; }
  console.log("60/40 vs 70/30：平均逐格差", (sum/a.length).toFixed(2), "分，最大差", maxd, "分");
  /* 每个日子内（12 格一组）最优时辰是否一致 */
  let same = 0, groups = 0;
  for (let i = 0; i + 12 <= a.length; i += 12) {
    const pick = arr => arr.slice(i, i+12).reduce((best,v,idx)=> v>arr.slice(i,i+12)[best] ? idx : best, 0);
    if (pick(a) === pick(c)) same++;
    groups++;
  }
  console.log("最优时辰一致率", (same/groups*100).toFixed(1)+"%（"+same+"/"+groups+" 天）");
}
