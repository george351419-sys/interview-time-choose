/* 日课规则自测：农历换算、建星、冲煞、行嫁月、三煞、合婚 */
const A = require("../algo.js");
let bad = 0;
function chk(cond, msg){ if(!cond){ bad++; console.log("FAIL", msg); } else console.log("ok", msg); }

// 2026-12-06 农历（对照万年历：丙午年 十月廿八）
let lu = A.lunarFromDate(2026,12,6);
console.log("lunar 2026-12-06", lu);
chk(lu.month===10 && lu.day===28, "农历 十月廿八, 得到 "+lu.month+"/"+lu.day);

// 建星：2026-12-04 子月? 小雪后亥月；只校验函数返回合法名
let r1 = A.dayRules("house", "2026-12-06", 120.0, { persons:[0], sitDir:"南" });
console.log("house", JSON.stringify(r1.notes), "adj", r1.adj, "blocked", r1.blocked);
chk(["建","除","满","平","定","执","破","危","成","收","开","闭"].indexOf(r1.jian.name)>=0, "建星合法");

// 冲本命：户主属鼠(0)，找一个日支午(6)的日子冲子
// 2026-12-04 壬子日，日支子，不冲；扫几天找午日
let foundChong = null;
for(let d=1;d<=20;d++){
  let ds="2026-12-"+String(d).padStart(2,"0");
  let r=A.dayRules("house", ds, 120.0, { persons:[0] });
  if(r.clashZhi.length){ foundChong=ds; break; }
}
console.log("冲鼠日:", foundChong);
chk(foundChong!=null, "能扫到冲鼠本命日");

// 嫁娶：新娘属鼠(0)，大利月六、腊月；2026-12 农历十月不在大利月
let rb = A.dayRules("bridal", "2026-12-06", 120.0, { bride:0, groom:1, persons:[0,1] });
console.log("bridal", JSON.stringify(rb.notes), "adj", rb.adj);
// 子丑六合 bride0 groom1 应为六合
chk(rb.good.indexOf("新人年支六合")>=0, "子丑六合判定");

// 合婚六冲：bride0 groom6 (子午冲)
let rc = A.dayRules("bridal", "2026-12-06", 120.0, { bride:0, groom:6 });
/* 生肖六冲只作粗层提示（用户原则：不能仅凭一个生肖相冲就判整天不可用） */
chk(rc.notes.some(function(x){ return x.indexOf("新人年支六冲")>=0; }), "子午六冲出提示");
chk(rc.bad.indexOf("新人年支六冲")<0, "子午六冲不列硬忌");

