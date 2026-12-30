/* 入职择时 V1.1 页面层回归：三入口、日期去奇门、评分明细、时辰排名、历史复现 */
const fs=require('fs'), vm=require('vm');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/g).pop().replace(/<\/?script>/g,'');
const VIEW={innerHTML:''};
const sandbox={
  window:{scrollTo(){},addEventListener(){}},
  document:{body:{appendChild(){}},getElementById(id){return id==="view"?VIEW:null;},querySelectorAll(){return [];},createElement(){return {className:"",click(){},classList:{add(){},remove(){}},style:{}};}},
  location:{hash:''},
  localStorage:{_d:{},getItem(k){return this._d[k]||null;},setItem(k,v){this._d[k]=v;},removeItem(k){delete this._d[k];}},
  console,Date,Math,JSON,Number,String,Array,Object,isNaN,parseInt,parseFloat,setTimeout(){return 0;},clearTimeout(){}
};
sandbox.global=sandbox; vm.createContext(sandbox); vm.runInContext(script,sandbox);
const S=sandbox.S;
let pass=0,bad=0;
function ok(name,cond,extra){ if(cond){pass++;console.log('ok',name,extra==null?'':extra);}else{bad++;console.log('FAIL',name,extra==null?'':extra);} }
function resetS(onb){
  Object.assign(S,{
    scene:'onboard', city:'', tz:8, dst:false, date:'', dateEnd:'', cands:[], cand:sandbox.DEFAULT_CAND.slice(),
    birthDate:'1990-02-13', birthTime:'15:30', birthCity:'', birthCal:'solar', birthLunar:null,
    onboardMode:'pickDate', onboardDateMode:'range', onboardSkipWeekend:true, onboardWinStart:'07:00', onboardWinEnd:'11:00',
    onboardFixed:'09:30', onboardBirthMode:'full', onboardZodiac:'', onboardFolkStrict:false,
    _savedId:null, _obResult:null
  }, onb||{});
  S.lon=sandbox.cityLon(S.city); sandbox._dayCache={}; sandbox._obResult=null;
}
function renderRoute(hash){ sandbox.location.hash=hash; sandbox._obResult=S._obResult; sandbox.render(); return VIEW.innerHTML; }

/* 输入表单三入口与出生口径 */
resetS();
let h=renderRoute('#/input');
ok('输入页包含第五场景「入职」与三种入口', h.includes('data-scene="onboard"') && h.includes('data-obmode="pickDate"') && h.includes('data-obmode="pickTime"') && h.includes('data-obmode="fixed"') && h.includes('选入职日期') && h.includes('选报到时间') && h.includes('data-obbirth="full"'));
ok('输入页默认窗口 07–11、含本命口径说明且已去掉奇门日均选择器', h.includes('07:00') && h.includes('11:00') && h.includes('本命适配共 22 分') && !h.includes('data-obpolicy') && h.includes('不取当天奇门平均分'));

/* 自动区间默认跳过周六日；关闭开关后保留；仅周末且开启时阻止提交 */
resetS({ date:'2027-01-04', dateEnd:'2027-01-10', onboardBirthMode:'none' });
let rw=sandbox.obCompute();
const wdDates=rw.dates;
h=renderRoute('#/result');
ok('自动区间默认跳过周六日且结果页标明', wdDates.join(',')==='2027-01-04,2027-01-05,2027-01-06,2027-01-07,2027-01-08' && !wdDates.includes('2027-01-09') && !wdDates.includes('2027-01-10') && h.includes('已跳过周六日') && S._obResult.skipWeekend===true, wdDates.join(','));
resetS({ date:'2027-01-04', dateEnd:'2027-01-10', onboardSkipWeekend:false, onboardBirthMode:'none' });
rw=sandbox.obCompute();
h=renderRoute('#/result');
ok('关闭跳过周六日后区间保留周末', rw.dates.includes('2027-01-09') && rw.dates.includes('2027-01-10') && rw.dates.length===7 && !h.includes('已跳过周六日'), rw.dates.join(','));
resetS({ date:'2027-01-09', dateEnd:'2027-01-10', onboardSkipWeekend:true, onboardBirthMode:'none' });
ok('区间只有周六日且开启跳过时阻止提交', sandbox.obDateList().length===0 && sandbox.obValidate()===false);
resetS({ date:'2027-01-04', dateEnd:'2027-01-04', onboardBirthMode:'full', birthDate:'1990-02-13', birthTime:'' });
ok('完整本命缺少出生时辰时阻止提交', sandbox.obValidate()===false);

