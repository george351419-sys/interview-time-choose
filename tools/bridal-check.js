/* 嫁娶·一般择时法 专项回归：维度拼接、双方生辰容错、日冲新人等级、平收忌、周堂、记录留存 */
const fs=require("fs"), vm=require("vm");
const html=fs.readFileSync(__dirname+"/../index.html","utf8");
const script=html.match(/<script>([\s\S]*?)<\/script>/g).pop().replace(/<\/?script>/g,"");
const VIEW={innerHTML:""};
const sb={window:{scrollTo(){},addEventListener(){}},document:{body:{appendChild(){}},getElementById(id){return id==="view"?VIEW:null;},querySelectorAll(){return[];},createElement(){return{click(){},classList:{add(){}},style:{}};}},location:{hash:""},localStorage:{_d:{},getItem(k){return this._d[k]||null;},setItem(k,v){this._d[k]=v;},removeItem(k){delete this._d[k];}},console,Date,Math,JSON,setTimeout,clearTimeout,Number,String,Array,Object,isNaN,parseInt,parseFloat};
sb.global=sb; vm.createContext(sb); vm.runInContext(script,sb);
let bad=0;
function chk(ok,msg){ if(!ok){ console.log("FAIL "+msg); bad++; } else console.log("ok "+msg); }
const S=sb.S;
function setup(o){
  Object.assign(S,{scene:"bridal",method:"general",date:"2027-05-01",dateEnd:"2027-05-31",cand:[],cands:[],
    brideZhi:"",groomZhi:"",brideBirth:{date:"",time:"",city:""},groomBirth:{date:"",time:"",city:""},
    optLiyue:true,mact:"仪式",wengu:"both",tz:8,dayW:65,hourW:35,lon:120,city:""},o||{});
  sb._dayCache={};
}
function rows(){ return sb.collectRows(false); }

/* 1) 无新人信息：不崩、无 NaN，P 走中性 */
setup({});
let r1=rows();
chk(r1.length>0 && r1.every(r=>isFinite(r.score)), "无新人信息也能出分");
chk(r1[0].gDetail.day.PTxt.indexOf("中性")>=0, "无新人信息标注按中性");

/* 2) 只填新娘：只按单方计，且标注 */
setup({brideBirth:{date:"1995-08-12",time:"10:20",city:"上海"},brideZhi:"2"});
let r2=rows();
chk(r2[0].gDetail.day.PTxt.indexOf("仅填新娘")>=0, "只填新娘时标注单方计");
/* 2b) r5：只填生肖时走独立生肖模式（仅年支冲合），不伪装成完整八字、也不走中性 70 */
setup({brideZhi:"2"});
let rz=rows()[0];
let pd=rz.gDetail.day.Pdetail && rz.gDetail.day.Pdetail.bride;
chk(!!pd && pd.zodiacOnly===true && Math.abs(pd.m-sb.genZhiMatch(rz.gDetail.day.dayZhi||rz.dayZhi, 2))<1e-9, "仅生肖：P 走生肖模式且只用年支冲合");
chk(rz.gDetail.day.PTxt.indexOf("生肖模式")>=0 || rz.gDetail.day.PTxt.indexOf("仅填新娘生肖")>=0, "仅生肖：明细标注生肖模式");

/* 3) 日冲新人年支：提示级，不封顶整天 */
const A=sb;
function dayRule(ds,o){ sb._dayCache={}; return sb.sceneRuleDay(ds,120); }
let ds=null;
for(let i=1;i<=31;i++){
  const t="2027-06-"+String(i).padStart(2,"0");
  setup({brideZhi:"0"});
  const dr=dayRule(t,{});
  if(dr.items.some(x=>/日冲新人年支/.test(x.label))){ ds=t; break; }
}
chk(!!ds, "能找到日冲新人年支的日子");
if(ds){
  setup({brideZhi:"0"});
  const dr=dayRule(ds,{});
  chk(dr.items.some(x=>/日冲新人年支/.test(x.label) && x.level==="B"), "日冲新人年支为 B 级提示（不封顶）");
  setup({scene:"house",method:"general",hostZhi:"0"});
  let dh=null;
  for(let i=1;i<=31;i++){
    const t="2027-06-"+String(i).padStart(2,"0");
    sb._dayCache={};
    const d=sb.sceneRuleDay(t,120);
    if(d.items.some(x=>/日冲属子本命/.test(x.label))){ dh=d; break; }
  }
  chk(!!dh && dh.items.some(x=>/日冲属子本命/.test(x.label)&&x.level==="A"), "入宅户主冲日仍按硬忌（未被误降级）");
}

