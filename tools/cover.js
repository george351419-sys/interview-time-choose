/* 覆盖回归：6 角色 × 2 形式 × 4 议题 × 5 天 × 12 时辰 = 2880 盘
   校验：六因子分 0–100、总分 30–94、我宫/对方宫合法 */
const A = require("../algo.js");
const roles=["hr","lead","peer","exec","pay","group"], forms=["remote","onsite"], topics=["cap","fit","will","pay"];
const prof=A.birthProfile(Date.UTC(1990,1,13,7,30),120.0);
const PAL=[1,2,3,4,6,7,8,9];
let bad=0,n=0;
for(const role of roles) for(const form of forms) for(const topic of topics) for(let d=1;d<=5;d++) for(let zhi=0;zhi<12;zhi++){
  const h=zhi*2;
  const ms=Date.UTC(2026,11,d,h-8,30);
  const r=A.scoreMoment(ms,120.0,{bias:0,light:false,role,weights:A.sceneWeights(form,role,topic,[]),dirPal:null,xiyong:prof.xiyong,me:prof.me,strong:prof.strong});
  n++;
  for(const key of ["mine","other"]) for(const k in r.detail[key].f){const v=r.detail[key].f[k]; if(v<0||v>100){bad++;console.log("factor",key,k,v);}}
  if(r.score<30||r.score>94){bad++;console.log("score",role,form,topic,d,zhi,r.score);}
  if(!PAL.includes(r.detail.myPal)||!PAL.includes(r.detail.fuPal)){bad++;console.log("pal",r.detail.myPal,r.detail.fuPal);}
}
console.log("n",n,"bad",bad);
process.exit(bad?1:0);
