/* 冒烟：校验出生滚筒经弹窗打开后渲染、触发按钮在位、无残留 date 输入 */
const fs = require("fs"), vm = require("vm");
const html = fs.readFileSync(__dirname + "/../index.html", "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/g).pop().replace(/<\/?script>/g, "");

const VIEW = { innerHTML: "" };
const sandbox = {
  window: { scrollTo(){}, addEventListener(){} },
  document: { getElementById(id){ return id==="view" ? VIEW : null; }, querySelectorAll(){ return []; }, createElement(){ return { click(){}, classList:{add(){}}, style:{} }; } },
  location: { hash:"" },
  localStorage: { _d:{}, getItem(k){return this._d[k]||null;}, setItem(k,v){this._d[k]=v;}, removeItem(k){delete this._d[k];} },
  console, Date, Math, JSON, Number, String, Array, Object, isNaN, parseInt, parseFloat
};
sandbox.global = sandbox;
vm.createContext(sandbox);
vm.runInContext(script, sandbox);

let bad = 0;
function check(name, cond){ console.log((cond?"ok ":"BAD ")+name); if(!cond) bad++; }

const S = sandbox.S;
function openModal(target){ const o=sandbox.birthTarget(target); S.modal={target:target,date:o.date,time:o.time,city:o.city,cal:o.cal,lunar:o.lunar?JSON.parse(JSON.stringify(o.lunar)):null}; sandbox.render(true); return VIEW.innerHTML; }
function closeModal(){ S.modal=null; sandbox.render(true); }

for (const scene of ["house","bridal","interview","grave"]) {
  S.scene = scene; S.method = (scene==="interview") ? "qimen" : "general";
  S.members = [{role:"spouse",zhi:"",date:"",time:"",city:"",cal:"solar",lunar:null}];
  S.parentBirth = [];
  sandbox.render(true);
  const h = VIEW.innerHTML;
  const triggers = (h.match(/birth-trigger/g)||[]).length;
  check(scene+" 生日触发按钮在位", scene==="grave" ? triggers===0 : triggers>=1);
  check(scene+" 结果卡片无 undefined 文案", !h.includes("undefined"));
}

/* house：弹窗内户主滚筒含年/分钟列 */
S.scene="house"; S.method="general"; S.modal=null;
let h=openModal("host");
check("户主弹窗滚筒年列", /data-birth="year" data-target="host"/.test(h));
check("户主弹窗滚筒分钟列", /data-birth="minute" data-target="host"/.test(h));
closeModal();
h=openModal("spouse");
check("配偶弹窗滚筒年列", /data-birth="year" data-target="spouse"/.test(h));
check("配偶弹窗分钟列", /data-birth="minute" data-target="spouse"/.test(h));
closeModal();
h=openModal("parent1");
check("父母弹窗月日滚筒", /data-birth="month" data-target="parent1"/.test(h) && /data-birth="day" data-target="parent1"/.test(h));
closeModal();

/* 无生日时生肖选择器在位；填生日后显示推算生肖 */
S.birthDate=""; S.birthTime=""; S.hostZhi="";
sandbox.render(true);
check("未填生日显示户主生肖选择器", !!VIEW.innerHTML.match(/id="f-host"/));
S.birthDate="1990-02-13"; S.birthTime="16:00";
sandbox.render(true);
check("填生日后隐藏生肖选择器", !VIEW.innerHTML.match(/id="f-host"/));
check("填生日后显示推算生肖", VIEW.innerHTML.includes("由生日推算"));

const t = sandbox.birthTarget("spouse");
sandbox.writeBirthTo(t, 1992, 6, 15, 8, 40);
check("配偶写回 date", S.members[0].date==="1992-06-15");
check("配偶写回 time(分钟)", S.members[0].time==="08:40");
const p = sandbox.partsOf(S.members[0].date, S.members[0].time);
check("partsOf 解析分钟", p.mi===40 && p.h===8 && p.d===15);

sandbox.writeBirthTo(sandbox.birthTarget("host"), 1990, 2, 13, 16, 5);
check("户主写回 birthDate", S.birthDate==="1990-02-13");
check("户主写回 birthTime(分钟)", S.birthTime==="16:05");

sandbox.writeBirthTo(sandbox.birthTarget("parent1"), 1990, 6, 15, 15, 0);
sandbox.writeBirthTo(sandbox.birthTarget("parent2"), 1990, 12, 31, 15, 0);
check("父母生日写回(年占位)", S.parentBirth[0]==="1990-06-15" && S.parentBirth[1]==="1990-12-31");
const mm = sandbox._birthMMDD(S.parentBirth);
check("_birthMMDD 仅取月日", mm[0]==="06-15" && mm[1]==="12-31");

/* 农历/公历互转往返一致 */
const lp = sandbox.lunarFromDate(1990,2,13);
const bs = sandbox.lunarToSolar(lp.year,lp.month,lp.day,lp.leap);
check("农历转公历往返一致", bs && bs.y===1990 && bs.m===2 && bs.d===13);
/* 弹窗内城市选择器在位 */
S.modal=null; const mh=openModal("host");
check("生日弹窗含出生城市", mh.includes('id="modal-city"'));
check("弹窗含阳历/农历切换", mh.includes('data-cal="solar"') && mh.includes('data-cal="lunar"'));
closeModal();

console.log(bad?("BAD "+bad):"SMOKE_OK");
process.exit(bad?1:0);
