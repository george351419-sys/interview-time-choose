/* 阴宅·一般择时法 专项回归：事项权重、缺项剔权、四忌四穷、八煞降级、冲山冲命、分档 */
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
  Object.assign(S,{scene:"grave",method:"general",date:"2027-06-01",dateEnd:"2027-06-30",cand:[],cands:[],timeMode:"range",
    deed:"安葬",immortalZhi:"",mournerZhi:[],longDir:"",longWuxing:"",fenjin:"",sitDir:"",sitMount:"",
    optFolk:true,optLiyue:true,tz:8,lon:120,city:"",parentsZhi:[],parentBirth:[]},o||{});
  sb._dayCache={};
}
function rows(){ return sb.collectRows(false); }

/* 1) 事项权重：五类合计 100，入殓不设补龙扶山 */
var W=sb.GRAVE_MATTER_W;
["动土","破土","安葬","迁坟","立碑","入殓"].forEach(function(k){
  var s=W[k].G+W[k].L+W[k].S+W[k].M+W[k].H;
  chk(!!W[k] && s===100, "事项权重合计 100："+k);
});
chk(W["入殓"].L===0 && W["入殓"].S===0, "入殓不套补龙扶山");

/* 2) 入殓：缺山缺龙只按G/M归一，标注未评估 */
setup({deed:"入殓",immortalZhi:"6",mournerZhi:["2"],sitMount:"子",longDir:"东北"});
var r=rows()[0], g=r.gDetail.day;
chk(g.L===null && g.S===null, "入殓日课不含补龙扶山");
chk(g.total>0 && isFinite(g.score||1), "入殓能出分");

/* 3) 立碑无仙命：相主未评估，权重剔除而非按0 */
setup({deed:"立碑",sitMount:"子",longDir:"东北"});
var g2=rows()[0].gDetail.day;
chk(g2.M===null && g2.lim>=1, "缺仙命时相主标注未评估");
chk(g2.total>=40 && g2.total<=80, "缺项后仍按已填项归一（不塌成0分）");

/* 4) 四忌四穷：安葬专忌在一般法为硬忌 */
var hit=null;
for(var i=1;i<=30&&!hit;i++){
  var ds="2027-07-"+String(i).padStart(2,"0");
  setup({deed:"安葬",immortalZhi:"6"});
  var dr=sb.sceneRuleDay(ds,120);
  if(dr.items.some(function(x){ return /四忌日|四穷日/.test(x.label)&&x.level==="A"; })) hit=ds;
}
chk(!!hit, "安葬遇四忌/四穷判硬忌（一般法）");

/* 5) 八煞：一般法 B 级软忌，奇门仍 A 级硬忌 */
setup({deed:"安葬",sitMount:"子",immortalZhi:""});
var a8=null;
for(var j=1;j<=30&&!a8;j++){
  var d2="2027-08-"+String(j).padStart(2,"0");
  var dr2=sb.sceneRuleDay(d2,120);
  if(dr2.items.some(function(x){ return /八煞|劫煞/.test(x.label); })) a8={ds:d2,dr:dr2};
}
chk(!!a8 && a8.dr.items.filter(function(x){return /八煞|劫煞/.test(x.label);}).every(function(x){ return x.level==="B"; }), "一般法八煞/劫煞为 B 级");
if(a8){
  S.method="qimen"; sb._dayCache={};
  var dr3=sb.sceneRuleDay(a8.ds,120);
  chk(dr3.items.filter(function(x){return /八煞|劫煞/.test(x.label);}).every(function(x){ return x.level==="A"; }), "奇门口径八煞/劫煞仍为 A 级");
}

/* 6) 冲仙命：日支冲仙命→硬忌；时支冲仙命→该时辰不可用 */
setup({deed:"安葬",immortalZhi:"0"});
var hit2=null;
for(var k=1;k<=31&&!hit2;k++){
  var d3="2027-09-"+String(k).padStart(2,"0");
  var dr4=sb.sceneRuleDay(d3,120);
  if(dr4.items.some(function(x){ return /日冲仙命/.test(x.label); })) hit2=d3;
}
chk(!!hit2, "能找到日冲仙命并判硬忌");
setup({deed:"安葬",immortalZhi:"0",cand:[]});
var rr=sb.evalDay("2027-09-02",120,false,[6]);
chk(rr[0].gDetail.hour.ghost && rr[0].gDetail.hour.ghost.hitImm===true, "时支冲仙命标注不可用");
chk(rr[0].gDetail.hour.hourHard===true && rr[0].score<=sb.HARD_CAP, "时冲仙命封顶");

/* 7) 冲坐山：时支冲坐山→不可用 */
setup({deed:"安葬",sitMount:"子",cand:[]});
var rr2=sb.evalDay("2027-09-03",120,false,[6]);
chk(rr2[0].gDetail.hour.ghost && rr2[0].gDetail.hour.ghost.hitShan===true, "时支冲坐山标注不可用");

