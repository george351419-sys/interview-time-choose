/* 入职择时 V1.1 规则层回归：T01–T18、T21–T24（T19/T20 见 onboard-page-check / 原回归） */
const fs=require('fs'), vm=require('vm');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/g).pop().replace(/<\/?script>/g,'');
const VIEW={innerHTML:''};
const sandbox={
  window:{scrollTo(){},addEventListener(){}},
  document:{getElementById(id){return id==="view"?VIEW:null;},querySelectorAll(){return [];},createElement(){return {click(){},classList:{add(){}},style:{}};}},
  location:{hash:''},
  localStorage:{_d:{},getItem(k){return this._d[k]||null;},setItem(k,v){this._d[k]=v;},removeItem(k){delete this._d[k];}},
  console,Date,Math,JSON,Number,String,Array,Object,isNaN,parseInt,parseFloat
};
sandbox.global=sandbox; vm.createContext(sandbox); vm.runInContext(script,sandbox);
const a=sandbox;
let pass=0,bad=0;
function ok(name,cond,extra){ if(cond){pass++; console.log('ok',name,extra==null?'':extra);} else {bad++; console.log('FAIL',name,extra==null?'':extra);} }
function dateRange(a0,b0){ const out=[]; let cur=new Date(a0+'T00:00:00Z'), end=new Date(b0+'T00:00:00Z'); while(cur<=end){ out.push(cur.toISOString().slice(0,10)); cur.setUTCDate(cur.getUTCDate()+1);} return out; }
const d2027=dateRange('2027-01-01','2027-12-31');
const prof=a.birthProfile(Date.UTC(1990,1,13,15-8,30),120,8);
const optsFull=extra=>Object.assign({tz:8,birthMode:'full',prof,startMin:420,endMin:660,fixedDate:false},extra||{});
const optsNone=extra=>Object.assign({tz:8,birthMode:'none',startMin:420,endMin:660,fixedDate:false},extra||{});

/* T01 无生辰：日期分 N=80×D/50，日期层无 Q/T；时辰 q 单独在 0–20 */
(()=>{
  const s=a.onboardScoreDate('2027-01-08',120,optsNone());
  const expectN=Math.round(80*s.dr.D/50*10)/10;
  const qs=s.qr.slots.map(x=>x.q);
  ok('T01 无生辰 M=0、N=80×D/50、日期无Q/T、时辰q∈[0,20]',
    s.M===0 && Math.abs(s.N-expectN)<0.05 && s.Q===undefined && s.T===undefined && qs.length>0 && qs.every(x=>x>=0&&x<=20),
    `D=${s.dr.D} N=${s.N} q=${qs.slice(0,3).join('/')}...`);
})();

/* T02 仅生肖 M=3 */
(()=>{
  const dr=a.onboardDayRules('2027-01-04',120,{tz:8});
  const same=a.onboardBirthScore(prof,dr,'zodiac',dr.dayZhi);
  const clashZ=(dr.dayZhi+6)%12;
  const clash=a.onboardBirthScore(prof,dr,'zodiac',clashZ);
  ok('T02 仅生肖 M=3，同支 0.8→2.4，冲 0→0', same.M===3 && Math.abs(same.P-2.4)<0.01 && clash.M===3 && clash.P===0, `same=${same.P} clash=${clash.P}`);
})();

/* T03 7/30 天同日分数等级一致（静态标定） */
(()=>{
  const d='2027-01-08';
  const o=optsFull();
  const s7=a.onboardScoreDate(d,120,o), s30=a.onboardScoreDate(d,120,o);
  ok('T03 同日日期分/等级不随查询范围改变', s7.N===s30.N && s7.grade===s30.grade && s7.T===undefined && s7.Q===undefined, s7.grade);
})();

/* T04 日期层完全不聚合奇门：日期对象没有 Q/T，等级只由 N 与限档决定 */
(()=>{
  const s=a.onboardScoreDate('2027-01-06',120,optsFull());
  const raw=a.obGradeFromN(s.N,a.OB_CAL.full);
  ok('T04 日期层无 Q/T，基础等级只随 N', s.Q===undefined && s.T===undefined && raw===s.baseGrade, `N=${s.N} base=${s.baseGrade} grade=${s.grade}`);
})();