/* 4) 平/收/闭：建除吉凶由 B 维建除分承担（0 分），不再在 F 维重复出 B 级扣分项 */
let doublePenalty=false;
for(let i=1;i<=31;i++){
  const t="2027-07-"+String(i).padStart(2,"0");
  setup({});
  const dr=dayRule(t,{});
  if(dr.items.some(x=>/(平日|收日|闭日)/.test(x.label)&&x.level==="B")){ doublePenalty=true; break; }
}
chk(!doublePenalty, "嫁娶一般法平/收/闭不在 F 维重复扣分");

/* 5) 周堂起例：大月初一夫、小月初一妇 */
{
  let big=null, small=null;
  const t0=Date.UTC(2027,0,1);
  for(let i=0;i<365 && (big===null||small===null);i++){
    const dt=new Date(t0+i*86400000), y=dt.getUTCFullYear(), m=dt.getUTCMonth()+1, d=dt.getUTCDate();
    const l=sb.lunarFromDate(y,m,d); if(!l||l.day!==1) continue;
    const len=sb.lunarMonthDays(y,m,d), idx=sb.zhoutangIndex(y,m,d);
    if(len===30&&big===null) big=idx;
    if(len===29&&small===null) small=idx;
  }
  chk(big===0 && sb.ZHOUTANG[big]==="夫", "周堂大月初一值夫（顺行）");
  chk(small===6 && sb.ZHOUTANG[small]==="妇", "周堂小月初一值妇（逆行）");
}

/* 5b) 周堂默认协纪口径：值夫/妇不设硬忌；严格周堂开关下才列为硬忌 */
{
  setup({}); S.ztStrict=false;
  let ztDay=null;
  for(let i=1;i<=28;i++){
    const t="2027-07-"+String(i).padStart(2,"0");
    sb._dayCache={};
    const dr=sb.sceneRuleDay(t,120);
    if(dr.items.some(x=>/周堂值[夫妇]/.test(x.label))){ ztDay=t; break; }
  }
  chk(!!ztDay, "抽样到周堂值夫/妇的日子");
  if(ztDay){
    sb._dayCache={};
    let d1=sb.sceneRuleDay(ztDay,120);
    chk(!d1.blocked && !d1.items.some(x=>/周堂值[夫妇]/.test(x.label)&&x.level==="A"), "默认周堂值夫妇不硬忌");
    S.ztStrict=true; sb._dayCache={};
    let d2=sb.sceneRuleDay(ztDay,120);
    chk(d2.blocked && d2.items.some(x=>/周堂值[夫妇]/.test(x.label)&&x.level==="A"), "严格周堂下值夫妇为硬忌");
    S.ztStrict=false;
  }
}