/* T03 页面层：7 天与 30 天同日分数等级一致 */
resetS({ date:'2027-01-04', dateEnd:'2027-01-10', onboardBirthMode:'full' });
let r7=sandbox.obCompute();
const row7=r7.rows.filter(r=>r.date==='2027-01-08')[0];
resetS({ date:'2027-01-04', dateEnd:'2027-02-02', onboardBirthMode:'full' });
let r30=sandbox.obCompute();
const row30=r30.rows.filter(r=>r.date==='2027-01-08')[0];
ok('T03 7 天/30 天同日日期分 N/等级完全一致且无日期级 T/Q', row7 && row30 && row7.N===row30.N && row7.grade===row30.grade && row7.T===undefined && row7.Q===undefined && row30.T===undefined, `${row7.N}/${row7.grade}`);

/* 首选卡与横向对比渲染 */
resetS({ date:'2027-01-04', dateEnd:'2027-01-14', onboardBirthMode:'full' });
h=renderRoute('#/result');
ok('结果页有首选卡、日期分/日课/本命/最高时辰、横向对比且无日期级奇门', h.includes('首选日期') && h.includes('日期分 /80') && h.includes('日课 /50') && h.includes('本命 /22') && h.includes('最高时辰') && h.includes('横向对比') && h.includes('标定 cal-onboard-v1.1.1') && h.includes('四档怎么分') && h.includes('优先推荐 ≥29.7') && h.includes('谨慎选择 <13.8') && !h.includes('综合 T') && !h.includes('奇门 /20') && !h.includes('undefined'), h.includes('undefined')?'has undefined':'clean');
ok('日期表按天列出并按四档着色', h.includes('日期表（按所选日期每天列出，颜色 = 最终推荐档位）') && h.includes('ob-dtable-legend') && (h.match(/<tr class="clickable (t1|t2|t3|t4|tx)"/g)||[]).length===S._obResult.rows.length && h.includes('ob-dt-badge') && h.includes('优先推荐') && h.includes('谨慎选择'));
ok('横向对比显示排序位次、排序规则与限档原因', h.includes('ob-cmp-rank') && h.includes('日期怎么排') && h.includes('原优先推荐 → 推荐（重忌1项限档）') && h.includes('日期分（同档比较）') && h.includes('不参与日期排名'));
ok('排序键：等级降序、日期分 N 降序、日课降序、日期升序可验证', (()=>{ const a=S._obResult.active; for(let i=1;i<a.length;i++){ const x=a[i-1],y=a[i]; const gx=sandbox.OB_GRADE_RANK[x.grade],gy=sandbox.OB_GRADE_RANK[y.grade]; if(gx<gy) return false; if(gx===gy){ if(x.N<y.N-1e-9) return false; if(Math.abs(x.N-y.N)<1e-9 && x.dr.D<y.dr.D-1e-9) return false; if(Math.abs(x.N-y.N)<1e-9 && Math.abs(x.dr.D-y.dr.D)<1e-9 && x.date>y.date) return false; } } return a.length>0; })());