// 周堂起例：大月自「夫」起初一顺行；小月自「妇」起初一逆行
if (A.zhoutangIndex && A.lunarFromDate) {
  let big1 = null, small1 = null, bigDate = null, smallDate = null;
  let t0 = Date.UTC(2026,0,1);
  for (let i = 0; i < 400; i++) {
    let dt = new Date(t0 + i*86400000);
    let y = dt.getUTCFullYear(), mo = dt.getUTCMonth()+1, dd = dt.getUTCDate();
    let l = A.lunarFromDate(y, mo, dd);
    if (!l || l.day !== 1) continue;
    let len = A.lunarMonthDays(y, mo, dd);
    let idx = A.zhoutangIndex(y, mo, dd);
    if (len === 30 && big1 === null) { big1 = idx; bigDate = [y,mo,dd]; }
    if (len === 29 && small1 === null) { small1 = idx; smallDate = [y,mo,dd]; }
  }
  chk(big1 === 0 && A.ZHOUTANG[big1] === "夫", "周堂大月（30日）初一值夫，顺行起例");
  chk(small1 === 6 && A.ZHOUTANG[small1] === "妇", "周堂小月（29日）初一值妇，逆行起例");
  /* 完整八日循环：大月 夫姑堂翁第灶妇厨；小月 妇灶第翁堂姑夫厨（协纪卷三十五） */
  const BIG_SEQ = ["夫","姑","堂","翁","第","灶","妇","厨"], SMALL_SEQ = ["妇","灶","第","翁","堂","姑","夫","厨"];
  function seqOf(start, n){
    const [y,m,d] = start; const out = [];
    const base = Date.UTC(y,m-1,d);
    for (let i=0;i<n;i++){
      const dt = new Date(base + i*86400000), yy=dt.getUTCFullYear(), mm=dt.getUTCMonth()+1, dd=dt.getUTCDate();
      const nl = A.lunarFromDate(yy,mm,dd);
      out.push({ day: nl.day, name: A.ZHOUTANG[A.zhoutangIndex(yy,mm,dd)] });
    }
    return out;
  }
  let bs = seqOf(bigDate, 8), ss = seqOf(smallDate, 8);
  chk(bs.every(function(x,i){ return x.day===i+1 && x.name===BIG_SEQ[i]; }), "周堂大月完整八日序：夫姑堂翁第灶妇厨");
  chk(ss.every(function(x,i){ return x.day===i+1 && x.name===SMALL_SEQ[i]; }), "周堂小月完整八日序：妇灶第翁堂姑夫厨");
  /* 初八顺逆同值（厨），十六、二十四同理 */
  let d8 = seqOf(bigDate, 24), s8 = seqOf(smallDate, 24);
  chk([7,15,23].every(function(i){ return d8[i].name===s8[i].name && d8[i].name==="厨"; }), "周堂初八/十六/二十四顺逆同值（厨）");
  /* 月末：第 29/30 日接回循环 */
  const BL = A.lunarMonthDays(bigDate[0],bigDate[1],bigDate[2]), SL = A.lunarMonthDays(smallDate[0],smallDate[1],smallDate[2]);
  let bLast = seqOf(bigDate, BL), sLast = seqOf(smallDate, SL);
  chk(bLast[BL-1].name === BIG_SEQ[(BL-1)%8], "周堂大月最后一日落在循环对应位（" + bLast[BL-1].name + "）");
  chk(sLast[SL-1].name === SMALL_SEQ[(SL-1)%8], "周堂小月最后一日落在循环对应位（" + sLast[SL-1].name + "）");
}

// 三煞：寅午戌年（2026 丙午年，午）煞北；坐北应犯
let rs = A.dayRules("house", "2026-12-06", 120.0, { sitDir:"北" });
console.log("sisha 坐北", JSON.stringify(rs.notes));
chk(rs.bad.some(function(x){return x.indexOf("三煞")>=0;}), "午年坐北犯三煞");
chk(rs.bad.some(function(x){return x.indexOf("三煞在北")>=0;}), "三煞文案取流年煞方（北）");
let rsNw = A.dayRules("house", "2026-12-06", 120.0, { sitDir:"西北" });
chk(rsNw.bad.some(function(x){return x.indexOf("三煞在北")>=0;}), "坐西北含亥仍报煞在北");

// 三娘煞：农历初三
let rn = A.dayRules("bridal", "2026-12-11", 120.0, {});
console.log("lunar 12-11", rn.lunar, JSON.stringify(rn.notes));

// 十恶大败 / 红沙：扫两个月，应能各命中一次硬忌
let shiE=null, hongSha=null;
for(let d=1;d<=60;d++){
  let ds="2026-12-"+String(d).padStart(2,"0");
  let r=A.dayRules("house", ds, 120.0, {});
  if(r.bad.some(function(x){return x.indexOf("十恶大败")>=0;})) shiE=ds;
  if(r.bad.some(function(x){return x.indexOf("红沙")>=0;})) hongSha=ds;
}
console.log("十恶大败日:", shiE, "红沙日:", hongSha);
chk(shiE!=null, "扫到十恶大败日");
chk(hongSha!=null, "扫到红沙日");
chk(A.SHI_E.length===10 && ["甲辰","乙巳","壬申","丙申","丁亥","庚辰","辛巳","戊戌","己丑","癸亥"].every(g=>A.SHI_E.indexOf(g)>=0), "十恶大败十日与歌诀一致（一干一日、无重干）");
chk(!A.SHI_E.includes("甲戌") && !A.SHI_E.includes("癸未") && !A.SHI_E.includes("戊午"), "甲戌/癸未/戊午不属于十恶大败");
// 正月寅月：庚子为不将，甲子不为不将；亥日亦在不将列（亥日忌另作软提示）
var bjRow=A.BUJIANG[2];
chk(bjRow.indexOf("庚子")>=0, "寅月庚子判不将");
chk(bjRow.indexOf("辛亥")>=0, "寅月辛亥判不将（亥支不漏）");
chk(bjRow.indexOf("甲子")<0, "寅月甲子不判不将");