/* 8) 分档与封顶：grave 一般法 52/62，封顶 45 低于中档线 */
S.scene="grave"; S.method="general"; sb.setCut();
chk(sb.T_MID===52 && sb.T_HI===62, "阴宅一般法分档 52/62");
chk(sb.HARD_CAP<sb.T_MID, "硬忌封顶低于中档线");

/* 9) 页面：阴宅有算法两档，默认一般法；结果页口径文案 */
S.scene="grave"; S.method="general"; sb.location.hash="#/form"; VIEW.innerHTML=""; sb.advOpen=true; sb.render();
var h=VIEW.innerHTML;
chk((h.match(/data-method="general"/g)||[]).length===1 && (h.match(/data-method="qimen"/g)||[]).length===1, "阴宅表单有一般/奇门两档");
chk(/立碑/.test(h) && /入殓/.test(h) && /动土/.test(h), "事项含动土/破土/安葬/迁坟/立碑/入殓");
setup({deed:"安葬",immortalZhi:"6",sitMount:"子",longDir:"东北"});
sb.location.hash="#/result"; VIEW.innerHTML=""; sb.render();
chk(/一般择时法 · 阴宅/.test(VIEW.innerHTML), "结果页标注阴宅一般择时法");

/* 10) 入殓不涉墓地方位：填了坐山/来龙也不得产生方位忌、不得因时支冲山废辰、表单不出现山龙输入 */
setup({deed:"入殓",immortalZhi:"6",sitMount:"子",longDir:"东北"});
var drL=sb.sceneRuleDay("2027-06-04",120);
chk(!drL.items.some(function(x){ return /三煞|岁破|五黄|冲坐山|八煞|劫煞|克龙|太岁/.test(x.label); }), "入殓不产生坐山/来龙类忌项");
chk(!drL.blocked, "入殓填了坐山也不因方位判硬忌");
var rL=sb.evalDay("2027-09-03",120,false,[6])[0];
chk(!(rL.gDetail.hour.ghost && rL.gDetail.hour.ghost.hard), "入殓时支冲坐山不判不可用");
chk(!(rL.gDetail.hour.ghost && rL.gDetail.hour.ghost.hitShan), "入殓不判时支冲山");
setup({deed:"入殓"});
sb.location.hash="#/form"; VIEW.innerHTML=""; S.advOpen=true; sb.render();
chk(!/f-longdir/.test(VIEW.innerHTML) && !/f-mount/.test(VIEW.innerHTML), "入殓表单不出现来龙/坐山输入");

/* 11) 时支冲山：判不可用、分数落在地板 30、并带 dead 标记 */
setup({deed:"安葬",sitMount:"子",immortalZhi:""});
var rD0=sb.evalDay("2027-09-03",120,false,[6])[0];
chk(rD0.gDetail.hour.dead===true && rD0.score===30, "时支冲坐山：dead 标记且压到 30");

/* 12) 展示层：不得出现「建除 undefined」、deepBlock 时辰行不得重复两套口径 */
setup({deed:"安葬",immortalZhi:"6",mournerZhi:["2"],sitMount:"子",longDir:"东北"});
sb.location.hash="#/result"; VIEW.innerHTML=""; sb.render();
var _h=VIEW.innerHTML;
chk(!/undefined/.test(_h), "结果页无 undefined");
var _row=rows()[0], _blk=sb.deepBlock(_row)||"";
var _dp=_blk.match(/<span class="dp-k">时辰<\/span>/g)||[];
chk(_dp.length===1, "单格解释里只有一个「时辰」行（不重复 /30、/25 口径）");
chk(/日时关系 \d+(\.\d+)?\/20/.test(_blk) && !/家人时辰匹配|双方时辰适配/.test(_blk), "阴宅时辰行按 /20＋/45 口径，不套嫁娶/入宅文案");

/* 13) 排序：带日课硬忌的格子不得排在不犯忌的格子之前 */
var rkA={score:45,hardCount:1,dayRule:{blocked:true},rawScore:60,gDetail:{day:{total:40},hour:{dead:false}}};
var rkB={score:38,hardCount:0,dayRule:{blocked:false},rawScore:38,gDetail:{day:{total:38},hour:{dead:false}}};
chk(sb.byScore(rkA,rkB)>0, "硬忌日排在干净日之后（即便分数更高）");
var rkC={score:30,hardCount:0,dayRule:{blocked:false},rawScore:30,gDetail:{day:{total:40},hour:{dead:true}}};
chk(sb.byScore(rkC,rkB)>0, "冲山冲命的不可用辰排在同分可用辰之后");

console.log(bad? ("bad "+bad) : "bad 0");
process.exit(bad?1:0);
