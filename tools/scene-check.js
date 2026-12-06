/* 跨场景回归：house / bridal 两种场景下 collectRows 出分合法、dayRule 挂上、各视图可渲染 */
const fs = require("fs"), vm = require("vm");
const html = fs.readFileSync(__dirname + "/../index.html", "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/g).pop().replace(/<\/?script>/g, "");

const sandbox = {
  window: { scrollTo(){}, addEventListener(){} },
  document: { getElementById(id){ return id==="view" ? { innerHTML:"" } : null; }, querySelectorAll(){ return []; }, createElement(){ return { click(){}, classList:{add(){}}, style:{} }; } },
  location: { hash:"" },
  localStorage: { _d:{}, getItem(k){return this._d[k]||null;}, setItem(k,v){this._d[k]=v;}, removeItem(k){delete this._d[k];} },
  console, Date, Math, JSON, Number, String, Array, Object, isNaN, parseInt, parseFloat
};
sandbox.global = sandbox;
vm.createContext(sandbox);
vm.runInContext(script, sandbox);

let bad = 0;
function checkScene(scene, opts){
  const S = sandbox.S;
  S.scene = scene;
  Object.assign(S, opts);
  S.date = "2026-12-06"; S.dateEnd = "2026-12-08"; S.timeMode = "range";
  S.cand = [3,4,5,6]; S.cands = [];
  sandbox._dayCache = {};
  const rows = sandbox.collectRows(false);
  if (!rows.length) { console.log("FAIL", scene, "no rows"); bad++; return; }
  rows.forEach(r => {
    if (r.score < 30 || r.score > 94) { console.log("FAIL", scene, "score", r.slot.name, r.score); bad++; }
    if (!r.dayRule) { console.log("FAIL", scene, "no dayRule", r.slot.name); bad++; }
    /* 硬忌日封顶：不得进入中高档 */
    if (r.dayRule.blocked && r.score >= sandbox.T_MID) { console.log("FAIL", scene, "硬忌日分数过高", r.slot.name, r.score); bad++; }
  });
  // 渲染各视图不抛错
  ["input","light","pro","result","card","history"].forEach(v => {
    sandbox.location.hash = "#/"+v;
    try { sandbox.render(); } catch(e){ console.log("FAIL render", scene, v, e.message); bad++; }
  });
  /* 通用时辰层：入宅 / 嫁娶 也须计入值神与日时相冲（不能只有阴宅算） */
  {
    const S2 = sandbox.S;
    const dz = rows[0].dayRule.dayZhi;
    const clashZhi = (dz + 6) % 12;
    const clashRow = rows.find(r => r.slot.zhi === clashZhi);
    if (clashRow && !clashRow.dayClash) { console.log("FAIL", scene, "日时相冲未计入", clashRow.slot.name); bad++; }
    const labeled = rows.filter(r => r.shen && /（黄道）|（黑道）/.test(r.shen));
    if (labeled.length !== rows.length) { console.log("FAIL", scene, "值神未全量标注", labeled.length, "/", rows.length); bad++; }
  }
  const dr0 = rows[0].dayRule;
  console.log(scene, "rows", rows.length, "adj", dr0.adj, "blocked", dr0.blocked,
    "jian", dr0.jian.name, "notes", dr0.notes.join("｜"));
}

checkScene("house", { hostZhi:"0", familyZhi:[], sitDir:"北" });
checkScene("bridal", { brideZhi:"0", groomZhi:"1", parentsZhi:[] });
checkScene("grave", { immortalZhi:"0", mournerZhi:[], sitMount:"子", deed:"安葬" });
checkScene("house", { hostZhi:"", familyZhi:[], sitDir:"" });

/* 时辰冲主事：户主属鼠(0)，2026-12-06 壬子日，午时冲子应标记并降分 */
(function(){
  const S = sandbox.S;
  S.scene = "house"; S.hostZhi = "0"; S.familyZhi = []; S.sitDir = ""; S.sitMount = "";
  S.date = "2026-12-06"; S.dateEnd = "2026-12-06"; S.timeMode = "range"; S.cand = [0,6]; S.cands = [];
  sandbox._dayCache = {};
  const rows = sandbox.collectRows(false);
  const wu = rows.filter(r => r.slot.zhi === 6)[0], zi = rows.filter(r => r.slot.zhi === 0)[0];
  if (!wu || !zi) { console.log("FAIL 时辰冲主事 缺行"); bad++; }
  else {
    if (!wu.slotClash) { console.log("FAIL 午时应标记冲主事"); bad++; }
    if (zi.slotClash) { console.log("FAIL 子时不应标记冲主事"); bad++; }
    console.log("时辰冲主事 ok：午时", wu.score, "子时", zi.score);
  }
})();

/* 分档线：非面试场景走独立标定，不沿用面试角色线；面试仍按角色 */
(function(){
  const S = sandbox.S;
  S.scene = "house";  sandbox.setCut();
  if (sandbox.T_MID !== 57 || sandbox.T_HI !== 74) { console.log("FAIL house 分档线", sandbox.T_MID, sandbox.T_HI); bad++; }
  S.scene = "bridal"; sandbox.setCut();
  if (sandbox.T_MID !== 58 || sandbox.T_HI !== 75) { console.log("FAIL bridal 分档线", sandbox.T_MID, sandbox.T_HI); bad++; }
  S.scene = "interview"; S.role = "lead"; sandbox.setCut();
  if (sandbox.T_MID !== 53 || sandbox.T_HI !== 71) { console.log("FAIL interview lead 分档线", sandbox.T_MID, sandbox.T_HI); bad++; }
  S.scene = "grave"; sandbox.setCut();
  if (sandbox.T_MID !== 59 || sandbox.T_HI !== 76) { console.log("FAIL grave 分档线", sandbox.T_MID, sandbox.T_HI); bad++; }
  console.log("分档线 ok：house 57/74、bridal 58/75、grave 59/76、interview-lead 53/71");
  S.scene = "house"; sandbox.setCut();
})();

console.log("bad", bad);
process.exit(bad ? 1 : 0);
