/* RetroAchievements (Etapa 4/6): identifica o jogo, descobre o console pelo emulador, guarda o vínculo e sincroniza as conquistas.
   Usa a API oficial (API_GetConsoleIDs, API_GetGameList, API_GetGameInfoAndUserProgress) com usuário e Web API Key. */
(function(){
"use strict";
var $=function(s){return document.querySelector(s)};
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function jparse(s){try{return JSON.parse(s)}catch(e){return null}}
function ls(k){try{return localStorage.getItem(k)||""}catch(e){return""}}
function toast(m){var t=$("#toast");if(!t)return;t.textContent=m;t.classList.add("on");clearTimeout(toast.h);toast.h=setTimeout(function(){t.classList.remove("on")},3000)}
var API="https://retroachievements.org/API/",MEDIA="https://media.retroachievements.org",DAY=86400000;
function enc(s){return encodeURIComponent(s)}
function hasDb(){return !!(window.DB&&DB.available)}
function cred(){return{u:ls("bp_raus"),k:ls("bp_rakey")}}
function configured(){var c=cred();return !!(c.u&&c.k)}
function pick(o){for(var i=1;i<arguments.length;i++){var v=o[arguments[i]];if(v!==undefined&&v!==null)return v}return undefined}
function num(v){var n=Number(v);return isNaN(n)?0:n}
function ts(s){if(!s)return null;var t=Date.parse(String(s).replace(" ","T")+"Z");return isNaN(t)?null:t}
function iconUrl(p){return p?MEDIA+(String(p).charAt(0)==="/"?"":"/")+p:""}
function badgeUrl(badge,unlocked){return badge?MEDIA+"/Badge/"+badge+(unlocked?"":"_lock")+".png":""}

function call(file,params){
  var c=cred();
  if(!c.u||!c.k)return Promise.resolve({err:"Configure o RetroAchievements em Settings → APIs e credenciais"});
  if(!window.Net)return Promise.resolve({err:"Rede indisponível"});
  var p=Object.assign({z:c.u},params||{}),qs=Object.keys(p).map(function(k){return k+"="+enc(p[k])}).join("&");
  return Net.req("GET",API+file+"?"+qs+"&y="+enc(c.k),{Accept:"application/json"}).then(function(r){
    if(r.err)return{err:r.err};
    if(r.status===401||r.status===403)return{err:"Chave do RetroAchievements inválida (HTTP "+r.status+")"};
    if(r.status!==200)return{err:"O RetroAchievements respondeu HTTP "+r.status+(r.body?": "+String(r.body).replace(/\s+/g," ").slice(0,100):"")};
    var j=jparse(r.body);
    if(j==null)return{err:"Resposta inesperada do RetroAchievements (não veio em JSON)"};
    var em=(j&&typeof j==="object"&&!Array.isArray(j))?(j.Error||j.error||((j.message&&!j.Achievements&&!j.ID)?j.message:"")):"";
    if(em)return{err:"RetroAchievements: "+String(em).slice(0,120)};
    return{data:j}})}

/* ---- consoles: reconhecimento pelo emulador e pela extensão do arquivo ---- */
var CN={ps1:["PlayStation"],ps2:["PlayStation 2"],psp:["PlayStation Portable","PSP"],dc:["Dreamcast"],arcade:["Arcade"],gc:["GameCube"],wii:["Wii"],n64:["Nintendo 64"],
  gba:["Game Boy Advance"],gbc:["Game Boy Color"],gb:["Game Boy"],nes:["NES/Famicom","NES"],snes:["SNES/Super Famicom","SNES"],md:["Genesis/Mega Drive","Mega Drive"],
  sms:["Master System"],gg:["Game Gear"],sat:["Sega Saturn","Saturn"],scd:["Sega CD","Mega CD"],pce:["PC Engine/TurboGrafx-16","PC Engine"],nds:["Nintendo DS"],a26:["Atari 2600"]};
var LABEL={ps1:"PlayStation",ps2:"PlayStation 2",psp:"PSP",dc:"Dreamcast",arcade:"Arcade",gc:"GameCube",wii:"Wii",n64:"Nintendo 64",gba:"Game Boy Advance",gbc:"Game Boy Color",gb:"Game Boy",nes:"NES",snes:"SNES",md:"Mega Drive",sms:"Master System",gg:"Game Gear",sat:"Saturn",scd:"Sega CD",pce:"PC Engine",nds:"Nintendo DS",a26:"Atari 2600"};
var EMUS=[
  [/yuzu|eden|citron|suyu|sudachi|torzu|kenji|skyline/,[],"emulador de Switch",true],
  [/ppsspp/,["psp"],"PPSSPP"],
  [/aethersx2|nethersx2|armsx2|pcsx2/,["ps2"],"emulador de PS2"],
  [/duckstation|epsxe|fpse|pcsx/,["ps1"],"DuckStation"],
  [/flycast|redream|reicast|dreamcast/,["dc","arcade"],"Flycast"],
  [/dolphin/,["gc","wii"],"Dolphin"],
  [/mupen|m64plus/,["n64"],"emulador de N64"],
  [/mgba|vba|myboy/,["gba"],"emulador de GBA"],
  [/melonds|drastic|desmume/,["nds"],"emulador de DS"],
  [/snes9x|snesdroid/,["snes"],"Snes9x"],
  [/fceux|nestopia|nesemu/,["nes"],"emulador de NES"],
  [/retroarch/,[],"RetroArch"]];
var EXT={gba:"gba",gbc:"gbc",gb:"gb",nes:"nes",sfc:"snes",smc:"snes",md:"md",gen:"md",smd:"md",n64:"n64",z64:"n64",v64:"n64",pce:"pce",sms:"sms",gg:"gg",a26:"a26",nds:"nds",gdi:"dc",cdi:"dc",cso:"psp",pbp:"psp",zip:"arcade"};
function detect(g){
  var pk=String(g.emu&&g.emu.pkg||"").toLowerCase(),rom=String(g.rom&&g.rom.name||"").toLowerCase(),m=rom.match(/\.([a-z0-9]+)$/),ext=m?m[1]:"";
  var keys=[],who="",na=false;
  for(var i=0;i<EMUS.length;i++){if(EMUS[i][0].test(pk)){keys=EMUS[i][1].slice();who=EMUS[i][2];na=!!EMUS[i][3];break}}
  if(g.emu&&g.emu.preset==="ppsspp"&&!keys.length){keys=["psp"];who="PPSSPP"}
  var ek=EXT[ext];
  if(ek&&(!keys.length||keys.indexOf(ek)>-1))keys=[ek];
  return{keys:keys,who:who||"emulador",ext:ext,na:na}}
function norm(s){return String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\[[^\]]*\]|\([^)]*\)/g," ").replace(/&/g," and ").replace(/[^a-z0-9]+/g," ").replace(/\bversus\b/g,"vs").replace(/\bthe\b/g," ").replace(/\s+/g," ").trim()}
function toks(s){return norm(s).split(" ").filter(Boolean)}
function score(q,t){
  var A=toks(q),B=toks(t);if(!A.length||!B.length)return 0;
  if(A.join(" ")===B.join(" "))return 1;
  var sb={};B.forEach(function(x){sb[x]=1});
  var inter=A.filter(function(x){return sb[x]}).length,jac=inter/(A.length+B.length-inter),sub=inter===A.length?0.7+0.3*(A.length/B.length):0,s=Math.max(jac,sub);
  if(/^~/.test(t)||/\[subset/i.test(t))s*=0.7;
  return s}
function cleanName(g){
  var n=g.name||"";if(/^exemplo:/i.test(n))n=n.replace(/^exemplo:\s*/i,"");
  if(!n&&g.rom&&g.rom.name)n=g.rom.name.replace(/\.[a-z0-9]+$/i,"");
  return n}

/* ---- dados do RetroAchievements (com cache no banco) ---- */
function consoles(){
  var c=hasDb()?DB.cacheGet("ra:consoles",30*DAY):null;if(c)return Promise.resolve(c);
  return call("API_GetConsoleIDs.php",{}).then(function(r){
    if(r.err)return[];
    var l=(Array.isArray(r.data)?r.data:[]).filter(function(x){return pick(x,"IsGameSystem")!==false}).map(function(x){return{id:num(pick(x,"ID","id")),name:String(pick(x,"Name","name")||"")}}).filter(function(x){return x.id&&x.name});
    if(l.length&&hasDb())DB.cacheSet("ra:consoles",l);
    return l})}
function resolveIds(keys,list){
  var ids=[];
  keys.forEach(function(k){
    var cands=(CN[k]||[]).map(norm),hit=list.filter(function(c){return cands.indexOf(norm(c.name))>-1})[0];
    if(!hit)hit=list.filter(function(c){var n=norm(c.name);return cands.some(function(x){return n.indexOf(x)===0&&n.length-x.length<=6})})[0];
    if(hit&&ids.indexOf(hit.id)<0)ids.push(hit.id)});
  return ids}
function gameList(cid){
  var key="ra:games:"+cid,c=hasDb()?DB.cacheGet(key,7*DAY):null;if(c)return Promise.resolve(c);
  return call("API_GetGameList.php",{i:cid,f:1}).then(function(r){
    if(r.err)return{err:r.err};
    var l=(Array.isArray(r.data)?r.data:[]).map(function(x){return[num(pick(x,"ID","id")),String(pick(x,"Title","title")||""),String(pick(x,"ImageIcon","imageIcon")||""),num(pick(x,"NumAchievements","numAchievements")),String(pick(x,"ConsoleName","consoleName")||""),cid]});
    if(hasDb())DB.cacheSet(key,l);
    return l})}
function search(q,ids,say){
  var errs=[],out=[];
  function add(l){
    if(l&&l.err){errs.push(l.err);return}
    (l||[]).forEach(function(g){var s=score(q,g[1]);if(s>=0.5)out.push({id:g[0],title:g[1],icon:g[2],n:g[3],cname:g[4],cid:g[5],s:s})})}
  function done(){out.sort(function(a,b){return b.s-a.s||String(a.title).localeCompare(String(b.title))});return{list:out.slice(0,15),err:errs[0]||""}}
  if(ids.length<=3)return Promise.all(ids.map(function(id){return gameList(id)})).then(function(ls){ls.forEach(add);return done()});
  var i=0;
  function next(){
    if(i>=ids.length)return Promise.resolve(done());
    if(say)say("Procurando \""+q+"\" em todos os consoles ("+(i+1)+" de "+ids.length+")…");
    return gameList(ids[i++]).then(add).then(next)}
  return next()}

/* ---- vínculo e sincronização ---- */
function getLink(gid){return hasDb()?DB.q("SELECT * FROM links WHERE game_id=? AND source='retro'",[gid])[0]||null:null}
function logRun(gid,ok,msg){if(hasDb())DB.x("INSERT INTO sync_runs(source,game_id,at,ok,message) VALUES(?,?,?,?,?)",["retro",gid,Date.now(),ok?1:0,msg||""])}
function refresh(){if(window.Ach&&Ach.refresh)Ach.refresh()}
function link(gid,it){
  if(!hasDb())return false;
  return DB.x("INSERT OR REPLACE INTO links(game_id,source,ext_game_id,title,console_id,console_name,image,num_ach,linked_at,meta) VALUES(?,?,?,?,?,?,?,?,?,?)",[gid,"retro",String(it.id),it.title,it.cid||0,it.cname||"",it.icon||"",it.n||0,Date.now(),"{}"])}
function unlink(gid){
  if(!hasDb())return;
  DB.batch([["DELETE FROM links WHERE game_id=? AND source='retro'",[gid]],["DELETE FROM achievements WHERE game_id=? AND source='retro'",[gid]],["DELETE FROM history WHERE game_id=? AND source='retro'",[gid]]])}
function syncGame(gid){
  var lk=getLink(gid);if(!lk)return Promise.resolve({ok:false,msg:"Jogo ainda não identificado"});
  var c=cred();
  return call("API_GetGameInfoAndUserProgress.php",{g:lk.ext_game_id,u:c.u}).then(function(r){
    if(r.err){logRun(gid,false,r.err);return{ok:false,msg:r.err}}
    var j=r.data,ach=pick(j,"Achievements","achievements");
    if(!ach||typeof ach!=="object"||Array.isArray(ach)&&!ach.length){var m="Este jogo não tem conquistas no RetroAchievements";logRun(gid,false,m);return{ok:false,msg:m}}
    var rows=Object.keys(ach).map(function(k){return ach[k]}),prev={};
    DB.q("SELECT ext_id,unlocked FROM achievements WHERE game_id=? AND source='retro'",[gid]).forEach(function(p){prev[p.ext_id]=p.unlocked});
    var L=[],got=0,ids=[];
    rows.forEach(function(a){
      var id=String(pick(a,"ID","id")),title=String(pick(a,"Title","title")||""),desc=String(pick(a,"Description","description")||""),pts=num(pick(a,"Points","points")),
        badge=String(pick(a,"BadgeName","badgeName")||""),ord=num(pick(a,"DisplayOrder","displayOrder")),
        de=ts(pick(a,"DateEarned","dateEarned")),dh=ts(pick(a,"DateEarnedHardcore","dateEarnedHardcore")),has=!!(de||dh),at=dh||de||null,
        extra=JSON.stringify({n:num(pick(a,"NumAwarded","numAwarded")),nh:num(pick(a,"NumAwardedHardcore","numAwardedHardcore")),tr:num(pick(a,"TrueRatio","trueRatio")),ty:String(pick(a,"type","Type")||""),au:String(pick(a,"Author","author")||"")});
      ids.push(id);if(has)got++;
      L.push(["INSERT OR IGNORE INTO achievements(game_id,source,ext_id,title,description,points,secret,badge,order_idx,unlocked,unlocked_at,hardcore,extra) VALUES(?,?,?,?,?,?,0,?,?,?,?,?,?)",[gid,"retro",id,title,desc,pts,badge,ord,has?1:0,at,dh?1:0,extra]]);
      L.push(["UPDATE achievements SET title=?,description=?,points=?,badge=?,order_idx=?,unlocked=?,unlocked_at=?,hardcore=?,extra=? WHERE game_id=? AND source='retro' AND ext_id=?",[title,desc,pts,badge,ord,has?1:0,at,dh?1:0,extra,gid,id]]);
      if(has&&!prev[id])L.push(["INSERT INTO history(game_id,source,ext_id,title,at,kind) VALUES(?,?,?,?,?,?)",[gid,"retro",id,title,at,"unlock"]])});
    if(ids.length&&ids.length<900)L.push(["DELETE FROM achievements WHERE game_id=? AND source='retro' AND ext_id NOT IN ("+ids.map(function(){return"?"}).join(",")+")",[gid].concat(ids)]);
    var meta={players:num(pick(j,"NumDistinctPlayers","NumDistinctPlayersCasual","numDistinctPlayers")),comp:String(pick(j,"UserCompletion","userCompletion")||""),compHc:String(pick(j,"UserCompletionHardcore","userCompletionHardcore")||""),
      box:String(pick(j,"ImageBoxArt","imageBoxArt")||""),pub:String(pick(j,"Publisher","publisher")||""),genre:String(pick(j,"Genre","genre")||""),rel:String(pick(j,"Released","released")||""),sync:Date.now()};
    L.push(["UPDATE links SET num_ach=?,meta=?,title=?,console_name=?,image=? WHERE game_id=? AND source='retro'",[rows.length,JSON.stringify(meta),String(pick(j,"Title","title")||lk.title),String(pick(j,"ConsoleName","consoleName")||lk.console_name||""),String(pick(j,"ImageIcon","imageIcon")||lk.image||""),gid]]);
    L.push(["INSERT INTO sync_runs(source,game_id,at,ok,message) VALUES(?,?,?,?,?)",["retro",gid,Date.now(),1,got+" de "+rows.length]]);
    var ok=DB.batch(L);
    refresh();
    return ok?{ok:true,msg:got+" de "+rows.length+" conquistas desbloqueadas",got:got,total:rows.length}:{ok:false,msg:"Falha ao gravar no banco"}})}
function syncAll(onMsg){
  var ids=hasDb()?DB.q("SELECT game_id FROM links WHERE source='retro'").map(function(r){return r.game_id}):[];
  if(!configured()){onMsg&&onMsg("Configure o RetroAchievements em Settings → APIs e credenciais");return Promise.resolve()}
  if(!ids.length){onMsg&&onMsg("Nenhum jogo vinculado ainda. Abra um jogo de emulador em Achievements e identifique-o.");return Promise.resolve()}
  var i=0,ok=0,fail=0;
  function next(){if(i>=ids.length){onMsg&&onMsg("Concluído: "+ok+" jogo(s) sincronizado(s)"+(fail?", "+fail+" com erro":"")+".");return Promise.resolve()}
    var id=ids[i++];onMsg&&onMsg("Sincronizando "+i+" de "+ids.length+"…");
    return syncGame(id).then(function(r){if(r.ok)ok++;else fail++}).then(next)}
  return next()}


/* ---- automação: identifica e sincroniza todos os jogos de emulador compatíveis ---- */
function readGames(){try{return JSON.parse(localStorage.getItem("bp_games")||"[]")}catch(e){return[]}}
function isEmu(g){return !!(g.emu&&g.emu.pkg)}
function sig(g){return cleanName(g)+"|"+(g.rom&&g.rom.name||"")+"|"+(g.emu&&g.emu.pkg||"")}
function attempt(g){var v=hasDb()?DB.kvGet("raauto:"+g.id):null;return v?jparse(v):null}
function setAttempt(g,r){if(hasDb())DB.kvSet("raauto:"+g.id,JSON.stringify({t:Date.now(),r:r,sig:sig(g)}))}
function confident(list,wide){
  if(!list.length)return null;
  var b=list[0],n=list[1];
  if(b.s===1&&(!n||n.s<1))return b;
  if(wide)return null;
  if(b.s>=0.85&&(!n||b.s-n.s>=0.15))return b;
  return null}
function needSync(lk,force){var m=jparse(lk.meta)||{};return force||!m.sync||Date.now()-m.sync>6*3600*1000}
function pendingIds(){return readGames().filter(function(g){var a=attempt(g);return isEmu(g)&&!getLink(g.id)&&a&&a.r==="pending"}).map(function(g){return g.id})}
var running=false;
function autoAll(o){
  o=o||{};var say=o.onMsg||function(){},force=!!o.force;
  if(running)return Promise.resolve({busy:true});
  if(!configured())return Promise.resolve({skip:"config"});
  if(!hasDb())return Promise.resolve({skip:"db"});
  if(!force&&Date.now()-Number(DB.kvGet("ra:last")||0)<6*3600*1000)return Promise.resolve({skip:"recent"});
  var games=readGames().filter(isEmu);
  if(!games.length){DB.kvSet("ra:last",String(Date.now()));DB.kvSet("ra:summary","Nenhum jogo de emulador na biblioteca.");return Promise.resolve({total:0})}
  running=true;
  var S={total:games.length,linked:0,pend:0,nocon:0,none:0,na:0,synced:0,errs:0,first:"",got:0};
  function fail(m){S.errs++;if(!S.first)S.first=m}
  function finish(){
    var p=[S.total+" jogo(s) de emulador",S.linked+" vinculado(s) agora",S.synced+" sincronizado(s)"];
    if(S.pend)p.push(S.pend+" precisa(m) da sua confirmação");
    if(S.none+S.nocon)p.push((S.none+S.nocon)+" sem correspondência");
    if(S.na)p.push(S.na+" sem suporte (Switch)");
    if(S.errs)p.push(S.errs+" com erro: "+S.first);
    var text=p.join(" · ");
    DB.kvSet("ra:summary",text);DB.kvSet("ra:last",String(S.errs?Date.now()-5*3600*1000:Date.now()));
    running=false;say(text);refresh();return S}
  say("RetroAchievements: carregando consoles…");
  return consoles().then(function(cons){
    if(!cons.length){fail("não consegui carregar a lista de consoles (confira a chave e a internet)");return finish()}
    allCons=cons;
    var i=0;
    function nextGame(){
      if(i>=games.length)return Promise.resolve();
      var g=games[i++];say("RetroAchievements: "+i+" de "+games.length+" · "+g.name);
      var lk=getLink(g.id);
      if(lk)return(needSync(lk,force)?syncGame(g.id).then(function(r){if(r.ok)S.synced++;else fail(r.msg)}):Promise.resolve()).then(nextGame);
      var d=detect(g);
      if(d.na){S.na++;return nextGame()}
      var at=attempt(g);
      if(!force&&at&&at.sig===sig(g)&&Date.now()-at.t<7*DAY){if(at.r==="pending")S.pend++;else if(at.r==="none")S.none++;else if(at.r==="nocon")S.nocon++;return nextGame()}
      var saved=DB.kvGet("raconsole:"+g.id),ids=saved?[Number(saved)]:resolveIds(d.keys,cons),wide=false;
      if(!ids.length){wide=true;ids=cons.map(function(c){return c.id})}
      return search(cleanName(g),ids,say).then(function(r){
        var best=confident(r.list,wide);
        if(best){link(g.id,best);setAttempt(g,"linked");S.linked++;return syncGame(g.id).then(function(x){if(x.ok)S.synced++;else fail(x.msg)})}
        if(r.err&&!r.list.length){fail(r.err);return}
        if(r.list.length&&!wide){setAttempt(g,"pending");S.pend++}
        else{setAttempt(g,wide?"nocon":"none");if(wide)S.nocon++;else S.none++}
      }).then(nextGame)}
    return nextGame().then(finish)})
  .catch(function(e){fail(String(e&&e.message||e));return finish()})}

/* ---- painel na página do jogo ---- */
function panel(g){
  var emu=!!(g.emu&&g.emu.pkg),h='<div class="rapanel" id="rapanel">';
  if(!emu)return h+'<b>RetroAchievements</b><p class="mu">Jogos de PC não existem no RetroAchievements. Eles entrarão pelo site VORTEX Achievements.</p></div>';
  if(!hasDb())return h+'<b>RetroAchievements</b><p class="mu">Disponível só no app (precisa do banco de dados).</p></div>';
  if(!configured())return h+'<b>RetroAchievements</b><p class="mu">Configure seu usuário e a Web API Key para identificar este jogo.</p><div class="btrow"><button class="bt sm" data-ra="settings" style="margin:0">Abrir configurações</button></div></div>';
  var lk=getLink(g.id);
  if(!lk){var d=detect(g),lab=d.keys.map(function(k){return LABEL[k]||k}).join(" ou ");
    if(d.na)return h+'<b>RetroAchievements</b><p class="mu">O RetroAchievements não tem conquistas para Switch. Este jogo poderá entrar pelo site VORTEX Achievements.</p></div>';
    var at=attempt(g),st=at&&at.r==="pending"?"Encontrei jogos parecidos, mas preciso da sua confirmação.":at&&at.r==="none"?"Não achei esse jogo no RetroAchievements com o nome “"+esc(cleanName(g))+"”. Tente buscar com outro nome.":at&&at.r==="nocon"?"Não consegui descobrir o console nem achar uma correspondência exata.":"";
    return h+'<b>RetroAchievements</b><p class="mu">'+(lab?"Console provável: <b>"+esc(lab)+"</b> (pelo "+esc(d.who)+(d.ext?" e pelo arquivo ."+esc(d.ext):"")+").":"Não foi possível descobrir o console sozinho. Escolha na próxima tela.")+(st?"<br>"+st:"")+'</p><div class="btrow"><button class="bt sm" data-ra="identify" style="margin:0">Identificar no RetroAchievements</button></div>'+lastRun(g)+'</div>'}
  var meta=jparse(lk.meta)||{};
  return h+'<div class="rahead">'+(lk.image?'<img src="'+esc(iconUrl(lk.image))+'" alt="">':"")+'<div><b>'+esc(lk.title)+'</b><small>'+esc(lk.console_name||"")+(lk.num_ach?" · "+lk.num_ach+" conquistas":"")+(meta.comp?" · você: "+esc(meta.comp):"")+'</small></div></div>'+
    '<p class="mu">Vinculado ao RetroAchievements'+(meta.sync?" · última sincronização "+new Date(meta.sync).toLocaleString("pt-BR"):" · ainda não sincronizado")+'.</p>'+
    '<div class="btrow"><button class="bt sm" data-ra="sync" style="margin:0">Sincronizar</button><button class="bt ghost sm" data-ra="identify" style="margin:0">Trocar jogo</button><button class="bt ghost sm dg" data-ra="unlink" style="margin:0">Desvincular</button></div><div class="st-msg" id="ra_msg"></div>'+lastRun(g)+'</div>'}
function lastRun(g){
  var r=hasDb()?DB.q("SELECT ok,message,at FROM sync_runs WHERE game_id=? ORDER BY id DESC LIMIT 1",[g.id])[0]:null;
  return r?'<div class="st-msg">Última tentativa: '+(r.ok?"ok":"falhou")+" · "+esc(r.message||"")+" · "+new Date(r.at).toLocaleString("pt-BR")+'</div>':""}
function msg(t){var e=$("#ra_msg");if(e)e.textContent=t}
function act(a,gid,game){
  if(a==="settings"){var it=document.querySelector('#side .it[data-p=settings]');if(it)it.click();return}
  if(a==="sync"){msg("Sincronizando…");syncGame(gid).then(function(r){msg(r.msg);toast(r.ok?"RetroAchievements: "+r.msg:"Falhou: "+r.msg)});return}
  if(a==="unlink"){if(confirm("Desvincular este jogo do RetroAchievements? As conquistas dele saem da lista até você vincular de novo.")){unlink(gid);refresh();toast("Jogo desvinculado")}return}
  if(a==="identify")openIdentify(game)}

/* ---- tela de identificação ---- */
var cur=null,allCons=[];
function setInfo(t){var e=$("#rs_info");if(e)e.innerHTML=t}
function openIdentify(g){
  cur=g;$("#rs_q").value=cleanName(g);$("#rsheet").classList.add("open");
  var d=detect(g),sel=$("#rs_c");sel.innerHTML='<option value="auto">Detectar automaticamente</option>';
  setInfo("Carregando lista de consoles…");$("#rs_list").innerHTML="";
  consoles().then(function(list){
    allCons=list;
    if(!list.length){setInfo("Não foi possível carregar os consoles do RetroAchievements. Verifique a chave e a internet.");return}
    list.slice().sort(function(a,b){return a.name.localeCompare(b.name)}).forEach(function(c){var o=document.createElement("option");o.value=String(c.id);o.textContent=c.name;sel.appendChild(o)});
    var saved=hasDb()?DB.kvGet("raconsole:"+g.id):null;if(saved)sel.value=saved;
    run()})}
function run(){
  var g=cur;if(!g)return;
  var sel=$("#rs_c"),d=detect(g),ids=[],how="";
  if(sel.value&&sel.value!=="auto"){ids=[Number(sel.value)];how="console escolhido por você";if(hasDb())DB.kvSet("raconsole:"+g.id,sel.value)}
  else{if(hasDb())DB.kvSet("raconsole:"+g.id,"");ids=resolveIds(d.keys,allCons);how=d.keys.length?"detectado pelo "+d.who+(d.ext?" e pelo arquivo ."+d.ext:""):""}
  if(!ids.length){setInfo("Não consegui descobrir o console sozinho. Escolha o console na lista acima e toque em Buscar.");$("#rs_list").innerHTML="";return}
  var names=ids.map(function(id){var c=allCons.filter(function(x){return x.id===id})[0];return c?c.name:"#"+id});
  setInfo("Buscando em: <b>"+esc(names.join(", "))+"</b>"+(how?" ("+esc(how)+")":"")+"…");
  var q=$("#rs_q").value.trim();
  search(q,ids).then(function(r){
    var box=$("#rs_list");box.innerHTML="";
    if(r.err&&!r.list.length){setInfo(esc(r.err));return}
    if(!r.list.length){setInfo("Nenhum jogo com esse nome em <b>"+esc(names.join(", "))+"</b>. Tente outro nome ou outro console.");return}
    setInfo("Toque no jogo certo. Console: <b>"+esc(names.join(", "))+"</b>.");
    r.list.forEach(function(it){
      var d=document.createElement("div");d.className="ap";
      if(it.icon){var im=document.createElement("img");im.alt="";im.src=iconUrl(it.icon);d.appendChild(im)}
      var s=document.createElement("span");s.innerHTML=esc(it.title)+'<small class="hn" style="display:block;color:#8b9bb0;font-size:11px">'+esc(it.cname)+" · "+it.n+" conquistas</small>";d.appendChild(s);
      d.onclick=function(){choose(it)};box.appendChild(d)});
    if(r.list[0].s===1&&(r.list.length===1||r.list[1].s<1)&&!window.__raNoAuto){choose(r.list[0])}})}
function choose(it){
  var g=cur;if(!g)return;
  if(!link(g.id,it)){toast("Falha ao gravar o vínculo");return}
  setInfo("Vinculado a <b>"+esc(it.title)+"</b>. Baixando conquistas…");
  syncGame(g.id).then(function(r){$("#rsheet").classList.remove("open");toast(r.ok?"Vinculado: "+r.msg:"Vinculado, mas: "+r.msg);refresh()})}
function bindSheet(){
  $("#rs_x").onclick=function(){$("#rsheet").classList.remove("open")};
  $("#rs_go").onclick=run;$("#rs_c").onchange=run;
  $("#rs_q").onkeydown=function(e){if(e.key==="Enter")run()}}

window.Retro={panel:panel,act:act,syncGame:syncGame,syncAll:syncAll,autoAll:autoAll,pending:pendingIds,detect:detect,score:score,norm:norm,resolveIds:resolveIds,badgeUrl:badgeUrl,iconUrl:iconUrl,configured:configured,getLink:getLink,LABEL:LABEL};
bindSheet();
})();
