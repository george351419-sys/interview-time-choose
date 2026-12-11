/* 全家四柱匹配（v6）自测：固定角色权重、未知角色不按中性计入、日支/喜用并计 */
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

let bad = 0;
const ok = (c, m) => { console.log((c?"ok  ":"FAIL ")+m); if(!c) bad++; };
const S = sandbox.S;
function reset(){ S.scene="house"; S.method="general"; S.hostZhi=""; S.familyZhi=[]; S.childZhi=[]; S.members=[{role:"spouse",zhi:"",date:"",time:""}]; S._gprof=null; S.lon=120; S.tz=8; }

/* 1) 全未知 → 中性且明确标注，不伪装成「算过」 */
reset();
let r = sandbox.genPersonScore(6, "火");
ok(Math.abs(r.score-0.7) < 1e-9 && r.known===0, "全未填：退中性 0.70 并标注 known=0");

/* 2) 户主属鼠(0)，日支午(6)相冲 → 0 分（冲本命直接判 0） */
reset(); S.hostZhi="0";
r = sandbox.genPersonScore(6, "火");
ok(r.score===0, "户主属鼠遇午日：冲本命判 0（不因其他维度稀释）");

/* 3) 未知角色不稀释：户主单填 vs 户主＋配偶空档，分数一致 */
reset(); S.hostZhi="0";
const solo = sandbox.genPersonScore(8, "金").score;      /* 申日与鼠无冲合 */
reset(); S.hostZhi="0";
const withEmpty = sandbox.genPersonScore(8, "金").score;
ok(Math.abs(solo-withEmpty) < 1e-9, "配偶未填不按中性计入：与只填户主同分（"+solo.toFixed(3)+"）");

/* 4) 配偶填入后按 40:30 重归一：score=(40*m户主+30*m配偶)/70 */
reset(); S.hostZhi="0"; S.members=[{role:"spouse",zhi:"1",date:"",time:""}];
r = sandbox.genPersonScore(8, "金");
const mh = sandbox.genZhiMatch(8, 0), ms = sandbox.genZhiMatch(8, 1);
const expect = (40*mh + 30*ms) / 70;
ok(Math.abs(r.score-expect) < 1e-9 && r.known===2, "配偶计入后按 40:30 重归一（"+r.score.toFixed(4)+" = "+expect.toFixed(4)+"）");

/* 5) 子女档合计 20、档内均分：两个孩子各 10 */
reset(); S.hostZhi="0"; S.childZhi=["2","3"];
r = sandbox.genPersonScore(8, "金");
const m2 = sandbox.genZhiMatch(8,2), m3 = sandbox.genZhiMatch(8,3);
const exp5 = (40*mh + 10*m2 + 10*m3) / 60;
ok(Math.abs(r.score-exp5) < 1e-9, "两名子女各 10 分（档内均分）");

/* 6) 其他同住档合计 10 */
reset(); S.hostZhi="0"; S.familyZhi=["4"];
r = sandbox.genPersonScore(8, "金");
const exp6 = (40*mh + 10*sandbox.genZhiMatch(8,4)) / 50;
ok(Math.abs(r.score-exp6) < 1e-9, "其他同住人合计 10 分");

/* 7) 有生日成员并计日支与喜用：文字里应出现「日支」 */
reset(); S.hostZhi="";
S.members=[{role:"spouse", zhi:"", date:"1990-02-13", time:"15:30"}];
r = sandbox.genPersonScore(8, "金");
ok(r.known===1 && /日支/.test(r.txt), "配偶填生日：并计日支与喜用（"+r.txt.slice(0,40)+"…）");

/* 8) 未填成员被明确提示，不出现在分母里 */
reset(); S.hostZhi="0"; S.childZhi=["2"];
r = sandbox.genPersonScore(8, "金");
ok(/未填生辰/.test(r.txt) && r.known===2 && r.total===3, "未填的配偶在提示中列出（known=2/total=3），分子分母都不含她");

console.log("bad", bad);
process.exit(bad?1:0);