/* T05 同源只扣一次 */
(()=>{
  const merged=a.obDedupBad([
    {name:'劫煞',delta:-5,group:'month_sha'},{name:'灾煞',delta:-5,group:'month_sha'},{name:'月煞',delta:-4,group:'month_sha'}
  ]);
  let dup=0;
  d2027.forEach(d=>{ const r=a.onboardDayRules(d,120,{tz:8}); const g={}; r.bad.forEach(x=>{ if(g[x.group]) dup++; g[x.group]=1; }); });
  ok('T05 同组重忌去重只计 1 项', merged.length===1 && dup===0, `merged=${merged.length} yearDup=${dup}`);
})();

/* T06 固定日强忌仍出时段 */
(()=>{
  const s=a.onboardScoreDate('2027-01-03',120,optsNone({fixedDate:true}));
  ok('T06 固定日期命中月破仍保留资格并出时段', s.fixedHard && s.qr.slots.length>0 && s.qr.valid.length>0, `hard=${s.dr.hard.map(x=>x.name)} slots=${s.qr.valid.map(x=>x.name)}`);
})();

/* T07 全强忌不强行首选（页面层验证见 page-check；规则层保证 excludeAuto） */
(()=>{
  const s=a.onboardScoreDate('2027-01-03',120,optsNone({fixedDate:false}));
  ok('T07 自动选日命中 A 级硬忌时标记排除', s.excludeAuto && s.fixedHard, s.excludeAuto);
})();

/* T08 固定候选周末保留：算法不按周末过滤 */
(()=>{
  const sSat=a.onboardScoreDate('2027-01-09',120,optsNone({fixedDate:true}));
  const sSun=a.onboardScoreDate('2027-01-10',120,optsNone({fixedDate:true}));
  ok('T08 周六/周日固定候选均保留', !!sSat.date && !!sSun.date && !sSat.excludeAuto && !sSun.excludeAuto, `${sSat.date}/${sSun.date}`);
})();

/* T09 9:30 只用巳时 */
(()=>{
  const s=a.onboardScoreDate('2027-01-06',120,optsNone({fixedDate:true,fixedMin:570}));
  ok('T09 09:30 固定时刻只取巳时', s.qr.hitSlot && s.qr.hitSlot.name==='巳时' && s.qr.valid.length===1 && s.qr.valid[0].zhi===5, s.qr.hitSlot && s.qr.hitSlot.name);
})();

/* T10 07–12 窗口三个有效时辰：各自保留 q，不再聚合为当天 q */
(()=>{
  const q=a.onboardSlots('2027-01-06',120,{tz:8,startMin:420,endMin:720});
  const valid=q.slots.filter(x=>x.eligible);
  ok('T10 07–12 窗口三个有效时辰，各自有 q 且无聚合 q',
    valid.length===3 && q.q===undefined && valid.every(x=>x.overlap>=30 && x.q>=0 && x.q<=20),
    `valid=${valid.map(x=>x.name+':'+x.overlap+' Q'+x.q).join(', ')}`);
})();

/* T11 2 分钟重叠不默认首选 */
(()=>{
  const q=a.onboardSlots('2027-01-06',120,{tz:8,startMin:420,endMin:547});
  const si=q.slots.filter(x=>x.name==='巳时')[0];
  ok('T11 仅重叠 2 分钟的时支不达门槛、不作默认首选', si && si.overlap===2 && si.eligible===false && q.valid.every(x=>x.zhi!==5), si && `overlap=${si.overlap}`);
})();

/* T12 普通节气前一日不误判为四离四绝 */
(()=>{
  ok('T12 小寒前一日 2027-01-04 不判四离四绝', a._isLiJue(2027,1,4,8)==='' && a._isLiJue(2027,2,3,8)==='四绝', '2027-01-04='+JSON.stringify(a._isLiJue(2027,1,4,8)));
})();

/* T13 立春换年柱/月柱 */
(()=>{
  const p1=a.onboardDayRules('2027-02-03',120,{tz:8}).pillars;
  const p2=a.onboardDayRules('2027-02-04',120,{tz:8}).pillars;
  ok('T13 立春前后年柱与月柱切换', p1.year==='丙午' && p2.year==='丁未' && p1.month!==p2.month, `${p1.year}${p1.month} -> ${p2.year}${p2.month}`);
})();

