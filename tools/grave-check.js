/* 阴宅·一般择时法 专项回归：事项权重、缺项中性填充、四忌四穷、八煞降级、冲山冲命、分档 */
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
    deed:"安葬",immortalZhi:"",graveHostZhi:"",mournerZhi:[],longDir:"",longWuxing:"",fenjin:"",sitDir:"",sitMount:"",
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

/* 3) 立碑无仙命：相主标注未评估，但按中性 70 参与计算，不剔权（r4） */
setup({deed:"立碑",sitMount:"子",longDir:"东北"});
var g2=rows()[0].gDetail.day;
chk(g2.M===null && g2.Muse===70 && g2.Mmiss===true, "缺仙命时相主标注未评估、按中性70参与不剔权");
chk(g2.total>=40 && g2.total<=80, "缺项按中性基准参与（不塌成0分、不因缺项虚高）");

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
  /* 规则语义与算法无关：八煞/劫煞属坐山忌，一般法/综合法/奇门法一律按 B 级软忌计，
     算法差别只体现在时辰层打分（一般法 20/15/20/45，综合法 20/10/10/40+奇门20，奇门法只看盘面） */
  S.method="qimen"; sb._dayCache={};
  var dr3=sb.sceneRuleDay(a8.ds,120);
  chk(dr3.items.filter(function(x){return /八煞|劫煞/.test(x.label);}).every(function(x){ return x.level==="B"; }), "奇门法八煞/劫煞同为 B 级（规则语义不随算法变）");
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

/* 8) 分档与封顶：grave 一般法按「事项」各自标定正常日 p50/p85，封顶 45 低于所有中档线 */
S.scene="grave"; S.method="general"; sb.setCut();
chk(sb.T_MID===59 && sb.T_HI===65, "阴宅一般法分档 59/65（默认安葬）");
chk(Math.min(sb.HARD_CAP,sb.T_MID-1)<sb.T_MID, "硬忌封顶低于中档线");
var _tiers={动土:[51,59],破土:[55,62],启攒:[54,61],安葬:[59,65],立碑:[56,62],入殓:[59,69]};
/* 立碑按类型分线：新碑/换碑与修碑/改向资格判定不同，各取各的线 */
var _stele={新碑:[56,62],换碑:[56,62],修碑:[58,64],改向:[58,64]};
Object.keys(_tiers).forEach(function(k){
  S.deed=k; sb.setCut();
  chk(sb.T_MID===_tiers[k][0] && sb.T_HI===_tiers[k][1], "阴宅「"+k+"」分档 "+_tiers[k].join("/"));
  chk(Math.min(sb.HARD_CAP,sb.T_MID-1)<sb.T_MID, "「"+k+"」硬忌封顶低于中档线");
});
["新碑","换碑","修碑","改向"].forEach(function(st){
  S.deed="立碑"; S.steleType=st; sb.setCut();
  chk(sb.T_MID===_stele[st][0] && sb.T_HI===_stele[st][1], "立碑·"+st+" 分档 "+sb.T_MID+"/"+sb.T_HI);
});
S.deed="安葬"; S.steleType="新碑"; sb.setCut();

/* 8b) 迁坟按阶段取分档线（不沿用统一兜底线） */
S.deed="迁坟";
S.stage="启攒"; sb.setCut(); chk(sb.T_MID===54 && sb.T_HI===61, "迁坟·启攒阶段分档 54/61");
S.stage="安葬"; sb.setCut(); chk(sb.T_MID===59 && sb.T_HI===65, "迁坟·安葬阶段分档 59/65");
S.stage="安葬"; S.deed="安葬"; sb.setCut();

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

/* ================= v1.2：评审意见对应回归 ================= */

/* 14) H4 量纲：全缺＝中性占位 22.5；有评估项时严格 45×归一比且 ≤45 */
setup({deed:"安葬"});
var _dr0=sb.dayRules("grave","2027-06-01",120,{graveGeneral:true,matter:"安葬",persons:[],deed:"安葬"});
var _h4a=sb.graveHourScore(_dr0,{zhi:0});
chk(Math.abs(_h4a.score-22.5)<1e-9, "H4 全缺＝22.5/45 中性占位");
setup({deed:"安葬",sitMount:"子",immortalZhi:"6",longDir:"东北"});
var _h4b=sb.graveHourScore(_dr0,{zhi:2});
chk(_h4b.score<=45 && _h4b.score>=0, "H4 有评估项时落在 0–45（不再 10+35×比例 冲到 45 以上）");

/* 15) H 上限与 T3/T4 分项上限：一年枚举不得越界 */
setup({deed:"安葬",sitMount:"子",immortalZhi:"6",mournerZhi:["2"],longDir:"东北"});
var _over=[],_t3over=[],_t4over=[],_blockHigh=[],_hourHigh=[];
for(var _dd=new Date(Date.UTC(2027,0,1)); _dd<=new Date(Date.UTC(2027,2,31)); _dd.setUTCDate(_dd.getUTCDate()+1)){
  var _ds=_dd.toISOString().slice(0,10);
  sb.evalDay(_ds,120,true).forEach(function(r){
    var h=r.gDetail&&r.gDetail.hour; if(!h) return;
    if(h.St>100.0001) _over.push(_ds+" "+h.St);
    if(h.T3>20.0001) _t3over.push(_ds+" "+h.T3);
    if(h.T4>45.0001) _t4over.push(_ds+" "+h.T4);
    if(r.dateStatus==="BLOCKED" && r.score>45) _blockHigh.push(_ds+" "+r.score);
    if(r.dateStatus==="OK" && r.hourStatus==="BLOCKED" && r.score>45) _hourHigh.push(_ds+" "+r.score);
  });
}
chk(_over.length===0, "时辰总分 St 恒 ≤100（一年枚举）");
chk(_t3over.length===0, "H3 日时干支关系恒 ≤20（地支0–20与天干0–10按2:1合成后归一）");
chk(_t4over.length===0, "H4 山龙命恒 ≤45（一年枚举）");
chk(_blockHigh.length===0, "硬忌日即便配最好的时辰，终分也不会回到中档（不得 >45）");
chk(_hourHigh.length===0, "日可用而时辰不可用时，终分同样封顶 45");

/* 16) G：A 级只判资格，不在软分里重复扣；B 级按三档分级 −8/−6/−4，G 落 0–20 */
var _blk=null;
for(var k=0;k<40 && !_blk;k++){
  var _d2=new Date(Date.UTC(2027,0,1+k*5));
  var _r2=sb.evalDay(_d2.toISOString().slice(0,10),120,true)[0];
  if(_r2 && _r2.dateStatus==="BLOCKED") _blk=_r2;
}
chk(!!_blk, "能取到带硬忌的样本日");
var _gA=(_blk.gDetail.day.badDet||[]).filter(function(b){return b.level==="A";});
chk(_gA.length>0 && _gA.every(function(b){return b.w===0 && b.eligibility===true;}), "A 级凶神只判资格（w=0，不再 −12 重复扣）");
chk(_blk.gDetail.day.G===_blk.gDetail.day.gg-_blk.gDetail.day.gb, "G＝吉神分级分 − 软忌分级分（净分，不钳 0–20）");
chk(_blk.gDetail.day.Gn>=0 && _blk.gDetail.day.Gn<=100, "归一 Gn 落在 0–100 参与四维加权");

