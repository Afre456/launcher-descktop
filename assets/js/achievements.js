/* Achievements: biblioteca em grade, filtros, página do jogo, conquistas personalizadas e do RetroAchievements.
   Dados reais, vindos do banco SQLite do app. Nenhuma conquista é inventada: cada uma mostra a origem. */
(function(){
"use strict";
var $=function(s){return document.querySelector(s)};
var KEY="bp_ach",UIKEY="bp_achui";
var st={view:"games",q:"",plat:"",sort:"name",sel:null,game:null,gtab:"all"};
var db={},links={},instSet=null,qt=0;
try{var u=JSON.parse(localStorage.getItem(UIKEY)||"{}");if(u.view)st.view=u.view;if(u.sort)st.sort=u.sort;if(u.plat!=null)st.plat=u.plat}catch(e){}
function saveUi(){try{localStorage.setItem(UIKEY,JSON.stringify({view:st.view,sort:st.sort,plat:st.plat}))}catch(e){}}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function jparse(s){try{return JSON.parse(s)}catch(e){return null}}
function norm(s){return String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")}
function games(){try{return JSON.parse(localStorage.getItem("bp_games")||"[]")}catch(e){return[]}}
function toast(m){var t=$("#toast");if(!t)return;t.textContent=m;t.classList.add("on");clearTimeout(toast.h);toast.h=setTimeout(function(){t.classList.remove("on")},2600)}
function grad(h){h=+h||200;return"linear-gradient(160deg,hsl("+h+" 70% 48%),hsl("+((h+50)%360)+" 60% 14%))"}
function cmp(a,b){return String(a.name).localeCompare(String(b.name),"pt-BR")}
function fmt(ts){if(!ts)return"";var d=new Date(ts);return d.toLocaleDateString("pt-BR")+" "+d.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}
function useDb(){return !!(window.DB&&DB.available)}
var ICO_TROPHY='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 5h-2V3H7v2H5c-1.1 0-2 .9-2 2v1c0 2.55 1.92 4.63 4.39 4.94.63 1.5 1.98 2.63 3.61 2.96V19H7v2h10v-2h-4v-3.1c1.63-.33 2.98-1.46 3.61-2.96C19.08 12.63 21 10.55 21 8V7c0-1.1-.9-2-2-2zM5 8V7h2v3.82C5.84 10.4 5 9.3 5 8zm14 0c0 1.3-.84 2.4-2 2.82V7h2v1z"/></svg>';
var ICO_LOCK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/></svg>';
var SRC={custom:"Personalizada",retro:"RetroAchievements",steam:"Steam",vortex:"VORTEX Achievements",local:"Leitor local",xbox:"Xbox"};
var TYPE={progression:"Progressão",win_condition:"Vitória",missable:"Perdível"};
function srcName(a){return SRC[a.src||"custom"]||"Outra fonte"}
function own(a){return !a.src||a.src==="custom"}

/* ---- armazenamento (SQLite no app; armazenamento local no navegador) ---- */
function loadDb(){
  db={};links={};
  if(useDb()){
    DB.q("SELECT * FROM achievements ORDER BY game_id,source,order_idx,id").forEach(function(r){
      (db[r.game_id]=db[r.game_id]||[]).push({id:r.id,name:r.title,desc:r.description,pts:r.points||0,secret:!!r.secret,unlocked:!!r.unlocked,ts:r.unlocked_at||null,src:r.source,badge:r.badge||"",hc:!!r.hardcore,ex:jparse(r.extra)||{}})});
    DB.q("SELECT * FROM links WHERE source='retro'").forEach(function(l){l.metaObj=jparse(l.meta)||{};links[l.game_id]=l})
  }else{try{db=JSON.parse(localStorage.getItem(KEY)||"{}")||{}}catch(e){db={}}}}
function saveLs(){try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){toast("Sem espaço para salvar")}}
function addCustom(gid,a){
  if(useDb()){
    var ext="a"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
    DB.x("INSERT INTO achievements(game_id,source,ext_id,title,description,points,secret,unlocked,order_idx) VALUES(?,?,?,?,?,?,?,0,?)",[gid,"custom",ext,a.name,a.desc,a.pts,a.secret?1:0,(db[gid]||[]).length]);loadDb()
  }else{a.id="a"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);(db[gid]=db[gid]||[]).push(a);saveLs()}}
function toggleAch(gid,a){
  a.unlocked=!a.unlocked;a.ts=a.unlocked?Date.now():null;
  if(useDb()){
    DB.batch([["UPDATE achievements SET unlocked=?,unlocked_at=? WHERE id=?",[a.unlocked?1:0,a.ts,a.id]]].concat(a.unlocked?[["INSERT INTO history(game_id,source,ext_id,title,at,kind) VALUES(?,?,?,?,?,?)",[gid,"custom",String(a.id),a.name,a.ts,"unlock"]]]:[["DELETE FROM history WHERE game_id=? AND source='custom' AND ext_id=?",[gid,String(a.id)]]]))
  }else saveLs()}
function delAch(gid,a){
  if(useDb()){DB.x("DELETE FROM achievements WHERE id=? AND source='custom'",[a.id]);loadDb()}
  else{db[gid]=(db[gid]||[]).filter(function(x){return x!==a});saveLs()}}

/* ---- dados derivados ---- */
function platOf(g){if(g.emu&&g.emu.pkg)return({ppsspp:"PSP",nether:"PS2",duck:"PS1",yuzu:"Switch"})[g.emu.preset]||"Emulador";return"PC"}
function isInst(g){
  if(g.emu&&g.emu.pkg)return !!g.rom&&(!instSet||instSet.has(g.emu.pkg));
  return !!g.pkg&&(!instSet||instSet.has(g.pkg))}
function achOf(g){return db[g.id]||[]}
function stats(g){var a=achOf(g),u=a.filter(function(x){return x.unlocked}),last=0;
  u.forEach(function(x){if(x.ts>last)last=x.ts});
  return{total:a.length,unl:u.length,pct:a.length?Math.round(u.length/a.length*100):0,last:last}}
function visible(a){return !(a.secret&&!a.unlocked)}

function gameList(){
  var l=games();
  if(st.view==="inst")l=l.filter(isInst);
  if(st.plat)l=l.filter(function(g){return platOf(g)===st.plat});
  if(st.q){var q=norm(st.q);l=l.filter(function(g){return norm(g.name).indexOf(q)>-1})}
  var s=st.sort;
  l.sort(function(a,b){var A=stats(a),B=stats(b);
    if(s==="progress")return B.pct-A.pct||B.unl-A.unl||cmp(a,b);
    if(s==="count")return B.total-A.total||cmp(a,b);
    if(s==="recent")return B.last-A.last||cmp(a,b);
    return cmp(a,b)});
  return l}
function achItems(){
  var out=[],q=norm(st.q);
  games().forEach(function(g){
    if(st.plat&&platOf(g)!==st.plat)return;
    achOf(g).forEach(function(a){
      if(st.view==="unl"&&!a.unlocked)return;
      if(st.view==="loc"&&a.unlocked)return;
      if(q&&norm(a.name+" "+(visible(a)?a.desc:"")+" "+g.name).indexOf(q)<0)return;
      out.push({g:g,a:a,s:stats(g)})})});
  var s=st.sort,nm=function(x,y){return String(x.a.name).localeCompare(String(y.a.name),"pt-BR")};
  out.sort(function(x,y){
    if(s==="progress")return y.s.pct-x.s.pct||nm(x,y);
    if(s==="count")return y.s.total-x.s.total||nm(x,y);
    if(s==="recent")return (y.a.ts||0)-(x.a.ts||0)||nm(x,y);
    return nm(x,y)});
  return out}

/* ---- barra superior ---- */
var VIEWS=[["inst","Jogos instalados"],["games","Todos os jogos"],["ach","Todas as conquistas"],["unl","Desbloqueadas"],["loc","Bloqueadas"]];
var SORTS=[["name","Nome"],["progress","Progresso"],["count","Qtd. de conquistas"],["recent","Desbloqueio recente"]];
function counts(){
  var gs=games(),tot=0,unl=0;
  gs.forEach(function(g){var s=stats(g);tot+=s.total;unl+=s.unl});
  return{inst:gs.filter(isInst).length,games:gs.length,ach:tot,unl:unl,loc:tot-unl}}
function barHtml(){
  var c=counts(),plats={};
  games().forEach(function(g){plats[platOf(g)]=1});
  var h='<div class="abar"><div class="achips" id="achips">';
  VIEWS.forEach(function(v){h+='<button data-v="'+v[0]+'">'+v[1]+'<small>'+c[v[0]]+'</small></button>'});
  h+='</div><div class="atools"><input type="search" id="aq" placeholder="Pesquisar" autocomplete="off" value="'+esc(st.q)+'">';
  h+='<select id="apl"><option value="">Todas as plataformas</option>';
  Object.keys(plats).sort().forEach(function(p){h+='<option value="'+esc(p)+'"'+(st.plat===p?" selected":"")+'>'+esc(p)+'</option>'});
  h+='</select><select id="aso">';
  SORTS.forEach(function(s){h+='<option value="'+s[0]+'"'+(st.sort===s[0]?" selected":"")+'>'+s[1]+'</option>'});
  return h+'</select></div><div class="rast" id="arastatus"></div></div><div id="acontent"></div>'}
function updChips(){
  var c=counts();
  [].forEach.call(document.querySelectorAll("#achips button"),function(b){var s=b.querySelector("small");if(s)s.textContent=c[b.dataset.v]})}

/* ---- conteúdo ---- */
function cover(g){
  if(g.cover)return'<img class="acv" src="'+esc(g.cover)+'" alt="" loading="lazy" decoding="async">';
  return'<div class="acv ph" style="background:'+grad(g.hue)+'"><span>'+esc(String(g.name||"?").charAt(0).toUpperCase())+'</span></div>'}
function empty(m){return'<div class="aemp">'+m+'</div>'}
function paintGrid(c){
  var l=gameList();
  if(!games().length){c.innerHTML=empty("Sua biblioteca está vazia. Adicione jogos na Home para vê-los aqui.");return}
  if(!l.length){c.innerHTML=empty(st.view==="inst"&&!st.q&&!st.plat?"Nenhum jogo instalado foi identificado. Veja a aba Todos os jogos.":"Nenhum jogo encontrado com esses filtros.");return}
  var h='<div class="agrid" id="agrid">';
  l.forEach(function(g){var s=stats(g);
    h+='<button class="acard'+(st.sel===g.id?" sel":"")+'" data-id="'+esc(g.id)+'" aria-label="'+esc(g.name)+'">'+cover(g)+
       '<div class="ainfo"><b>'+esc(g.name)+'</b><span>'+(s.total?s.pct+"% concluído":"Sem conquistas")+'</span><span>'+s.unl+" / "+s.total+' conquistas</span><i><u style="width:'+s.pct+'%"></u></i></div></button>'});
  c.innerHTML=h+"</div>"}
function badge(a,size){
  if(a.src==="xbox"&&a.badge)return'<img class="bdg" src="'+esc(a.badge)+'" alt="" loading="lazy" decoding="async">';
  if(a.src==="retro"&&a.badge&&window.Retro)return'<img class="bdg" src="'+esc(Retro.badgeUrl(a.badge,a.unlocked))+'" alt="" loading="lazy" decoding="async">';
  return a.unlocked?ICO_TROPHY:ICO_LOCK}
function paintList(c){
  var l=achItems();
  if(!l.length){
    var any=counts().ach>0;
    c.innerHTML=empty(any?"Nenhuma conquista encontrada com esses filtros.":"Nenhuma conquista ainda. Abra um jogo, crie conquistas personalizadas ou vincule um jogo de emulador ao RetroAchievements.");return}
  var h='<div class="alist">';
  l.forEach(function(x){var a=x.a;
    h+='<button class="arow" data-g="'+esc(x.g.id)+'"><span class="at'+((a.src==="retro"||a.src==="xbox")?" bd":"")+'">'+((a.src==="retro"||a.src==="xbox")&&a.badge?badge(a):cover(x.g))+'</span><span class="ab"><b>'+esc(a.name)+'</b><em>'+esc(visible(a)?(a.desc||"Sem descrição"):"Conquista secreta")+'</em><small>'+esc(x.g.name)+' · '+srcName(a)+(a.unlocked&&a.ts?" · "+fmt(a.ts):"")+'</small></span><span class="as'+(a.unlocked?" ok":"")+'">'+(a.unlocked?"Desbloqueada":"Bloqueada")+'</span></button>'});
  c.innerHTML=h+"</div>"}
function paint(){
  var c=$("#acontent");if(!c)return;
  [].forEach.call(document.querySelectorAll("#achips button"),function(b){b.classList.toggle("on",b.dataset.v===st.view)});
  if(st.view==="inst"||st.view==="games")paintGrid(c);else paintList(c)}

function render(){
  loadDb();instSet=null;
  try{if(window.Native&&Native.exists)instSet={has:function(p){try{return !!Native.exists(p)}catch(e){return true}}}}catch(e){instSet=null}
  var body=$("#ach-body");if(!body)return;
  body.innerHTML=barHtml();
  [].forEach.call(document.querySelectorAll("#achips button"),function(b){b.onclick=function(){st.view=b.dataset.v;st.sel=null;saveUi();paint()}});
  $("#aq").oninput=function(){var v=this.value;clearTimeout(qt);qt=setTimeout(function(){st.q=v.trim();paint()},120)};
  $("#apl").onchange=function(){st.plat=this.value;saveUi();paint()};
  $("#aso").onchange=function(){st.sort=this.value;saveUi();paint()};
  $("#arastatus").addEventListener("click",function(e){
    var b=e.target.closest("[data-rast]");if(!b)return;
    if(b.dataset.rast==="now")autoRun(true);
    else if(b.dataset.rast==="pend"){var p=Retro.pending();if(p.length)openGame(p[0])}
    else if(b.dataset.rast==="cfg"){var it=document.querySelector('#side .it[data-p=settings]');if(it)it.click()}});
  $("#acontent").addEventListener("click",function(e){
    var c=e.target.closest(".acard");
    if(c){var id=c.dataset.id;
      if(st.sel===id)openGame(id);
      else{st.sel=id;[].forEach.call(document.querySelectorAll(".acard"),function(x){x.classList.toggle("sel",x===c)})}
      return}
    var r=e.target.closest(".arow");if(r)openGame(r.dataset.g)});
  paint();showRa();autoRun(false);xbRun(false)}
function refresh(){loadDb();updChips();paint();if(st.game)paintGame()}

/* ---- RetroAchievements: estado e automação ---- */
function raEmuGames(){return games().filter(function(g){return g.emu&&g.emu.pkg})}
function setRast(m){var e=$("#arastatus");if(e)e.innerHTML='<span>'+esc(m)+'</span>'}
function showRa(){
  var e=$("#arastatus");if(!e)return;
  if(!window.Retro||!useDb()||!raEmuGames().length){e.innerHTML="";return}
  if(!Retro.configured()){e.innerHTML='<span>RetroAchievements: configure seu usuário e a chave em Settings para puxar as conquistas dos jogos de emulador.</span><button class="bt ghost sm" data-rast="cfg" style="margin:0">Configurar</button>';return}
  var sum=DB.kvGet("ra:summary"),last=Number(DB.kvGet("ra:last")||0),pend=Retro.pending().length;
  e.innerHTML='<span>RetroAchievements: '+esc(sum||"ainda não sincronizado")+(last?" · "+fmt(last):"")+'</span>'+
    '<button class="bt ghost sm" data-rast="now" style="margin:0">Atualizar agora</button>'+(pend?'<button class="bt sm" data-rast="pend" style="margin:0">Revisar '+pend+' pendente(s)</button>':"")}
function xbRun(force){if(window.Xbox&&useDb()&&Xbox.configured())Xbox.autoAll({force:force,onMsg:setRast}).then(function(r){if(r&&!r.skip)refresh()})}
function autoRun(force){
  if(!window.Retro||!useDb()||!raEmuGames().length||!Retro.configured())return;
  Retro.autoAll({force:force,onMsg:setRast}).then(function(r){showRa();if(r&&!r.skip&&!r.busy)refresh()})}

/* ---- página do jogo ---- */
function findGame(id){return games().filter(function(g){return g.id===id})[0]}
function openGame(id){st.game=id;st.gtab="all";paintGame();var p=$("#pg-game");p.classList.add("show");p.setAttribute("aria-hidden","false")}
function closeGame(silent){
  var p=$("#pg-game");if(!p||!p.classList.contains("show"))return false;
  p.classList.remove("show");p.setAttribute("aria-hidden","true");st.game=null;
  if(!silent){var b=$("#ach-body");if(b&&b.firstChild){var sc=b.scrollTop;render();b.scrollTop=sc}}
  return true}
function pct(n,t){return t?Math.round(n/t*1000)/10:0}
function achRow(a,players){
  var lk=!a.unlocked,ex=a.ex||{},meta=[];
  meta.push(lk?"Bloqueada":"Desbloqueada"+(a.ts?" em "+fmt(a.ts):""));
  meta.push("Origem: "+srcName(a));
  if(a.pts)meta.push(a.pts+" pts");
  if(a.secret)meta.push("Secreta");
  if(a.hc&&a.unlocked)meta.push("Hardcore");
  if(a.src==="retro"){if(ex.ty&&TYPE[ex.ty])meta.push(TYPE[ex.ty]);if(players&&ex.n!=null)meta.push(pct(ex.n,players)+"% dos jogadores")}
  if(a.src==="xbox"&&ex.pr!=null)meta.push(ex.pr+"% dos jogadores");
  var how=visible(a)?(a.desc||"Sem descrição"):"Conquista secreta: a descrição aparece ao desbloquear.";
  return'<div class="ach'+(lk?" lk":"")+'"><div class="aic'+((a.src==="retro"||a.src==="xbox")&&a.badge?" bd":"")+'">'+badge(a)+'</div><div class="ab"><b>'+esc(a.name)+'</b><em>'+esc(how)+'</em>'+
    '<small>'+esc(meta.join(" · "))+'</small>'+
    (own(a)?'<div class="ac"><button class="bt sm" data-act="tog" data-a="'+esc(a.id)+'">'+(lk?"Desbloquear":"Bloquear")+'</button><button class="bt sm dg" data-act="del" data-a="'+esc(a.id)+'">Excluir</button></div>':"")+'</div></div>'}
function paintGame(){
  var g=findGame(st.game);if(!g){closeGame(true);return}
  var s=stats(g),a=achOf(g).slice(),last=null,lk=links[g.id],players=lk&&lk.metaObj?lk.metaObj.players:0;
  a.forEach(function(x){if(x.unlocked&&(!last||x.ts>last.ts))last=x});
  $("#gtitle").textContent=g.name;
  var l=a;
  if(st.gtab==="unl")l=a.filter(function(x){return x.unlocked}).sort(function(x,y){return(y.ts||0)-(x.ts||0)});
  else if(st.gtab==="loc")l=a.filter(function(x){return !x.unlocked});
  else if(st.gtab==="rec")l=a.filter(function(x){return x.unlocked}).sort(function(x,y){return(y.ts||0)-(x.ts||0)}).slice(0,10);
  var h='<div class="ghead"><div class="gcov">'+cover(g)+'</div><div class="gmeta"><h2>'+esc(g.name)+'</h2><p>Plataforma: '+esc(platOf(g))+'</p><p>'+(s.total?s.pct+"% concluído":"Sem conquistas")+'</p><div class="gbar"><u style="width:'+s.pct+'%"></u></div></div></div>';
  h+=window.Retro?Retro.panel(g):"";
  h+=window.Xbox?Xbox.panel(g):"";
  h+='<div class="gstats"><div class="gst"><b>'+s.total+'</b><span>Total</span></div><div class="gst"><b>'+s.unl+'</b><span>Desbloqueadas</span></div><div class="gst"><b>'+(s.total-s.unl)+'</b><span>Bloqueadas</span></div></div>';
  h+='<div class="glast">Última conquista desbloqueada: '+(last?'<b>'+esc(last.name)+'</b> · '+fmt(last.ts):"nenhuma ainda")+'</div>';
  h+='<div class="gtabs" id="gtabs">';
  [["all","Todas"],["unl","Desbloqueadas"],["loc","Bloqueadas"],["rec","Recentes"]].forEach(function(t){h+='<button data-gt="'+t[0]+'"'+(st.gtab===t[0]?' class="on"':"")+'>'+t[1]+'</button>'});
  h+='</div>';
  if(!a.length)h+='<div class="aemp">Este jogo ainda não tem conquistas. Vincule-o ao RetroAchievements (jogos de emulador) ou crie conquistas personalizadas.</div>';
  else if(!l.length)h+='<div class="aemp">Nenhuma conquista neste filtro.</div>';
  else l.forEach(function(x){h+=achRow(x,players)});
  h+='<div style="max-width:720px;margin:12px auto 0"><button class="bt" id="gadd">Adicionar conquista personalizada</button></div>';
  var body=$("#gbody"),sc=body.scrollTop;
  body.innerHTML=h;body.scrollTop=sc}

/* ---- ações ---- */
function bindGame(){
  $("#gback").addEventListener("click",function(){closeGame()});
  $("#gbody").addEventListener("click",function(e){
    var t=e.target.closest("[data-gt]");
    if(t){st.gtab=t.dataset.gt;paintGame();return}
    var xb=e.target.closest("[data-xb]");if(xb){if(window.Xbox)Xbox.act(xb.dataset.xb,st.game);return}
    var ra=e.target.closest("[data-ra]");
    if(ra){if(window.Retro)Retro.act(ra.dataset.ra,st.game,findGame(st.game));return}
    if(e.target.closest("#gadd")){openAdd();return}
    var b=e.target.closest("[data-act]");if(!b)return;
    var a=(db[st.game]||[]).filter(function(x){return String(x.id)===b.dataset.a})[0];if(!a||!own(a))return;
    if(b.dataset.act==="tog"){toggleAch(st.game,a);paintGame();updChips();if(window.bpNotify!==false)toast(a.unlocked?"Conquista desbloqueada":"Conquista bloqueada")}
    else if(b.dataset.act==="del"){if(confirm("Excluir esta conquista?")){delAch(st.game,a);paintGame();updChips()}}})}
function openAdd(){
  $("#fa_name").value="";$("#fa_desc").value="";$("#fa_pts").value="";$("#fa_sec").checked=false;
  $("#asheet").classList.add("open")}
function bindAdd(){
  $("#fa_cancel").onclick=function(){$("#asheet").classList.remove("open")};
  $("#fa_save").onclick=function(){
    var n=$("#fa_name").value.trim();if(!n){toast("Dê um nome à conquista");return}
    var p=parseInt($("#fa_pts").value,10);
    addCustom(st.game,{name:n,desc:$("#fa_desc").value.trim(),pts:p>0?p:0,secret:$("#fa_sec").checked,unlocked:false,ts:null,src:"custom"});
    $("#asheet").classList.remove("open");paintGame();updChips();toast("Conquista criada")}}

window.Ach={render:render,refresh:refresh,closeGame:closeGame,back:function(){return closeGame()},openGame:function(id){loadDb();openGame(id)},statsFor:function(id){loadDb();var g=findGame(id);return g?stats(g):null}};
bindGame();bindAdd();
})();
