/* 般移宜忌起例 + 黄道吉时起例 自测（对照《协纪辨方书》义例三/四/五/六） */
var fs=require("fs");var html=fs.readFileSync(__dirname+"/../index.html","utf8");
var m=html.match(/<script>([\s\S]*?)<\/script>/g);var code=m[m.length-1].replace(/<\/?script>/g,"");
var ctx=new Proxy({},{get:function(t,k){return function(){return ctx;};},set:function(){return true;}});
function el(){return {innerHTML:"",value:"",style:{},classList:{add:function(){},remove:function(){},toggle:function(){}},querySelectorAll:function(){return[]},appendChild:function(){},getContext:function(){return ctx;},width:0,height:0,toDataURL:function(){return "";}};}
global.window={scrollTo:function(){},addEventListener:function(){}};global.document={getElementById:function(){return el()},querySelectorAll:function(){return[]},createElement:function(){return el()},body:{appendChild:function(){}}};global.location={hash:""};global.localStorage={getItem:function(){return null},setItem:function(){}};global.setTimeout=function(){};global.clearTimeout=function(){};
eval(code+"\n;global.__X={QINGLONG_START:QINGLONG_START,shichenShen:shichenShen,SHICHEN_SHEN_HUANG:SHICHEN_SHEN_HUANG,TIANYUAN:TIANYUAN,YUEEN:YUEEN,SIXIANG:SIXIANG,SHIDE:SHIDE,MINRI:MINRI,YIMA_YEAR:YIMA_YEAR,JIESHA_M:JIESHA_M,ZAISHA_M:ZAISHA_M,YUESHA_M:YUESHA_M,YUEXING_M:YUEXING_M,YUEYAN_M:YUEYAN_M,DASHI_M:DASHI_M,TIANLI_M:TIANLI_M,SIFEI:SIFEI,WUMU:WUMU,GUIJI_M:GUIJI_M,WANGWANG_M:WANGWANG_M,banYiExtras:banYiExtras};");
var X=global.__X, bad=0;
function chk(c,msg){ if(!c){bad++;console.log("FAIL",msg);} else console.log("ok",msg); }

/* ---- 黄道吉时起例：六组日支起青龙时辰（子午申/丑未戌/寅申子/卯酉寅/辰戌辰/巳亥午） ---- */
var QL_STD={0:8,6:8, 1:10,7:10, 2:0,8:0, 3:2,9:2, 4:4,10:4, 5:6,11:6};
for(var dz=0;dz<12;dz++){ chk(X.QINGLONG_START[dz]===QL_STD[dz], "青龙起例 日支"+dz+" → 时支"+QL_STD[dz]+"（得"+X.QINGLONG_START[dz]+"）"); }
/* 黄道六神＝青龙明堂金匮天德玉堂司命（序0,1,4,5,7,10），顺轮十二神 */
var HUANG_STD=[1,1,0,0,1,1,0,1,0,0,1,0];
chk(JSON.stringify(X.SHICHEN_SHEN_HUANG)===JSON.stringify(HUANG_STD), "黄道六神序表 青龙明堂金匮天德玉堂司命");
/* 子日(0)青龙在申(8)：申时青龙黄道、酉时明堂黄道、戌时天刑黑道 */
var shenZi=X.shichenShen(0,8); chk(shenZi[1]===1, "子日申时＝青龙黄道");
var shenYou=X.shichenShen(0,9); chk(shenYou[1]===1, "子日酉时＝明堂黄道");
var shenXu=X.shichenShen(0,10); chk(shenXu[1]===0, "子日戌时＝天刑黑道");

/* ---- 般移吉神起例 ---- */
chk(X.TIANYUAN[2]==="乙亥" && X.TIANYUAN[1]==="甲子", "天愿 正月乙亥/十二月甲子（辨讹改正本）");
chk(X.YUEEN[2]===2 && X.YUEEN[6]===4 && X.YUEEN[1]===7, "月恩 正月丙/五月戊/十二月辛");
chk(JSON.stringify(X.SIXIANG[2])==="[2,3]" && JSON.stringify(X.SIXIANG[8])==="[8,9]", "四相 春丙丁/秋壬癸");
chk(X.SHIDE[2]===6 && X.SHIDE[5]===4 && X.SHIDE[8]===0 && X.SHIDE[11]===2, "时德 春午夏辰秋子冬寅");
chk(X.MINRI[2]===6 && X.MINRI[6]===9 && X.MINRI[8]===0 && X.MINRI[11]===3, "民日 春午夏酉秋子冬卯");
chk(X.YIMA_YEAR[0]===2 && X.YIMA_YEAR[2]===8, "驿马（年马）申子辰年马寅/寅午戌年马申");