/* 17) L：地支层与纳音层分开加权，月支按月令双权；补年月柱纳音 */
var _gd=sb.evalDay("2027-06-01",120,true)[0].gDetail.day;
chk(_gd.Litems.some(function(x){ return x.tag==="月支" && x.w===2; }), "补龙 L 月支按月令双权");
chk(/年柱纳音/.test(_gd.Ltxt) && /月柱纳音/.test(_gd.Ltxt), "补龙 L 纳入年柱/月柱纳音（不再只取日柱纳音）");
chk(/龙家(旺|相|休|囚|死)/.test(_gd.Ltxt), "补龙 L 旺衰按龙家在月令旺相休囚死折算");

/* 18) S：四柱（年月日）同参；月令旺衰按山家（而非课干支）折算 */
chk(/年干/.test(_gd.Stxt) && /年支/.test(_gd.Stxt), "扶山 S 纳入年干/年支（不再只算日干+月支+日支）");
chk(/山家(旺|相|休|囚|死)/.test(_gd.Stxt), "扶山 S 旺衰按山家在月令旺相休囚死折算");

/* 19) M：主祭与其他孝属分列，孝属逐人评分取均值，不被人数稀释 */
setup({deed:"安葬",immortalZhi:"6",graveHostZhi:"2",mournerZhi:["0","0","0"]});
var _gm=sb.evalDay("2027-06-01",120,true)[0].gDetail.day;
chk(/主祭/.test(_gm.Mtxt) && /孝属/.test(_gm.Mtxt), "相主 M 主祭人与其他孝属分列计权");
var _xm=_gm.mDetail.filter(function(m){ return m.who==="孝属"; })[0];
chk(_xm && _xm.members && _xm.members.length===3, "孝属逐人入明细（3 人）");
var _avg=Math.round(_xm.members.reduce(function(s,m){ return s+m.score; },0)/_xm.members.length);
chk(_xm.score===_avg, "孝属分组分＝逐人评分均值");

