/* 校验：不同城市下，时辰标签的钟表时间与该时辰真太阳中点一致 */
const A=require("../algo.js");
const lon={ "北京":116.41, "张掖":100.45, "上海":121.47, "基准120°":120 };
function pad2(n){return (n<10?"0":"")+n}
for(const [city,l] of Object.entries(lon)){
  const out=[];
  for(const [zhi,h] of [[0,0],[4,8],[11,22]]){
    const ms=A.slotMoment(2026,12,4,h,l);
    const bj=new Date(ms+8*3600e3);
    const mid=bj.getUTCHours()*60+bj.getUTCMinutes();
    const f=t=>{t=((t%1440)+1440)%1440;return pad2(Math.floor(t/60))+":"+pad2(t%60)};
    // 反算真太阳，确认落在该时辰中点
    const ts=new Date(A.toTrueSolar? ms: ms); // toTrueSolar 未导出，用四柱核对
    const p=A.fourPillars(ms,l);
    out.push(zhi+"时 钟表"+f(mid-60)+"–"+f(mid+60)+" 时柱"+p.hour+"("+p.trueSolar.h+":"+pad2(p.trueSolar.min)+"真太阳)");
  }
  console.log(city, out.join(" | "));
}
