/* VORTEX — carrossel 3D configurável (Home e prévia das configurações).
   CF.cfg() lê a configuração; CF.set(chave, valor) altera e salva; CF.create(el) cria um carrossel. */
(function(){
"use strict";
var KEY="bp_cf";

/* ---------- configuração ---------- */
var LAYOUT={enabled:true,size:100,selScale:112,sideScale:84,scaleFall:8,gap:14,step:58,angle:32,depth:150,persp:1100,align:70,lift:0,visible:4,
  sideOp:66,fade:12,dim:24,blurFar:0,
  refl:true,reflI:34,reflL:40,reflO:2,floor:true,floorGlow:40,floorGloss:30,
  shine:20,shineAngle:115,shineSweep:true,
  ringW:3,ringColor:"white",glowI:100,glowS:30,
  hold:55,repeat:70,intro:true};
var TRANS={
  ghost:{label:"Fantasma em cascata",desc:"As capas ficam translúcidas, se juntam e se abrem (como no vídeo)",dur:260,speed:100,ease:"expo",bounce:35,stagger:0,ghost:55,compress:45,spin:8,hop:0,pulse:0,mblur:0},
  glide:{label:"Deslizar",desc:"Movimento limpo e suave",dur:420,speed:100,ease:"out",bounce:35,stagger:0,ghost:0,compress:0,spin:0,hop:0,pulse:0,mblur:0},
  deck:{label:"Baralho",desc:"As capas se empilham e se espalham",dur:480,speed:100,ease:"inout",bounce:35,stagger:0,ghost:22,compress:85,spin:0,hop:0,pulse:6,mblur:0},
  flip:{label:"Giro 3D",desc:"As capas giram enquanto passam",dur:520,speed:100,ease:"out",bounce:35,stagger:0,ghost:10,compress:8,spin:70,hop:0,pulse:0,mblur:2},
  bounce:{label:"Elástico",desc:"Chega com salto e balanço",dur:700,speed:100,ease:"spring",bounce:80,stagger:0,ghost:0,compress:0,spin:0,hop:34,pulse:8,mblur:0},
  wave:{label:"Onda",desc:"Cada capa se move com um pequeno atraso",dur:640,speed:100,ease:"out",bounce:35,stagger:90,ghost:8,compress:0,spin:0,hop:22,pulse:0,mblur:0},
  zoom:{label:"Foco",desc:"Zoom no jogo escolhido com desfoque rápido",dur:400,speed:100,ease:"expo",bounce:35,stagger:0,ghost:28,compress:0,spin:0,hop:0,pulse:22,mblur:6},
  cut:{label:"Corte rápido",desc:"Quase instantâneo",dur:90,speed:100,ease:"linear",bounce:35,stagger:0,ghost:0,compress:0,spin:0,hop:0,pulse:0,mblur:0}};
var TKEYS=["dur","speed","ease","bounce","bz","stagger","ghost","compress","spin","hop","pulse","mblur"];
var STYLES={
  padrao:{label:"Padrão (vídeo)",d:{}},
  classico:{label:"Cover Flow clássico",d:{angle:62,depth:260,persp:1000,gap:2,step:20,sideScale:90,sideOp:100,fade:6,dim:30,visible:6,reflI:44,reflL:46,align:60,selScale:118}},
  plano:{label:"Plano (clássico)",d:{angle:0,depth:0,persp:1600,gap:7,step:108,sideScale:88,scaleFall:0,sideOp:72,fade:0,dim:0,visible:7,refl:false,floor:false,shine:0,align:0,selScale:114,glowS:28}},
  cinema:{label:"Cinema",d:{selScale:126,sideScale:78,angle:54,depth:340,persp:900,gap:10,step:30,sideOp:52,dim:48,fade:16,visible:4,reflI:50,reflL:54,floorGloss:60,floorGlow:55,lift:10}},
  pilha:{label:"Pilha 3D",d:{angle:48,depth:120,gap:-6,step:14,sideScale:86,sideOp:88,fade:8,dim:30,visible:7,reflI:30,align:80}},
  minimal:{label:"Minimalista",d:{angle:16,depth:60,gap:10,step:46,sideOp:60,dim:18,refl:false,floor:false,shine:0,glowI:35,glowS:18,ringW:2,visible:4}}};
var LKEYS=Object.keys(LAYOUT).filter(function(k){return["enabled","hold","repeat","intro"].indexOf(k)<0});
var DEF=assign({},LAYOUT,TRANS.ghost,{tType:"ghost",bz:[.22,1,.36,1],style:"padrao"});
function assign(t){for(var i=1;i<arguments.length;i++){var s=arguments[i];for(var k in s)if(Object.prototype.hasOwnProperty.call(s,k))t[k]=s[k]}return t}
function load(){var s={};try{s=JSON.parse(localStorage.getItem(KEY)||"{}")}catch(e){}var c=assign({},DEF,s);if(!Array.isArray(c.bz)||c.bz.length!==4)c.bz=DEF.bz.slice();return c}
var C=load(),saveT=null,subs=[];
function save(){clearTimeout(saveT);saveT=setTimeout(function(){try{localStorage.setItem(KEY,JSON.stringify(C))}catch(e){}},150)}

/* ---------- variáveis CSS ---------- */
function applyVars(){
  var r=document.documentElement.style;
  r.setProperty("--cf-persp",C.persp+"px");
  r.setProperty("--cf-ri",(C.refl?C.reflI/100:0).toFixed(3));
  r.setProperty("--cf-rl",C.reflL+"%");
  r.setProperty("--cf-ro",C.reflO+"px");
  r.setProperty("--cf-ring",C.ringW+"px");
  r.setProperty("--cf-ringc",C.ringColor==="accent"?"var(--ac)":C.ringColor==="none"?"transparent":"#fff");
  r.setProperty("--cf-glow-s",C.glowS+"px");
  r.setProperty("--cf-glow-i",(C.glowI/100).toFixed(3));
  r.setProperty("--cf-si",(C.shine/100).toFixed(3));
  r.setProperty("--cf-sa",C.shineAngle+"deg");
  r.setProperty("--cf-fg",(C.floor?C.floorGlow/100:0).toFixed(3));
  r.setProperty("--cf-fs",(C.floor?C.floorGloss/100:0).toFixed(3));
  document.body&&document.body.classList.toggle("cf-norefl",!C.refl||C.reflI<=0)}
function notify(){applyVars();subs.forEach(function(f){try{f(C)}catch(e){}})}

/* ---------- curvas de animação ---------- */
function bezier(x1,y1,x2,y2){
  var cx=3*x1,bx=3*(x2-x1)-cx,ax=1-cx-bx,cy=3*y1,by=3*(y2-y1)-cy,ay=1-cy-by;
  function X(s){return((ax*s+bx)*s+cx)*s}function Y(s){return((ay*s+by)*s+cy)*s}function dX(s){return(3*ax*s+2*bx)*s+cx}
  return function(t){
    if(t<=0)return 0;if(t>=1)return 1;
    var s=t,i,e,d;
    for(i=0;i<8;i++){e=X(s)-t;if(Math.abs(e)<1e-5)return Y(s);d=dX(s);if(Math.abs(d)<1e-6)break;s-=e/d}
    var lo=0,hi=1;s=t;
    for(i=0;i<24;i++){e=X(s);if(Math.abs(e-t)<1e-5)break;if(e<t)lo=s;else hi=s;s=(lo+hi)/2}
    return Y(s)}}
function spring(b){var d=8-5*b,w=9+12*b;return function(t){if(t>=1)return 1;var s=1-Math.exp(-d*t)*Math.cos(w*t);return(1-b)*(1-Math.pow(1-t,3))+b*s}}
var easeCache={};
function easeFn(){
  var k=C.ease+"|"+C.bounce+"|"+C.bz.join(",");
  if(easeCache.k===k)return easeCache.f;
  var f;
  switch(C.ease){
    case"linear":f=function(t){return t};break;
    case"expo":f=bezier(.16,1,.3,1);break;
    case"inout":f=bezier(.65,0,.35,1);break;
    case"sine":f=bezier(.37,0,.63,1);break;
    case"spring":f=spring(Math.min(1,Math.max(0,C.bounce/100)));break;
    case"bezier":f=bezier(+C.bz[0],+C.bz[1],+C.bz[2],+C.bz[3]);break;
    default:f=bezier(.22,1,.36,1)}
  easeCache={k:k,f:f};return f}

function clamp(v,a,b){return v<a?a:v>b?b:v}
function reduced(){return !!window.bpReduce||(window.matchMedia&&matchMedia("(prefers-reduced-motion:reduce)").matches)}
function lowfx(){return document.body&&document.body.classList.contains("lowfx")}

/* ---------- carrossel ---------- */
function Flow(el,opts){
  this.el=el;this.opts=opts||{};this.cards=[];this.pos=0;this.anim=null;this.raf=0;this.introT=null;this.dragging=false;this.dead=false;
  this.cw=120;this.ch=180;this.cy=150;this.w=600;this.h=300;this.last=[];
  el.classList.add("cf");
  var self=this;
  this.ro=window.ResizeObserver?new ResizeObserver(function(){self.refresh()}):null;
  if(this.ro)this.ro.observe(el);
  this._down=function(e){self.down(e)};this._move=function(e){self.move(e)};this._up=function(e){self.up(e)};
  el.addEventListener("pointerdown",this._down);
}
var P=Flow.prototype;
P.floorEl=function(){
  var f=this.el.querySelector(":scope>.cf-floor");
  if(!f){f=document.createElement("div");f.className="cf-floor";this.el.insertBefore(f,this.el.firstChild)}
  return f};
P.attach=function(intro){
  var self=this;this.floorEl();
  this.cards=[].filter.call(this.el.children,function(c){return c.classList&&c.classList.contains("card")});
  this.cards.forEach(function(c){
    if(!c.querySelector(":scope>.cf-shine")){var s=document.createElement("i");s.className="cf-shine";c.appendChild(s)}
  });
  this.last=[];this.metrics();
  this.pos=clamp(this.pos,0,Math.max(0,this.cards.length-1));
  if(intro&&C.intro&&!reduced()){this.introT=performance.now();this.tick()}else this.introT=null;
  this.render(performance.now())};
P.detach=function(){
  this.stop();
  this.cards.forEach(function(c){c.style.transform="";c.style.opacity="";c.style.filter="";c.style.zIndex="";c.style.visibility="";c.style.pointerEvents="";c.style.removeProperty("--g");c.style.removeProperty("--sx");
    var s=c.querySelector(":scope>.cf-shine");if(s)s.remove()});
  var f=this.el.querySelector(":scope>.cf-floor");if(f)f.remove();
  this.el.classList.remove("cf");this.cards=[]};
P.destroy=function(){
  this.dead=true;this.stop();if(this.ro)this.ro.disconnect();
  this.el.removeEventListener("pointerdown",this._down);
  window.removeEventListener("pointermove",this._move);window.removeEventListener("pointerup",this._up);window.removeEventListener("pointercancel",this._up);
  this.detach()};
P.stop=function(){if(this.raf){cancelAnimationFrame(this.raf);this.raf=0}this.anim=null};
P.metrics=function(){
  var el=this.el,w=el.clientWidth||600,h=el.clientHeight||300;
  var sel=C.selScale/100,rf=C.refl&&!lowfx()?C.reflL/100:0;
  var units=sel*(1+rf)+0.12;
  var cwFit=(h/units)/1.5,cwMax=w*(this.opts.preview?0.26:0.3);
  var cw=Math.max(56,Math.min(cwFit,cwMax)*C.size/100);
  this.w=w;this.h=h;this.cw=cw;this.ch=cw*1.5;
  var block=sel*this.ch*(1+rf);
  this.cy=Math.max(sel*this.ch/2+6,(h-block)/2+sel*this.ch/2);
  var s=el.style;
  s.setProperty("--cf-cw",cw.toFixed(1)+"px");s.setProperty("--cf-cy",this.cy.toFixed(1)+"px");
  s.setProperty("--cf-fy",(this.cy+sel*this.ch/2+C.reflO).toFixed(1)+"px")};
P.refresh=function(){if(this.dead||!this.cards.length)return;this.last=[];this.metrics();this.render(performance.now())};
P.selMax=function(){var n=this.cards.length;if(!n)return 0;var l=this.cards[n-1];return l&&l.dataset&&l.dataset.id==="__add"?n-2:n-1};
P.indexOf=function(id){for(var i=0;i<this.cards.length;i++)if(this.cards[i].dataset.id===id)return i;return -1};
P.go=function(idx,instant){
  if(!this.cards.length)return;
  idx=clamp(idx,0,this.selMax());
  if(instant){this.anim=null;this.pos=idx;this.last=[];this.render(performance.now());if(this.introT!=null)this.tick();return}
  var now=performance.now(),busy=!!this.anim||this.dragging,dist=Math.abs(idx-this.pos);
  if(dist<1e-3&&!this.anim){return}
  var dur=C.dur/Math.max(.1,C.speed/100);
  if(busy)dur*=C.hold/100;
  dur*=1+0.16*Math.min(Math.max(dist-1,0),4);
  if(reduced())dur=Math.min(dur,90);
  dur=Math.max(40,dur);
  this.anim={from:this.pos,to:idx,t0:now,dur:dur,busy:busy,dir:idx>this.pos?1:-1};
  this.tick()};
P.tick=function(){
  var self=this;if(this.raf||this.dead)return;
  function f(t){self.raf=0;if(self.dead)return;var more=self.step(t);if(more)self.raf=requestAnimationFrame(f)}
  this.raf=requestAnimationFrame(f)};
P.step=function(now){
  var a=this.anim;
  if(a){
    var tn=(now-a.t0)/a.dur;
    if(tn>=1){this.pos=a.to;this.anim=null}
    else{this.pos=a.from+(a.to-a.from)*easeFn()(tn)}
  }
  this.render(now);
  var introOn=this.introT!=null&&now-this.introT<1200;
  if(!introOn)this.introT=null;
  return !!this.anim||introOn};

/* transformação de cada capa a partir da distância d (em capas) */
P.render=function(now){
  var cs=this.cards,n=cs.length;if(!n)return;
  var a=this.anim,ease=easeFn(),to=a?a.to:this.pos,sel=C.selScale/100,side=C.sideScale/100,cw=this.cw,ch=this.ch;
  var S1=cw*(sel/2+side/2+C.gap/100),S2=cw*side*C.step/100;
  var vis=C.visible,fx=!lowfx(),reduceFx=reduced();
  var tn=a?clamp((now-a.t0)/a.dur,0,1):1;
  var stag=a&&!a.busy&&!reduceFx?C.stagger:0,maxDelay=a?Math.min(.6,stag*Math.max(vis,1)/a.dur):0;
  var ghost=reduceFx?0:C.ghost/100,comp=reduceFx?0:C.compress/100,spin=reduceFx?0:C.spin,hop=reduceFx?0:C.hop,pulse=reduceFx?0:C.pulse/100,mb=reduceFx||!fx?0:C.mblur;
  var dir=a?a.dir:0,introT=this.introT;
  var ring=C.shineSweep;
  for(var i=0;i<n;i++){
    var el=cs[i],pi=this.pos,m=0;
    if(a){
      var dl=maxDelay?maxDelay*Math.min(Math.abs(i-to),vis)/Math.max(vis,1):0;
      var q=clamp((tn-dl)/(1-maxDelay),0,1);
      pi=a.from+(a.to-a.from)*ease(q);m=Math.sin(Math.PI*q)}
    var d=i-pi,ad=Math.abs(d),sg=d<0?-1:1,c1=Math.min(ad,1),ex=Math.max(ad-1,0);
    var visible=ad<=vis+.6;
    var key;
    if(!visible){if(this.last[i]!=="h"){el.style.visibility="hidden";el.style.pointerEvents="none";this.last[i]="h"}continue}
    var sc=ad<1?sel+(side-sel)*ad:Math.max(.25,side*(1-C.scaleFall/100*ex));
    var x=sg*(c1*S1+ex*S2*(1-C.scaleFall/200*ex));
    x*=1-comp*m;
    var rot=-sg*C.angle*c1-dir*spin*m;
    var z=-C.depth*c1-C.depth*.22*ex;
    var y=(sel-sc)*ch/2*(C.align/100)-C.lift*(1-c1)-hop*m/(1+ad);
    var s=sc*(1+pulse*m*(1-c1));
    var op=(1+(C.sideOp/100-1)*c1)*Math.max(0,1-C.fade/100*ex)*clamp(vis+.6-ad,0,1);
    op*=1-ghost*m;
    var br=1-C.dim/100*c1;
    var bl=C.blurFar*ex+mb*m;
    if(introT!=null){
      var ti=clamp((now-introT-ad*55)/520,0,1),te=1-Math.pow(1-ti,3);
      op*=te;y+=(1-te)*38;s*=.9+.1*te}
    var tf="translate3d("+x.toFixed(1)+"px,"+y.toFixed(1)+"px,"+z.toFixed(1)+"px) rotateY("+rot.toFixed(2)+"deg) scale("+s.toFixed(4)+")";
    var fl=(br<.995||bl>.05)&&fx?"brightness("+br.toFixed(3)+")"+(bl>.05?" blur("+bl.toFixed(2)+"px)":""):(br<.995?"brightness("+br.toFixed(3)+")":"");
    var zi=String(1000-Math.round(ad*10));
    var st=el.style;
    st.transform=tf;st.opacity=op.toFixed(3);
    if(this.last[i+"f"]!==fl){st.filter=fl;this.last[i+"f"]=fl}
    if(this.last[i+"z"]!==zi){st.zIndex=zi;this.last[i+"z"]=zi}
    if(this.last[i]==="h"||this.last[i]==null){st.visibility="visible";st.pointerEvents="";this.last[i]="v"}
    var g=Math.max(0,1-ad);
    st.setProperty("--g",g.toFixed(3));
    if(ring&&C.shine>0)st.setProperty("--sx",(50+d*34).toFixed(1)+"%")}
};

/* ---------- arrastar com o mouse/dedo ---------- */
P.down=function(e){
  if(e.button!==0&&e.pointerType==="mouse")return;
  if(e.target.closest&&e.target.closest("button,input,select,a"))return;
  this.d0={x:e.clientX,p:this.pos,t:performance.now(),moved:false,vx:0,lx:e.clientX,lt:performance.now()};
  window.addEventListener("pointermove",this._move);window.addEventListener("pointerup",this._up);window.addEventListener("pointercancel",this._up)};
P.move=function(e){
  var d0=this.d0;if(!d0)return;
  var dx=e.clientX-d0.x;
  if(!d0.moved&&Math.abs(dx)>7){d0.moved=true;this.dragging=true;this.anim=null;if(this.raf){cancelAnimationFrame(this.raf);this.raf=0}}
  if(!d0.moved)return;
  var now=performance.now();d0.vx=(e.clientX-d0.lx)/Math.max(1,now-d0.lt);d0.lx=e.clientX;d0.lt=now;
  var per=Math.max(40,this.cw*(C.selScale/200+C.sideScale/200+C.gap/100))*.9;
  var p=d0.p-dx/per,mx=this.selMax();
  if(p<0)p=p*.35;else if(p>mx)p=mx+(p-mx)*.35;
  this.pos=p;this.render(now)};
P.up=function(){
  window.removeEventListener("pointermove",this._move);window.removeEventListener("pointerup",this._up);window.removeEventListener("pointercancel",this._up);
  var d0=this.d0;this.d0=null;if(!d0||!d0.moved){this.dragging=false;return}
  this.dragging=false;window._dragged=true;setTimeout(function(){window._dragged=false},90);
  var tgt=clamp(Math.round(this.pos-d0.vx*180/Math.max(40,this.cw*.6)),0,this.selMax());
  var c=this.cards[tgt];
  if(this.opts.onPick&&c)this.opts.onPick(c.dataset.id,tgt);
  this.go(tgt)};

/* ---------- API pública ---------- */
var home=null;
function homeEl(){return document.getElementById("row")}
var CF={
  cfg:function(){return C},
  def:function(){return DEF},
  TRANS:TRANS,STYLES:STYLES,TKEYS:TKEYS,
  set:function(k,v){C[k]=v;if(TKEYS.indexOf(k)>-1){C.tType="custom"}else if(LKEYS.indexOf(k)>-1){C.style="custom"}if(k==="enabled")CF.syncEnabled();save();notify()},
  setMany:function(o){assign(C,o);save();CF.syncEnabled();notify()},
  setRaw:function(k,v){C[k]=v;save();notify()},
  reset:function(){C=assign({},DEF,{bz:DEF.bz.slice()});save();CF.syncEnabled();notify()},
  applyTrans:function(name){var t=TRANS[name];if(!t)return;var o={tType:name};TKEYS.forEach(function(k){if(k!=="bz")o[k]=t[k]});o.bz=C.bz;assign(C,o);save();notify()},
  applyStyle:function(name){var s=STYLES[name];if(!s)return;assign(C,LAYOUT,s.d,{style:name});C.bz=C.bz;save();CF.syncEnabled();notify()},
  onChange:function(f){subs.push(f);return function(){subs=subs.filter(function(x){return x!==f})}},
  active:function(){return !!(C.enabled&&home&&home.cards.length)},
  attach:function(intro){
    var el=homeEl();if(!el)return;
    if(!C.enabled){if(home){home.detach();home=null}el.classList.remove("cf");return}
    if(!home||home.el!==el){if(home)home.destroy();home=new Flow(el,{home:true,onPick:function(id){if(window.bpCfPick)window.bpCfPick(id)}})}
    el.classList.add("cf");home.attach(intro)},
  goTo:function(id,instant){if(!home)return false;var i=home.indexOf(id);if(i<0)return false;home.go(i,instant);return true},
  syncEnabled:function(){
    var el=homeEl();if(!el)return;
    if(C.enabled){ if(!home||home.el!==el){CF.attach(false)} }
    else if(home){home.detach();home=null;el.classList.remove("cf");var s=window.bpSel&&window.bpSel();var c=s&&el.querySelector('.card[data-id="'+s+'"]');if(c)c.scrollIntoView({behavior:"auto",inline:"center",block:"nearest"})}
  },
  refreshHome:function(){if(home)home.refresh()},
  create:function(el,opts){return new Flow(el,opts)},
  repeatMs:function(){return C.repeat}
};
window.CF=CF;
function boot(){
  applyVars();
  // a Home já pode ter sido desenhada antes deste script carregar
  if(document.querySelector("#row .card")){CF.attach(true);var s=window.bpSel&&window.bpSel();if(s)CF.goTo(s,true)}}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
window.addEventListener("resize",function(){if(home)home.refresh()});
})();
