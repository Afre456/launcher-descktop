/* Xbox (experimental): conquistas via OpenXBL (serviço de terceiros). O usuário entra no xbl.io com a conta Microsoft
   (na página da Microsoft) e cria uma chave de API; o app só guarda essa chave, nunca a senha. */
(function(){
"use strict";
var $=function(s){return document.querySelector(s)};
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function jparse(s){try{return JSON.parse(s)}catch(e){return null}}
function ls(k){try{return localStorage.getItem(k)||""}catch(e){return""}}
function toast(m){var t=$("#toast");if(!t)return;t.textContent=m;t.classList.add("on");clearTimeout(toast.h);toast.h=setTimeout(function(){t.classList.remove("on")},3000)}
var BASE="https://xbl.io/api/v2",DAY=86400000;
function hasDb(){return !!(window.DB&&DB.available)}
function key(){return ls("bp_xblkey")}
function configured(){return !!key()}
function call(path){
  if(!key())return Promise.resolve({err:"Configure a chave do OpenXBL em Settings → APIs e credenciais"});
  if(!window.Net)return Promise.resolve({err:"Rede indisponível"});
  return Net.req("GET",BASE+path,{"X-Authorization":key(),"Accept":"application/json"}).then(function(r){
    if(r.err)return{err:r.err};
    if(r.status===401||r.status===403)return{err:"Chave do OpenXBL inválida (HTTP "+r.status+")"};
    if(r.status===429)return{err:"Limite de pedidos do OpenXBL atingido; tente mais tarde"};
    var j=jparse(r.body);
    if(r.status!==200||j==null)return{err:"O OpenXBL respondeu HTTP "+r.status+(r.body?": "+String(r.body).replace(/\s+/g," ").slice(0,100):"")};
    return{data:j}})}
/* leitura tolerante: o formato exato da resposta vem do serviço de terceiros */
function walk(o,fn,d){d=d||0;if(d>6||o==null)return;if(fn(o))return o;if(typeof o==="object"){var ks=Object.keys(o);for(var i=0;i<ks.length;i++){var r=walk(o[ks[i]],fn,d+1);if(r!==undefined)return r}}}
function findArr(o,prop){var r=walk(o,function(x){return Array.isArray(x)&&x.length&&x[0]&&typeof x[0]==="object"&&x[0][prop]!==undefined});return r}
function findXuid(o){var v;walk(o,function(x){if(x&&typeof x==="object"&&!Array.isArray(x)){var k=Object.keys(x);for(var i=0;i<k.length;i++){if(/^xuid$/i.test(k[i])&&/^\d{12,20}$/.test(String(x[k[i]]))){v=String(x[k[i]]);return true}}if(/^\d{15,17}$/.test(String(x.id||""))&&(x.settings||x.hostId||x.isSponsoredUser!==undefined)){v=String(x.id);return true}}return false});return v}
function findTag(o){var v;walk(o,function(x){if(x&&x.id==="Gamertag"&&x.value){v=x.value;return true}if(x&&typeof x==="object"&&typeof x.gamertag==="string"){v=x.gamertag;return true}return false});return v}
function getXuid(){
  var c=hasDb()?DB.kvGet("xbox:xuid"):"";if(c)return Promise.resolve({xuid:c});
  return call("/account").then(function(r){
    if(r.err)return r;
    var x=findXuid(r.data);if(!x)return{err:"Não consegui ler o XUID da sua conta no OpenXBL"};
    if(hasDb()){DB.kvSet("xbox:xuid",x);DB.kvSet("xbox:tag",findTag(r.data)||"")}
    return{xuid:x}})}
function titles(xuid){
  var c=hasDb()?DB.cacheGet("xbox:titles",DAY):null;if(c)return Promise.resolve(c);
  return call("/player/titleHistory/"+xuid).then(function(r){
    if(r.err)return{err:r.err};
    var arr=findArr(r.data,"titleId")||[];
    var l=arr.map(function(t){return{id:String(t.titleId),name:String(t.name||""),img:String(t.displayImage||""),dev:Array.isArray(t.devices)?t.devices.join(","):String(t.devices||"")}}).filter(function(t){return t.id&&t.name});
    if(hasDb())DB.cacheSet("xbox:titles",l);
    return l})}
function ts(s){if(!s)return null;var t=Date.parse(s);return(isNaN(t)||t<9.46e11)?null:t}
function link(gid,t){
  return DB.x("INSERT OR REPLACE INTO links(game_id,source,ext_game_id,title,console_id,console_name,image,num_ach,linked_at,meta) VALUES(?,?,?,?,?,?,?,?,?,?)",[gid,"xbox",t.id,t.name,0,"Xbox",t.img||"",0,Date.now(),JSON.stringify({dev:t.dev||""})])}
function getLink(gid){return hasDb()?DB.q("SELECT * FROM links WHERE game_id=? AND source='xbox'",[gid])[0]||null:null}
function log(gid,ok,m){if(hasDb())DB.x("INSERT INTO sync_runs(source,game_id,at,ok,message) VALUES(?,?,?,?,?)",["xbox",gid,Date.now(),ok?1:0,m||""])}
function refresh(){if(window.Ach&&Ach.refresh)Ach.refresh()}
function getAch(xuid,id,dev){
  var paths=["/achievements/player/"+xuid+"/title/"+id,"/achievements/x360/"+xuid+"/title/"+id];
  if(/360/i.test(dev||""))paths.reverse();
  function tryP(i){
    return call(paths[i]).then(function(r){
      var arr=r.data?(findArr(r.data,"progressState")||findArr(r.data,"name")||[]):[];
      if(arr.length)return{arr:arr};
      if(i+1<paths.length)return tryP(i+1);
      return{err:r.err||"O OpenXBL não devolveu conquistas para este jogo"}})}
  return tryP(0)}
function syncGame(gid){
  var lk=getLink(gid);if(!lk)return Promise.resolve({ok:false,msg:"Jogo ainda não vinculado ao Xbox"});
  var meta0=jparse(lk.meta)||{};
  return getXuid().then(function(x){
    if(x.err){log(gid,false,x.err);return{ok:false,msg:x.err}}
    return getAch(x.xuid,lk.ext_game_id,meta0.dev).then(function(r){
      if(r.err){log(gid,false,r.err);return{ok:false,msg:r.err}}
      var arr=r.arr,prev={};
      DB.q("SELECT ext_id,unlocked FROM achievements WHERE game_id=? AND source='xbox'",[gid]).forEach(function(p){prev[p.ext_id]=p.unlocked});
      var L=[],got=0,ids=[];
      arr.forEach(function(a,i){
        var tu=ts(a.progression&&a.progression.timeUnlocked)||ts(a.timeUnlocked),
          has=a.progressState==="Achieved"||a.unlocked===true||a.isUnlocked===true||(!!tu&&a.progressState!=="NotStarted"),
          at=has?(tu||Date.now()):null,id=String(a.id!==undefined?a.id:a.name),
          assets=a.mediaAssets||[],icon=((assets.filter(function(m){return m.type==="Icon"})[0]||assets[0]||{}).url)||a.imageUrl||a.icon||"",gs=0;
        (a.rewards||[]).forEach(function(w){if(!w.type||/gamerscore/i.test(w.type))gs=Number(w.value)||gs});
        if(!gs)gs=Number(a.gamerscore||a.gamerScore||0)||0;
        var desc=has?(a.description||a.lockedDescription||""):(a.lockedDescription||a.description||""),
          extra=JSON.stringify({pr:a.rarity&&a.rarity.currentPercentage!==undefined?Number(a.rarity.currentPercentage):null});
        ids.push(id);if(has)got++;
        L.push(["INSERT OR IGNORE INTO achievements(game_id,source,ext_id,title,description,points,secret,badge,order_idx,unlocked,unlocked_at,hardcore,extra) VALUES(?,?,?,?,?,?,?,?,?,?,?,0,?)",[gid,"xbox",id,String(a.name||""),desc,gs,a.isSecret?1:0,icon,i,has?1:0,at,extra]]);
        L.push(["UPDATE achievements SET title=?,description=?,points=?,secret=?,badge=?,order_idx=?,unlocked=?,unlocked_at=?,extra=? WHERE game_id=? AND source='xbox' AND ext_id=?",[String(a.name||""),desc,gs,a.isSecret?1:0,icon,i,has?1:0,at,extra,gid,id]]);
        if(has&&!prev[id])L.push(["INSERT INTO history(game_id,source,ext_id,title,at,kind) VALUES(?,?,?,?,?,?)",[gid,"xbox",id,String(a.name||""),at,"unlock"]])});
      if(ids.length&&ids.length<900)L.push(["DELETE FROM achievements WHERE game_id=? AND source='xbox' AND ext_id NOT IN ("+ids.map(function(){return"?"}).join(",")+")",[gid].concat(ids)]);
      meta0.sync=Date.now();
      L.push(["UPDATE links SET num_ach=?,meta=? WHERE game_id=? AND source='xbox'",[arr.length,JSON.stringify(meta0),gid]]);
      L.push(["INSERT INTO sync_runs(source,game_id,at,ok,message) VALUES(?,?,?,?,?)",["xbox",gid,Date.now(),1,got+" de "+arr.length]]);
      var ok=DB.batch(L);refresh();
      return ok?{ok:true,msg:got+" de "+arr.length+" conquistas",got:got,total:arr.length}:{ok:false,msg:"Falha ao gravar no banco"}})})}
function attempt(g){var v=hasDb()?DB.kvGet("xbauto:"+g.id):null;return v?jparse(v):null}
function setAttempt(g,r){if(hasDb())DB.kvSet("xbauto:"+g.id,JSON.stringify({t:Date.now(),r:r,n:g.name}))}
var running=false;
function autoAll(o){
  o=o||{};var say=o.onMsg||function(){},force=!!o.force;
  if(running||!configured()||!hasDb())return Promise.resolve({skip:true});
  if(!force&&Date.now()-Number(DB.kvGet("xbox:last")||0)<6*3600*1000)return Promise.resolve({skip:true});
  var games=[];try{games=JSON.parse(localStorage.getItem("bp_games")||"[]")}catch(e){}
  running=true;var S={linked:0,synced:0,errs:0,first:""};
  function fail(m){S.errs++;if(!S.first)S.first=m}
  function end(){var t=S.linked+" vinculado(s) · "+S.synced+" sincronizado(s)"+(S.errs?" · erro: "+S.first:"");DB.kvSet("xbox:summary",t);DB.kvSet("xbox:last",String(S.errs?Date.now()-5*3600*1000:Date.now()));running=false;say("Xbox: "+t);refresh();return S}
  say("Xbox: lendo seus jogos…");
  return getXuid().then(function(x){
    if(x.err){fail(x.err);return end()}
    return titles(x.xuid).then(function(tl){
      if(tl.err){fail(tl.err);return end()}
      var i=0;
      function next(){
        if(i>=games.length)return Promise.resolve();
        var g=games[i++],lk=getLink(g.id);
        if(lk){var m=jparse(lk.meta)||{};return(force||!m.sync||Date.now()-m.sync>6*3600*1000?syncGame(g.id).then(function(r){if(r.ok)S.synced++;else fail(r.msg)}):Promise.resolve()).then(next)}
        var at=attempt(g);if(!force&&at&&at.n===g.name&&Date.now()-at.t<7*DAY)return next();
        var q=String(g.name||"").replace(/^exemplo:\s*/i,""),best=null,second=null;
        tl.forEach(function(t){var s=window.Retro?Retro.score(q,t.name):0;if(!best||s>best.s){second=best;best={t:t,s:s}}else if(!second||s>second.s)second=best&&s<best.s?{t:t,s:s}:second});
        if(best&&(best.s===1||(best.s>=0.85&&(!second||best.s-second.s>=0.15)))){link(g.id,best.t);setAttempt(g,"linked");S.linked++;return syncGame(g.id).then(function(r){if(r.ok)S.synced++;else fail(r.msg)}).then(next)}
        setAttempt(g,"none");return next()}
      return next().then(end)})}).catch(function(e){fail(String(e&&e.message||e));return end()})}

function panel(g){
  if(!hasDb())return"";
  if(!configured())return'<div class="rapanel"><b>Xbox (OpenXBL)</b><p class="mu">Configure a chave do OpenXBL em Settings para puxar conquistas de jogos Xbox.</p></div>';
  var lk=getLink(g.id);
  if(!lk)return'<div class="rapanel"><b>Xbox (OpenXBL)</b><p class="mu">Este jogo não foi encontrado no seu histórico do Xbox. Só entram jogos que você já jogou no Xbox, com o mesmo nome.</p></div>';
  var m=jparse(lk.meta)||{},r=DB.q("SELECT ok,message,at FROM sync_runs WHERE game_id=? AND source='xbox' ORDER BY id DESC LIMIT 1",[g.id])[0];
  return'<div class="rapanel"><b>Xbox: '+esc(lk.title)+'</b><p class="mu">Vinculado ao seu histórico do Xbox'+(m.sync?" · última sincronização "+new Date(m.sync).toLocaleString("pt-BR"):"")+'.</p><div class="btrow"><button class="bt sm" data-xb="sync" style="margin:0">Sincronizar Xbox</button><button class="bt ghost sm dg" data-xb="unlink" style="margin:0">Desvincular</button></div><div class="st-msg" id="xb_msg">'+(r?"Última tentativa: "+(r.ok?"ok":"falhou")+" · "+esc(r.message||"")+" · "+new Date(r.at).toLocaleString("pt-BR"):"")+'</div></div>'}
function act(a,gid){
  if(a==="sync"){var e=$("#xb_msg");if(e)e.textContent="Sincronizando…";syncGame(gid).then(function(r){toast(r.ok?"Xbox: "+r.msg:"Falhou: "+r.msg);if(!r.ok){var e2=$("#xb_msg");if(e2)e2.textContent=r.msg}})}
  else if(a==="unlink"){if(confirm("Desvincular este jogo do Xbox?")){DB.batch([["DELETE FROM links WHERE game_id=? AND source='xbox'",[gid]],["DELETE FROM achievements WHERE game_id=? AND source='xbox'",[gid]],["DELETE FROM history WHERE game_id=? AND source='xbox'",[gid]]]);refresh()}}}
window.Xbox={configured:configured,autoAll:autoAll,syncGame:syncGame,panel:panel,act:act,call:call,getXuid:getXuid};
})();
