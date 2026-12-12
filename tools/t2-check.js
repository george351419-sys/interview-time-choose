var fs=require("fs");var html=fs.readFileSync(__dirname+"/../index.html","utf8");
var m=html.match(/<script>([\s\S]*?)<\/script>/g);var code=m[m.length-1].replace(/<\/?script>/g,"");
var ctx=new Proxy({},{get:function(t,k){return function(){return ctx;};},set:function(){return true;}});
function el(){return {innerHTML:"",value:"",style:{},classList:{add:function(){},remove:function(){},toggle:function(){}},querySelectorAll:function(){return[]},appendChild:function(){},getContext:function(){return ctx;},width:0,height:0,toDataURL:function(){return "";}};}
global.window={scrollTo:function(){},addEventListener:function(){}};global.document={getElementById:function(){return el()},querySelectorAll:function(){return[]},createElement:function(){return el()},body:{appendChild:function(){}}};global.location={hash:""};global.localStorage={getItem:function(){return null},setItem:function(){}};global.setTimeout=function(){};global.clearTimeout=function(){};
eval(code+"\n;global.S=S;global.evalDay=evalDay;");
var S=global.S; S.scene="house"; S.method="general";
S.hostZhi=""; S.familyZhi=[]; S.childZhi=[]; S.members=[{role:"spouse",zhi:"",date:"",time:""}];
S.sitDir=""; S.sitMount=""; S.houseAct="入宅"; S.optXiu=false; S.optFolk=true;
S.brideZhi=""; S.groomZhi=""; S.brideBirth={date:"",time:"",city:""}; S.groomBirth={date:"",time:"",city:""};
global._dayCache={};
var rows=evalDay("2026-12-12",120,false,null);
var vals=[];
rows.forEach(function(r){ var h=r.gDetail&&r.gDetail.hour; if(h&&h.T2>0) console.log(r.slot.name, "T2", h.T2, "bT2", h.bT2, "det", JSON.stringify(h.T2d)); vals.push(h?h.T2:0); });
console.log("max T2", Math.max.apply(null,vals));
// blend 模式 bT2(/15) 与 T5(/45) 核对
S.method="blend"; global._dayCache={};
var rows2=evalDay("2026-12-12",120,false,null);
console.log("blend max bT2(/15)", Math.max.apply(null,rows2.map(function(r){return r.gDetail&&r.gDetail.hour?r.gDetail.hour.bT2:0;})));
console.log("blend max T5(/45)", Math.max.apply(null,rows2.map(function(r){return r.gDetail&&r.gDetail.hour?r.gDetail.hour.T5:0;})));