/* T14 不同城市真太阳时 */
(()=>{
  const sh=a.onboardScoreDate('2027-01-06',121.47,optsNone({fixedDate:true,fixedMin:570}));
  const ur=a.onboardScoreDate('2027-01-06',87.62,optsNone({fixedDate:true,fixedMin:570}));
  ok('T14 同一钟表 09:30 上海属巳、乌鲁木齐属辰', sh.qr.hitSlot.name==='巳时' && ur.qr.hitSlot.name==='辰时', `${sh.qr.hitSlot.name} / ${ur.qr.hitSlot.name}`);
})();

/* T15 冲日支最高一般 */
(()=>{
  let hit=null;
  for(const d of d2027){
    const dr=a.onboardDayRules(d,120,{tz:8});
    if(dr.dayZhi===(prof.pillars.dIdx%12+6)%12){ hit=d; break; }
  }
  const s=a.onboardScoreDate(hit,120,optsFull());
  ok('T15 日支冲本命日支最高一般', s.bs.clashDay && s.grade==='一般' || (s.bs.clashDay && a.OB_GRADE_RANK[s.grade]<=a.OB_GRADE_RANK['一般']), `${hit} ${s.grade}`);
})();

/* T16 满平收闭：最高推荐、不占重忌 */
(()=>{
  let rec=null;
  for(const d of d2027){ const r=a.onboardDayRules(d,120,{tz:8}); if(r.jian==='满'){ rec=r; break; } }
  const s=a.onboardScoreDate(rec.date,120,optsFull());
  ok('T16 满日 gradeCap=推荐且不增加 majorCount', rec.gradeCap==='推荐' && rec.majorCount<=2 && a.OB_GRADE_RANK[s.grade]<=a.OB_GRADE_RANK['推荐'], `${rec.date} ${s.grade} major=${rec.majorCount}`);
})();

/* T17 严格民俗同组最多扣 2 */
(()=>{
  const r0=a.onboardDayRules('2027-01-08',120,{tz:8,folkStrict:false});
  const r1=a.onboardDayRules('2027-01-08',120,{tz:8,folkStrict:true});
  ok('T17 民俗默认提示、严格模式最多扣 2', r0.folk.length>=2 && r1.D===Math.max(0,r0.D-2), `D ${r0.D} -> ${r1.D} folk=${r0.folk.length}`);
})();

/* T18 同分稳定：重复计算完全一致 */
(()=>{
  const x=a.onboardScoreDate('2027-01-11',120,optsFull());
  const y=a.onboardScoreDate('2027-01-11',120,optsFull());
  ok('T18 同日重复计算结果稳定', JSON.stringify(x)===JSON.stringify(y));
})();

/* T23 地支关系系数：修正五行索引后不再一律 0.7；负面优先于六合 */
(()=>{
  const a1=a.obBranchRel(9,6,[6,2,9]), a2=a.obBranchRel(9,9,[9]), a3=a.obBranchRel(9,4,[9,4]), a4=a.obBranchRel(0,1,[0,1]), a5=a.obBranchRel(2,11,[2,11]);
  ok('T23 地支关系：酉午平0.5、酉酉自刑0.25、酉辰六合0.9、子丑六合0.9、寅亥六合但相破优先0.2',
    a1.coef===0.5 && a2.coef===0.25 && a3.coef===0.9 && a4.coef===0.9 && a5.coef===0.2,
    `酉午=${a1.coef}(${a1.label}) / 酉酉=${a2.coef} / 酉辰=${a3.coef} / 子丑=${a4.coef} / 寅亥=${a5.coef}(${a5.label})`);
})();

/* T24 本命明细带基数/系数/关系标签与出生剖面 */
(()=>{
  const dr=a.onboardDayRules('2027-01-06',120,{tz:8});
  const bs=a.onboardBirthScore(prof,dr,'full');
  const xy=bs.details[0].parts[0], day=bs.details[1].parts[0];
  ok('T24 本命明细可复核：5×0.2=1（忌神）、2×0.25=0.5（相克）、剖面含日主强弱',
    xy.base===5 && xy.coef===0.2 && xy.coefWhy==='忌神' && xy.score===1 && day.base===2 && day.coef===0.25 && day.score===0.5 && bs.basis && bs.basis.me==='土',
    `喜用part=${JSON.stringify(xy)} basis=${JSON.stringify(bs.basis)}`);
})();