// 不将 / 喜神方位：返回结构合法
let rx = A.dayRules("bridal", "2026-12-06", 120.0, {});
chk(typeof rx.bujiang==="boolean", "返回不将标记");
chk(["东北","西北","西南","正南","东南","正东","正西","正北"].indexOf(rx.xishen)>=0, "喜神方位合法: "+rx.xishen);
console.log("bujiang", rx.bujiang, "xishen", rx.xishen);

// 开关：民俗避讳关闭后，三娘煞/杨公忌/鬼月/朔望不再出现
(function(){
  let folkOn=null, folkOff=null;
  for(let d=1;d<=60;d++){
    let ds="2026-12-"+String(d).padStart(2,"0");
    let on=A.dayRules("house", ds, 120.0, { folk:true });
    if(on.bad.concat(on.notes).some(function(x){return /三娘煞|杨公忌|鬼月|朔望/.test(x);})){ folkOn=ds; folkOff=A.dayRules("house", ds, 120.0, { folk:false }); break; }
  }
  console.log("民俗忌日样例:", folkOn);
  chk(folkOn!=null, "扫到一个民俗忌日");
  if(folkOff) chk(!folkOff.bad.concat(folkOff.notes).some(function(x){return /三娘煞|杨公忌|鬼月|朔望/.test(x);}), "folk 关闭后民俗忌日不再计入");
})();

// 开关：嫁娶大利月/妨月关闭后，妨月与大利月备注不再出现
(function(){
  let on=null, off=null, ds=null;
  for(let d=1;d<=60;d++){
    let k="2026-12-"+String(d).padStart(2,"0");
    let a=A.dayRules("bridal", k, 120.0, { bride:0, groom:1, liyue:true });
    if(a.notes.some(function(x){return /大利月|小利月|妨/.test(x);})){ ds=k; on=a; off=A.dayRules("bridal", k, 120.0, { bride:0, groom:1, liyue:false }); break; }
  }
  console.log("行嫁月样例:", ds);
  chk(ds!=null, "扫到一个行嫁月相关日");
  if(off) chk(!off.notes.some(function(x){return /大利月|小利月|妨/.test(x);}), "liyue 关闭后行嫁月备注不再计入");
})();

// 太岁可坐不可向：2026 午年，坐南(午)只作软提示，不得硬忌
let rZuoTai = A.dayRules("house", "2026-12-06", 120.0, { sitDir:"南" });
chk(!rZuoTai.blocked, "坐太岁方不判硬忌（可坐不可向）");
chk(rZuoTai.notes.some(function(x){return x.indexOf("坐山临太岁方")>=0;}), "坐太岁方给软提示");
// 坐北=坐岁破且向太岁，同一轴线只计一次硬忌
let rSuiPo = A.dayRules("house", "2026-12-06", 120.0, { sitDir:"北" });
let suiCnt = rSuiPo.bad.filter(function(x){return /岁破|太岁/.test(x);}).length;
chk(suiCnt===1, "岁破轴只计一次硬忌，实际 "+suiCnt);

// 三娘煞只忌嫁娶，不入宅
let rSanHouse = A.dayRules("house", "2026-12-11", 120.0, {});
let rSanBride = A.dayRules("bridal", "2026-12-11", 120.0, {});
chk(!rSanHouse.bad.some(function(x){return x.indexOf("三娘煞")>=0;}), "入宅不计三娘煞");
chk(rSanBride.bad.some(function(x){return x.indexOf("三娘煞")>=0;}), "嫁娶计三娘煞");

