/* Navegação lateral (compacta e expandida), páginas e Settings. Etapa 1. */
(function(){
"use strict";
var $=function(s){return document.querySelector(s)};
var COMP=76,EXP=244,PAD=16;
var w=0,raf=0,cur="home",D=null,sup=false;
var side=$("#side"),scrim=$("#scrim"),edge=$("#edge");
var rmo=false;try{rmo=matchMedia("(prefers-reduced-motion: reduce)").matches}catch(e){}
try{window.bpFx=localStorage.getItem("bp_fx")!=="0"}catch(e){window.bpFx=true}
window.bpPage="home";
try{window.bpVer=(window.Native&&Native.version())||"alpha0.0.15"}catch(e){window.bpVer="alpha0.0.15"}
var vEl=$("#ver");if(vEl)vEl.textContent=window.bpVer;
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}

/* ---- painel: largura controlada (0 = fechado, 76 = só ícones, 244 = completo) ---- */
function setW(x){w=Math.max(0,Math.min(EXP,x));
  side.style.width=w+"px";side.style.visibility=w>1?"visible":"hidden";
  var iw=Math.max(0,w-PAD*2);side.style.setProperty("--iw",iw+"px");side.style.setProperty("--ex",Math.min(10,iw/4.4)+"px");
  side.style.setProperty("--lab",String(Math.max(0,Math.min(1,(w-COMP)/(EXP-COMP)))));
  side.classList.toggle("exp",w>(COMP+EXP)/2);
  scrim.style.opacity=String(Math.min(1,w/EXP)*0.55);
  scrim.style.pointerEvents=w>4?"auto":"none";
  edge.style.display=w>4?"none":"block"}
function tween(to){cancelAnimationFrame(raf);var from=w;
  if(rmo||window.bpReduce||from===to){setW(to);return}
  var t0=performance.now(),d=Math.max(160,Math.min(320,Math.abs(to-from)*1.5));
  (function step(t){var k=Math.min(1,(t-t0)/d);k=1-Math.pow(1-k,3);setW(from+(to-from)*k);if(k<1)raf=requestAnimationFrame(step)})(t0)}
function openM(){tween(EXP)}
function closeM(){tween(0)}
function toggleM(){if(w>4)closeM();else openM()}
function expandToggle(){tween(w>=EXP-2?COMP:EXP)}

/* ---- gesto: acompanha o dedo em tempo real ---- */
function pd(e){if(e.pointerType==="mouse"&&e.button!==0)return;cancelAnimationFrame(raf);
  D={id:e.pointerId,x0:e.clientX,y0:e.clientY,w0:w,on:false,fe:e.currentTarget===edge,h:[[performance.now(),e.clientX]]};
  if(D.fe){D.on=true;try{e.currentTarget.setPointerCapture(e.pointerId)}catch(x){}}}
function pm(e){if(!D||e.pointerId!==D.id)return;
  var dx=e.clientX-D.x0,dy=e.clientY-D.y0;
  if(!D.on){if(Math.abs(dx)<8&&Math.abs(dy)<8)return;
    if(Math.abs(dy)>Math.abs(dx)){D=null;return}
    D.on=true;try{e.currentTarget.setPointerCapture(e.pointerId)}catch(x){}}
  sup=true;D.h.push([performance.now(),e.clientX]);if(D.h.length>6)D.h.shift();
  setW(D.fe?e.clientX:D.w0+dx)}
function pu(e){if(!D||e.pointerId!==D.id)return;
  var d=D;D=null;if(!d.on)return;
  var now=performance.now(),h=d.h.filter(function(s){return now-s[0]<100}),v=0;
  if(h.length>1)v=(h[h.length-1][1]-h[0][1])/Math.max(1,h[h.length-1][0]-h[0][0]);
  var t;
  if(w<44)t=0;
  else if(w>=EXP*0.8||(v>0.9&&w>COMP*0.6))t=EXP;
  else if(v<-0.9)t=0;
  else t=COMP;
  tween(t);setTimeout(function(){sup=false},60)}
[edge,side,scrim].forEach(function(el){
  el.addEventListener("pointerdown",pd);el.addEventListener("pointermove",pm);
  el.addEventListener("pointerup",pu);el.addEventListener("pointercancel",pu)});
[side,scrim].forEach(function(el){el.addEventListener("click",function(e){if(sup){e.stopImmediatePropagation();e.preventDefault()}},true)});
scrim.addEventListener("click",closeM);
$("#sidetg").addEventListener("click",expandToggle);
[].forEach.call(document.querySelectorAll("#side .it"),function(b){b.addEventListener("click",function(){go(b.dataset.p);closeM()})});
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("#navbtn,[data-menu]");if(b)toggleM()});

/* ---- páginas ---- */
function go(p){cur=p;window.bpPage=p;if(window.Ach&&Ach.closeGame)Ach.closeGame(true);if(window.Hub&&Hub.close)Hub.close(true);
  document.body.dataset.page=p;document.body.classList.toggle("onpage",p!=="home");
  [].forEach.call(document.querySelectorAll("#side .it"),function(b){var on=b.dataset.p===p;b.classList.toggle("on",on);if(on)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});
  [["ach","achievements"],["set","settings"]].forEach(function(k){var e=$("#pg-"+k[0]),on=p===k[1];e.classList.toggle("show",on);e.setAttribute("aria-hidden",on?"false":"true")});
  if(p==="achievements")renderAch();
  if(p==="settings")renderSet()}
function games(){try{return JSON.parse(localStorage.getItem("bp_games")||"[]")}catch(e){return[]}}

function renderAch(){if(window.Ach)Ach.render()}

function renderSet(){if(window.Settings)Settings.render()}
try{new MutationObserver(function(){var m=$("#msheet");if(m&&!m.classList.contains("open")&&cur==="settings")renderSet()}).observe($("#msheet"),{attributes:true,attributeFilter:["class"]})}catch(e){}

/* ---- botão voltar (Esc, botão do mouse ou B do controle) ---- */
window.onBack=function(){
  var ids=["vsheet","rsheet","asheet","csheet","lsheet","msheet","sheet"];
  for(var i=0;i<ids.length;i++){var e=document.getElementById(ids[i]);if(e&&e.classList.contains("open")){e.classList.remove("open");return true}}
  if(w>4){closeM();return true}
  if(window.Hub&&Hub.back&&Hub.back())return true;
  if(window.Ach&&Ach.back&&Ach.back())return true;
  if(cur!=="home"){go("home");return true}
  return false};

setW(0);go(window.bpStart==="achievements"||window.bpStart==="settings"?window.bpStart:"home");
})();
