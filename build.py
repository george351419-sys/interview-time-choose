import re, sys

tpl = open('template.html', encoding='utf-8').read()
algo = open('algo.js', encoding='utf-8').read().split('/* ---------- 导出 ---------- */')[0]
out = tpl.replace('/*__ALGO__*/', algo)
open('index.html', 'w', encoding='utf-8').write(out)

script = re.findall(r'<script>(.*?)</script>', out, re.S)[-1]
stub = """
global.window={scrollTo:function(){},addEventListener:function(){}};
var _v={innerHTML:""};
global.document={getElementById:function(id){return id==="view"?_v:null;},querySelectorAll:function(){return [];},createElement:function(){return {click:function(){}}}};
global.location={hash:""};
var _ls={};
global.localStorage={getItem:function(k){return _ls[k]||null;},setItem:function(k,v){_ls[k]=v;},removeItem:function(k){delete _ls[k];}};
"""
tail = """
S.date="2026-12-03"; S.dateEnd="2026-12-05"; S.timeMode="range";
["input","light","pro","result","card","history"].forEach(function(r){
  location.hash="#/"+r;
  try{render();console.log(r,"OK");}catch(e){console.log(r,"ERR",e.message);}
});
console.log("range rows", collectRows(false).length, "rangeLabel", rangeLabel());
S.timeMode="fixed"; S.dateEnd=""; S.cands=[{date:"2026-12-05",zhi:4},{date:"2026-12-06",zhi:10}];
render();
console.log("cand rows", collectRows(false).length, "candLabel", rangeLabel());
location.hash="#/light";render();
var t=_v.innerHTML.replace(/<[^>]+>/g,"|").replace(/[|]+/g,"|");
console.log(t.slice(0,300));
"""
open('/tmp/test_page.js', 'w', encoding='utf-8').write(stub + script + tail)
print("built size:", len(out))