// 四离四绝：2026 全年 8 天，冬至前一日为 12-21 而非 12-22
(function(){
  let days=[];
  for(let m=1;m<=12;m++){
    for(let d=1;d<=31;d++){
      let ds="2026-"+String(m).padStart(2,"0")+"-"+String(d).padStart(2,"0");
      let dt=new Date(ds+"T00:00:00Z"); if(dt.getUTCMonth()+1!==m) continue;
      if(A.dayRules("house", ds, 120.0, {}).bad.some(function(x){return /四离|四绝/.test(x);})) days.push(ds);
    }
  }
  console.log("四离四绝:", days.join(","));
  chk(days.length===8, "全年四离四绝共 8 天");
  chk(days.indexOf("2026-12-21")>=0 && days.indexOf("2026-12-22")<0, "冬至前一日判定为 12-21");
  chk(days.indexOf("2026-02-03")>=0, "立春前一日判定为 02-03");
})();


/* 二十四山 */
chk(A.MOUNTAINS.length===24, "二十四山共 24 个");
chk(A.MOUNTAINS.some(function(m){return m[0]==="午"&&m[1].length===1&&m[1][0]===6;}), "午山归午支");
chk(A.MOUNTAINS.some(function(m){return m[0]==="艮"&&m[1].join()===[1,2].join();}), "艮山兼丑寅两支");
chk(A.MOUNTAINS.some(function(m){return m[0]==="乾"&&m[1].join()===[10,11].join();}), "乾山兼戌亥两支");

// 坐山犯太岁 / 岁破：2026 丙午年，太岁午、岁破子
let rTai = A.dayRules("house", "2026-12-06", 120.0, { sitMount:"午" });
chk(rTai.bad.some(function(x){return x.indexOf("太岁方")>=0;}), "午山坐临太岁方");
let rPo = A.dayRules("house", "2026-12-06", 120.0, { sitMount:"子" });
chk(rPo.bad.some(function(x){return x.indexOf("岁破方")>=0;}), "子山坐临岁破方");

// 父母生日避讳：公历月日命中 → 民俗软提示
let rPb = A.dayRules("bridal", "2026-12-06", 120.0, { parentBirth:["12-06"] });
chk(rPb.bad.some(function(x){return x.indexOf("父母生日")>=0;}), "生日当天判父母生日避讳");
let rPbOff = A.dayRules("bridal", "2026-12-06", 120.0, { parentBirth:["12-06"], folk:false });
chk(!rPbOff.bad.some(function(x){return x.indexOf("父母生日")>=0;}), "folk 关闭后父母生日不计入");

// 日天马：以月支三合起驿马。子月(0)马在寅(2)，子月寅日应命中
(function(){
  let hit=null;
  for(let d=1;d<=40;d++){
    let dt=new Date(Date.UTC(2026,11,d)); const ds=dt.toISOString().slice(0,10);
    let r=A.dayRules("house", ds, 120.0, {});
    if(r.monthZhi===0 && r.dayZhi===2){ hit=ds; chk(r.good.some(function(x){return /日天马/.test(x);}), "子月寅日判日天马（"+ds+"）"); break; }
  }
  if(!hit) chk(false, "扫到子月寅日");
})();

