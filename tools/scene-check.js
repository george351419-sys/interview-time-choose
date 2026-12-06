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
  });
  // 渲染各视图不抛错
  ["input","light","pro","result","card","history"].forEach(v => {
    sandbox.location.hash = "#/"+v;
    try { sandbox.render(); } catch(e){ console.log("FAIL render", scene, v, e.message); bad++; }
  });
  const dr0 = rows[0].dayRule;
  console.log(scene, "rows", rows.length, "adj", dr0.adj, "blocked", dr0.blocked,
    "jian", dr0.jian.name, "notes", dr0.notes.join("｜"));
}

checkScene("house", { hostZhi:"0", familyZhi:[], sitDir:"北" });
checkScene("bridal", { brideZhi:"0", groomZhi:"1", parentsZhi:[] });
checkScene("house", { hostZhi:"", familyZhi:[], sitDir:"" });

console.log("bad", bad);
process.exit(bad ? 1 : 0);
