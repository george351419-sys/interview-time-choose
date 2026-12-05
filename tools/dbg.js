/* 复现 2026-12-04 辰时（北京 08:30 = UTC 00:30）盘面 */
const A = require("../algo.js");
const prof = A.birthProfile(Date.UTC(1990,1,13,7,30),120.0);
const r = A.scoreMoment(Date.UTC(2026,11,4,0,30),120.0,{bias:0,light:false,role:"lead",weights:A.sceneWeights("remote","lead","cap",[]),dirPal:null,xiyong:prof.xiyong,me:prof.me,strong:prof.strong});
const p=r.pillars,q=r.qimen;
console.log("四柱",p.year,p.month,p.day,p.hour,"|",q.term,q.yuan,q.yinYang+q.ju+"局");
console.log("值符",q.fuStar,"落",r.detail.myPal,"值使",q.fuDoor,"空亡",q.kongDayZhi,"伏吟",r.detail.facts.fuyin);
console.log("score",r.score,"hardAdj",r.calc.hardAdj,"我宫",r.detail.myPal,r.detail.mine.notes.join(","),"| 对方",r.detail.fuPal,r.detail.other.notes.join(","));
