/* 跨场景回归：house / bridal 两种场景下 collectRows 出分合法、dayRule 挂上、各视图可渲染 */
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
    /* 硬忌日封顶：固定 45，不得进入中高档（分档线各场景 57/58/59 均高于 45） */
    if (r.dayRule.blocked && r.score > 45) { console.log("FAIL", scene, "硬忌日未封顶到45", r.slot.name, r.score); bad++; }
    /* 三合时不得落在时支==日支（伏吟），也不得与伏吟同时出现 */
    if (String(r.shen||"").indexOf("三合")>=0 && r.slot.zhi===r.dayRule.dayZhi) { console.log("FAIL", scene, "同支误判三合", r.slot.name, r.shen); bad++; }
    if (String(r.shen||"").indexOf("伏吟")>=0 && String(r.shen||"").indexOf("三合")>=0) { console.log("FAIL", scene, "伏吟与三合并存", r.slot.name, r.shen); bad++; }
  });
  // 渲染各视图不抛错
  ["input","light","pro","result","card","history"].forEach(v => {
    sandbox.location.hash = "#/"+v;
    try { sandbox.render(); } catch(e){ console.log("FAIL render", scene, v, e.message); bad++; }
  });
  /* 语域隔离：非面试场景的结果页不得出现面试专用措辞 */
  if (scene !== "interview") {
    sandbox.location.hash = "#/result";
    VIEW.innerHTML = "";
    try { sandbox.render(); } catch(e){}
    const html = VIEW.innerHTML || "";
    ["对方", "入职", "面试官", "谈条件", "谈薪", "群面", "守的一格", "做足准备"].forEach(w => {
      if (html.indexOf(w) >= 0) { console.log("FAIL", scene, "结果页混入面试措辞：" + w); bad++; }
    });
    /* 给定候选模式的标题必须写出「本次评估了哪几天哪些时辰」 */
    if ((html.match(/本次评估：/)||[]).length !== 1) { console.log("FAIL", scene, "结果页缺少评估范围行"); bad++; }
  }
  /* 反向校验：面试场景仍应保留面试语境（防止整体中性化过度） */
  {
    sandbox.S.scene = "interview"; sandbox.setCut();
    sandbox.location.hash = "#/result"; VIEW.innerHTML = "";
    try { sandbox.render(); } catch(e){}
    if ((VIEW.innerHTML||"").indexOf("对方") < 0) { console.log("FAIL interview 结果页丢失面试语境"); bad++; }
    sandbox.S.scene = scene; sandbox.setCut();
  }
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
  S.scene = "house"; S.method = "qimen"; sandbox.setCut();
  /* 阴宅：时冲仙命须在时辰层扣分（日冲仙命由日课层另计，不重复） */
  {
    const S = sandbox.S;
    S.scene = "grave"; S.date = "2026-12-06"; S.dateEnd = "2026-12-06"; S.timeMode = "range";
    S.cand = [0,1,2,3,4,5,6,7,8,9,10,11]; S.cands = [];
    S.mournerZhi = []; S.immortalZhi = ""; S.sitDir = ""; S.sitMount = ""; S.deed = "安葬"; S.longWuxing = ""; S.fenjin = "";
    sandbox._dayCache = {};
    const base = sandbox.collectRows(false);
    const dz = base[0] && base[0].dayRule ? base[0].dayRule.dayZhi : null;
    if (dz != null) {
      S.immortalZhi = String(dz);
      sandbox._dayCache = {};
      const rows2 = sandbox.collectRows(false);
      const chong = (dz + 6) % 12;
      const hit = rows2.find(r => r.slot.zhi === chong);
      if (!hit || !hit.slotClash) { console.log("FAIL grave 时冲仙命未计入", chong, hit && hit.slotClash); bad++; }
      else console.log("时冲仙命 ok：仙命支", dz, "→", chong, "时扣分");
    }
  }
  S.scene = "house"; S.method = "qimen"; sandbox.setCut();
  if (sandbox.T_MID !== 58 || sandbox.T_HI !== 73) { console.log("FAIL house 分档线", sandbox.T_MID, sandbox.T_HI); bad++; }
  S.scene = "house"; S.method = "general"; sandbox.setCut();
  if (sandbox.T_MID !== 39 || sandbox.T_HI !== 50) { console.log("FAIL house 一般法分档线", sandbox.T_MID, sandbox.T_HI); bad++; }
  S.method = "blend"; sandbox.setCut();
  if (sandbox.T_MID !== 34 || sandbox.T_HI !== 45) { console.log("FAIL house 综合法分档线", sandbox.T_MID, sandbox.T_HI); bad++; }
  S.method = "qimen";
  /* 嫁娶默认一般法：38/49；奇门择时法 57/76（五年正常日 p50/p85） */
  S.scene = "bridal"; S.method = "general"; sandbox.setCut();
  if (sandbox.T_MID !== 38 || sandbox.T_HI !== 49) { console.log("FAIL bridal 一般法分档线", sandbox.T_MID, sandbox.T_HI); bad++; }
  S.method = "qimen"; sandbox.setCut();
  if (sandbox.T_MID !== 57 || sandbox.T_HI !== 76) { console.log("FAIL bridal 奇门分档线", sandbox.T_MID, sandbox.T_HI); bad++; }
  S.method = "blend"; sandbox.setCut();
  if (sandbox.T_MID !== 33 || sandbox.T_HI !== 44) { console.log("FAIL bridal 综合法分档线", sandbox.T_MID, sandbox.T_HI); bad++; }
  S.method = "general";
  S.scene = "interview"; S.role = "lead"; sandbox.setCut();
  if (sandbox.T_MID !== 53 || sandbox.T_HI !== 71) { console.log("FAIL interview lead 分档线", sandbox.T_MID, sandbox.T_HI); bad++; }
  S.scene = "grave"; S.method = "qimen"; sandbox.setCut();
  if (sandbox.T_MID !== 36 || sandbox.T_HI !== 55) { console.log("FAIL grave 奇门分档线", sandbox.T_MID, sandbox.T_HI); bad++; }
  /* 阴宅一般法：随事项取线，默认安葬 59/65 */
  sandbox.S.scene="grave"; sandbox.S.method="general";
  sandbox.setCut();
  if (sandbox.T_MID !== 59 || sandbox.T_HI !== 65) { console.log("FAIL grave 一般法分档线", sandbox.T_MID, sandbox.T_HI); bad++; }
  console.log("分档线 ok：house奇门 58/73、house一般 39/50、house综合 34/45、bridal一般 38/49、bridal综合 33/44、bridal奇门 57/76、grave奇门 36/55、grave安葬一般 59/65、interview-lead 53/71");
  S.scene = "house"; sandbox.setCut();
})();