/* 5c) 翁姑四态：值翁/姑按对应在世与否回避，一方已不在则该位不忌 */
{
  const NAMES=["夫","姑","堂","翁","第","灶","妇","厨"];
  function findDay(name){
    for(let i=1;i<=28;i++){
      const t="2027-07-"+String(i).padStart(2,"0");
      const [y,m,d]=t.split("-").map(Number);
      const idx=sb.zhoutangIndex(y,m,d);
      if(idx!=null && NAMES[idx]===name) return t;
    } return null;
  }
  const wengDay=findDay("翁"), guDay=findDay("姑");
  chk(!!wengDay&&!!guDay, "抽样到值翁、值姑的日子");
  if(wengDay&&guDay){
    // 都在世：翁、姑日都回避
    S.wengu="both"; sb._dayCache={};
    let w=sb.sceneRuleDay(wengDay,120), g=sb.sceneRuleDay(guDay,120);
    chk(w.items.some(x=>/值翁.*宜回避/.test(x.label)), "都在世：值翁回避");
    chk(g.items.some(x=>/值姑.*宜回避/.test(x.label)), "都在世：值姑回避");
    // 丈夫父亲不在世：翁日不忌，姑日仍回避
    S.wengu="weng"; sb._dayCache={};
    w=sb.sceneRuleDay(wengDay,120); g=sb.sceneRuleDay(guDay,120);
    chk(w.items.some(x=>/值翁.*已不在，不忌/.test(x.label)), "父亲不在：值翁不忌");
    chk(g.items.some(x=>/值姑.*宜回避/.test(x.label)), "父亲不在：值姑仍回避");
    // 丈夫母亲不在世：姑日不忌，翁日仍回避
    S.wengu="gu"; sb._dayCache={};
    w=sb.sceneRuleDay(wengDay,120); g=sb.sceneRuleDay(guDay,120);
    chk(w.items.some(x=>/值翁.*宜回避/.test(x.label)), "母亲不在：值翁仍回避");
    chk(g.items.some(x=>/值姑.*已不在，不忌/.test(x.label)), "母亲不在：值姑不忌");
    S.wengu="both";
  }
}

/* 6) M 维：不将/大利月进婚嫁专用，且 G 维不重复计 */
{
  let hit=null;
  for(let i=1;i<=31&&!hit;i++){
    const t="2027-03-"+String(i).padStart(2,"0");
    setup({brideZhi:"3"});
    const dr=dayRule(t,{});
    if(dr.good.some(g=>/不将日/.test(g))) hit={t,dr};
  }
  chk(!!hit, "能找到不将日");
  if(hit){
    const g=sb.brideDayScore(hit.dr);
    var mSum=(g.Mdetail||[]).reduce((a,x)=>a+x.w,0);
    chk(g.M===mSum, "婚嫁专用仅累加命中项、无免费基数（M="+g.M+"）");
    chk((g.Mdetail||[]).some(x=>x.name==="不将日"), "不将日计入婚嫁专用维");
    chk(g.G<=18, "不将日不在吉神维重复计（G="+g.G+"）");
  }
}

/* 7) 记录留存含双方生辰 */
setup({brideBirth:{date:"1995-08-12",time:"10:20",city:"上海"},groomBirth:{date:"1993-03-05",time:"",city:"北京"},mact:"拜堂",wengu:"none"});
sb.render();
sb.saveRecord();
const dump=JSON.stringify(sb.localStorage._d);
chk(dump.indexOf("1995-08-12")>=0, "记录留存含新娘生辰");
chk(dump.indexOf("1993-03-05")>=0, "记录留存含新郎生辰");
chk(dump.indexOf("拜堂")>=0, "记录留存含核心环节");
chk(/wengu.{0,6}none/.test(dump), "记录留存含翁姑状态");

/* 7b) 日与月建三合/六合计为宜神（协纪嫁娶「宜」列三合、六合） */
{
  let hit=null;
  for(let i=0;i<60&&!hit;i++){
    const t="2027-04-"+String(1+i%28).padStart(2,"0");
    setup({});
    const dr=dayRule(t,{});
    if(dr.good.some(g=>/日与月建(三合|六合)/.test(g))) hit=t;
  }
  chk(!!hit, "日与月建三合/六合计为宜神");
}

