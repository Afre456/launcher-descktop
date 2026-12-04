/* Navegador de pastas do VORTEX: escolher pastas e arquivos do PC sem sair do app.
   FB.pick({mode:"dir"|"file", title, sub, start, exts:["iso",...], extLabel, cb:function(caminho,nome){}}) */
(function(){
"use strict";
var IC={
 folder:'<svg viewBox="0 0 24 24"><path fill="#f4b942" d="M3 6.5A2.5 2.5 0 0 1 5.5 4H9l2 2h7.5A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/></svg>',
 file:'<svg viewBox="0 0 24 24"><path fill="#9fb0c6" d="M6 3h8l5 5v11.5A1.5 1.5 0 0 1 17.5 21h-11A1.5 1.5 0 0 1 5 19.5v-15A1.5 1.5 0 0 1 6.5 3z"/><path fill="#6f8097" d="M14 3l5 5h-4.2A.8.8 0 0 1 14 7.2z"/></svg>',
 exe:'<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3" fill="#4c8dff"/><path fill="#fff" d="M8 9l4 3-4 3zM13 15h4v1.6h-4z"/></svg>',
 disc:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#8aa0bd"/><circle cx="12" cy="12" r="3" fill="#0b1118"/></svg>',
 drive:'<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="10" rx="2.5" fill="#8aa0bd"/><circle cx="17" cy="12" r="1.3" fill="#0b1118"/><rect x="6" y="11" width="6" height="2" rx="1" fill="#0b1118" opacity=".5"/></svg>',
 pc:'<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2" fill="#8aa0bd"/><rect x="9" y="18" width="6" height="2" rx="1" fill="#8aa0bd"/></svg>',
 star:'<svg viewBox="0 0 24 24"><path fill="#f4b942" d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8z"/></svg>'};
var ROMX=["iso","cso","chd","cue","bin","img","mdf","nrg","gcm","wbfs","rvz","pbp","elf","nsp","xci","nca","nro","nso","xcie","3ds","cia","nds","gba","gbc","gb","nes","sfc","smc","z64","n64","v64","md","gen","sms","gg","pce","zip","7z"];
var S={open:false,mode:"dir",cb:null,path:"",parent:"",sep:"\\",entries:[],sel:-1,filter:"",exts:null,onlyExt:true,extLabel:"",root:null,req:0,nid:0};
function $(s){return document.querySelector(s)}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function fmt(n){if(!n)return"";var u=["B","KB","MB","GB","TB"],i=0;while(n>=1024&&i<4){n/=1024;i++}return(i>1?n.toFixed(1):Math.round(n))+" "+u[i]}
function ext(n){var i=n.lastIndexOf(".");return i>0?n.slice(i+1).toLowerCase():""}
function join(a,b){return a.charAt(a.length-1)===S.sep?a+b:a+S.sep+b}

function build(){
  if($("#fb"))return;
  var r=document.createElement("div");r.id="fb";r.className="fb";r.setAttribute("aria-hidden","true");
  r.innerHTML='<div class="fbp" role="dialog" aria-modal="true">'+
   '<div class="fbh"><div><h3 id="fb-t">Escolher pasta</h3><div class="fbsub" id="fb-sub"></div></div><button class="fbx" id="fb-x" aria-label="Fechar">✕</button></div>'+
   '<div class="fbbar"><button class="fbi" id="fb-up" title="Pasta acima (Backspace)" aria-label="Subir">↑</button><button class="fbi" id="fb-pc" title="Este computador" aria-label="Este computador">'+IC.pc+'</button>'+
   '<input type="text" id="fb-path" placeholder="Digite um caminho e aperte Enter" spellcheck="false" autocomplete="off"><button class="fbi" id="fb-rf" title="Atualizar (F5)" aria-label="Atualizar">↻</button></div>'+
   '<div class="fbcr" id="fb-cr"></div>'+
   '<div class="fbm"><aside class="fbs" id="fb-side"></aside><section class="fbl"><div class="fbtools"><input type="text" id="fb-q" placeholder="Filtrar nesta pasta…" spellcheck="false" autocomplete="off"><label class="fbchk" id="fb-extw"><input type="checkbox" id="fb-ext" checked><span id="fb-extl"></span></label></div>'+
   '<div class="fblist" id="fb-list" tabindex="0"></div></section></div>'+
   '<div class="fbf"><button class="fbg" id="fb-nat">Usar o seletor do sistema</button><span class="fbsel" id="fb-selt"></span><div class="fbbtn"><button class="fbc" id="fb-cancel">Cancelar</button><button class="fbok" id="fb-ok">Selecionar</button></div></div></div>';
  document.body.appendChild(r);
  r.addEventListener("mousedown",function(e){if(e.target===r)close()});
  $("#fb-x").onclick=close;$("#fb-cancel").onclick=close;
  $("#fb-up").onclick=up;$("#fb-pc").onclick=function(){go("")};$("#fb-rf").onclick=function(){go(S.path)};
  $("#fb-path").onkeydown=function(e){e.stopPropagation();if(e.key==="Enter"){e.preventDefault();go(this.value.trim())}};
  $("#fb-q").onkeydown=function(e){e.stopPropagation()};
  $("#fb-q").oninput=function(){S.filter=this.value.toLowerCase();S.sel=-1;drawList()};
  $("#fb-ext").onchange=function(){S.onlyExt=this.checked;S.sel=-1;drawList()};
  $("#fb-ok").onclick=confirmSel;
  $("#fb-nat").onclick=nativeFallback;
  $("#fb-list").addEventListener("click",function(e){var row=e.target.closest("[data-i]");if(!row)return;select(+row.dataset.i)});
  $("#fb-list").addEventListener("dblclick",function(e){var row=e.target.closest("[data-i]");if(!row)return;activate(+row.dataset.i)});
  $("#fb-list").addEventListener("click",function(e){var t=e.target.closest("[data-go]");if(t){e.stopPropagation();go(t.dataset.go)}});
  $("#fb-side").addEventListener("click",function(e){var t=e.target.closest("[data-go]");if(t)go(t.dataset.go)});
  $("#fb-cr").addEventListener("click",function(e){var t=e.target.closest("[data-go]");if(t)go(t.dataset.go)});
  document.addEventListener("keydown",onKey,true);
}

function visible(){
  var q=S.filter,x=S.exts&&S.onlyExt&&S.mode==="file"?S.exts:null;
  return S.entries.map(function(e,i){return{e:e,i:i}}).filter(function(o){
    if(q&&o.e.n.toLowerCase().indexOf(q)<0)return false;
    if(x&&!o.e.d&&x.indexOf(ext(o.e.n))<0)return false;
    if(S.mode==="dir"&&!o.e.d)return false;
    return true})}

function drawCrumbs(){
  var c=$("#fb-cr");c.innerHTML="";
  if(S.root){c.innerHTML='<span class="cr on">Este computador</span>';return}
  var parts=S.sep==="\\"?S.path.split("\\").filter(Boolean):S.path.split("/").filter(Boolean),acc="",h='<button class="cr" data-go="">Este computador</button>';
  parts.forEach(function(p,i){
    if(S.sep==="\\")acc=i===0?p+"\\":acc+(acc.slice(-1)==="\\"?"":"\\")+p;else acc+="/"+p;
    h+='<i>›</i><button class="cr'+(i===parts.length-1?" on":"")+'" data-go="'+esc(acc)+'">'+esc(p)+'</button>'});
  if(S.sep!=="\\"&&!parts.length)h+='<i>›</i><button class="cr on" data-go="/">/</button>';
  c.innerHTML=h;c.scrollLeft=c.scrollWidth}

function drawSide(){
  var s=$("#fb-side"),r=S.rootInfo||{places:[],drives:[],games:[]},h="";
  function item(ic,n,p,sub){return'<button class="fs'+(S.path&&p&&S.path.toLowerCase()===p.toLowerCase()?" on":"")+'" data-go="'+esc(p)+'"><span class="ico">'+ic+'</span><span class="fn"><b>'+esc(n)+'</b>'+(sub?"<small>"+esc(sub)+"</small>":"")+'</span></button>'}
  h+='<div class="fsh">Atalhos</div>'+item(IC.pc,"Este computador","");
  (r.places||[]).forEach(function(p){h+=item(IC.folder,p.n,p.p)});
  if((r.drives||[]).length){h+='<div class="fsh">Discos</div>';r.drives.forEach(function(d){h+=item(IC.drive,d.n,d.p,d.total?fmt(d.free)+" livres":"")})}
  if((r.games||[]).length){h+='<div class="fsh">Jogos</div>';r.games.forEach(function(g){h+=item(IC.star,g.n,g.p)})}
  s.innerHTML=h}

function drawRoot(){
  var l=$("#fb-list"),r=S.rootInfo,h="";
  h+='<div class="fbh2">Discos</div><div class="fbdr">';
  (r.drives||[]).forEach(function(d){var used=d.total?Math.max(0,Math.min(100,Math.round((1-d.free/d.total)*100))):0;
    h+='<button class="dv" data-go="'+esc(d.p)+'"><span class="ico">'+IC.drive+'</span><span class="dn"><b>'+esc(d.n)+'</b>'+(d.total?'<span class="bar"><i style="width:'+used+'%"></i></span><small>'+fmt(d.free)+' livres de '+fmt(d.total)+'</small>':"")+'</span></button>'});
  h+='</div>';
  if((r.games||[]).length){h+='<div class="fbh2">Pastas de jogos encontradas</div><div class="fbgr">';
    r.games.forEach(function(g){h+='<button class="rw2" data-go="'+esc(g.p)+'"><span class="ico">'+IC.star+'</span><span class="nm">'+esc(g.n)+'</span><small>'+esc(g.p)+'</small></button>'});h+='</div>'}
  l.innerHTML=h;S.sel=-1;updBtn()}

function drawList(){
  var l=$("#fb-list");
  if(S.root){drawRoot();return}
  var v=visible(),h="";
  if(S.err){l.innerHTML='<div class="fbmsg">'+esc(S.err)+'</div>';updBtn();return}
  if(!v.length){l.innerHTML='<div class="fbmsg">'+(S.entries.length?"Nada com esse filtro.":"Pasta vazia.")+'</div>';updBtn();return}
  v.slice(0,1500).forEach(function(o){var e=o.e,x=ext(e.n);
    h+='<div class="rw2 fr'+(o.i===S.sel?" on":"")+'" data-i="'+o.i+'"><span class="ico">'+(e.d?IC.folder:(x==="exe"||x==="lnk"||x==="bat"?IC.exe:(ROMX.indexOf(x)>-1?IC.disc:IC.file)))+'</span><span class="nm">'+esc(e.n)+'</span><small>'+(e.d?"":fmt(e.s))+'</small></div>'});
  if(v.length>1500)h+='<div class="fbmsg">Mostrando 1500 de '+v.length+'. Use o filtro para refinar.</div>';
  if(S.truncated)h+='<div class="fbmsg">Pasta muito grande: só os primeiros 3000 itens foram lidos.</div>';
  l.innerHTML=h;updBtn()}

function updBtn(){
  var ok=$("#fb-ok"),t=$("#fb-selt"),e=S.sel>=0?S.entries[S.sel]:null;
  if(S.mode==="dir"){
    if(S.root){ok.disabled=true;ok.textContent="Selecionar esta pasta";t.textContent="Abra uma pasta ou um disco"}
    else if(e&&e.d){ok.disabled=false;ok.textContent="Selecionar “"+(e.n.length>26?e.n.slice(0,24)+"…":e.n)+"”";t.textContent=join(S.path,e.n)}
    else{ok.disabled=false;ok.textContent="Selecionar esta pasta";t.textContent=S.path}}
  else{
    ok.textContent="Selecionar arquivo";
    if(e&&!e.d){ok.disabled=false;t.textContent=join(S.path,e.n)}else{ok.disabled=true;t.textContent=S.root?"":"Escolha um arquivo na lista"}}
}

function go(p){
  var id=++S.req;
  var r;try{r=JSON.parse(Native.browse(p))}catch(e){r={ok:false,error:"Não foi possível abrir"}}
  if(id!==S.req)return;
  S.filter="";$("#fb-q").value="";S.sel=-1;S.err="";
  if(r.ok&&r.roots){S.root=true;S.path="";S.parent="";S.entries=[];S.rootInfo=r;$("#fb-path").value="";$("#fb-extw").style.display="none"}
  else if(r.ok){S.root=false;S.path=r.path;S.parent=r.parent;S.sep=r.sep||S.sep;S.entries=r.entries;S.truncated=r.truncated;$("#fb-path").value=r.path;
    $("#fb-extw").style.display=S.mode==="file"&&S.exts?"flex":"none"}
  else{S.err=r.error||"Erro";if(r.path){$("#fb-path").value=r.path}}
  drawCrumbs();drawSide();drawList();
  var l=$("#fb-list");l.scrollTop=0;
  if(S.path)try{localStorage.setItem("bp_fblast",S.path)}catch(e){}}
function up(){if(S.root)return;go(S.parent||"")}
function select(i){S.sel=i;[].forEach.call(document.querySelectorAll("#fb-list .fr"),function(r){r.classList.toggle("on",+r.dataset.i===i)});updBtn()}
function activate(i){var e=S.entries[i];if(!e)return;if(e.d)go(join(S.path,e.n));else if(S.mode==="file"){S.sel=i;confirmSel()}}
function confirmSel(){
  var e=S.sel>=0?S.entries[S.sel]:null,res=null,name="";
  if(S.mode==="dir"){if(S.root||!S.path)return;if(e&&e.d){res=join(S.path,e.n);name=e.n}else{res=S.path;name=S.path.split(S.sep).filter(Boolean).pop()||S.path}}
  else{if(!e||e.d)return;res=join(S.path,e.n);name=e.n}
  var cb=S.cb;close();if(cb)setTimeout(function(){cb(res,name)},120)}
function nativeFallback(){
  var id=++S.nid,cb=S.cb,mode=S.mode;
  window.onNativePick=function(i,p){if(i!==id)return;if(p&&cb){close();setTimeout(function(){cb(p,p.split(/[\\/]/).filter(Boolean).pop()||p)},100)}};
  try{Native.nativePick(id,mode,S.path||"")}catch(e){}}

function onKey(e){
  if(!S.open)return;
  var t=e.target&&e.target.tagName,inp=t==="INPUT"||t==="TEXTAREA";
  if(e.key==="Escape"){e.stopImmediatePropagation();e.preventDefault();if(inp&&e.target.id==="fb-q"&&e.target.value){e.target.value="";S.filter="";drawList();return}close();return}
  if(inp&&!(e.key==="ArrowDown"||e.key==="ArrowUp"))return;
  var vs=visible().filter(function(o){return true});
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){
    e.preventDefault();e.stopImmediatePropagation();
    if(!vs.length)return;
    var pos=vs.map(function(o){return o.i}).indexOf(S.sel),np=e.key==="ArrowDown"?Math.min(vs.length-1,pos+1):Math.max(0,pos<0?0:pos-1);
    select(vs[np].i);var r=document.querySelector('#fb-list [data-i="'+vs[np].i+'"]');if(r)r.scrollIntoView({block:"nearest"});return}
  if(e.key==="Enter"){e.preventDefault();e.stopImmediatePropagation();
    if(S.sel>=0)activate(S.sel);else if(S.mode==="dir"&&!S.root)confirmSel();return}
  if(e.key==="Backspace"){e.preventDefault();e.stopImmediatePropagation();up();return}
  if(e.key==="F5"){e.preventDefault();go(S.path);return}
  if(e.key==="l"&&(e.ctrlKey||e.metaKey)){e.preventDefault();$("#fb-path").focus();$("#fb-path").select();return}
  if(e.key==="ArrowLeft"||e.key==="ArrowRight")e.stopImmediatePropagation()}

function pick(o){
  build();
  S.mode=o.mode==="file"?"file":"dir";S.cb=o.cb||null;S.exts=o.exts&&o.exts.length?o.exts.map(function(x){return String(x).toLowerCase()}):null;
  S.onlyExt=true;S.extLabel=o.extLabel||"Só arquivos esperados";
  $("#fb-t").textContent=o.title||(S.mode==="dir"?"Escolher pasta":"Escolher arquivo");
  $("#fb-sub").textContent=o.sub||(S.mode==="dir"?"Navegue até a pasta e clique em Selecionar":"Navegue até o arquivo e dê dois cliques");
  $("#fb-ext").checked=true;$("#fb-extl").textContent=S.extLabel;
  var el=$("#fb");el.setAttribute("aria-hidden","false");S.open=true;
  requestAnimationFrame(function(){el.classList.add("open")});
  var st=o.start||"";if(!st){try{st=localStorage.getItem("bp_fblast")||""}catch(e){}}
  // lista de atalhos/discos carrega uma vez e fica em cache
  if(!S.rootInfo){try{var r=JSON.parse(Native.browse(""));if(r.ok)S.rootInfo=r}catch(e){S.rootInfo={}}}
  go(st);
  setTimeout(function(){var l=$("#fb-list");if(l)l.focus()},60)}
function close(){
  if(!S.open)return;S.open=false;var el=$("#fb");el.classList.remove("open");el.setAttribute("aria-hidden","true");S.cb=null}

window.FB={pick:pick,close:close,isOpen:function(){return S.open},ROM_EXT:ROMX,fileUrl:function(p){return"file:///"+encodeURI(String(p).replace(/\\/g,"/").replace(/^\//,""))}};
var ob=window.onBack;window.onBack=function(){if(S.open){close();return true}return ob?ob.apply(this,arguments):false};
})();