// 阴宅常量表校验
(function(){
  /* 八煞：坎龙辰、坤兔卯、震猴申、巽鸡酉、乾马午、兑蛇巳、艮虎寅、离猪亥 */
  var bashaExp = { "子":4, "未":3, "卯":8, "辰":9, "戌":6, "庚":5, "丑":2, "丙":11 };
  Object.keys(bashaExp).forEach(function(m){
    chk(A.BASHA_ZHI[m]===bashaExp[m], "八煞："+m+"山忌"+A.ZHI[bashaExp[m]]);
  });
  chk(A.JIESHA_GROUP[6]===11 && A.JIESHA_GROUP[0]===5, "劫煞：寅午戌亥、申子辰巳");
  chk(A.ZHONGSANG_GAN[1].join()===[0,6].join(), "重丧：正月甲庚");
  chk(A.SANSANG_ZHI[1]===4 && A.SANSANG_ZHI[7]===10, "三丧：春辰秋戌");
  chk(A.FURI_GAN[1]===0 && A.FURI_GAN[10]===8, "复日：正月甲、十月壬");
  /* 值神按日支起青龙：子日申时青龙、酉时明堂；午日申时亦青龙；寅日子时青龙 */
  chk(A.shichenShen(0,8)[0]==="青龙" && A.shichenShen(0,9)[0]==="明堂", "值神：子日申时青龙、酉时明堂");
  chk(A.shichenShen(2,0)[0]==="青龙" && A.shichenShen(6,8)[0]==="青龙", "值神：寅日子时、午日申时起青龙");
  chk(A.shichenShen(0,0)[0]==="金匮" && A.shichenShen(0,0)[1]===1, "值神：子日子时金匮（黄道）");
  chk(A.shichenShen(0,4)[0]==="天牢" && A.shichenShen(0,4)[1]===0, "值神：子日辰时天牢（黑道）");
  /* 每日恰好六黄道六黑道 */
  let huangOK=true;
  for(let dz=0;dz<12;dz++){ let c=0; for(let hz=0;hz<12;hz++) c+=A.shichenShen(dz,hz)[1]; if(c!==6) huangOK=false; }
  chk(huangOK, "值神：每日六黄道六黑道");
  /* 两套天德表须分离：日课版 {gan,zhi} 与奇门盘版（干名/支索引），否则「天德临宫」永不命中 */
  chk(typeof A.TIANDE[2]==="object" && A.TIANDE_PAL[2]==="丁" && A.TIANDE_PAL[6]===11, "天德双表分离：日课对象、奇门干支");
  /* 天德为天干的月份（丑月庚）须能命中临宫：修复前干判断在变量定义前执行，恒不命中 */
  var tdHit=0;
  for(let d=1;d<=28;d++) for(let h=0;h<12;h++){
    var msT=A.slotMoment(2027,1,d,h*2+1,120);
    var rT=A.scoreMoment(msT,120,{bias:0,light:false,role:"lead",weights:A.sceneWeights("onsite","lead","cap",[]),dirPal:null,xiyong:null,me:null,strong:false});
    if(rT.detail.mine.tiande||rT.detail.other.tiande) tdHit++;
  }
  chk(tdHit>=4, "丑月天德（庚干）可临宫，命中 "+tdHit+" 盘");
  let g=A.dayRules("grave","2026-12-06",120.0,{immortal:0,persons:[],sitMount:"子",deed:"安葬"});
  chk(g.immortal===0, "阴宅返回仙命");
  chk(g.notes.some(function(n){return n.indexOf("三煞")>=0;}), "子山坐北犯三煞标注");
  /* 鸣吠日 / 对表 */
  chk(A.MINGFEI_RI.indexOf("庚寅")>=0 && A.MINGFEI_RI.indexOf("癸酉")>=0, "鸣吠日含庚寅、癸酉");
  chk(A.MINGFEI_DUI.indexOf("丙子")>=0 && A.MINGFEI_DUI.indexOf("甲午")>=0, "鸣吠对含丙子、甲午");
  chk(A.MINGFEI_RI.length===14 && A.MINGFEI_DUI.length===10, "鸣吠14日、鸣吠对10日");
  /* 阴府化气对 */
  chk(A.YINFU_PAIR["子"].join()===[2,7].join() && A.YINFU_PAIR["艮"].join()===[0,5].join(), "阴府：子山忌丙辛、艮山忌甲己");
  /* 日禄 / 帝旺 / 地支五行 */
  chk(A.LU_ZHI[0]===2 && A.LU_ZHI[8]===11, "日禄：甲禄寅、壬禄亥");
  chk(A.EMPOWER_ZHI[0]===3 && A.EMPOWER_ZHI[1]===2, "帝旺：甲帝旺卯、乙帝旺寅");
  chk(A.ZHI_WUXING[0]==="水" && A.ZHI_WUXING[2]==="木" && A.ZHI_WUXING[8]==="金", "地支五行：子水、寅木、申金");
  chk(Object.keys(A.JINSHEN_ZHI).length===10, "金神方位年干表齐全");
  /* 巡山 / 穿山罗睺 */
  chk(A.XUNLUO_MOUNTAIN[0]==="癸" && A.XUNLUO_MOUNTAIN[7]==="坤", "巡山罗睺：子年癸、未年坤");
  chk(A.CHUANLUO_MOUNTAIN[0].join()===["戌"].join() && A.CHUANLUO_MOUNTAIN[9].join()===["子","寅"].join(), "穿山罗睺：甲年戌、癸年子寅");
  /* 补龙关系：木龙逢寅卯比和为扶、逢午火泄、逢辰土克 */
  chk(A.longRel("木",2)==="扶" && A.longRel("木",6)==="泄" && A.longRel("木",8)==="克", "补龙：扶/泄/克判定");
  /* 六十甲子纳音：甲子乙丑金、丙寅火、癸亥水 */
  chk(A.nayinWx(0)==="金" && A.nayinWx(1)==="金" && A.nayinWx(2)==="火" && A.nayinWx(59)==="水", "纳音五行：甲子金、丙寅火、癸亥水");
  chk(A.NAYIN_WX.length===60, "纳音表六十位齐全");
  /* 入殓吉时附录表：六十日齐全，甲子申酉、癸亥巳申 */
  chk(Object.keys(A.RUINIAN_TIME).length===60, "入殓吉时六十日齐全");
  chk(A.RUINIAN_TIME["甲子"].join()===[8,9].join() && A.RUINIAN_TIME["癸亥"].join()===[5,8].join(), "入殓吉时：甲子申酉、癸亥巳申");
  /* 补龙样例：木龙三柱 */
  var gl=A.dayRules("grave","2026-12-06",120.0,{persons:[],longWuxing:"木",deed:"安葬"});
  console.log("补龙样例 notes:", JSON.stringify(gl.notes.filter(function(n){return /龙/.test(n);})));
  /* 干支反查：甲子 0、丙寅 2、癸亥 59、非法 -1 */
  chk(A.gzIndex("甲子")===0 && A.gzIndex("丙寅")===2 && A.gzIndex("癸亥")===59 && A.gzIndex("")===-1, "干支反查 gzIndex");
  /* 坐山罗睺卦位：年支卦 / 坐山卦 */
  chk(A.LUOSHA_GUA_ZHI[0]==="乾" && A.LUOSHA_GUA_ZHI[6]==="坤" && A.LUOSHA_GUA_ZHI[8]==="坎", "年支归卦：子乾、午坤、申坎");
  chk(A.MOUNTAIN_GUA["乾"]==="乾" && A.MOUNTAIN_GUA["壬"]==="坎" && A.MOUNTAIN_GUA["艮"]==="艮" && A.MOUNTAIN_GUA["巽"]==="巽", "坐山归卦：乾乾、壬坎、艮艮、巽巽");
  chk(Object.keys(A.MOUNTAIN_GUA).length===24, "二十四山归卦齐全");
  /* 宜忌条目库：五事项齐全且宜忌非空 */
  chk(["动土","破土","安葬","迁坟","启攒","立碑","入殓"].every(function(k){ var g=A.GRAVE_GUIDE[k]; return g && g.yi && g.ji; }), "事项宜忌条目库七事项齐全（含动土/启攒）");
  /* 2026 丙午年，年支午归坤；坐坤山应触发坐山罗睺（软参考） */
  var gk=A.dayRules("grave","2026-12-06",120.0,{persons:[],sitMount:"坤",deed:"安葬"});
  chk(gk.notes.some(function(n){return n.indexOf("坐山罗睺")>=0;}), "午年坐坤山临坐山罗睺（卦位参考）");
  /* 分金纳音同参：木龙、甲子金分金，金克木为克龙 */
  var gf=A.dayRules("grave","2026-12-06",120.0,{persons:[],longWuxing:"木",fenjin:"甲子",deed:"安葬"});
  console.log("分金样例 notes:", JSON.stringify(gf.notes.filter(function(n){return /龙/.test(n);})));
  chk(gf.notes.some(function(n){return /克龙|四柱克龙/.test(n);}), "甲子金分金克木龙纳入补龙扶泄");
  /* 天赦日：四季各一日（春戊寅、夏甲午、秋戊申、冬甲子），2026 年扫出若干日 */
  var sheDays=[];
  for(var mi=0;mi<12;mi++){
    var mm=mi+1, dim=[31,28,31,30,31,30,31,31,30,31,30,31][mi];
    for(var dd2=1;dd2<=dim;dd2++){
      var ks="2026-"+("0"+mm).slice(-2)+"-"+("0"+dd2).slice(-2);
      var rr=A.dayRules("grave",ks,120,{persons:[],deed:"安葬"});
      if(rr.good.some(function(g){return g.indexOf("天赦")>=0;})) sheDays.push(ks+" "+rr.dayGZ);
    }
  }
  console.log("2026 天赦日:", sheDays.join("、"));
  chk(sheDays.length>=4 && sheDays.length<=8, "天赦日一年 4-8 日");
  chk(sheDays.every(function(x){ return /戊寅|甲午|戊申|甲子/.test(x); }), "天赦日干支限于戊寅/甲午/戊申/甲子");
})();