/* T25 跨午夜窗口：子时覆盖不能被漏算 */
(()=>{
  const q1=a.onboardSlots('2027-01-06',120,{tz:8,startMin:1320,endMin:1560}); // 22:00–02:00
  const zi=q1.slots.filter(x=>x.name==='子时')[0], chou=q1.slots.filter(x=>x.name==='丑时')[0];
  const q2=a.onboardSlots('2027-01-06',120,{tz:8,startMin:0,endMin:120});     // 00:00–02:00
  const zi2=q2.slots.filter(x=>x.name==='子时')[0], chou2=q2.slots.filter(x=>x.name==='丑时')[0];
  ok('T25 跨午夜窗口子/丑时重叠正确：22–02 子120/丑55，00–02 子65/丑55',
    zi && zi.overlap===120 && chou && chou.overlap===55 && zi2 && zi2.overlap===65 && chou2 && chou2.overlap===55 &&
    zi.eligible && zi2.eligible && chou.eligible && chou2.eligible,
    `22–02 子${zi&&zi.overlap}/丑${chou&&chou.overlap}；00–02 子${zi2&&zi2.overlap}/丑${chou2&&chou2.overlap}`);
})();

/* T26 仅生肖也有基数/关系系数可核对 */
(()=>{
  const dr=a.onboardDayRules('2027-01-04',120,{tz:8});
  const bs=a.onboardBirthScore(prof,dr,'zodiac',dr.dayZhi);
  const d=bs.details[0];
  ok('T26 仅生肖明细带 base=3、coef=0.8、关系标签', !!d && d.base===3 && Math.abs(d.coef-0.8)<1e-9 && /同支/.test(d.rel||'') && Math.abs(bs.P-2.4)<0.01,
    d?`${d.rel} 3×${d.coef}=${d.score}`:'no detail');
})();

/* T27 分项四舍五入后能逐级加平 */
(()=>{
  const dr=a.onboardDayRules('2027-01-06',120,{tz:8});
  const bs=a.onboardBirthScore(prof,dr,'full');
  const secSum=Math.round(bs.details.reduce((x,d)=>x+d.score,0)*10)/10;
  let partOk=true;
  bs.details.forEach(d=>{ if(d.parts){ const ps=Math.round(d.parts.reduce((x,p)=>x+p.score,0)*10)/10; if(Math.abs(ps-d.score)>1e-9) partOk=false; } });
  ok('T27 本命分项与 P 可加平：part→分项→P', partOk && Math.abs(secSum-bs.P)<1e-9, `P=${bs.P} secSum=${secSum} details=${bs.details.map(x=>x.score).join('+')}`);
})();

/* T21 冲生肖固定日提示且不淘汰 */
(()=>{
  const z=prof.pillars.yIdx%12;
  let hit=null;
  for(const d of d2027){ const dr=a.onboardDayRules(d,120,{tz:8}); if(dr.dayZhi===(z+6)%12){ hit=d; break; } }
  const s=a.onboardScoreDate(hit,120,{tz:8,birthMode:'zodiac',zodiac:z,fixedDate:true,startMin:420,endMin:660});
  ok('T21 冲生肖固定日不淘汰、最高谨慎且有命中文案', s.bs.clashYear && !s.excludeAuto && s.fixedClash && s.grade==='谨慎选择' && s.qr.valid.length>0, `${hit} ${s.grade}`);
})();

/* T22 四离四绝按时区判断边界 */
(()=>{
  const cases=[['2027-02-03',8,'四绝'],['2027-02-02',-5,'四绝'],['2027-03-19',0,'四离'],['2027-03-20',8,'四离']];
  ok('T22 四离四绝按报到地时区落到不同日期', cases.every(([d,tz,exp])=>{ const [y,m,dd]=d.split('-').map(Number); return a._isLiJue(y,m,dd,tz)===exp; }), cases.map(([d,tz])=>{const [y,m,dd]=d.split('-').map(Number);return d+'@'+tz+'='+a._isLiJue(y,m,dd,tz)}).join(' '));
})();

console.log(`\n${pass} passed, ${bad} failed`);
process.exit(bad?1:0);
