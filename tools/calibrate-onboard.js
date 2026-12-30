/* 入职择时 V1.0 分模式标定：2027-01-01 ~ 2031-12-31，日课 + 可用本命，非时辰分 N 的 P20/P50/P85。
   为可复算，固定 12 个代表性出生剖面（跨四季/十二生肖样本），各模式池化取样。
   运行：node tools/calibrate-onboard.js */
const a = require('../algo.js');
const profiles = [
  ['1990-02-13','15:30'],['1985-04-08','09:10'],['1988-06-21','12:20'],['1992-08-15','07:40'],
  ['1995-10-02','18:00'],['1982-12-11','11:30'],['1998-03-05','08:15'],['1979-05-19','20:10'],
  ['1993-07-27','06:50'],['1986-09-09','14:45'],['1991-11-23','22:30'],['1997-01-30','10:05']
].map(([d,t])=>{
  const [y,m,dd]=d.split('-').map(Number), [hh,mm]=t.split(':').map(Number);
  return a.birthProfile(Date.UTC(y,m-1,dd,hh-8,mm),120,8);
});
const dates=[];
for(let y=2027;y<=2031;y++){
  for(let m=1;m<=12;m++){
    const dim=new Date(Date.UTC(y,m,0)).getUTCDate();
    for(let d=1;d<=dim;d++) dates.push(`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`);
  }
}
const vals={none:[],zodiac:[],full:[]};
for(const d of dates){
  const dr=a.onboardDayRules(d,120,{tz:8});
  const n0=80*dr.D/50;
  vals.none.push(n0);
  for(const prof of profiles){
    const z=prof.pillars.yIdx%12;
    const bz=a.onboardBirthScore(prof,dr,'zodiac',z);
    vals.zodiac.push(80*(dr.D+bz.P)/(50+bz.M));
    const bf=a.onboardBirthScore(prof,dr,'full');
    vals.full.push(80*(dr.D+bf.P)/(50+bf.M));
  }
}
function q(arr,p){ const s=arr.slice().sort((x,y)=>x-y); const i=(s.length-1)*p; const lo=Math.floor(i), hi=Math.ceil(i); return Math.round((s[lo]+(s[hi]-s[lo])*(i-lo))*10)/10; }
for(const k of Object.keys(vals)) console.log(k, 'n='+vals[k].length, 'P20/P50/P85=', q(vals[k],.2), q(vals[k],.5), q(vals[k],.85), 'min/max', q(vals[k],0), q(vals[k],1));