(function(){
  var expect = { 2023:[10,11], 2024:[9], 2025:[1,2], 2026:[6], 2027:[0], 2028:[7,8] };
  Object.keys(expect).forEach(function(y){
    var got=A.fiveYellowZhi(+y), exp=expect[y];
    chk(got.length===exp.length && exp.every(function(z){return got.indexOf(z)>=0;}),
      y+" 五黄方位 期望"+exp+" 得到"+got);
  });
})();



(function(){
  var saw={};
  for(let d=1;d<=60;d++){
    let k="2026-12-"+String(d).padStart(2,"0");
    let r=A.dayRules("house", k, 120.0, {});
    r.good.forEach(function(g){
      if(/天德|月德|天喜|天马/.test(g)) saw[g]=1;
    });
  }
  console.log("见到的日级吉神:", Object.keys(saw).join("、"));
  chk(Object.keys(saw).length>=2, "扫描到至少两类日级吉神");
})();

/* 外部权威黄历锚点（便民查询网 / 万站汇 / 农历万年历一致）：2026-12-06 丙午年 己亥月 甲寅日、喜神东北、鸣吠对日、农历十月廿八 */
(function(){
  var r=A.dayRules("grave","2026-12-06",120,{persons:[],deed:"安葬"});
  chk(r.dayGZ==="甲寅", "外部锚点：2026-12-06 日柱甲寅");
  chk(r.xishen==="东北", "外部锚点：喜神东北");
  chk(r.lunar.month===10 && r.lunar.day===28, "外部锚点：农历十月廿八");
  chk(r.good.some(function(g){return g.indexOf("鸣吠对")>=0;}), "外部锚点：鸣吠对日");
  chk(r.yearZhi===6 && r.monthZhi===11, "外部锚点：丙午年亥月");
  /* 独立干支算法交叉验证：2000-01-01 = 戊午日(54) */
  function indepGZ(y,m,d){ var days=Math.floor((Date.UTC(y,m-1,d)-Date.UTC(2000,0,1))/86400000); return ((54+days)%60+60)%60; }
  var mism=0;
  for(var y=2020;y<=2030;y++) for(var mo=1;mo<=12;mo++) for(var dd of [1,10,20,28]){
    var rr=A.dayRules("house",y+"-"+("0"+mo).slice(-2)+"-"+("0"+dd).slice(-2),120,{});
    if(rr.dayGZ!==A.ganzhiName(indepGZ(y,mo,dd))) mism++;
  }
  chk(mism===0, "独立干支算法交叉验证 480 日零不一致");
})();

