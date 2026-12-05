/* Adaptações de desktop: roda do mouse, arrastar, botão direito, Esc/voltar e controle (gamepad). */
(function(){
"use strict";
var $=function(s){return document.querySelector(s)};
function sheetOpen(){return !!document.querySelector("#fb.open,#sheet.open,#csheet.open,#lsheet.open,#msheet.open,#vsheet.open,#rsheet.open,#asheet.open")}
function key(k){document.dispatchEvent(new KeyboardEvent("keydown",{key:k,bubbles:true}))}
function back(){return window.onBack?window.onBack():false}

function cfRep(d){return window.CF&&CF.active()?CF.repeatMs():(d||110)}
/* roda do mouse → rolagem horizontal do carrossel */
var row=$("#row");
if(row){
  row.addEventListener("wheel",function(e){
    if(sheetOpen()||Math.abs(e.deltaY)<=Math.abs(e.deltaX))return;
    e.preventDefault();
    var dir=e.deltaY>0?"ArrowRight":"ArrowLeft";
    if(!row._wt||performance.now()-row._wt>cfRep()){row._wt=performance.now();key(dir)}
  },{passive:false});
  /* arrastar com o mouse (o toque já rola nativamente) */
  var drag=null;
  row.addEventListener("pointerdown",function(e){if(window.CF&&CF.active())return;if(e.pointerType!=="mouse"||e.button!==0)return;drag={x:e.clientX,l:row.scrollLeft,m:false}});
  window.addEventListener("pointermove",function(e){if(!drag)return;var dx=e.clientX-drag.x;
    if(!drag.m&&Math.abs(dx)>8){drag.m=true;row.style.scrollSnapType="none"}
    if(drag.m)row.scrollLeft=drag.l-dx});
  window.addEventListener("pointerup",function(){if(!drag)return;var m=drag.m;drag=null;
    if(m){row.style.scrollSnapType="";window._dragged=true;setTimeout(function(){window._dragged=false},60)}});
  row.addEventListener("click",function(e){if(window._dragged){e.stopImmediatePropagation();e.preventDefault()}},true);
  /* botão direito → editar jogo */
  row.addEventListener("contextmenu",function(e){var c=e.target.closest(".card");if(!c)return;e.preventDefault();
    if(c.dataset.id&&c.dataset.id!=="__add"&&window.bpEdit)window.bpEdit(c.dataset.id)});
}

/* Esc e botão "voltar" do mouse */
document.addEventListener("keydown",function(e){if(e.key==="Escape"){if(back())e.preventDefault()}});
document.addEventListener("mouseup",function(e){if(e.button===3){e.preventDefault();back()}});
document.addEventListener("keydown",function(e){var t=e.target&&e.target.tagName;if(t==="INPUT"||t==="TEXTAREA"||t==="SELECT")return;
  if(e.key==="Enter"&&sheetOpen())e.stopImmediatePropagation()},true);

/* segurar a seta: limita a velocidade para a animação acompanhar */
var lastKey=0;
document.addEventListener("keydown",function(e){
  if(e.key!=="ArrowLeft"&&e.key!=="ArrowRight")return;
  var t=e.target&&e.target.tagName;if(t==="INPUT"||t==="TEXTAREA"||t==="SELECT")return;
  var now=performance.now();
  if(e.repeat&&now-lastKey<cfRep(95)){e.stopImmediatePropagation();e.preventDefault();return}
  lastKey=now},true);

/* redimensionar a janela: mantém o jogo selecionado centralizado */
var rzT=null;
window.addEventListener("resize",function(){clearTimeout(rzT);rzT=setTimeout(function(){
  var id=window.bpSel&&window.bpSel();if(!id)return;
  var el=document.querySelector('.card[data-id="'+id+'"]');
  if(el)el.scrollIntoView({behavior:"auto",inline:"center",block:"nearest"})},90)});

/* controle: direcional/analógico = setas, A = Enter, B = voltar */
var prev={},last=0;
function poll(){
  if(window.bpPad===false){requestAnimationFrame(poll);return}
  var pads=navigator.getGamepads?navigator.getGamepads():[];
  for(var i=0;i<pads.length;i++){var p=pads[i];if(!p)continue;
    var ax=p.axes[0]||0,b=p.buttons,now=performance.now();
    var st={l:(b[14]&&b[14].pressed)||ax<-0.6,r:(b[15]&&b[15].pressed)||ax>0.6,a:b[0]&&b[0].pressed,b:b[1]&&b[1].pressed};
    var pv=prev[p.index]||{};
    if(!sheetOpen()){
      if(st.l&&(!pv.l||now-last>180)){key("ArrowLeft");last=now}
      if(st.r&&(!pv.r||now-last>180)){key("ArrowRight");last=now}
      if(st.a&&!pv.a)key("Enter");
    }
    if(st.b&&!pv.b)back();
    prev[p.index]=st}
  requestAnimationFrame(poll)}
requestAnimationFrame(poll);
})();
