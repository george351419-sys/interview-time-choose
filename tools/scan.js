/* 单月扫描：2026-12 共 28 天 × 12 时辰 = 336 盘，校验分数区间与马星宫位合法 */
const A = require("../algo.js");
const SLOTS=[0,2,4,6,8,10,12,14,16,18,20,22].map((h,i)=>({zhi:i,h}));
const prof=A.birthProfile(Date.UTC(1990,1,13,7,30),120.0);
let bad=0,n=0;
for(let d=1;d<=28;d++) for(const s of SLOTS){
  const ms=Date.UTC(2026,11,d,s.h-8,30);
  const r=A.scoreMoment(ms,120.0,{bias:0,light:false,role:"lead",weights:A.sceneWeights("remote","lead","cap",[]),dirPal:null,xiyong:prof.xiyong,me:prof.me,strong:prof.strong});
  n++;
  if(r.score<30||r.score>94){bad++;console.log("score",d,s.h,r.score);}
  const f=r.detail.facts;
  if(f.maPal!=null&&![1,2,3,4,6,7,8,9].includes(f.maPal)){bad++;console.log("maPal",f.maPal);}
  if(f.dingPal!=null&&![1,2,3,4,6,7,8,9].includes(f.dingPal)){bad++;console.log("dingPal",f.dingPal);}
  if(f.maZhi&&!A.ZHI.includes(f.maZhi)){bad++;console.log("maZhi",f.maZhi);}
  if(f.dingZhi&&!A.ZHI.includes(f.dingZhi)){bad++;console.log("dingZhi",f.dingZhi);}
}
console.log("scanned",n,"bad",bad);
process.exit(bad?1:0);