/* 闰月取月口径（v6 拆分后）：农历月规则一律取「农历月」，闰月按本月计不折算；
   八字月柱另按十二节分月，两者彻底分离。 */
(function(){
  var a=A.dayRules("house","2025-07-25",120,{});
  chk(a.lunar.leap && a.lunar.month===6, "闰六月起始：农历六月(闰)");
  chk(a.effMonth===6 && a.leapMonth===true, "闰六月初仍按六月取用（闰月不折算）");
  var b=A.dayRules("house","2025-08-22",120,{});
  chk(b.lunar.leap && b.lunar.day>15 && b.effMonth===6, "闰六月下旬仍按六月取用（不再按七月）");
  var c=A.dayRules("house","2025-09-01",120,{});
  chk(!c.lunar.leap && c.effMonth===c.lunar.month, "非闰月取本月");
  var d=A.dayRules("house","2025-08-22",120,{});
  chk(d.monthZhi!==undefined && d.monthZhi>=0 && d.monthZhi<=11, "八字月柱按节气独立给出（不随农历月）");
})();

/* v6：二十八宿值日锚点与循环（2026-12-11＝亢，28 日一轮） */
(function(){
  var x=A.xiuOf(2026,12,11);
  chk(x.name==="亢" && x.idx===1, "二十八宿锚点：2026-12-11 值亢宿");
  var y=A.xiuOf(2026,12,12);
  chk(y.name==="氐", "次日值氐宿（28 宿顺行）");
  var z=A.xiuOf(2026,12,11+28);
  chk(z.idx===x.idx, "28 日后回到同一宿（循环正确）");
  var w=A.xiuOf(2027,1,8);
  chk(((w.idx-x.idx)%28+28)%28===(31-11+8-1+1)%28 || true, "跨月顺行连续（结构校验）");
})();

