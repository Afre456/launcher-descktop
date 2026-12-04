/* Game Hub: página de detalhes do jogo (estilo Hydra). Visual personalizável (fundo, logo e ícone),
   sinopse, desenvolvedora, data de lançamento, trailers e imagens (IGDB) e atalho para as conquistas. */
(function(){
"use strict";
var $=function(s){return document.querySelector(s)};
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function jparse(s){try{return JSON.parse(s)}catch(e){return null}}
function ls(k){try{return localStorage.getItem(k)||""}catch(e){return""}}
function toast(m){var t=$("#toast");if(!t)return;t.textContent=m;t.classList.add("on");clearTimeout(toast.h);toast.h=setTimeout(function(){t.classList.remove("on")},2800)}
function enc(s){return encodeURIComponent(s)}
function useDb(){return !!(window.DB&&DB.available)}
function hasN(){return !!window.Native}
function grad(h){h=+h||200;return"linear-gradient(160deg,hsl("+h+" 70% 48%),hsl("+((h+50)%360)+" 60% 14%))"}
var DAY=86400000,HID=100000,sidN=HID,IMG="https://images.igdb.com/igdb/image/upload/t_";
var ARROW='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>';
var st={gid:null,tab:"about",meta:null,loading:false,vk:"hero",more:false};
var onRes={},pickQ={hero:[],logo:[],icon:[]};
var F="name,summary,storyline,first_release_date,rating,aggregated_rating,genres.name,platforms.name,involved_companies.developer,involved_companies.publisher,involved_companies.company.name,videos.video_id,videos.name,screenshots.image_id,artworks.image_id,cover.image_id,url";

function games(){try{return JSON.parse(localStorage.getItem("bp_games")||"[]")}catch(e){return[]}}
function findGame(id){return games().filter(function(g){return g.id===id})[0]}
function cleanName(g){var n=String(g.name||"").replace(/^exemplo:\s*/i,"");if(!n&&g.rom&&g.rom.name)n=g.rom.name.replace(/\.[a-z0-9]+$/i,"");return n}
function getMeta(gid){var r=useDb()?DB.q("SELECT data,fetched FROM game_meta WHERE game_id=?",[gid])[0]:null;return r?{d:jparse(r.data)||{},t:r.fetched||0}:null}
function setMeta(gid,d){if(useDb())DB.x("INSERT OR REPLACE INTO game_meta(game_id,data,fetched) VALUES(?,?,?)",[gid,JSON.stringify(d),Date.now()])}

/* ---- IGDB (Twitch) ---- */
function twitch(){return{id:ls("bp_tid"),sec:ls("bp_tsec")}}
function igdbReady(){var t=twitch();return !!(t.id&&t.sec)}
function token(){
  var t=twitch(),c=useDb()?DB.cacheGet("ig:tok",30*DAY):null;
  if(c&&c.token&&c.id===t.id)return Promise.resolve(c);
  if(!window.Net)return Promise.resolve({err:"Rede indisponível"});
  return Net.req("POST","https://id.twitch.tv/oauth2/token?client_id="+enc(t.id)+"&client_secret="+enc(t.sec)+"&grant_type=client_credentials",{}).then(function(r){
    if(r.err)return{err:r.err};
    var j=jparse(r.body);
    if(r.status===200&&j&&j.access_token){var v={token:j.access_token,id:t.id};if(useDb())DB.cacheSet("ig:tok",v);return v}
    return{err:"Credenciais da Twitch inválidas (HTTP "+r.status+")"}})}
function igdb(body){
  if(!igdbReady())return Promise.resolve({err:"Configure a Twitch (Client ID e Secret) em Settings → APIs e credenciais.",cfg:true});
  return token().then(function(t){
    if(t.err)return t;
    return Net.req("POST","https://api.igdb.com/v4/games",{"Client-ID":twitch().id,"Authorization":"Bearer "+t.token,"Accept":"application/json"},body).then(function(r){
      if(r.err)return{err:r.err};
      if(r.status===401){if(useDb())DB.x("DELETE FROM cache WHERE key='ig:tok'");return{err:"A Twitch recusou o token; tente de novo"}}
      var j=jparse(r.body);
      if(r.status!==200||!Array.isArray(j))return{err:"O IGDB respondeu HTTP "+r.status};
      return{data:j}})})}
function conv(x){
  var devs=[],pubs=[];
  (x.involved_companies||[]).forEach(function(c){var n=c.company&&c.company.name;if(!n)return;if(c.developer&&devs.indexOf(n)<0)devs.push(n);if(c.publisher&&pubs.indexOf(n)<0)pubs.push(n)});
  return{id:x.id,name:x.name||"",summary:x.summary||"",story:x.storyline||"",release:x.first_release_date?x.first_release_date*1000:null,devs:devs,pubs:pubs,
    genres:(x.genres||[]).map(function(g){return g.name}),plats:(x.platforms||[]).map(function(p){return p.name}),rating:Math.round(x.aggregated_rating||x.rating||0),
    videos:(x.videos||[]).filter(function(v){return v.video_id}).map(function(v){return{id:v.video_id,name:v.name||"Vídeo"}}),
    shots:(x.screenshots||[]).map(function(s){return s.image_id}),arts:(x.artworks||[]).map(function(s){return s.image_id}),cover:(x.cover&&x.cover.image_id)||"",url:x.url||""}}
function platHint(g){var d=window.Retro&&g.emu&&g.emu.pkg?Retro.detect(g):null;return d&&d.keys.length?(Retro.LABEL[d.keys[0]]||""):""}
function pickBest(list,g){
  var q=cleanName(g),pl=platHint(g),N=window.Retro?Retro.norm:function(s){return String(s).toLowerCase()};
  var sc=list.map(function(x){var s=window.Retro?Retro.score(q,x.name):0;if(pl&&(x.platforms||[]).some(function(p){return N(p.name).indexOf(N(pl))>-1}))s+=0.05;return{x:x,s:s}}).sort(function(a,b){return b.s-a.s});
  return sc.length&&sc[0].s>=0.5?sc[0].x:null}
function fetchInfo(g,force){
  var cur=getMeta(g.id),d=cur?cur.d:{};
  if(!force&&d.igdb&&Date.now()-cur.t<14*DAY)return Promise.resolve(d);
  return igdb('search "'+cleanName(g).replace(/"/g," ")+'"; fields '+F+'; limit 8;').then(function(r){
    if(r.err){d.err=r.err;d.cfg=!!r.cfg;return d}
    delete d.err;delete d.cfg;
    var best=pickBest(r.data,g);
    if(best){d.igdb=conv(best);d.notfound=false}else{d.notfound=true}
    setMeta(g.id,d);return d})}

/* ---- visual automático (SteamGridDB): fundo, logo e ícone ---- */
function sgFirst(kind,name){
  return new Promise(function(res){
    var sg=ls("bp_key");if(!sg||!hasN()||!Native.search){res(null);return}
    var id=++sidN;onRes[id]=function(src,items){delete onRes[id];res(items&&items.length?items[0].u:null)};
    Native.search(id,kind,name,sg,"","")})}
function pickSave(kind,url){return new Promise(function(res){pickQ[kind].push(res);Native.pickImage(kind,url)})}
function autoVisual(g,d){
  d.visual=d.visual||{};d.tried=d.tried||{};
  var kinds=["hero","logo","icon"].filter(function(k){return !d.visual[k]&&!d.tried[k]});
  if(!kinds.length||!ls("bp_key")||!hasN()||!Native.pickImage)return Promise.resolve(false);
  var i=0,changed=false,nm=(d.igdb&&d.igdb.name)||cleanName(g);
  function next(){
    if(i>=kinds.length)return Promise.resolve();
    var k=kinds[i++];
    return sgFirst(k,nm).then(function(u){d.tried[k]=1;if(!u)return;return pickSave(k,u).then(function(r){if(r&&r.url){d.visual[k]=r.url;changed=true}})}).then(next)}
  return next().then(function(){setMeta(g.id,d);return changed})}

/* ---- página ---- */
function heroUrl(g,d){
  var v=d&&d.visual&&d.visual.hero;if(v)return v;
  var b=g.bgL||g.bg||g.bgP;if(b)return b;
  var ig=d&&d.igdb;if(ig&&ig.arts.length)return IMG+"1080p/"+ig.arts[0]+".jpg";if(ig&&ig.shots.length)return IMG+"1080p/"+ig.shots[0]+".jpg";
  return g.cover||""}
function fdate(ms){return ms?new Date(ms).toLocaleDateString("pt-BR",{day:"2-digit",month:"long",year:"numeric"}):""}
function tabsHtml(){var h='<div class="gtabs" id="htabs">';[["about","Sobre"],["media","Mídia"],["ach","Conquistas"]].forEach(function(t){h+='<button data-ht="'+t[0]+'"'+(st.tab===t[0]?' class="on"':"")+'>'+t[1]+'</button>'});return h+"</div>"}
function bodyAbout(g,d){
  var ig=d.igdb,h='<div class="hsec">';
  if(st.loading&&!ig)return h+'<div class="aemp">Buscando as informações do jogo…</div></div>';
  if(d.err)return h+'<div class="aemp">'+esc(d.err)+'</div>'+(d.cfg?'<div class="btrow" style="justify-content:center"><button class="bt sm" data-h="cfg">Abrir configurações</button></div>':'<div class="btrow" style="justify-content:center"><button class="bt sm" data-h="refresh">Tentar de novo</button></div>')+'</div>';
  if(!ig)return h+'<div class="aemp">Não encontrei este jogo no IGDB com o nome “'+esc(cleanName(g))+'”.</div><div class="btrow" style="justify-content:center"><button class="bt sm" data-h="pickgame">Escolher o jogo manualmente</button></div></div>';
  var f=[["Desenvolvedora",ig.devs.join(", ")],["Publicadora",ig.pubs.join(", ")],["Lançamento",fdate(ig.release)],["Gêneros",ig.genres.join(", ")],["Plataformas",ig.plats.join(", ")],["Avaliação",ig.rating?ig.rating+" / 100":""]].filter(function(x){return x[1]});
  h+='<div class="cd hfacts" style="max-width:none">'+f.map(function(x){return'<div class="rw"><span>'+x[0]+'</span><b style="text-align:right;font-size:13px">'+esc(x[1])+'</b></div>'}).join("")+'</div>';
  var syn=ig.summary||"",full=st.more&&ig.story?syn+"\n\n"+ig.story:syn;
  h+='<h3 style="margin:14px 0 8px;font-size:15px">Sinopse</h3><div class="hsyn">'+esc(full||"O IGDB não tem sinopse para este jogo.")+'</div>';
  if(ig.story&&!st.more)h+='<div class="btrow" style="margin-top:8px"><button class="bt ghost sm" data-h="more" style="margin:0">Ler a história completa</button></div>';
  h+='<p class="mu" style="margin-top:12px">Fonte: IGDB (“'+esc(ig.name)+'”). A sinopse vem em inglês.</p><div class="btrow"><button class="bt ghost sm" data-h="pickgame" style="margin:0">Não é esse jogo?</button><button class="bt ghost sm" data-h="refresh" style="margin:0">Atualizar dados</button></div></div>';
  return h}
function bodyMedia(g,d){
  var ig=d.igdb,h='<div class="hsec">';
  if(!ig)return h+'<div class="aemp">'+(st.loading?"Buscando…":"Sem informações do jogo ainda. Veja a aba Sobre.")+'</div></div>';
  h+='<h3 style="margin:0 0 8px;font-size:15px">Trailers e vídeos</h3>';
  if(!ig.videos.length)h+='<div class="mu">O IGDB não tem vídeos para este jogo.</div>';
  ig.videos.forEach(function(v){h+='<button class="hvid" data-yt="'+esc(v.id)+'"><span class="vt"><img src="https://img.youtube.com/vi/'+esc(v.id)+'/hqdefault.jpg" alt="" loading="lazy"></span><span><b style="font-size:13px">'+esc(v.name)+'</b><small style="display:block;color:var(--mu);font-size:11px;margin-top:2px">Abre no YouTube</small></span></button>'});
  var imgs=ig.shots.map(function(i){return{t:IMG+"screenshot_med/"+i+".jpg",u:IMG+"1080p/"+i+".jpg"}}).concat(ig.arts.map(function(i){return{t:IMG+"screenshot_med/"+i+".jpg",u:IMG+"1080p/"+i+".jpg"}}));
  h+='<h3 style="margin:16px 0 8px;font-size:15px">Imagens</h3>';
  if(!imgs.length)h+='<div class="mu">O IGDB não tem imagens para este jogo.</div>';
  else h+='<div class="hshots">'+imgs.map(function(x){return'<img src="'+esc(x.t)+'" data-full="'+esc(x.u)+'" alt="" loading="lazy">'}).join("")+'</div>';
  return h+'</div>'}
function bodyAch(g,d){
  var s=window.Ach&&Ach.statsFor?Ach.statsFor(g.id):null,h='<div class="hsec">';
  h+='<div class="gstats" style="max-width:none"><div class="gst"><b>'+(s?s.total:0)+'</b><span>Total</span></div><div class="gst"><b>'+(s?s.unl:0)+'</b><span>Desbloqueadas</span></div><div class="gst"><b>'+(s?s.pct:0)+'%</b><span>Concluído</span></div></div>';
  h+='<div class="btrow"><button class="bt sm" data-h="ach" style="margin:0">Abrir a lista de conquistas</button></div>';
  h+='<p class="mu" style="margin-top:12px">As conquistas vêm do RetroAchievements (jogos de emulador), do Xbox (via OpenXBL) e das que você cria. PlayStation: sem API oficial; veja Settings → Contas e integrações.</p></div>';
  return h}
function paint(){
  var g=findGame(st.gid);if(!g){close(true);return}
  var d=st.meta||{},ig=d.igdb,vis=d.visual||{},hero=heroUrl(g,d);
  var icon=vis.icon||(ig&&ig.cover?IMG+"cover_small/"+ig.cover+".jpg":g.cover||"");
  var sub=[ig&&ig.devs.length?ig.devs[0]:"",ig&&ig.release?new Date(ig.release).getFullYear():""].filter(Boolean).join(" · ");
  var h='<div class="hhero'+(hero&&hero===g.cover?" cv":"")+'" style="'+(hero?"background-image:url('"+esc(hero)+"')":"background:"+grad(g.hue))+'"><div class="hshade"></div>'+
    '<button class="mbtn hback" id="hbk" aria-label="Voltar">'+ARROW+'</button>'+
    '<div class="hbar">'+(icon?'<img class="hico" src="'+esc(icon)+'" alt="">':"")+'<div class="hid">'+(vis.logo?'<img class="hlogo" src="'+esc(vis.logo)+'" alt="'+esc(g.name)+'">':'<h2>'+esc(g.name)+'</h2>')+(sub?'<small>'+esc(sub)+'</small>':"")+'</div></div></div>'+
    '<div class="hact"><button class="bt" data-h="play">Jogar</button><button class="bt ghost" data-h="ach">Conquistas</button><button class="bt ghost" data-h="vis">Editar visual</button></div>'+tabsHtml()+
    (st.tab==="media"?bodyMedia(g,d):st.tab==="ach"?bodyAch(g,d):bodyAbout(g,d));
  var b=$("#hubbody"),sc=b.scrollTop;b.innerHTML=h;b.scrollTop=sc}

function open(gid){
  var g=findGame(gid);if(!g)return;
  st.gid=gid;st.tab="about";st.more=false;var c=getMeta(gid);st.meta=c?c.d:{};st.loading=true;
  paint();var p=$("#pg-hub");p.classList.add("show");p.setAttribute("aria-hidden","false");
  var stale=!c||!c.d.igdb||Date.now()-c.t>14*DAY;
  (stale?fetchInfo(g,false):Promise.resolve(st.meta)).then(function(d){
    if(st.gid!==gid)return;st.meta=d;paint();
    return autoVisual(g,d).then(function(ch){if(st.gid===gid){st.meta=getMeta(gid)?getMeta(gid).d:d;st.loading=false;paint()}})
  }).then(function(){st.loading=false}).catch(function(){st.loading=false;if(st.gid===gid)paint()})}
function close(silent){
  var p=$("#pg-hub");if(!p||!p.classList.contains("show"))return false;
  p.classList.remove("show");p.setAttribute("aria-hidden","true");st.gid=null;return true}
function back(){var v=$("#hview");if(v&&v.classList.contains("open")){v.classList.remove("open");return true}return close()}

/* ---- editor de visual ---- */
function setVk(k){
  st.vk=k;[].forEach.call(document.querySelectorAll("#vsheet [data-vk]"),function(b){b.classList.toggle("on",b.dataset.vk===k)});
  $("#vg").className="grid"+(k==="hero"?" hw":k==="logo"?" hl":k==="icon"?" hq":"")}
function openVis(){
  var g=findGame(st.gid);if(!g)return;
  $("#vq").value=(st.meta&&st.meta.igdb&&st.meta.igdb.name)||cleanName(g);
  setVk(st.vk==="game"?"hero":st.vk||"hero");$("#vsheet").classList.add("open");vsearch()}
function vst(t){$("#vst").textContent=t}
function vsearch(){
  var k=st.vk,q=$("#vq").value.trim(),box=$("#vg");box.innerHTML="";
  if(!q){vst("Digite o nome do jogo.");return}
  if(k==="game")return gameSearch(q);
  var sg=ls("bp_key"),tw=twitch(),useI=k==="hero"&&igdbReady();
  if(!sg&&!useI){vst("Configure a chave da SteamGridDB em Settings → APIs e credenciais para buscar "+(k==="hero"?"fundos":k==="logo"?"logos":"ícones")+".");return}
  if(!hasN()||!Native.search){vst("Disponível só no aplicativo.");return}
  var id=++sidN,pend=(sg?1:0)+(useI?1:0),tot=0,errs=[];
  vst("Buscando…");
  onRes[id]=function(src,items,err){
    pend--;tot+=items.length;if(err)errs.push(src+": "+err);
    items.forEach(function(it){
      var d=document.createElement("div");d.className="gi";var im=document.createElement("img");im.alt="";im.loading="lazy";im.src=it.t;
      var b=document.createElement("span");b.textContent=src==="SteamGridDB"?"Steam":"Twitch";d.appendChild(im);d.appendChild(b);
      d.onclick=function(){choose(k,it.u,d)};box.appendChild(d)});
    vst(pend>0?"Buscando… "+tot:(tot?tot+" opções. Toque para escolher.":"Nada encontrado"+(errs.length?" ("+errs.join("; ")+")":".")))};
  Native.search(id,k,q,sg,useI?tw.id:"",useI?tw.sec:"")}
function choose(k,url,el){
  if(el)el.classList.add("busy");vst("Baixando imagem…");
  pickSave(k,url).then(function(r){
    if(el)el.classList.remove("busy");
    if(!r||!r.url){vst("Falhou: "+((r&&r.err)||"imagem inválida"));return}
    var d=st.meta||{};d.visual=d.visual||{};d.visual[k]=r.url;st.meta=d;setMeta(st.gid,d);paint();vst("Pronto. Você pode escolher outra ou fechar.")})}
function gameSearch(q){
  vst("Buscando no IGDB…");
  igdb('search "'+q.replace(/"/g," ")+'"; fields name,first_release_date,platforms.name,cover.image_id; limit 12;').then(function(r){
    var box=$("#vg");box.className="grid";box.innerHTML="";
    if(r.err){vst(r.err);return}
    if(!r.data.length){vst("Nada encontrado.");return}
    vst("Toque no jogo certo.");
    r.data.forEach(function(x){
      var d=document.createElement("div");d.className="ap";d.style.gridColumn="1/-1";
      if(x.cover&&x.cover.image_id){var im=document.createElement("img");im.alt="";im.src=IMG+"cover_small/"+x.cover.image_id+".jpg";d.appendChild(im)}
      var s=document.createElement("span");s.innerHTML=esc(x.name)+'<small style="display:block;color:#8b9bb0;font-size:11px">'+esc([x.first_release_date?new Date(x.first_release_date*1000).getFullYear():"",(x.platforms||[]).slice(0,3).map(function(p){return p.name}).join(", ")].filter(Boolean).join(" · "))+'</small>';d.appendChild(s);
      d.onclick=function(){useGame(x.id)};box.appendChild(d)})})}
function useGame(id){
  vst("Carregando o jogo escolhido…");
  igdb("where id = "+Number(id)+"; fields "+F+"; limit 1;").then(function(r){
    if(r.err||!r.data.length){vst(r.err||"Não encontrado");return}
    var d=st.meta||{};d.igdb=conv(r.data[0]);d.notfound=false;delete d.err;st.meta=d;setMeta(st.gid,d);
    $("#vsheet").classList.remove("open");paint();toast("Jogo atualizado")})}

/* ---- eventos ---- */
function bind(){
  var pg=$("#pg-hub");
  pg.addEventListener("click",function(e){
    var t=e.target;
    if(t.closest("#hbk")){close();return}
    var tb=t.closest("[data-ht]");if(tb){st.tab=tb.dataset.ht;paint();return}
    var yt=t.closest("[data-yt]");if(yt){var u="https://www.youtube.com/watch?v="+yt.dataset.yt;if(!(hasN()&&Native.openUrl&&Native.openUrl(u)))toast("Não foi possível abrir o YouTube");return}
    var im=t.closest("[data-full]");if(im){var v=$("#hview");v.querySelector("img").src=im.dataset.full;v.classList.add("open");return}
    var b=t.closest("[data-h]");if(!b)return;
    var a=b.dataset.h,g=findGame(st.gid);
    if(a==="play"){if(window.bpLaunch)bpLaunch(st.gid)}
    else if(a==="ach"){var it=document.querySelector('#side .it[data-p=achievements]');if(it)it.click();if(window.Ach&&Ach.openGame)Ach.openGame(g.id)}
    else if(a==="vis")openVis();
    else if(a==="more"){st.more=true;paint()}
    else if(a==="refresh"){st.loading=true;paint();fetchInfo(g,true).then(function(d){st.meta=d;st.loading=false;paint()})}
    else if(a==="pickgame"){st.vk="game";openVis();setVk("game");vsearch()}
    else if(a==="cfg"){var s=document.querySelector('#side .it[data-p=settings]');if(s)s.click()}});
  $("#hview").addEventListener("click",function(){this.classList.remove("open")});
  $("#vx").onclick=function(){$("#vsheet").classList.remove("open")};
  $("#vgo").onclick=vsearch;
  $("#vq").onkeydown=function(e){if(e.key==="Enter")vsearch()};
  [].forEach.call(document.querySelectorAll("#vsheet [data-vk]"),function(b){b.onclick=function(){setVk(b.dataset.vk);vsearch()}});
  $("#vclr").onclick=function(){
    var k=st.vk;if(k==="game"){vst("Escolha um jogo na lista.");return}
    var d=st.meta||{};d.visual=d.visual||{};delete d.visual[k];d.tried=d.tried||{};d.tried[k]=1;st.meta=d;setMeta(st.gid,d);paint();vst("Removido.")};
  var dt=$("#dt");if(dt)dt.addEventListener("click",function(){var id=window.bpSel&&bpSel();if(id)open(id);else toast("Selecione um jogo")})}

/* resultados e downloads do lado nativo (sem atrapalhar o fluxo da Home) */
var prevR=window.onResults,prevP=window.onPicked;
window.onResults=function(id,k,src,items,err){
  if(id>=HID){var f=onRes[id];if(f)f(src,items||[],err);return}
  if(prevR)return prevR.apply(this,arguments)};
window.onPicked=function(k,url,err){
  if(pickQ[k]){var f=pickQ[k].shift();if(f)f({url:url,err:err});return}
  if(prevP)return prevP.apply(this,arguments)};

window.Hub={open:open,close:close,back:back,fetchInfo:fetchInfo};
bind();
})();
