/* Capas e fundos: pilha/grade, revelar ao pousar o mouse e painel de pré-visualização. */
(function(){
"use strict";
var $=function(s){return document.querySelector(s)};
function ls(k,d){try{var v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}}
function lset(k,v){try{localStorage.setItem(k,v)}catch(e){}}
var mode=ls("bp_cvw","stack"),prevOn=ls("bp_prev","1")!=="0",cur=null,dwellT=null,clearT=null,DWELL=320,layT=null;
function grid(){return $("#cg")}
function isLand(){var g=grid();return !!g&&g.classList.contains("gbg")}

/* ---- pilha em cascata: colunas calculadas e primeira linha sem sobreposição ---- */
function layout(){
  var g=grid();if(!g)return;
  var w=g.clientWidth||600,min=isLand()?240:150,gap=14,cols=Math.max(1,Math.floor((w+gap)/(min+gap)));
  g.style.setProperty("--cols",cols);
  [].forEach.call(g.children,function(c,i){c.classList.toggle("fr",i<cols)})}
function lazyLayout(){clearTimeout(layT);layT=setTimeout(layout,40)}
function extra(){return mode==="stack"?" stack":""}

/* ---- revelar ao pousar o mouse ---- */
function setPeek(d){
  var g=grid();if(!g)return;
  [].forEach.call(g.querySelectorAll(".gi.peek"),function(x){x.classList.remove("peek")});
  if(d){d.classList.add("peek");g.classList.add("peeking")}else g.classList.remove("peeking")}
function enter(d,e){
  if(e&&e.pointerType==="touch")return;
  clearTimeout(clearT);clearTimeout(dwellT);
  var wait=grid().classList.contains("peeking")?110:DWELL;
  dwellT=setTimeout(function(){setPeek(d)},wait)}
function leave(){clearTimeout(dwellT);clearT=setTimeout(function(){setPeek(null)},90)}

/* ---- pré-visualização ---- */
function framePos(){
  var f=$("#cp-img");if(!f||!cur||cur._k==="cover")return;
  var v=+($("#bgpos")?$("#bgpos").value:50),land=isLand();
  f.style.objectPosition=land?"center "+v+"%":v+"% center"}
function showPrev(d){
  var it=d._it,k=d._k,img=$("#cp-img"),fr=$("#cp-frame");
  $("#cp-empty").hidden=true;fr.hidden=false;
  fr.className="cpframe "+(k==="cover"?"cv":(isLand()?"ls":"pt"));
  $("#cp-s").textContent=(d._src==="SteamGridDB"?"SteamGridDB":"IGDB / Twitch")+" · "+(k==="cover"?"capa":(isLand()?"fundo de paisagem":"fundo de retrato"));
  $("#cp-meta").textContent="Carregando em alta resolução…";
  $("#cp-use").disabled=false;$("#cp-use").textContent="Usar esta imagem";
  img.src=it.t;framePos();
  var big=new Image();
  big.onload=function(){if(cur!==d)return;img.src=it.u;$("#cp-meta").textContent=big.naturalWidth+" × "+big.naturalHeight+" px"};
  big.onerror=function(){if(cur===d)$("#cp-meta").textContent="Prévia em baixa resolução"};
  big.src=it.u;
  $("#cprev").classList.add("show")}
function select(d){
  if(cur)cur.classList.remove("sel");cur=d;d.classList.add("sel");showPrev(d)}
function clearPrev(){
  if(cur)cur.classList.remove("sel");cur=null;
  var e=$("#cp-empty"),f=$("#cp-frame");if(e)e.hidden=false;if(f)f.hidden=true;
  var m=$("#cp-meta");if(m)m.textContent="";var u=$("#cp-use");if(u)u.disabled=true;
  var s=$("#cp-s");if(s)s.textContent="";var p=$("#cprev");if(p)p.classList.remove("show")}

/* ---- ganchos usados pelo código principal ---- */
function item(d,it,src,k){
  d._it=it;d._src=src;d._k=k;
  var apply=d._apply=d.onclick;
  d.onclick=function(e){if(prevOn)select(d);else apply.call(d,e)};
  d.ondblclick=function(){if(prevOn)apply.call(d)};
  d.addEventListener("pointerenter",function(e){enter(d,e)});
  d.addEventListener("pointerleave",leave)}
function reset(){setPeek(null);clearPrev()}
function picked(err){
  var m=$("#cp-meta"),u=$("#cp-use");if(!m||!cur)return;
  if(err){m.textContent="Falhou ao baixar: "+err;u.disabled=false;u.textContent="Tentar de novo";return}
  m.textContent="✓ Imagem escolhida";u.textContent="Escolhida ✓";u.disabled=true}

/* ---- controles ---- */
function applyMode(){
  var g=grid();if(!g)return;
  g.classList.toggle("stack",mode==="stack");
  [].forEach.call(document.querySelectorAll("#cvw button"),function(b){b.classList.toggle("on",b.dataset.v===mode)});
  layout()}
function applyPrev(){
  var b=$("#cbody");if(b)b.classList.toggle("prev",prevOn);
  var c=$("#cpv");if(c)c.checked=prevOn;
  if(!prevOn)clearPrev();
  setTimeout(layout,80)}
function init(){
  if(!$("#cbody"))return;
  [].forEach.call(document.querySelectorAll("#cvw button"),function(b){b.onclick=function(){mode=b.dataset.v;lset("bp_cvw",mode);applyMode()}});
  $("#cpv").onchange=function(){prevOn=this.checked;lset("bp_prev",prevOn?"1":"0");applyPrev()};
  $("#cp-use").onclick=function(){if(cur&&cur._apply){$("#cp-meta").textContent="Baixando imagem…";$("#cp-use").disabled=true;cur._apply.call(cur)}};
  $("#cp-back").onclick=function(){$("#cprev").classList.remove("show")};
  var bp=$("#bgpos");if(bp)bp.addEventListener("input",framePos);
  var ol=$("#ol"),op=$("#op");[ol,op].forEach(function(b){if(b)b.addEventListener("click",function(){setTimeout(framePos,0)})});
  var sc=$("#cleft");if(sc)sc.addEventListener("scroll",function(){setPeek(null)},{passive:true});
  if(window.ResizeObserver&&sc)new ResizeObserver(lazyLayout).observe(sc);
  window.addEventListener("resize",lazyLayout);
  applyMode();applyPrev()}

window.IMGP={item:item,layout:layout,reset:reset,extra:extra,picked:picked,apply:applyMode};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