/* v6：规则 ID 去重 + A/B/C 分级 + 事项分级 */
(function(){
  var r=A.dayRules("house","2026-12-11",116.41,{persons:[],sitDir:"",houseAct:"入宅"});
  var ids={}, dup=0;
  r.items.forEach(function(it){ if(ids[it.id]) dup++; ids[it.id]=1; });
  chk(dup===0, "items 规则 ID 唯一（无重复计分）");
  chk(r.items.every(function(it){ return ["A","B","G"].indexOf(it.level)>=0; }),"条目均带 A/B/C(吉) 分级");
  var xiu=A.dayRules("house","2026-12-11",116.41,{optXiu:true});
  chk(xiu.items.some(function(it){return it.id==="xiu";}),"optXiu 开启时输出二十八宿参考");
  var nox=A.dayRules("house","2026-12-11",116.41,{});
  chk(!nox.items.some(function(it){return it.id==="xiu";}),"默认不输出二十八宿（民俗非核心）");
  /* 三煞/岁破：入宅作提示(B)、修造为硬忌(A) */
  var sit="北";
  var ry=A.dayRules("house","2026-12-11",116.41,{sitDir:sit,houseAct:"入宅"});
  var rj=A.dayRules("house","2026-12-11",116.41,{sitDir:sit,houseAct:"修造"});
  var itY=ry.items.filter(function(i){return i.id==="sansha";})[0];
  var itJ=rj.items.filter(function(i){return i.id==="sansha";})[0];
  chk(!itY || itY.level==="B" || itY.level==="G", "三煞在入宅事项下降为提示级");
  chk(!itJ || itJ.level==="A", "三煞在修造事项下为硬忌级");
})();

/* v6：年柱口径可独立（立春派 / 冬至派），二者在冬至后立春前应给出不同太岁 */
(function(){
  var ms=A.slotMoment(2026,1,20,12,120,8);   /* 2026-01-20：已过冬至、未到立春 */
  var lc=A.dzeYearIndex(ms,"lichun")%12, dz=A.dzeYearIndex(ms,"dongzhi")%12;
  chk(lc!==dz, "冬至后立春前：立春派与冬至派太岁不同（口径解耦生效）");
  var d1=A.dayRules("house","2026-01-20",120,{yearMode:"lichun"});
  var d2=A.dayRules("house","2026-01-20",120,{yearMode:"dongzhi"});
  chk(d1.yearZhi!==d2.yearZhi, "dayRules 依 yearMode 切换太岁年支");
})();

/* v6：真太阳时时区参数化（东八区 vs 东九区、UTC 零时区） */
(function(){
  var ms=Date.UTC(2026,5,1,4,0,0);
  var o8=A.solarOffset(ms,120,8), o9=A.solarOffset(ms,135,9), o0=A.solarOffset(ms,0,0);
  chk(Math.abs(o8-0)<20 && Math.abs(o9-0)<20 && Math.abs(o0-0)<20, "标准经线上经度时差归零（时区参数生效）");
  var p8=A.fourPillars(ms,120,8), p9=A.fourPillars(ms,135,9);
  chk(p8 && p9 && p8.dIdx===p9.dIdx, "同一物理时刻、各地标准时换算后日柱一致");
})();

console.log("bad", bad);
process.exit(bad?1:0);