/* 评分来源明细 & 时辰总分/排名 */
(()=>{
  const r=S._obResult.active[0];
  sandbox.obToggleDetail('date:'+r.date);
  let hh=renderRoute('#/result');
  const hasDateDetail=hh.includes('评分来源与每一项得分') && hh.includes('① 日课 D =') && hh.includes('② 本命适配 P =') && hh.includes('③ 分层归一与等级（日期不含奇门）') && hh.includes('④ 当天各时辰总分与排名') && hh.includes('第 1 名') && hh.includes('时辰总分') && hh.includes('22 分怎么分') && hh.includes('关系系数表') && hh.includes('本次出生剖面') && hh.includes('5 × 系数 0.2（忌神） = 1') && hh.includes('2 × 系数 0.25 = 0.5') && hh.includes('日期分与等级只由日课＋本命决定') && hh.includes('N（日期分，0–80）') && hh.includes('Q（该时辰奇门分，0–20）') && hh.includes('四档定义（按日期分 N，0–80）') && hh.includes('四档阈值（N/80）') && hh.includes('限档规则') && hh.includes('重忌 1 项最高推荐') && hh.includes('冲本命日支最高一般') && hh.includes('不是吉凶概率');
  const slot0=sandbox.obRankSlots(r)[0];
  sandbox.obToggleDetail('slot:'+r.date+':'+slot0.zhi);
  hh=renderRoute('#/result');
  const hasSlotDetail=hh.includes('奇门出处') && hh.includes('盘面六因子') && hh.includes('时辰总分') && hh.includes('Q = clamp((') && hh.includes('第 '+slot0.rank+' 名') && hh.includes('N 是什么：') && hh.includes('Q 是什么：') && hh.includes('只由日课 D 与本命 P 分层归一，不含奇门') && hh.includes('该时辰的奇门分（0–20）') && hh.includes('时辰总分（0–100）：');
  const cmp=hh.includes('点击看评分明细') && hh.includes('时辰总分');
  ok('点击日期/时辰可看评分来源、每项得分与排名', hasDateDetail && hasSlotDetail && cmp && !hh.includes('undefined'), `rank=${slot0.rank} total=${slot0.total}`);
})();

/* 单日期入口不受遗留 dateEnd 影响 */
resetS({ date:'2027-01-06', dateEnd:'2027-01-14', onboardMode:'pickTime', onboardBirthMode:'none' });
sandbox.obCompute();
ok('pickTime/fixed 只算当天（不沿用遗留结束日期）', S._obResult.rows.length===1 && S._obResult.dates.length===1 && S._obResult.rows[0].date==='2027-01-06', S._obResult.dates.join(','));

/* T07 全强忌不强行首选 */
resetS({ date:'2027-01-03', dateEnd:'2027-01-03', onboardBirthMode:'none' });
sandbox.obCompute();
h=renderRoute('#/result');
ok('T07 全部候选强忌时不强行生成首选', S._obResult.active.length===0 && h.includes('不强行生成首选') && !h.includes('首选日期</div>'));

/* T08 固定候选（多选）周末保留 */
resetS({ onboardDateMode:'multi', date:'2027-01-01', cands:[{date:'2027-01-09',zhi:null},{date:'2027-01-10',zhi:null}], onboardBirthMode:'none' });
sandbox.obCompute();
let ds=S._obResult.rows.map(r=>r.date);
h=renderRoute('#/result');
ok('T08 固定候选中周六周日都保留', ds.includes('2027-01-09') && ds.includes('2027-01-10') && S._obResult.rows.length===2 && h.includes('1/9') && h.includes('1/10'), ds.join(','));

/* T11 2 分钟重叠不成为默认首选 */
resetS({ date:'2027-01-06', dateEnd:'2027-01-06', onboardWinStart:'07:00', onboardWinEnd:'09:07', onboardBirthMode:'none' });
sandbox.obCompute();
const rr=S._obResult.rows[0];
const si=rr.qr.slots.filter(s=>s.name==='巳时')[0];
const topSlotHtml=(rr.qr.valid||[]).sort((x,y)=>y.q-x.q)[0];
h=renderRoute('#/result');
ok('T11 仅重叠 2 分钟的巳时不达门槛且默认首选不为巳时', si && si.overlap===2 && !si.eligible && topSlotHtml && topSlotHtml.name==='辰时' && !h.includes('首选时段：<b>巳时'), si?`巳 overlap=${si.overlap}`:'no si');

/* 仅生肖明细也能展开且可对账 */
(()=>{
  const d='2027-01-04';
  const dz=sandbox.onboardDayRules(d,120,{tz:8}).dayZhi;
  resetS({ date:d, dateEnd:d, onboardBirthMode:'zodiac', onboardZodiac:String(dz) });
  sandbox.obCompute();
  const rr=S._obResult.active[0] || S._obResult.rows[0];
  sandbox.obToggleDetail('date:'+rr.date);
  const hh=renderRoute('#/result');
  ok('仅生肖明细含 M=3 口径与关系式', hh.includes('仅生肖模式 M=3') && hh.includes('3 × 系数 0.8 = 2.4') && hh.includes('同支') && !hh.includes('undefined'));
})();

