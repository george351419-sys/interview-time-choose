/* 边界：找旬首落中5的时局，验证伏吟/反吟按寄宫判定；找癸落巽4的击刑 */
const A=require("../algo.js");
const prof=A.birthProfile(Date.UTC(1990,1,13,7,30),120.0);
let n5=0,ji=0;
for(let d=1;d<=120;d++) for(let h=0;h<12;h++){
  const ms=new Date(Date.UTC(2026,11,1,h*2-8,0)).getTime()+d*86400000;
  const r=A.scoreMoment(ms,120.0,{bias:0,light:false,role:"lead",weights:A.sceneWeights("remote","lead","cap",[]),dirPal:null,xiyong:prof.xiyong,me:prof.me,strong:prof.strong});
  const q=r.qimen,f=r.detail.facts;
  if(q.fuPalace===5){ n5++; if(n5<=3) console.log("fuPalace5",new Date(ms).toISOString().slice(0,16),"tianFu",q.tianFuPalace,"fuyin",f.fuyin,"fanyin",f.fanyin,"jixingMine",f.jixingMine); }
  for(const k in q.tianStems){ if(q.tianStems[k]==="癸" && +k===4) ji++; }
}
console.log("fuPalace5 cases",n5,"癸在巽4 盘数",ji);