/* 不可用日/辰一律落在中档线以下：奇门法曾只判 BLOCKED 不压分（出现「不可用却 88 分」） */
(function(){
  var _bad=[];
  [["house","入宅"],["bridal",null],["grave","安葬"]].forEach(function(c){
    sandbox.S.scene=c[0]; sandbox.S.method="qimen";
    if(c[0]==="grave"){ sandbox.S.deed="安葬"; sandbox.S.sitMount="子"; sandbox.S.longDir="东北"; sandbox.S.immortalZhi="6"; }
    sandbox.setCut();
    var _mid=sandbox.T_MID, mx=0, n=0;
    for(var i=0;i<180;i++){
      var d=new Date(Date.UTC(2027,0,1+i*2)).toISOString().slice(0,10);
      sandbox._dayCache={};
      sandbox.evalDay(d,120,false,null).forEach(function(r){
        if(r.dateStatus==="BLOCKED"||r.hourStatus==="BLOCKED"){ n++; if(r.score>=_mid) mx=Math.max(mx,r.score); }
      });
    }
    if(n && mx) _bad.push(c[0]+" 不可用行出现 "+mx+"≥"+_mid);
  });
  console.log((_bad.length?"FAIL ":"ok ")+"奇门法不可用日/辰均低于中档线"+(_bad.length?("："+_bad.join("；")):""));
  if(_bad.length) bad++;
})();

console.log("bad", bad);
process.exit(bad ? 1 : 0);