/* pickTime：日期已定，取窗口内最高时辰 */
resetS({ date:'2027-01-06', dateEnd:'2027-01-06', onboardMode:'pickTime', onboardBirthMode:'none' });
sandbox.obCompute();
const pt=S._obResult.rows[0];
h=renderRoute('#/result');
ok('pickTime 日期已定：日期层无 Q/T，时辰层各自带 Q 与总分排名', pt.Q===undefined && pt.T===undefined && pt.qr.valid.length>0 && h.includes('日期已定') && h.includes('窗口内各时辰总分与排名') && h.includes('日期分 /80') && !h.includes('当天时辰 Q 范围'));

/* T06 固定日强忌仍出时段与“以公司安排为准” */
resetS({ date:'2027-01-03', dateEnd:'', onboardMode:'fixed', onboardFixed:'09:30', onboardBirthMode:'none' });
sandbox.obCompute();
h=renderRoute('#/result');
ok('T06 固定日命中月破仍显示当天时段与以公司安排为准且限谨慎', h.includes('以公司安排为准') && h.includes('月破') && h.includes('辰时') && h.includes('巳时') && S._obResult.rows[0].qr.valid.length>0 && S._obResult.rows[0].grade==='谨慎选择', S._obResult.rows[0].grade);

/* T21 冲生肖固定日提示 */
resetS({ date:'2027-01-09', dateEnd:'', onboardMode:'fixed', onboardFixed:'09:30', onboardBirthMode:'zodiac', onboardZodiac:6 });
sandbox.obCompute();
h=renderRoute('#/result');
ok('T21 冲生肖固定日不淘汰且提示风险', h.includes('以公司安排为准') && h.includes('冲本命年支') && S._obResult.rows[0].grade==='谨慎选择');

/* T18 同分排序稳定 */
resetS({ date:'2027-01-04', dateEnd:'2027-01-14', onboardBirthMode:'full' });
const s1=JSON.stringify(sandbox.obCompute().active.map(sandbox.obResultSummaryRow));
const s2=JSON.stringify(sandbox.obCompute().active.map(sandbox.obResultSummaryRow));
ok('T18 相同输入重复计算结果与顺序完全一致', s1===s2);

/* T19 历史记录保存与回填可复现 */
resetS({ date:'2027-01-04', dateEnd:'2027-01-14', onboardBirthMode:'full' });
sandbox.obCompute();
const before=S._obResult.active.map(sandbox.obResultSummaryRow);
sandbox.saveRecord();
const recs=sandbox.loadRecords();
const rec=recs[0];
ok('T19a 历史保存版本/时区/经度/窗口/明细（日期级无 T/Q）', !!rec && rec.scene==='onboard' && rec.onboard.versions.cal==='cal-onboard-v1.1.1' && rec.onboard.versions.algo==='onboard-1.1.1' && rec.tz===8 && rec.onboard.winStart==='07:00' && rec.onboard.details.length===before.length && before.every(x=>x.T===undefined && x.Q===undefined && x.N!=null && x.topTotal!=null) && rec.rows.every(x=>x.t.indexOf('日期分 ')===0) && rec.best.scoreLabel.includes('最高时辰总分') && rec.best.scoreLabel.includes('日期分 '), rec&&rec.id);
resetS();
sandbox.restoreRecord(rec.id);
const after=S._obResult.active.map(sandbox.obResultSummaryRow);
h=renderRoute('#/result');
ok('T19b 历史回填后结果与保存明细一致', JSON.stringify(before)===JSON.stringify(after) && S.onboardMode==='pickDate' && S.onboardBirthMode==='full' && h.includes('首选日期'));

/* 排序同分同日保持日期升序 */
resetS({ date:'2027-01-04', dateEnd:'2027-01-14', onboardBirthMode:'none' });
sandbox.obCompute();
const act=S._obResult.active;
let tieOk=true;
for(let i=1;i<act.length;i++){
  const x=act[i-1], y=act[i];
  if(x.grade===y.grade && Math.abs(x.N-y.N)<1e-9 && Math.abs(x.dr.D-y.dr.D)<1e-9 && x.date>y.date) tieOk=false;
}
ok('T18b 同等级同分按日期升序', tieOk);

console.log(`\n${pass} passed, ${bad} failed`);
process.exit(bad?1:0);
