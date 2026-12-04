/* Camada de dados (Etapa 4): banco SQLite nativo. Sem o app (navegador), tudo vira "indisponível" e o resto usa o armazenamento local. */
(function(){
"use strict";
var N=window.Native,avail=!!(N&&N.dbQuery&&N.dbExec&&N.dbBatch);
function jparse(s){try{return JSON.parse(s)}catch(e){return null}}
function q(sql,a){if(!avail)return[];try{var r=JSON.parse(N.dbQuery(sql,JSON.stringify(a||[])));return Array.isArray(r)?r:[]}catch(e){return[]}}
function x(sql,a){if(!avail)return false;try{return N.dbExec(sql,JSON.stringify(a||[]))==="ok"}catch(e){return false}}
function b(list){if(!avail)return false;if(!list.length)return true;
  try{return N.dbBatch(JSON.stringify(list.map(function(s){return{sql:s[0],args:s[1]||[]}})))==="ok"}catch(e){return false}}
function platOf(g){if(g.emu&&g.emu.pkg)return({ppsspp:"PSP",nether:"PS2",duck:"PS1",yuzu:"Switch"})[g.emu.preset]||"Emulador";return"PC"}

function syncGames(arr){
  if(!avail||!Array.isArray(arr))return;
  var L=[["DELETE FROM games",[]]];
  arr.forEach(function(g,i){L.push(["INSERT OR REPLACE INTO games(id,ord,name,pkg,platform,data) VALUES(?,?,?,?,?,?)",[g.id,i,g.name||"",g.pkg||"",platOf(g),JSON.stringify(g)]])});
  if(arr.length)["achievements","links","history"].forEach(function(t){L.push(["DELETE FROM "+t+" WHERE game_id NOT IN (SELECT id FROM games)",[]])});
  b(L)}
function loadGames(){
  var out=[];q("SELECT data FROM games ORDER BY ord").forEach(function(r){var g=jparse(r.data);if(g&&g.id)out.push(g)});
  return out}

function cacheGet(key,ttl){var r=q("SELECT value,fetched FROM cache WHERE key=?",[key])[0];
  if(!r||Date.now()-(r.fetched||0)>ttl)return null;return jparse(r.value)}
function cacheSet(key,val){x("INSERT OR REPLACE INTO cache(key,value,fetched) VALUES(?,?,?)",[key,JSON.stringify(val),Date.now()])}
function kvGet(k){var r=q("SELECT value FROM kv WHERE key=?",[k])[0];return r?r.value:null}
function kvSet(k,v){if(v==null||v==="")x("DELETE FROM kv WHERE key=?",[k]);else x("INSERT OR REPLACE INTO kv(key,value) VALUES(?,?)",[k,String(v)])}
function info(){if(!avail)return null;return jparse(N.dbInfo())}

/* migração única: conquistas personalizadas antigas (bp_ach) e biblioteca (bp_games) */
function migrate(){
  if(!avail)return;
  try{
    if(localStorage.getItem("db_mig")==="1")return;
    var games=jparse(localStorage.getItem("bp_games")||"[]")||[];
    if(games.length)syncGames(games);
    var old=jparse(localStorage.getItem("bp_ach")||"{}")||{},L=[];
    Object.keys(old).forEach(function(gid){(old[gid]||[]).forEach(function(a,i){
      var ext=String(a.id||("m"+i)),at=a.unlocked?(a.ts||Date.now()):null;
      L.push(["INSERT OR IGNORE INTO achievements(game_id,source,ext_id,title,description,points,secret,unlocked,unlocked_at,order_idx) VALUES(?,?,?,?,?,?,?,?,?,?)",[gid,"custom",ext,a.name||"",a.desc||"",a.pts||0,a.secret?1:0,a.unlocked?1:0,at,i]]);
      if(a.unlocked)L.push(["INSERT INTO history(game_id,source,ext_id,title,at,kind) VALUES(?,?,?,?,?,?)",[gid,"custom",ext,a.name||"",at,"unlock"]])})});
    if(b(L))localStorage.setItem("db_mig","1")
  }catch(e){}}

function exportData(){return{custom:q("SELECT * FROM achievements WHERE source='custom'"),links:q("SELECT * FROM links"),history:q("SELECT * FROM history WHERE source='custom'")}}
function importData(o){
  if(!avail||!o)return;var L=[];
  (o.custom||[]).forEach(function(r){L.push(["INSERT OR IGNORE INTO achievements(game_id,source,ext_id,title,description,points,secret,badge,order_idx,unlocked,unlocked_at,hardcore,extra) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",[r.game_id,r.source||"custom",r.ext_id,r.title,r.description,r.points||0,r.secret||0,r.badge||"",r.order_idx||0,r.unlocked||0,r.unlocked_at||null,r.hardcore||0,r.extra||null]])});
  (o.links||[]).forEach(function(r){L.push(["INSERT OR REPLACE INTO links(game_id,source,ext_game_id,title,console_id,console_name,image,num_ach,linked_at,meta) VALUES(?,?,?,?,?,?,?,?,?,?)",[r.game_id,r.source,r.ext_game_id,r.title,r.console_id||0,r.console_name||"",r.image||"",r.num_ach||0,r.linked_at||Date.now(),r.meta||null]])});
  (o.history||[]).forEach(function(r){L.push(["INSERT INTO history(game_id,source,ext_id,title,at,kind) VALUES(?,?,?,?,?,?)",[r.game_id,r.source,r.ext_id,r.title,r.at,r.kind||"unlock"]])});
  b(L)}

window.DB={available:avail,q:q,x:x,batch:b,syncGames:syncGames,loadGames:loadGames,cacheGet:cacheGet,cacheSet:cacheSet,kvGet:kvGet,kvSet:kvSet,info:info,exportData:exportData,importData:importData,migrate:migrate};
migrate();
})();