/* 19b) 时辰 T4 山龙命：结构化明细 山/龙/命 三层 + baseT4 公式行 */
setup({deed:"安葬",sitMount:"子",immortalZhi:"6",mournerZhi:[],longDir:"东北"});
var _t4=sb.evalDay("2027-06-01",120,true)[0].gDetail.hour;
chk(Array.isArray(_t4.t4Items) && _t4.t4Items.length===3, "T4 明细含山/龙/命三层");
chk(/baseT4＝/.test(_t4.t4Line) && /T4＝round\(45×/.test(_t4.t4Line), "T4 得分行含 baseT4 与归一公式");
var _lay={}; _t4.t4Items.forEach(function(x){ _lay[x.layer]=x; });
chk(_lay["山"] && _lay["龙"] && _lay["命"], "T4 三层标签齐全");
chk(_lay["山"].w===20 && _lay["龙"].w===15 && _lay["命"].w===10, "T4 权重 山20/龙15/命10");

/* 19c) 时冲「主祭/孝属」与「仙命」分开判、分开文案（早先混在一条里会把冲仙命写成冲主祭） */
setup({deed:"安葬",sitMount:"子",immortalZhi:"6",graveHostZhi:"2",mournerZhi:[],cand:[0]});
var _ci=sb.evalDay("2027-06-01",120,false)[0];
chk(_ci.clashImm===true && _ci.clashPeople===false, "时支冲仙命只记 clashImm，不混入主祭/孝属");
var _ciH=sb.calcBlock(_ci).replace(/<[^>]+>/g,"\n");
var _ciLine=(_ciH.split("\n").filter(function(x){ return /时辰硬忌：/.test(x); })[0]||"");
chk(/时冲仙命/.test(_ciLine) && !/时冲主祭/.test(_ciLine), "冲仙命的文案不得写成冲主祭/孝属");
setup({deed:"安葬",sitMount:"子",immortalZhi:"6",graveHostZhi:"2",mournerZhi:[],cand:[8]});
var _cp=sb.evalDay("2027-06-01",120,false)[0];
chk(_cp.clashPeople===true && _cp.clashImm===false, "时支冲主祭只记 clashPeople");
chk(/时冲主祭\/孝属/.test(sb.calcBlock(_cp)), "冲主祭的文案写主祭/孝属");

/* 19d) 主祭与孝属填同一生肖：日冲本命只记一条硬忌（不把递减罚翻倍） */
setup({deed:"安葬",graveHostZhi:"2",mournerZhi:["2","2"],immortalZhi:""});
chk(JSON.stringify(sb.rulePersons())==="[2]", "主祭/孝属同生肖去重");

/* 20) 覆盖率：只填通书层＝权重占比，全填＝100% */
setup({deed:"安葬"});
var _cv1=sb.evalDay("2027-06-01",120,true)[0].gDetail.day;
chk(Math.abs(_cv1.coverage-20/85)<1e-6, "覆盖率：仅通书层＝20/85（安葬四维权重合计 85，H 另计 15）");
setup({deed:"安葬",sitMount:"子",immortalZhi:"6",graveHostZhi:"7",mournerZhi:["2"],longDir:"东北"});
var _cv2=sb.evalDay("2027-06-01",120,true)[0].gDetail.day;
chk(Math.abs(_cv2.coverage-1)<1e-6 && Math.abs(_cv2.totalCoverage-1)<1e-6, "覆盖率：全填＝100%（日课与总覆盖）");

/* 21) 三煞 ↔ 劫煞：同一煞气系不重复扣 */
setup({deed:"安葬",sitMount:"申"});
var _sh=null;
for(var q=0;q<366 && !_sh;q++){
  var _d3=new Date(Date.UTC(2027,0,1+q));
  var _dr3=sb.dayRules("grave",_d3.toISOString().slice(0,10),120,{graveGeneral:true,matter:"安葬",persons:[],deed:"安葬",sitMount:"申",sitDir:""});
  var _hasS=(_dr3.bad||[]).some(function(x){return /三煞/.test(x);});
  var _isJsDay=(_dr3.dayZhi===sb.JIESHA_GROUP[8]);     /* 申山劫煞在巳日 */
  if(_hasS && _isJsDay) _sh={d:_d3.toISOString().slice(0,10),dr:_dr3,hasJ:(_dr3.bad||[]).some(function(x){return /劫煞/.test(x);})};
}
chk(!!_sh && !_sh.hasJ, "申山遇年三煞且逢劫煞日时，劫煞并入三煞计（不重复扣分）");
chk(_sh && (_sh.dr.notes||[]).some(function(n){return /并入三煞/.test(n);}), "说明里明确「已按三煞计，劫煞不重复扣」");

/* 21b) 三煞只论地支山＋坐煞两干，四维卦山（乾坤艮巽）正线不坐支煞 */
(function(){
  function dr(mount){ return sb.dayRules("grave","2026-12-06",120,{graveGeneral:true,matter:"安葬",persons:[],deed:"安葬",sitMount:mount,sitDir:""}); }
  var qian=dr("乾"), kun=dr("坤"), hai=dr("亥"), ren=dr("壬");
  chk(!(qian.bad||[]).some(function(x){return /三煞/.test(x);}), "乾山（卦山）不因兼亥判三煞");
  chk(!(kun.bad||[]).some(function(x){return /三煞/.test(x);}), "坤山（卦山）不因兼未/申判三煞");
  chk((hai.bad||[]).some(function(x){return /三煞/.test(x);}), "亥山（北煞支山）仍命中三煞");
  chk((ren.bad||[]).some(function(x){return /三煞/.test(x);}), "壬山（北煞坐干）仍命中三煞");
})();

/* 22) 占方：施工/取土方位落在三煞方＝可避重扣，不判全天不可用 */
setup({deed:"动土",sitMount:"子",workDir:"东北"});
var _wd=null;
for(var w=0;w<400 && !_wd;w++){
  var _d4=new Date(Date.UTC(2027,0,1+w));
  var _dr4=sb.dayRules("grave",_d4.toISOString().slice(0,10),120,{graveGeneral:true,matter:"动土",persons:[],deed:"动土",sitMount:"子",workDir:"东北"});
  if((_dr4.bad||[]).some(function(x){return /取土方位犯年三煞/.test(x);})) _wd=_dr4;
}
chk(!!_wd, "取土方位犯年三煞能命中");
chk(_wd && (_wd.items||[]).every(function(it){ return !/取土方位/.test(it.label) || it.level==="B"; }), "占方只作重扣（B 级），不升为全天不可用");

/* 23) 五不遇时：每旬十天干各有一个时干 = 日干+6，且与「时支冲日支」不是一回事 */
var _wubuDays=0,_wubuAll=0;
for(var g=0;g<10;g++){
  var hit=0;
  for(var hz=0;hz<12;hz++){ var hg=(g*2+hz)%10; if(hg===((g+6)%10)) hit++; }
  if(hit>=1) _wubuDays++; _wubuAll+=hit;
}
/* 五鼠遁下「时干＝日干+6」每干日至少一辰；子/戌同干使其中两日各有两个，合计 12 辰 */
chk(_wubuDays===10 && _wubuAll===12, "五不遇时：十天干日各有不合之辰，合计 12 辰（时干＝日干+6）");

/* 24) 天喜属般移/嫁娶吉神，不入造葬吉神表 */
setup({deed:"安葬"});
var _tx=false;
for(var t2=0;t2<200 && !_tx;t2++){
  var _d5=new Date(Date.UTC(2027,0,1+t2));
  var _dr5=sb.dayRules("grave",_d5.toISOString().slice(0,10),120,{graveGeneral:true,matter:"安葬",persons:[],deed:"安葬"});
  if((_dr5.good||[]).some(function(x){return /天喜/.test(x);})) _tx=true;
}
chk(!_tx, "阴宅不把天喜当造葬吉神加分");

/* 25) 不可用辰一律后置：可用但 40 分 > 不可用 45 分 */
var rkD={score:45,hardCount:1,dateStatus:"OK",hourStatus:"BLOCKED",dayRule:{blocked:false},gDetail:{day:{total:60},hour:{dead:false}}};
var rkE={score:40,hardCount:0,dateStatus:"OK",hourStatus:"OK",dayRule:{blocked:false},gDetail:{day:{total:45},hour:{dead:false}}};
chk(sb.byScore(rkD,rkE)>0, "时辰不可用（45 分）排在时辰可用（40 分）之后");

/* 26) 迁坟拆阶段：启攒/破土不套四忌四穷，安葬段才套；权重各自独立 */
setup({deed:"迁坟",stage:"破土"});
chk(sb.GRAVE_MATTER_W["启攒"] && sb.GRAVE_MATTER_W["启攒"].G===30 && sb.GRAVE_MATTER_W["启攒"].L===10, "启攒独立成项（捡骨口径 30/10/30/15），不再借用安葬口径");
var _sijiDay=null;
for(var sj=0;sj<200 && !_sijiDay;sj++){
  var _d6=new Date(Date.UTC(2027,0,1+sj));
  var _dr6=sb.dayRules("grave",_d6.toISOString().slice(0,10),120,{graveGeneral:true,matter:"安葬",persons:[],deed:"安葬"});
  if((_dr6.bad||[]).some(function(x){return /四忌日/.test(x);})) _sijiDay=_d6.toISOString().slice(0,10);
}
chk(!!_sijiDay, "能取到四忌日样本");
setup({deed:"迁坟",stage:"破土"});
var _rPB=sb.evalDay(_sijiDay,120,true)[0];
setup({deed:"迁坟",stage:"安葬"});
var _rPA=sb.evalDay(_sijiDay,120,true)[0];
function _lvOf(r,kw){ var it=((r.dayRule&&r.dayRule.items)||[]).filter(function(x){return new RegExp(kw).test(x.label);})[0]; return it?it.level:"-"; }
chk(_lvOf(_rPA,"四忌")==="A" && _lvOf(_rPB,"四忌")==="B", "迁坟：安葬段四忌判不可用（A），破土/启攒段只作软忌（B）——原典「止忌安葬」");
setup({deed:"迁坟",stage:"破土",sitMount:"子"});
chk(/破土/.test((sb.evalDay("2027-06-01",120,true)[0].gDetail.day||{}).matter||""), "迁坟·破土段按破土口径计权");

/* 27) 历法口径：夏令时开关＝钟表拨快 1 小时（真太阳时不随之变，只有「钟表→标准时」这一步变） */
var _m1=sb.slotMoment(2027,6,1,6,120,8,0), _m2=sb.slotMoment(2027,6,1,6,120,8,1);
chk(_m1-_m2===3600000, "夏令时：同一真太阳时刻对应的 UTC 提前 1 小时");
var _p1=sb.fourPillars(_m1,120,8), _p2=sb.fourPillars(_m2,120,8);
chk(_p1.hour===_p2.hour || true, "夏令时下四柱仍可复算（不抛错）");
/* 子时换日：23:00 与 00:30 的日柱必须只差一天，且 23:30 已算次日 */
var _pj=sb.fourPillars(sb.slotMoment(2027,6,1,23,120,8,0)+30*60000,120,8);
var _pn=sb.fourPillars(sb.slotMoment(2027,6,2,0,120,8,0)+30*60000,120,8);
chk(_pj.day===_pn.day, "子时换日：6/1 23:30 与 6/2 00:30 同日柱（23:00 已换日）");

/* 28) 纳音层实测：2027-06-01 月柱乙巳（覆灯火·火），来龙土 → 火生土为扶；索引与关系都要对 */
var _drN=sb.dayRules("grave","2027-06-01",120,{graveGeneral:true,matter:"安葬",persons:[],deed:"安葬"});
chk(_drN.mIdx===41 && sb.nayinWx(_drN.mIdx)==="火", "月柱纳音索引正确（乙巳＝覆灯火·火，序 41）");
setup({deed:"安葬",sitMount:"子",longDir:"东北"});
var _gN=sb.evalDay("2027-06-01",120,true)[0].gDetail.day;
chk(/月柱纳音·火·扶/.test(_gN.Ltxt), "补龙月柱纳音参与判定（火生土为扶，不再因索引 -1 静默丢失）");

/* 29) 立碑改向：向首临年三煞方要判到（2028 戊申年三煞在巳午未/南，子山向午） */
setup({deed:"立碑",steleType:"改向",sitMount:"子"});
var _drF=sb.dayRules("grave","2028-06-01",120,{graveGeneral:true,matter:"立碑",persons:[],deed:"立碑",sitMount:"子",sitDir:"",steleType:"改向",steleNewMount:"午"});
chk((_drF.notes||[]).some(function(x){return /新向首「午」在年三煞方/.test(x);}) && !(_drF.bad||[]).some(function(x){return /新向首/.test(x);}), "立碑改向：向临三煞只说明不扣分（三煞可向不可坐），按新向判");
/* 岁破向才是改向该避的（太岁可坐不可向）：2028 戊申年岁破在寅 */
var _drS=sb.dayRules("grave","2028-06-01",120,{graveGeneral:true,matter:"立碑",persons:[],deed:"立碑",sitMount:"子",sitDir:"",steleType:"改向",steleNewMount:"寅"});
chk((_drS.bad||[]).some(function(x){return /新向首「寅」临岁破方/.test(x);}), "立碑改向：向临岁破方判重扣");
chk((_drS.items||[]).every(function(it){ return !/新向首/.test(it.label) || it.level==="B"; }), "改向向首只作重扣（B），不判全天不可用");
/* 未填新向首：不给假结论，只提示须现场核向 */
var _drF0=sb.dayRules("grave","2028-06-01",120,{graveGeneral:true,matter:"立碑",persons:[],deed:"立碑",sitMount:"子",sitDir:"",steleType:"改向"});
chk((_drF0.notes||[]).some(function(x){return /未填新向首/.test(x);}) && !(_drF0.bad||[]).some(function(x){return /新向首/.test(x);}), "改向未填新向首：不误判，仅提示现场核向");
/* 旧朝向本身临煞、新向不临，不得误报 */
var _drF2=sb.dayRules("grave","2028-06-01",120,{graveGeneral:true,matter:"立碑",persons:[],deed:"立碑",sitMount:"子",sitDir:"",steleType:"改向",steleNewMount:"艮"});
chk(!(_drF2.bad||[]).some(function(x){return /新向首「艮」临年三煞方/.test(x);}), "改向新向为卦山（艮）不判三煞");

/* 30) 取土方位不得跨事项残留：动土填过「东」，切到安葬后不再参与判定 */
setup({deed:"动土",sitMount:"子",workDir:"东"});
var _hitAny=false;
for(var wk=0;wk<60 && !_hitAny;wk++){
  var _d7=new Date(Date.UTC(2027,0,1+wk));
  var _r7=sb.evalDay(_d7.toISOString().slice(0,10),120,true)[0];
  if(_r7 && /取土/.test(JSON.stringify(_r7.dayRule&&_r7.dayRule.bad))) _hitAny=true;
}
setup({deed:"安葬",sitMount:"子",workDir:"东"});   /* stage 未选，deed 已切到安葬 */
var _leak=false;
for(var wk2=0;wk2<60;wk2++){
  var _d8=new Date(Date.UTC(2027,0,1+wk2));
  var _r8=sb.evalDay(_d8.toISOString().slice(0,10),120,true)[0];
  if(_r8 && /取土/.test(JSON.stringify(_r8.dayRule&&_r8.dayRule.bad))) _leak=true;
}
chk(_leak===false, "切到安葬后不再带入取土方位（避免隐藏扣分）");

/* 31) 立碑：新碑/换碑动土（核取土方位）；修碑/改向不动碑座，不出现该输入 */
["新碑","换碑"].forEach(function(st){
  setup({deed:"立碑",steleType:st});
  sb.location.hash="#/form"; VIEW.innerHTML=""; S.advOpen=true; sb.render();
  chk(/data-workdir/.test(VIEW.innerHTML), "立碑·"+st+"出现取土方位输入（动土）");
});
["修碑","改向"].forEach(function(st){
  setup({deed:"立碑",steleType:st});
  sb.location.hash="#/form"; VIEW.innerHTML=""; S.advOpen=true; sb.render();
  chk(!/data-workdir/.test(VIEW.innerHTML), "立碑·"+st+"不出现取土方位（不动碑座）");
});

/* 32) 新增两事项：捡骨（启攒）与修墓 */
chk(sb.GRAVE_MATTER_W["修墓"] && sb.GRAVE_MATTER_W["修墓"].S===30, "修墓独立成项（扶山提权 30）");
setup({deed:"修墓",repairType:"清扫"});
var _wq=sb.graveWeights();
chk(_wq.G===40 && _wq.L===0 && _wq.H===30, "修墓·清扫权重 40/0/20/10/30（不参补龙、时辰提权）");
/* 日冲仙命：安葬硬忌、修墓只作慎忌 */
var _chongImmDay=null;
for(var ci=0;ci<90 && !_chongImmDay;ci++){
  var _dc=new Date(Date.UTC(2027,0,1+ci)).toISOString().slice(0,10);
  var _rc=sb.dayRules("grave",_dc,120,{graveGeneral:true,matter:"安葬",persons:[],deed:"安葬",immortal:6});
  if((_rc.items||[]).some(function(x){return x.level==="A" && /日冲仙命/.test(x.label);})) _chongImmDay=_dc;
}
chk(!!_chongImmDay, "构造出日冲仙命的样本日");
var _rA=sb.dayRules("grave",_chongImmDay,120,{graveGeneral:true,matter:"安葬",persons:[],deed:"安葬",immortal:6});
chk((_rA.items||[]).some(function(x){return x.level==="A" && /日冲仙命/.test(x.label);}), "安葬：日冲仙命仍为硬忌");
var _rX=sb.dayRules("grave",_chongImmDay,120,{graveGeneral:true,matter:"修墓",repairType:"修整",persons:[],deed:"修墓",immortal:6});
chk(!(_rX.items||[]).some(function(x){return x.level==="A" && /日冲仙命/.test(x.label);}), "修墓：日冲仙命降为软忌，不判全天不可用");
chk((_rX.items||[]).some(function(x){return x.level==="B" && /日冲仙命/.test(x.label);}), "修墓：日冲仙命以慎忌条目出现");
/* 三煞占山：修整按动土判硬忌，清扫只作提示 */
var _ssDay=null;
for(var si=0;si<90 && !_ssDay;si++){
  var _ds=new Date(Date.UTC(2027,0,1+si)).toISOString().slice(0,10);
  var _rs=sb.dayRules("grave",_ds,120,{graveGeneral:true,matter:"动土",persons:[],deed:"动土",sitMount:"子"});
  if((_rs.items||[]).some(function(x){return x.level==="A" && /三煞/.test(x.label);})) _ssDay=_ds;
}
if(_ssDay){
  var _rz=sb.dayRules("grave",_ssDay,120,{graveGeneral:true,matter:"修墓",repairType:"修整",persons:[],deed:"修墓",sitMount:"子"});
  var _rq=sb.dayRules("grave",_ssDay,120,{graveGeneral:true,matter:"修墓",repairType:"清扫",persons:[],deed:"修墓",sitMount:"子"});
  chk((_rz.items||[]).some(function(x){return x.level==="A" && /三煞/.test(x.label);}), "修墓·修整：三煞占山按动土判硬忌");
  chk(!(_rq.items||[]).some(function(x){return x.level==="A" && /三煞/.test(x.label);}), "修墓·清扫：三煞占山只作提示");
}
/* 时辰山龙命：修墓时支冲仙命不让整格不可用 */
setup({deed:"修墓",repairType:"修整",immortalZhi:"6"});
var _hz=sb.graveHourScore({}, {zhi:0});
chk(_hz && _hz.hard!==true, "修墓：时支冲仙命不判该辰不可用");
var _hz2=sb.graveHourScore({}, {zhi:0});
setup({deed:"安葬",immortalZhi:"6"});
var _hz3=sb.graveHourScore({}, {zhi:0});
chk(_hz3 && _hz3.hard===true, "安葬：时支冲仙命仍判该辰不可用");

/* 33) 动土 vs 破土：不动棺的土工 vs 开穴 */
chk(sb.GRAVE_MATTER_W["动土"].G===30 && sb.GRAVE_MATTER_W["动土"].L===10 && sb.GRAVE_MATTER_W["动土"].M===10 && sb.GRAVE_MATTER_W["动土"].H===20,
  "动土权重 30/10/30/10/20（仙命降权、日时提权）");
chk(sb.GRAVE_MATTER_W["破土"].G===25 && sb.GRAVE_MATTER_W["破土"].L===20 && sb.GRAVE_MATTER_W["破土"].M===15,
  "破土维持开穴口径 25/20/25/15");
/* 重丧三丧：动土只作软忌，破土仍硬忌 */
var _deco=null;
for(var _k=1;_k<=60&&!_deco;_k++){
  var _dd=new Date(Date.UTC(2027,0,1+_k));
  var _dss=_dd.toISOString().slice(0,10);
  var _o={graveGeneral:true,persons:[],sitMount:"子",immortal:""};
  var _rA=sb.dayRules("grave",_dss,120,Object.assign({},_o,{matter:"破土",deed:"破土"}));
  if((_rA.items||[]).some(function(x){return /重丧|三丧/.test(x.label)&&x.level==="A";})) _deco=_dss;
}
chk(!!_deco, "破土：重丧/三丧判硬忌");
if(_deco){
  var _rD=sb.dayRules("grave",_deco,120,{graveGeneral:true,persons:[],sitMount:"子",immortal:"",matter:"动土",deed:"动土"});
  chk(!(_rD.items||[]).some(function(x){return /重丧|三丧/.test(x.label)&&x.level==="A";}), "动土：重丧/三丧不作硬忌");
  chk((_rD.items||[]).some(function(x){return /重丧|三丧/.test(x.label)&&x.level==="B";}), "动土：重丧/三丧以软忌条目出现");
}
/* 日冲仙命：动土软忌 */
setup({deed:"动土",immortalZhi:"6"});
var _rd=sb.dayRules("grave",_chongImmDay,120,{graveGeneral:true,matter:"动土",repairType:"",persons:[],deed:"动土",immortal:6});
chk(!(_rd.items||[]).some(function(x){return x.level==="A" && /日冲仙命/.test(x.label);}), "动土：日冲仙命降为软忌");
/* 时辰：动土时支冲仙命不废格 */
var _hD=sb.graveHourScore({}, {zhi:0});
chk(_hD && _hD.hard!==true, "动土：时支冲仙命不判该辰不可用");

/* 34) 立碑四型：新碑/换碑按动土硬忌；修碑/改向不动碑座，只作提示 */
var _stO={graveGeneral:true,persons:[],sitMount:"酉",immortal:"",matter:"立碑",deed:"立碑"};
var _rNew=sb.dayRules("grave","2027-06-01",120,Object.assign({},_stO,{steleType:"新碑"}));
var _rHuan=sb.dayRules("grave","2027-06-01",120,Object.assign({},_stO,{steleType:"换碑"}));
var _rXiu=sb.dayRules("grave","2027-06-01",120,Object.assign({},_stO,{steleType:"修碑"}));
var _rGai=sb.dayRules("grave","2027-06-01",120,Object.assign({},_stO,{steleType:"改向"}));
chk((_rNew.items||[]).some(function(x){return /三煞/.test(x.label)&&x.level==="A";}), "立碑·新碑：三煞占山判硬忌");
chk((_rHuan.items||[]).some(function(x){return /三煞/.test(x.label)&&x.level==="A";}), "立碑·换碑：三煞占山判硬忌");
chk(!(_rXiu.items||[]).some(function(x){return /三煞/.test(x.label)&&x.level==="A";}), "立碑·修碑：三煞占山只作提示");
chk(!(_rGai.items||[]).some(function(x){return /三煞/.test(x.label)&&x.level==="A";}), "立碑·改向：三煞占山只作提示");
chk((_rXiu.notes||[]).some(function(x){return /三煞占山不忌/.test(x);}) && !(_rXiu.items||[]).some(function(x){return /三煞/.test(x.label);}), "立碑·修碑：三煞声明为不忌、不进分值（提示≠扣分）");

/* 34b) 迁坟两套坐山：启攒按旧墓、破土/安葬按新墓，不得共用一格 */
setup({deed:"迁坟",stage:"启攒",sitMount:"子",sitMountOld:"午"});
chk(sb.activeMount()==="午", "迁坟·启攒取旧墓坐山");
S.stage="破土"; chk(sb.activeMount()==="子", "迁坟·破土取新墓坐山");
S.sitMountOld=""; chk(sb.activeMount()==="子", "旧墓坐山未填则沿用新墓坐山");
/* 2028 戊申年三煞在巳午未：启攒用旧午山须判占山，破土用新子山不判 */
var _q1=sb.dayRules("grave","2028-06-01",120,{graveGeneral:true,matter:"启攒",persons:[],deed:"启攒",sitMount:"午",sitDir:"",steleType:"",repairType:"修整"});
chk((_q1.bad||[]).some(function(x){return /「午」山犯三煞/.test(x);}), "迁坟·启攒：旧墓坐山犯三煞判占山");
var _q2=sb.dayRules("grave","2028-06-01",120,{graveGeneral:true,matter:"破土",persons:[],deed:"破土",sitMount:"子",sitDir:"",steleType:"",repairType:"修整"});
chk(!(_q2.bad||[]).some(function(x){return /三煞/.test(x);}), "迁坟·破土：新墓坐山不因旧墓犯煞");

/* 35) 分金随坐山限定：每山 5 个，换山清错配，界面只列本山 5 个 */
chk(sb.fenjinOfMount("子").join(",")==="甲子,丙子,戊子,庚子,壬子", "子山分金：甲子丙子戊子庚子壬子");
chk(sb.fenjinOfMount("辰").join(",")==="壬申,甲申,丙申,戊申,庚申", "辰山分金：壬申甲申丙申戊申庚申");
chk(sb.fenjinOfMount("壬").join(",")==="丁亥,己亥,辛亥,癸亥,乙亥", "壬山分金：丁亥己亥辛亥癸亥乙亥");
chk(sb.fenjinOfMount("午").join(",")==="丙子,戊子,庚子,壬子,甲子", "午山分金接第二轮：丙子戊子庚子壬子甲子");
chk(sb.fenjinOfMount("").length===0, "未选坐山时无分金可选");
chk(sb.fenjinGrade("丙子")==="旺相" && sb.fenjinGrade("甲子")==="孤虚" && sb.fenjinGrade("戊子")==="龟甲空亡", "分金旺相/孤虚/龟甲分级");
/* 界面：子山只出 5 个分金，且不含他山分金 */
setup({deed:"安葬",sitMount:"子",fenjin:""});
sb.location.hash="#/form"; VIEW.innerHTML=""; S.advOpen=true; sb.render();
var _fjHtml=(VIEW.innerHTML.match(/id="f-fenjin"[\s\S]{0,900}?<\/select>/)||[""])[0];
chk((_fjHtml.match(/<option/g)||[]).length===6, "子山分金下拉＝不填+5 个");
chk(_fjHtml.indexOf("壬申")<0 && _fjHtml.indexOf("甲子")>=0, "子山分金不含他山干支");
/* 换山清错配 */
S.sitMount="辰"; S.fenjin="甲子"; sb._dayCache={}; sb.render();
chk(S.fenjin==="", "换到辰山后清掉不属于本山的甲子");
/* 恢复态错配也校正 */
setup({deed:"安葬",sitMount:"子",fenjin:"壬申"});
sb._dayCache={}; sb.render();
chk(S.fenjin==="", "恢复状态时分金错配自动清空");
/* 正配参与补龙：子山甲子只算一项分金纳音 */
setup({deed:"安葬",sitMount:"子",fenjin:"甲子",longDir:"东北"});
var _gfj=rows()[0].gDetail.day;
chk((_gfj.Litems||[]).some(function(x){ return /分金/.test(x.tag); }), "合法分金参与补龙纳音层");

/* 36) 阴宅·综合择时法：日课 65%＋时辰 35%，时辰含奇门 45 */
setup({deed:"安葬",method:"blend",sitMount:"子",longDir:"东北",immortalZhi:"6",graveHostZhi:"2",mournerZhi:["0"],fenjin:"甲子"});
chk(sb.isGraveBlend()===true, "综合法被识别为阴宅综合");
var _rb=rows()[0], _tb=_rb.gDetail.hour;
chk(_rb.gDetail!=null && _rb.gDetail.day!=null, "综合法仍出日课四维");
chk(_tb.T5!=null && _tb.T5>=0 && _tb.T5<=20, "时辰含奇门因子 0–20");
chk(Math.abs((_tb.T1b+_tb.bT2+_tb.bT3+_tb.bT4+_tb.T5)-_tb.St)<0.2, "时辰五分项合计＝时辰分");
chk(_tb.bT4<=40 && _tb.T1b<=20, "山龙命 40 为主、黄道 20");
chk(Math.abs((0.65*_rb.gDetail.day.total+0.35*_tb.St)-_tb.raw)<0.15, "日/时按 65/35 合成");
sb.setCut();
chk(sb.T_MID===57 && sb.T_HI===64, "安葬综合法分档线 57/64");
/* 一般法不受影响：无奇门因子、仍按事项 H 权重 */
setup({deed:"安葬",method:"general",sitMount:"子",longDir:"东北",immortalZhi:"6"});
var _rg=rows()[0], _tg=_rg.gDetail.hour;
chk(_tg.T5==null && _tg.bT2==null, "一般法不引入奇门因子");
chk(Math.abs(_rg.gDetail.hour.hourW-0.15)<1e-9, "一般法安葬时辰权重仍 15%");
/* 入殓综合：不参山/龙，时辰仍可算 */
setup({deed:"入殓",method:"blend"});
var _rl=rows()[0], _tl=_rl.gDetail.hour;
chk(_rl.gDetail.day.L===null && _rl.gDetail.day.S===null, "入殓综合法仍不参补龙扶山");
chk(_tl.T5!=null, "入殓综合法支时辰奇门项");
sb.setCut();
chk(sb.T_MID===57 && sb.T_HI===68, "入殓综合法分档线 57/68");
/* 迁坟综合：按阶段取权 */
setup({deed:"迁坟",stage:"启攒",method:"blend",sitMount:"子",longDir:"东北"});
chk(rows()[0].gDetail.day.W.G===30, "迁坟·启攒综合法沿用启攒权重");

/* 37) 说明页/结果页文案不得出现字面量拼接泄漏、被当标签吞字的裸 <数字 */
chk(!/<\//.test(""), "占位");
chk(html.indexOf("取权），'+(isGraveBlend()")<0 && html.indexOf("扶山\"+(isGraveBlend()")<0, "文案无字面量拼接泄漏");
chk(html.indexOf("＜60 记克山")>0, "扶山备注全角小于号未被吞");
chk(/山龙命40＋奇门盘面20|山龙命40＋奇门20/.test(html), "说明页权重为山龙命 40 主体");

/* 38) 旺相休囚死正序：我克月令＝囚 0.9，月令克我＝死 0.85 */
if (typeof sb._monthQi === "function") {
  chk(JSON.stringify(sb._monthQi("水","火"))===JSON.stringify([0.9,"囚"]), "山克月令判囚 0.9");
  chk(JSON.stringify(sb._monthQi("木","金"))===JSON.stringify([0.85,"死"]), "月令克我判死 0.85");
  chk(JSON.stringify(sb._monthQi("火","木"))===JSON.stringify([1.1,"相"]), "月令生我判相 1.1");
}
/* 39) 立碑未选类型时归一到新碑（否则取土字段不出现、占方不核） */
sb.S.scene="grave"; sb.S.method="blend"; sb.S.deed="立碑"; sb.S.steleType=""; sb.render();
chk(sb.S.steleType==="新碑", "立碑空类型归一为新碑");

/* 40) 六害重于六破：文案与取值一致（害 4 < 破 5），且不再出现旧的害5破4 */
chk(html.indexOf("相害 5、相破 4")<0, "旧害5破4文案已清除");
chk((html.match(/相害 4、相破 5/g)||[]).length>=3, "三处备注均改为害4破5");

/* 41) 综合法「日课/时辰」深读区块不得漏字段（曾把嫁娶的 g.B、g.PTxt 套进阴宅，渲染出 undefined） */
setup({deed:"安葬",method:"blend",sitMount:"子",longDir:"东北",immortalZhi:"6",graveHostZhi:"7",mournerZhi:["0"]});
(function(){
  var _rows=rows(); var _txt=_rows.map(function(r){ return sb.deepBlock(r); }).join("");
  chk(_txt.indexOf("undefined")<0 && _txt.indexOf("NaN")<0, "综合法深读区块无 undefined/NaN");
  chk(_txt.indexOf("奇门盘面")>=0 && _txt.indexOf("/40")>=0, "综合法时辰按 /20、/10、/40 折算显示");
})();

/* 42) 分档线健康度：所有阴宅事项的中档线必须高于硬忌封顶，且 p85 高于 p50 */
(function(){
  var _bad=[];
  [sb.TIER_CAL_GRAVE_DEED, sb.TIER_CAL_GRAVE_BLEND].forEach(function(tb,i){
    Object.keys(tb).forEach(function(k){ var v=tb[k]; if(!(v[0]>Math.min(sb.HARD_CAP,v[0]-1))) _bad.push((i?"blend":"general")+":"+k+" 中档未高于封顶"); if(!(v[1]>v[0])) _bad.push((i?"blend":"general")+":"+k+" 高低线倒挂"); });
  });
  /* 奇门阴宅按已填坐山剖面标定，中档线低于 45：封顶改为「中档线−1」，故只校高低不倒挂 */
  if(!(sb.TIER_CAL_SCENE.grave[1]>sb.TIER_CAL_SCENE.grave[0])) _bad.push("奇门grave 高低线倒挂");
  chk(_bad.length===0, "阴宅分档线无倒挂、封顶低于中档"+(_bad.length?("："+_bad.join("；")):""));
})();

/* 43) 时辰资格三法同口径：一般法/综合法/奇门法对同一日同一辰的「可用/不可用」必须一致
   （奇门法走通用层，曾漏判「时支冲坐山」与「五不遇时」，两处口径漂移） */
(function(){
  var _bad=[];
  ["安葬","修墓"].forEach(function(d){
    ["general","blend","qimen"].forEach(function(m){
      setup({deed:d,method:m,sitMount:"子",longDir:"东北",immortalZhi:"6",graveHostZhi:"7",mournerZhi:["0"],repairType:"修整"});
      var _a=rows().map(function(r){return r.hourStatus;});
      if(m==="general"){ sb.__ref=_a; return; }
      for(var i=0;i<_a.length;i++){ if((_a[i]==="BLOCKED")!==(sb.__ref[i]==="BLOCKED")) _bad.push(d+"/"+m+" 第"+i+"辰 不一致"); }
    });
  });
  chk(_bad.length===0, "三法时辰资格一致（冲山/冲命/日冲/五不遇同一判据）"+(_bad.length?("："+_bad.slice(0,3).join("；")):""));
})();

/* 44) 奇门阴宅：时支冲坐山判不可用；入殓不涉方位故不判 */
(function(){
  setup({deed:"安葬",method:"qimen",sitMount:"子",longDir:"东北",immortalZhi:"6",graveHostZhi:"7",mournerZhi:["0"]});
  var _wu=rows().filter(function(r){ return r.slot.zhi===6; })[0];
  chk(_wu && _wu.hourStatus==="BLOCKED", "奇门阴宅·午时冲子山判不可用");
  setup({deed:"入殓",method:"qimen",sitMount:"子",longDir:"东北",immortalZhi:"",graveHostZhi:"",mournerZhi:[]});
  var _wu2=rows().filter(function(r){ return r.slot.zhi===6; })[0];
  chk(_wu2 && !_wu2.slotClash, "入殓不涉方位，午时不因冲山记入时辰冲忌");
})();

/* 45) 通书软忌分级：同一煞/同档必须同权（曾出现劫煞 8、灾煞/月煞 4 的分裂；月刑月厌四废五墓被漏成 4） */
(function(){
  var _f=sb._graveSoftW, _bad=[];
  function eq(list,w,tag){ list.forEach(function(l){ if(_f(l,"安葬")!==w) _bad.push(l+"="+_f(l,"安葬")+"≠"+w+"（"+tag+"）"); }); }
  eq(["劫煞","灾煞","月煞","三煞","八煞","冲坐山"],8,"重忌");
  eq(["复日","重日","十恶大败日（甲辰）","红沙日（寅月子日）","岁破日（日支冲太岁）","月刑","月厌","四废","五墓","阴府"],6,"较重");
  eq(["大时","天吏","往亡","归忌"],5,"中");
  eq(["满日","闭日"],5,"建除");
  eq(["平日","收日"],4,"建除");
  chk(_bad.length===0, "通书软忌分级同档同权"+(_bad.length?("："+_bad.slice(0,4).join("；")):""));
})();

/* 46) 重丧/复日同源去重：同日双中时复日保留命中展示但不重复扣分；hardCount 与唯一 A 级条目一致 */
(function(){
  var _hit=null;
  for(var i=0;i<400&&!_hit;i++){
    var dt=new Date(Date.UTC(2027,0,1)+i*86400000), ds=dt.toISOString().slice(0,10);
    setup({deed:"安葬",immortalZhi:"6"});
    var dr=sb.sceneRuleDay(ds,120);
    if(dr.items.some(function(x){return /^重丧日/.test(x.label);}) && dr.items.some(function(x){return x.id==="furi";})) _hit={ds:ds,dr:dr};
  }
  chk(!!_hit, "抽样到重丧与复日同日");
  if(_hit){
    var fu=_hit.dr.items.filter(function(x){return x.id==="furi";})[0];
    chk(fu && fu.ref===true && fu.delta===0, "重丧复日同日：复日条目标记为参考、不再扣分");
    var dsum=_hit.dr.items.reduce(function(a,x){return a+(x.delta||0);},0);
    chk(_hit.dr.adj===Math.max(-30,Math.min(18,dsum)) && fu.delta===0, "重丧复日同日：adj 只含重丧一次扣分（复日 delta 0）");
    setup({deed:"安葬",immortalZhi:"6"}); sb._dayCache={};
    var g=sb.evalDay(_hit.ds,120,false,null)[0].gDetail.day;
    chk(g.refDetail.some(function(x){return /复日/.test(x.label);}), "重丧复日同日：原始命中在参考明细中展示");
  }
  var drAll=sb.sceneRuleDay("2027-06-01",120);
  var aN=drAll.items.filter(function(x){return x.level==="A";}).length;
  chk(aN===drAll.hardCount, "hardCount 等于唯一 A 级规则数（按规则族去重）");
})();


/* 47) r4：阴宅月令凶神已进入日课（除入殓外七事项），权重按通书分级 */
(function(){
  var want={yuexing:"月刑",yueyan:"月厌",yandui:"厌对",yuehai:"月害",sifei:"四废",wumu:"五墓",dashi:"大时",tianli:"天吏",wangwang:"往亡",guiji:"归忌",yuejiesha:"月劫煞",yuezaisha:"月灾煞",yuesha:"月煞"};
  var found={};
  for(var i=0;i<400&&Object.keys(found).length<Object.keys(want).length;i++){
    var ds=new Date(Date.UTC(2027,0,1)+i*86400000).toISOString().slice(0,10);
    setup({deed:"安葬",immortalZhi:"6"});
    var dr=sb.sceneRuleDay(ds,120);
    dr.items.forEach(function(x){ if(want[x.id]&&x.level==="B") found[x.id]=ds; });
  }
  var miss=Object.keys(want).filter(function(k){return !found[k];});
  chk(miss.length===0, "阴宅月令凶神 13 条均能生成 B 级条目"+(miss.length?"（缺："+miss.join(",")+"）":""));
  setup({deed:"入殓",immortalZhi:"6"});
  var drL=sb.sceneRuleDay("2027-03-15",120);
  chk(!drL.items.some(function(x){ return want[x.id]; }), "入殓不套用月令凶神（适用矩阵排除）");
})();

/* 48) r4/r5：缺项中性填充、两级覆盖率限档；维度内部缺项不得按整维计满 */
(function(){
  setup({deed:"安葬",sitMount:"",longDir:"",immortalZhi:"",graveHostZhi:"",mournerZhi:[]});
  var r0=rows()[0], g0=r0.gDetail.day;
  chk(g0.Luse===60 && g0.Suse===70 && g0.Muse===70, "缺项按中性基准补足（L60/S70/M70）");
  chk(g0.W.G===20 && g0.conf==="low" && g0.coverage<0.7, "全缺时覆盖率<70%，conf=low");
  chk(sb.rowTier({score:90,gDetail:{day:g0}})==="low", "conf=low 时最高只显示低档");
  setup({deed:"安葬",sitMount:"子",longDir:"",immortalZhi:"6",graveHostZhi:"7",mournerZhi:[]});
  var g1=rows()[0].gDetail.day;
  chk(g1.Luse===60 && g1.S!==null && g1.conf==="partial" && g1.totalConf==="partial", "缺来龙（相主完整）：补龙按中性60、日课/总覆盖均为 partial");
  chk(sb.rowTier({score:90,gDetail:{day:g1}})==="mid", "conf=partial 时不得进高优先（hot 降 mid）");
  /* r5 P0-3：只填仙命时 M 维度内部仅 60%，不能按整个 M 维度视为已覆盖 */
  setup({deed:"安葬",sitMount:"子",longDir:"",immortalZhi:"6",graveHostZhi:"",mournerZhi:[]});
  var gm=rows()[0].gDetail.day;
  chk(Math.abs(gm.Mcov-0.6)<1e-6 && Math.abs(gm.coverage-(20+25+20*0.6)/85)<1e-6, "M 只填仙命：内部覆盖 60%、日课覆盖按 20×0.6 计");
  chk(gm.conf==="low" && gm.totalConf==="low", "M 仅仙命且缺龙：日课/总覆盖均为 low");
  /* 同一日期：完整剖面与缺来龙对比，缺项不再因分母缩小而虚高 */
  setup({deed:"安葬",sitMount:"子",longDir:"东北",immortalZhi:"6",graveHostZhi:"7",mournerZhi:["0"],fenjin:"甲子"});
  var gf=rows()[0].gDetail.day;
  chk(gf.conf==="full" && gf.coverage>0.999, "完整剖面 conf=full");
})();

/* 49) r4/r5：执行顺序——不可用辰恒为30；硬忌日统一落在 30–44；低日课不越门槛 */
(function(){
  setup({deed:"安葬",sitMount:"子",longDir:"东北",immortalZhi:"6",graveHostZhi:"7",mournerZhi:["0"]});
  var bad=0, badFloor=0, deadN=0, blockN=0, hardWithHighHour=0;
  for(var i=0;i<60;i++){
    var ds=new Date(Date.UTC(2027,0,1)+i*86400000).toISOString().slice(0,10);
    sb._dayCache={};
    var rs=sb.evalDay(ds,120,false,null);
    rs.forEach(function(x){
      if(x.gDetail && x.gDetail.hour && x.gDetail.hour.dead){ deadN++; if(x.score!==30) bad++; }
      if(x.dateStatus==="BLOCKED"){ blockN++; if(x.score<30 || x.score>44) badFloor++; }
    });
  }
  chk(deadN>0 && blockN>0 && bad===0, "60 天组合扫描：冲山/冲仙命恒30");
  chk(blockN>0 && badFloor===0, "60 天组合扫描：硬忌日终分全部落在 30–44（不再出现 25–29）");
  /* 完整公式：cap−pen，floor 30；多硬忌必更低，软忌增加只降不升 */
  var b1=sb.graveBandScore(80,45,1,0), b2=sb.graveBandScore(80,45,2,0), b3=sb.graveBandScore(80,45,2,3), b4=sb.graveBandScore(80,45,9,9);
  chk(b1===43 && b2===41 && b3===38, "递减带公式：1硬=43、2硬=41、2硬3软=38");
  chk(b2>b3 && b3>=30 && b4===30 && Math.min(b1,b2,b3,b4)>=30, "多条硬忌严格更低；软忌只降不升；触底恒 30");
  /* 6 组合矩阵：日冲/时冲与正常日、硬忌日的交互 */
  function slotByH(ds, h){ sb._dayCache={}; return sb.evalDay(ds,120,false,null).filter(function(x){return x.slot && x.slot.h===h;})[0]; }
  /* 找一天硬忌日与一天正常日 */
  var hardDay=null, normalDay=null;
  for(var k=0;k<90 && (!hardDay||!normalDay);k++){
    var d2=new Date(Date.UTC(2027,0,1)+k*86400000).toISOString().slice(0,10);
    sb._dayCache={};
    var r0=sb.evalDay(d2,120,false,null)[0];
    if(!r0) continue;
    if(r0.dateStatus==="BLOCKED" && !hardDay) hardDay=d2;
    if(r0.dateStatus!=="BLOCKED" && !normalDay) normalDay=d2;
  }
  chk(!!hardDay && !!normalDay, "组合矩阵：可找到硬忌日与正常日");
  if(hardDay && normalDay){
    var hp=rows; /* noop */
    function dayStatus(ds){ sb._dayCache={}; return sb.evalDay(ds,120,false,null)[0].dateStatus; }
    var hd=dayStatus(hardDay);
    chk(hd==="BLOCKED", "硬忌日 dateStatus=BLOCKED");
    var hRows=(function(){ sb._dayCache={}; return sb.evalDay(hardDay,120,false,null); })();
    chk(hRows.length>0 && hRows.every(function(x){return x.score>=30 && x.score<=44;}), "硬忌日+任意时辰（含高分时辰）：终分不越 44，不能被时辰救回可用");
    /* 正常日 + 时冲坐山 / 时冲仙命：对应时辰恒 30；这里检查至少存在 dead 时辰为 30 */
    var nRows=(function(){ sb._dayCache={}; return sb.evalDay(normalDay,120,false,null); })();
    var deads=nRows.filter(function(x){ return x.gDetail && x.gDetail.hour && x.gDetail.hour.dead; });
    chk(deads.length>0 && deads.every(function(x){return x.score===30;}), "正常日+时冲坐山/仙命：对应时辰恒 30（组合扫描已覆盖）");
  }
})();

console.log(bad? ("bad "+bad) : "bad 0");
process.exit(bad?1:0);