/* ---- 般移忌神起例（对照月表实例：六月未/七月申） ---- */
chk(X.YUEYAN_M[7]===5 && X.YUEYAN_M[2]===10, "月厌 六月未→巳/正月寅→戌（正月起戌逆行）");
chk(X.YUEXING_M[7]===1 && X.YUEXING_M[8]===2, "月刑 六月未→丑/七月申→寅");
chk(X.JIESHA_M[8]===5 && X.JIESHA_M[2]===11, "劫煞 七月申→巳/正月寅→亥");
chk(X.ZAISHA_M[8]===6 && X.ZAISHA_M[2]===0, "灾煞 七月申→午/正月寅→子");
chk(X.YUESHA_M[8]===7 && X.YUESHA_M[2]===1, "月煞 七月申→未/正月寅→丑（正月起丑逆行四季）");
chk(X.DASHI_M[2]===3 && X.DASHI_M[3]===0, "大时 正月寅→卯/二月卯→子（正月起卯逆行四仲）");
chk(X.TIANLI_M[2]===9 && X.TIANLI_M[3]===6, "天吏 正月寅→酉/二月卯→午（正月起酉逆行四仲）");
chk(JSON.stringify(X.SIFEI[2])==='["庚申","辛酉"]' && JSON.stringify(X.SIFEI[5])==='["壬子","癸亥"]', "四废 春庚申辛酉/夏壬子癸亥");
chk(X.WUMU[2]==="乙未" && X.WUMU[5]==="丙戌" && X.WUMU[4]==="戊辰", "五墓 正二月乙未/四五月丙戌/四季月戊辰");
chk(X.GUIJI_M[2]===1 && X.GUIJI_M[0]===2 && X.GUIJI_M[4]===0, "归忌 孟月丑/仲月寅/季月子");
chk(X.WANGWANG_M[2]===2 && X.WANGWANG_M[8]===9 && X.WANGWANG_M[1]===1, "往亡 正月寅/七月酉/十二月丑");

/* ---- banYiExtras 集成 ---- */
/* 七月申月、日支巳 → 劫煞（申子辰月劫煞巳）；庚申非秋废，不命中四废 */
var dr={monthZhi:8,dayZhi:5,dayGan:6,dayGZ:"庚申",yearZhi:0,jian:{name:"成"}};
var by=X.banYiExtras(dr);
chk(by.bad.some(function(b){return b.label==="劫煞";}), "banYi 申月巳日命中劫煞");
chk(!by.bad.some(function(b){return b.label==="四废";}), "banYi 申月庚申不命中四废（庚申为春废，秋废甲寅乙卯）");
/* 正月寅月、庚申日、平日 → 四废（春庚申辛酉）＋般移忌平日 */
var dr2={monthZhi:2,dayZhi:8,dayGan:6,dayGZ:"庚申",yearZhi:0,jian:{name:"平"}};
var by2=X.banYiExtras(dr2);
chk(by2.bad.some(function(b){return b.label==="四废";}), "banYi 寅月庚申日命中四废（春庚申辛酉）");
chk(!by2.bad.some(function(b){return b.label.indexOf("般移忌平")>=0;}), "banYi 平日不重复扣（平收闭由建除层计，避免双重扣分）");
/* 子年寅日 → 驿马（申子辰年马寅）；寅月寅日时德? 时德春午，寅日非午不命中 */
var dr3={monthZhi:2,dayZhi:2,dayGan:0,dayGZ:"甲寅",yearZhi:0,jian:{name:"成"}};
var by3=X.banYiExtras(dr3);
chk(by3.good.indexOf("驿马")>=0, "banYi 子年寅日命中驿马（年马寅）");
/* 正月乙亥日 → 天愿；寅月丙日 → 月恩/四相 */
var dr4={monthZhi:2,dayZhi:11,dayGan:1,dayGZ:"乙亥",yearZhi:6,jian:{name:"成"}};
var by4=X.banYiExtras(dr4);
chk(by4.good.indexOf("天愿")>=0, "banYi 正月乙亥日命中天愿");
var dr5={monthZhi:2,dayZhi:6,dayGan:2,dayGZ:"丙午",yearZhi:6,jian:{name:"成"}};
var by5=X.banYiExtras(dr5);
chk(by5.good.indexOf("月恩")>=0 && by5.good.indexOf("四相")>=0 && by5.good.indexOf("时德")>=0, "banYi 寅月丙午日命中月恩+四相+时德（春丙/午）");
console.log("bad",bad);
process.exit(bad?1:0);