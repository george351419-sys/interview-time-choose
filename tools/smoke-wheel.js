/* 冒烟：校验出生滚筒（含分钟列）与配偶滚筒在各场景正常渲染、无残留 date 输入 */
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

for (const scene of ["house","bridal","interview","grave"]) {
  const S = sandbox.S;
  S.scene = scene; S.method = (scene==="interview") ? "qimen" : "general";
  S.members = [{role:"spouse",zhi:"",date:"",time:""}];
  sandbox.render(true);
  const h = VIEW.innerHTML;
  const hostWheels = (h.match(/data-birth="year" data-target="host"/g)||[]).length;
  const spWheels = (h.match(/data-birth="year" data-target="spouse"/g)||[]).length;
  const minuteCols = (h.match(/data-birth="minute"/g)||[]).length;
  const oldDateInput = h.includes("f-sp-date");
  const parentMonth = (h.match(/data-birth="month" data-target="parent1"/g)||[]).length + (h.match(/data-birth="month" data-target="parent2"/g)||[]).length;
  const parentDay = (h.match(/data-birth="day" data-target="parent1"/g)||[]).length + (h.match(/data-birth="day" data-target="parent2"/g)||[]).length;
  console.log(`-- ${scene}: host=${hostWheels} spouse=${spWheels} minute=${minuteCols} oldDateInput=${oldDateInput} parentMonth=${parentMonth} parentDay=${parentDay}`);
  if (scene==="house"){
    check("house 户主滚筒存在", hostWheels===1);
    check("house 配偶滚筒存在", spWheels===1);
    check("house 分钟列存在(2 组)", minuteCols===2);
    check("配偶旧 date 输入已移除", !oldDateInput);
    check("父母月日滚筒存在(各 2 列)", parentMonth===2 && parentDay===2);
  } else if (scene==="bridal"){
    check("嫁娶父母月日滚筒存在(各 2 列)", parentMonth===2 && parentDay===2);
  } else {
    check(scene+" 无配偶滚筒(非入宅)", spWheels===0);
  }
  check(scene+" 结果卡片无 undefined 文案", !h.includes("undefined"));
}

const S = sandbox.S;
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

console.log(bad?("BAD "+bad):"SMOKE_OK");
process.exit(bad?1:0);