/* 8) 表单：时区/权重/双方出生城市均在嫁娶页可用，且 id 唯一 */
{
  S.scene="bridal"; S.method="general"; S.advOpen=true; S.scene="bridal";
  sb.location.hash="#/form"; VIEW.innerHTML=""; sb.render();
  const h=VIEW.innerHTML;
  chk((h.match(/id="f-tz"/g)||[]).length===1, "嫁娶页有唯一时区选择");
  chk(h.includes('openBirthPicker(\'bride\')') && h.includes('openBirthPicker(\'groom\')'), "新娘/新郎生日入口在弹窗");
  sb.S.modal={target:"bride",date:"",time:"",city:"上海",cal:"solar",lunar:null}; sb.render();
  chk(VIEW.innerHTML.includes('id="modal-city"'), "新娘弹窗内有出生城市");
  sb.S.modal=null;
  chk(/data-wh="65"/.test(h) && /data-wh="70"/.test(h), "嫁娶页可切日/时权重");
  chk(/时区 · 权重/.test(h), "高级设置标签标注时区与权重");
  S.advOpen=false;
  S.scene="house"; sb.render();
  chk((VIEW.innerHTML.match(/id="f-tz"/g)||[]).length===1, "入宅页时区未被移除且不重复");
}

/* 9) 分档线：一般法 31/49，奇门 57/76（五年正常日 p50/p85） */
S.scene="bridal"; S.method="general"; sb.setCut();
chk(sb.T_MID===38&&sb.T_HI===49, "嫁娶一般法分档 38/49");
S.method="qimen"; sb.setCut();
chk(sb.T_MID===57&&sb.T_HI===76, "嫁娶奇门分档 57/76");


/* 10) 自刑：辰午酉亥同支不再按「同支吉」计 */
chk(sb.genZhiMatch(4,4)===0.5 && sb.genZhiMatch(6,6)===0.5, "辰/午同支按自刑 0.5");
chk(sb.genZhiMatch(3,3)===0.8, "卯卯非自刑仍按同支 0.8");

/* 11) 调候：有生辰时 P 有区分度（原实现把五行数组当字符串比较，恒为 0.5 常数） */
setup({brideBirth:{date:"1994-01-18",time:"03:20",city:"哈尔滨"},groomBirth:{date:"1992-07-05",time:"14:10",city:"广州"}});
var _pv=[];
for(var _m=1;_m<=6;_m++){
  var _ds="2027-"+String(_m).padStart(2,"0")+"-15";
  sb._dayCache={};
  var _rw=sb.evalDay(_ds,120,true,[0]);
  if(_rw[0]&&_rw[0].gDetail) _pv.push(_rw[0].gDetail.day.P);
}
chk(new Set(_pv).size>=3, "有双方生辰时 P 维随日支变化（非恒定）");
var _p1=(S._cprof&&S._cprof.bride)||null;
chk(_p1 && Array.isArray(_p1.tiaoWX), "调候用神为五行数组");

/* 12) 日期门槛只作用于嫁娶一般法，不改入宅口径 */
S.scene="house"; S.method="general";
var _gd={total:29};
var _h=sb.generalHourScore(_gd,{dayGan:0,dayZhi:0},{zhi:1,h:2},["",true],false,false,null);
chk(_h.final>45, "入宅不受嫁娶日期门槛压制");
S.scene="bridal";
var _h2=sb.generalHourScore(_gd,{dayGan:0,dayZhi:0},{zhi:1,h:2},["",true],false,false,null);
chk(_h2.dayGate===true, "嫁娶日分低于中档线：标记 dayGate（不压平综合分）");
chk(sb.rowTier({score:_h2.final,dayGate:_h2.dayGate})==="low", "嫁娶日分低于中档线时推荐档位强制为低档");
chk(_h2.final>45, "嫁娶日分低于中档线时综合分保留真实排序值（可高于中档线）");
/* 同日不同时辰保留分数差异：同一低分日，两个不同时辰综合分不应被压成同一值 */
var _h3=sb.generalHourScore(_gd,{dayGan:0,dayZhi:0},{zhi:5,h:6},["",true],false,false,null);
chk(_h2.final!==_h3.final, "嫁娶低分日的不同时辰保留排序差异（不压成地板同分）");

console.log(bad? ("bad "+bad) : "bad 0");
process.exit(bad?1:0);
