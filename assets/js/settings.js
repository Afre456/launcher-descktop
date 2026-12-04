/* Settings (Etapa 3): configurações reais, credenciais com teste de conexão, backup e fontes de conquistas. */
(function(){
"use strict";
var $=function(s){return document.querySelector(s)};
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function jparse(s){try{return JSON.parse(s)}catch(e){return null}}
function jget(k,d){var v=jparse(localStorage.getItem(k));return v==null?d:v}
function ls(k){try{return localStorage.getItem(k)||""}catch(e){return""}}
function lset(k,v){try{if(v)localStorage.setItem(k,v);else localStorage.removeItem(k)}catch(e){toast("Sem espaço para salvar")}}
function toast(m){var t=$("#toast");if(!t)return;t.textContent=m;t.classList.add("on");clearTimeout(toast.h);toast.h=setTimeout(function(){t.classList.remove("on")},2800)}
var hasN=function(){return !!window.Native};

/* ---- configurações ---- */
var DEF={lang:"pt-BR",accent:"auto",reduce:false,start:"home",hint:true,arrows:true,cardsize:"m",notify:true,autoread:false,autosync:false,interval:"60",
  readers:{json:true,jsonl:true,xml:true,ini:true,txt:true,log:true,sqlite:true,dat:false,bin:false},repo:"Afre456/launcher"};
var cfg=load();
function load(){var s=jget("bp_set",{});var c=Object.assign({},DEF,s);c.readers=Object.assign({},DEF.readers,s.readers||{});return c}
function save(){try{localStorage.setItem("bp_set",JSON.stringify(cfg))}catch(e){}}
var ACC={blue:"#1a9fff",green:"#4cd964",purple:"#7a3cff",pink:"#ff5fa2",orange:"#ff9f1a"};
function apply(){
  var b=document.body,r=document.documentElement;
  b.classList.toggle("reduce",!!cfg.reduce);window.bpReduce=!!cfg.reduce;
  b.classList.toggle("nohint",!cfg.hint);b.classList.toggle("noarrows",!cfg.arrows);
  if(cfg.accent!=="auto"&&ACC[cfg.accent]){window.bpAccent=ACC[cfg.accent];r.style.setProperty("--ac",ACC[cfg.accent])}
  else{window.bpAccent=null;if(window.bpRefreshAccent)window.bpRefreshAccent()}
  var S={s:"104px",l:"170px"};
  if(S[cfg.cardsize])r.style.setProperty("--csz",S[cfg.cardsize]);else r.style.removeProperty("--csz");
  window.bpNotify=!!cfg.notify;window.bpStart=cfg.start}
window.bpStart=cfg.start;
if(document.body)apply();else document.addEventListener("DOMContentLoaded",apply);

/* ---- rede (via ponte nativa) ---- */
var Net=(function(){var id=0,cb={};
  window.onHttp=function(i,st,body,err){var f=cb[i];if(f){delete cb[i];f({status:st,body:body,err:err})}};
  return{req:function(method,url,headers,body){return new Promise(function(res){
    if(!hasN()||!Native.request){res({status:0,body:"",err:"disponível só no aplicativo"});return}
    var i=++id;cb[i]=res;
    setTimeout(function(){if(cb[i]){delete cb[i];res({status:0,body:"",err:"tempo esgotado"})}},35000);
    Native.request(i,method,url,JSON.stringify(headers||{}),body||"")})}}})();
window.Net=Net;
function ok(m){return{ok:true,msg:m}}
function bad(m){return{ok:false,msg:m}}
function enc(s){return encodeURIComponent(s)}

/* ---- serviços de credenciais ---- */
var SVC=[
 {id:"sgdb",name:"SteamGridDB",use:"capas e fundos",fields:[["bp_key","Chave da API",true]],url:"https://www.steamgriddb.com/profile/preferences/api",
  how:["Entre em steamgriddb.com e faça login.","Abra Preferências e depois API.","Gere a chave e cole aqui."],
  test:function(){var k=ls("bp_key");if(!k)return Promise.resolve(bad("Cole a chave primeiro"));
    return Net.req("GET","https://www.steamgriddb.com/api/v2/search/autocomplete/zelda",{Authorization:"Bearer "+k}).then(function(r){
      if(r.err)return bad(r.err);if(r.status===401||r.status===403)return bad("Chave inválida (HTTP "+r.status+")");
      var j=jparse(r.body);return r.status===200&&j&&j.success!==false?ok("Conexão ok"):bad("Resposta inesperada (HTTP "+r.status+")")})}},
 {id:"twitch",name:"Twitch (IGDB)",use:"capas e fundos",fields:[["bp_tid","Client ID",false],["bp_tsec","Client Secret",true]],url:"https://dev.twitch.tv/console/apps/create",
  how:["Entre em dev.twitch.tv/console com sua conta Twitch (precisa de verificação em duas etapas).","Toque em Register Your Application, use qualquer nome, URL de redirecionamento http://localhost e categoria Application Integration.","Abra o app criado, copie o Client ID e gere um Client Secret com New Secret."],
  test:function(){var i=ls("bp_tid"),s=ls("bp_tsec");if(!i||!s)return Promise.resolve(bad("Preencha o Client ID e o Secret"));
    return Net.req("POST","https://id.twitch.tv/oauth2/token?client_id="+enc(i)+"&client_secret="+enc(s)+"&grant_type=client_credentials",{}).then(function(r){
      if(r.err)return bad(r.err);var j=jparse(r.body);
      if(r.status===200&&j&&j.access_token)return ok("Token obtido: IGDB liberado");
      return bad(r.status===400||r.status===401||r.status===403?"Client ID ou Secret inválido (HTTP "+r.status+")":"Falhou (HTTP "+r.status+")")})}},
 {id:"steam",name:"Steam",use:"biblioteca e conquistas (sincronização na etapa 6)",fields:[["bp_steamkey","Chave da Web API",true],["bp_steamid","SteamID64 (17 dígitos)",false]],url:"https://steamcommunity.com/dev/apikey",
  how:["Entre em steamcommunity.com/dev/apikey com sua conta Steam e gere a chave (o campo de domínio aceita qualquer nome).","O SteamID64 aparece em steamid.io ou no endereço do seu perfil.","Para ler conquistas, o perfil e os detalhes dos jogos precisam estar públicos. O app nunca pede sua senha."],
  test:function(){var k=ls("bp_steamkey"),id=ls("bp_steamid");if(!k||!id)return Promise.resolve(bad("Preencha a chave e o SteamID64"));
    return Net.req("GET","https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/?key="+enc(k)+"&steamids="+enc(id),{}).then(function(r){
      if(r.err)return bad(r.err);if(r.status===401||r.status===403)return bad("Chave inválida (HTTP "+r.status+")");
      var j=jparse(r.body),p=j&&j.response&&j.response.players&&j.response.players[0];
      if(r.status===200&&p)return ok("Perfil encontrado: "+(p.personaname||id));
      return bad(r.status===200?"SteamID64 não encontrado":"Falhou (HTTP "+r.status+")")})}},
 {id:"retro",name:"RetroAchievements",use:"conquistas de consoles clássicos e outras mídias",fields:[["bp_raus","Usuário",false],["bp_rakey","Chave da Web API",true]],url:"https://retroachievements.org/controlpanel.php",
  how:["Entre em retroachievements.org e abra as configurações da conta.","Na seção Keys, copie a Web API Key.","Informe seu usuário e a chave aqui. A chave é pessoal: não a compartilhe."],
  test:function(){var u=ls("bp_raus"),k=ls("bp_rakey");if(!u||!k)return Promise.resolve(bad("Preencha usuário e chave"));
    return Net.req("GET","https://retroachievements.org/API/API_GetUserProfile.php?u="+enc(u)+"&y="+enc(k),{}).then(function(r){
      if(r.err)return bad(r.err);if(r.status===401||r.status===403)return bad("Chave inválida (HTTP "+r.status+")");
      var j=jparse(r.body);
      if(r.status===200&&j&&j.User)return ok("Perfil encontrado: "+j.User+(typeof j.TotalPoints==="number"?" · "+j.TotalPoints+" pontos":""));
      return bad("Falhou (HTTP "+r.status+")")})}},
 {id:"vortex",name:"VORTEX Achievements (site)",use:"ports, jogos de PC e jogos fora do RetroAchievements",fields:[["bp_vxurl","Endereço do site (https://...)",false],["bp_vxtok","Token de acesso (opcional por enquanto)",true,true]],url:"",
  how:["O site ainda não foi lançado: esta configuração fica pronta para quando ele sair.","Informe o endereço base e o token da sua conta.","O teste segue o contrato proposto no documento de integração (GET /api/v1/ping). Enquanto o site não implementar esse endereço, o teste vai falhar."],
  test:function(){var u=ls("bp_vxurl").replace(/\/+$/,""),t=ls("bp_vxtok");if(!u)return Promise.resolve(bad("Informe o endereço do site"));
    if(u.indexOf("https://")!==0)return Promise.resolve(bad("O endereço precisa começar com https://"));
    return Net.req("GET",u+"/api/v1/ping",t?{Authorization:"Bearer "+t}:{}).then(function(r){
      if(r.err)return bad(r.err);var j=jparse(r.body);
      if(r.status===200&&j&&j.ok===true)return ok("Conectado"+(j.name?": "+j.name:"")+(j.version?" "+j.version:""));
      return bad("O site respondeu HTTP "+r.status+" sem o formato esperado")})}}];
SVC.push({id:"xbox",name:"Xbox (OpenXBL)",use:"conquistas de jogos Xbox, por um serviço de terceiros (experimental)",fields:[["bp_xblkey","Chave de API do OpenXBL",true]],url:"https://xbl.io/",
  how:["Entre em xbl.io e faça login com a conta Microsoft do seu Xbox (o login acontece na página da Microsoft; o VORTEX nunca vê sua senha).","No seu perfil do xbl.io, crie uma chave de API e cole aqui.","Só entram jogos que estão no seu histórico do Xbox, com o mesmo nome do jogo na biblioteca. Este módulo é experimental."],
  test:function(){var k=ls("bp_xblkey");if(!k)return Promise.resolve(bad("Cole a chave primeiro"));
    return Net.req("GET","https://xbl.io/api/v2/account",{"X-Authorization":k,"Accept":"application/json"}).then(function(r){
      if(r.err)return bad(r.err);if(r.status===401||r.status===403)return bad("Chave inválida (HTTP "+r.status+")");
      var j=jparse(r.body);if(r.status!==200||j==null)return bad("O OpenXBL respondeu HTTP "+r.status);
      var m=String(r.body).match(/"Gamertag"\s*,\s*"value"\s*:\s*"([^"]+)"|"id"\s*:\s*"Gamertag"\s*,\s*"value"\s*:\s*"([^"]+)"/);
      return ok("Conectado"+(m?": "+(m[1]||m[2]):""))})}});
var CRED=[];SVC.forEach(function(s){s.fields.forEach(function(f){CRED.push(f[0])})});
function configured(s){return s.fields.every(function(f){return f[3]||!!ls(f[0])})}
function tests(){return jget("bp_tests",{})}
function status(s){var t=tests()[s.id];
  if(t&&configured(s))return t.ok?{c:"ok",t:"Conexão ok"}:{c:"",t:"Falhou no último teste"};
  return configured(s)?{c:"",t:"Configurada (não testada)"}:{c:"",t:"Não configurada"}}

/* ---- fontes de conquistas ---- */
function sources(){
  var rs=status(SVC[3]),st=status(SVC[2]),vx=status(SVC[4]),xb=status(SVC[5]);
  return[
   {n:"Conquistas personalizadas",d:"Criadas por você dentro do VORTEX.",t:"Ativa",c:"ok"},
   {n:"RetroAchievements",d:"Conquistas de consoles clássicos e outras mídias.",t:rs.t,c:rs.c,s:"Sincroniza os jogos de emulador vinculados na página do jogo",go:"retro"},
   {n:"Steam",d:"Biblioteca e conquistas pela API oficial.",t:st.t,c:st.c,s:"Sincronização: pendente · etapa 6",go:"steam"},
   {n:"VORTEX Achievements (site)",d:"Ports, jogos de PC que não estão no RetroAchievements.",t:vx.t,c:vx.c,s:"Aguardando o lançamento do site; configuração pronta",go:"vortex"},
   {n:"Leitor local do software VORTEX",d:"Lê os arquivos de conquistas do seu projeto na pasta escolhida.",t:(hasN()&&Native.dirName&&Native.dirName("ach"))?"Pasta definida":"Sem pasta",c:"",s:"Leitura: pendente · etapa 5"},
   {n:"Xbox (OpenXBL)",d:"Conquistas e Gamerscore de jogos Xbox, por um serviço de terceiros (experimental).",t:xb.t,c:xb.c,s:"Sincroniza os jogos com o mesmo nome do seu histórico do Xbox",go:"xbox"},
   {n:"PlayStation (troféus)",d:"A Sony não oferece API pública. O único caminho da comunidade usa o token NPSSO, que equivale à sua senha.",t:"Não implementado",c:"",s:"Aguardando a sua decisão sobre o método"},
   {n:"Hydra",d:"Importação somente leitura.",t:"Pendente",c:"",s:"Etapa 8, depois de pesquisar o formato"}]}

/* ---- util de interface ---- */
var open={};
function sec(id,title,summary,body){return'<div class="cd st-sec'+(open[id]?" open":"")+'" data-id="'+id+'"><button class="st-h" data-sec="'+id+'"><span><b>'+title+'</b><small>'+summary+'</small></span><i></i></button><div class="st-b">'+body+'</div></div>'}
function tag(t,c){return'<span class="tag'+(c==="ok"?" ok":"")+'">'+esc(t)+'</span>'}
function pend(n){return tag("Pendente · etapa "+n)}
function row(label,ctrl,hint){return'<div class="rw"><span>'+label+(hint?'<small class="hn">'+hint+'</small>':"")+'</span>'+ctrl+'</div>'}
function tog(key,val,label,hint){return'<label class="rw"><span>'+label+(hint?'<small class="hn">'+hint+'</small>':"")+'</span><input type="checkbox" class="tg" data-set="'+key+'"'+(val?" checked":"")+'></label>'}
function sel(key,val,opts){var h='<select class="sel2" data-set="'+key+'">';opts.forEach(function(o){h+='<option value="'+o[0]+'"'+(String(val)===o[0]?" selected":"")+'>'+o[1]+'</option>'});return h+'</select>'}
function kb(n){return n>1048576?(n/1048576).toFixed(1)+" MB":Math.max(1,Math.round(n/1024))+" KB"}
function lsBytes(){var n=0;try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);n+=(k.length+(localStorage.getItem(k)||"").length)*2}}catch(e){}return n}
function gamesArr(){return jget("bp_games",[])}
var info={img:{imgCount:0,imgBytes:0},apps:null};
function loadInfo(){
  try{if(hasN()&&Native.storageInfo)info.img=jparse(Native.storageInfo())||info.img}catch(e){}
  try{info.apps=hasN()&&Native.installedPkgs?jparse(Native.installedPkgs()).length:null}catch(e){info.apps=null}}

/* ---- seções ---- */
function secGeral(){
  var sw='<div class="swatches"><button class="auto'+(cfg.accent==="auto"?" on":"")+'" data-acc="auto" aria-label="Automática"></button>';
  Object.keys(ACC).forEach(function(k){sw+='<button class="'+(cfg.accent===k?"on":"")+'" style="background:'+ACC[k]+'" data-acc="'+k+'" aria-label="'+k+'"></button>'});
  sw+='</div>';
  var b=row("Idioma",sel("lang",cfg.lang,[["pt-BR","Português (Brasil)"]]),"Outros idiomas: pendente")+
   row("Cor de destaque",sw,"Automática usa a cor de cada jogo")+
   tog("fx",window.bpFx!==false,"Partículas animadas")+
   tog("reduce",cfg.reduce,"Reduzir animações","Menos movimento nas transições")+
   row("Abrir o app em",sel("start",cfg.start,[["home","Home"],["achievements","Achievements"],["settings","Settings"]]))+
   tog("hint",cfg.hint,"Mostrar dica de gestos na Home")+
   tog("arrows",cfg.arrows,"Botões laterais ‹ › na Home")+
   row("Tamanho dos cards de Achievements",sel("cardsize",cfg.cardsize,[["s","Pequeno"],["m","Médio"],["l","Grande"]]));
  return sec("geral","Geral","Idioma, cor, animações, inicialização e interface",b)}
function secConq(){
  var b=tog("autoread",cfg.autoread,"Leitura automática dos arquivos","Pendente · etapa 5")+
   tog("autosync",cfg.autosync,"Sincronização automática","Pendente · etapa 7")+
   row("Intervalo de sincronização",sel("interval",cfg.interval,[["15","15 minutos"],["30","30 minutos"],["60","1 hora"],["180","3 horas"],["360","6 horas"],["1440","1 vez ao dia"]]),"Pendente · etapa 7")+
   row("Identificar e sincronizar (RetroAchievements e Xbox)",'<button class="bt sm" data-act="sync-all" style="margin:0">Executar agora</button>',"Procura todos os jogos de emulador compatíveis e atualiza as conquistas")+'<div class="st-msg" id="sync-msg"></div>'+
   '<div class="rw" style="border:0;padding-bottom:0"><span><b>Leitores habilitados</b><small class="hn">Os leitores chegam na etapa 5. O formato só é importado depois de validado.</small></span></div>';
  [["json","JSON"],["jsonl","JSONL"],["xml","XML"],["ini","INI"],["txt","TXT"],["log","LOG"],["sqlite","SQLite"],["dat","DAT (apenas formatos documentados)"],["bin","BIN (apenas formatos documentados)"]].forEach(function(r){
    b+='<label class="rw"><span>'+r[1]+'</span><input type="checkbox" class="tg" data-reader="'+r[0]+'"'+(cfg.readers[r[0]]?" checked":"")+'></label>'});
  return sec("conq","Conquistas","Leitura, sincronização e leitores",b)}
function secContas(){
  var b='<p class="mu">Fontes de conquistas do VORTEX. Nenhuma conquista é inventada: cada uma mostra a origem.</p>';
  sources().forEach(function(s){b+='<div class="sub"><h4><span>'+esc(s.n)+'</span>'+tag(s.t,s.c)+'</h4><div class="mu">'+esc(s.d)+(s.s?"<br>"+esc(s.s):"")+'</div>'+(s.go?'<div class="btrow" style="margin-top:8px"><button class="bt ghost sm" data-go="'+s.go+'" style="margin:0">Configurar</button></div>':"")+'</div>'});
  b+='<p class="mu" style="margin-top:12px">Outras plataformas: chegam pelo RetroAchievements e pelo site VORTEX Achievements.</p>';
  var n=sources().filter(function(s){return s.c==="ok"}).length;
  return sec("contas","Contas e integrações",n+" fonte(s) ativa(s)",b)}
function secApis(){
  var t=tests(),b='<p class="mu">As chaves ficam só neste aparelho. Toque em Testar conexão para confirmar.</p>';
  SVC.forEach(function(s){
    var st=status(s),res=t[s.id];
    b+='<div class="sub" id="svc-'+s.id+'"><h4><span>'+esc(s.name)+'</span>'+tag(st.t,st.c)+'</h4><div class="mu">Usado para: '+esc(s.use)+'</div>';
    s.fields.forEach(function(f){
      b+='<label>'+esc(f[1])+'</label><div class="fr"><input type="'+(f[2]?"password":(f[0]==="bp_vxurl"?"url":"text"))+'" data-field="'+f[0]+'" value="'+esc(ls(f[0]))+'" autocomplete="off" autocapitalize="off" spellcheck="false">'+(f[2]?'<button data-pw="'+f[0]+'">Mostrar</button>':"")+'</div>'});
    b+='<div class="btrow" style="margin-top:10px"><button class="bt sm" data-test="'+s.id+'" style="margin:0">Testar conexão</button>'+(s.url?'<button class="bt ghost sm" data-url="'+esc(s.url)+'" style="margin:0">Abrir página</button>':"")+'</div>';
    b+='<div class="st-msg" id="msg-'+s.id+'">'+(res&&configured(s)?(res.ok?"Último teste: ok":"Último teste: "+esc(res.msg))+" · "+new Date(res.ts).toLocaleString("pt-BR"):"")+'</div>';
    b+='<details><summary>Como obter</summary><ol>'+s.how.map(function(x){return"<li>"+esc(x)+"</li>"}).join("")+'</ol></details></div>'});
  var c=SVC.filter(configured).length;
  return sec("apis","APIs e credenciais",c+" de "+SVC.length+" configuradas",b)}
function dbRows(){
  var i=window.DB&&DB.available?DB.info():null;
  if(!i)return row("Banco de dados",tag("Indisponível"),"Funciona só no aplicativo");
  return row("Banco de dados (SQLite)",tag("Ativo · "+kb(i.bytes||0),"ok"),(i.games||0)+" jogos · "+(i.achievements||0)+" conquistas · "+(i.links||0)+" vínculos · "+(i.history||0)+" no histórico")+
    row("Cache do RetroAchievements",'<button class="bt ghost sm" data-act="clear-ra" style="margin:0">Limpar</button>',"Listas de jogos e consoles baixadas")}
function secJogos(){
  var g=gamesArr(),com=g.filter(function(x){return x.cover}).length,fav=g.filter(function(x){return x.fav}).length;
  var roms=hasN()&&Native.folderName?Native.folderName():"",ach=hasN()&&Native.dirName?Native.dirName("ach"):"";
  var b=row("Pasta de ROMs",tag(roms||"Não definida",roms?"ok":""))+'<div class="btrow"><button class="bt ghost sm" data-act="folder-roms" style="margin:0 0 8px">Escolher pasta de ROMs</button></div>'+
   row("Pasta de conquistas locais",tag(ach||"Não definida",ach?"ok":""),"Usada pelo leitor local (etapa 5)")+'<div class="btrow"><button class="bt ghost sm" data-act="dir-ach" style="margin:0 0 8px">Escolher pasta de conquistas</button></div>'+
   row("Apps de jogos instalados detectados",info.apps==null?tag("Indisponível"):'<b>'+info.apps+'</b>',"Apps com ícone de abrir no aparelho")+
   '<div class="btrow"><button class="bt sm" data-act="import-apps" style="margin:0">Importar apps e buscar capas</button><button class="bt ghost sm" data-act="rescan" style="margin:0">Atualizar contagem</button></div>'+
   '<div style="height:10px"></div>'+row("Jogos na biblioteca","<b>"+g.length+"</b>")+row("Com capa",'<b>'+com+'</b>')+row("Favoritos","<b>"+fav+"</b>")+
   dbRows()+
   row("Dados em uso",'<b>'+kb(lsBytes())+'</b>',"Configurações, biblioteca e conquistas")+
   row("Imagens salvas",'<b>'+info.img.imgCount+" · "+kb(info.img.imgBytes||0)+'</b>')+
   '<div class="btrow"><button class="bt ghost sm" data-act="clear-imgs" style="margin:0">Limpar imagens salvas</button></div>';
  return sec("jogos","Jogos e armazenamento",g.length+" jogo(s) · "+info.img.imgCount+" imagem(ns)",b)}
function secNotif(){
  var b=tog("notify",cfg.notify,"Avisos dentro do app","Mostra uma mensagem ao desbloquear ou bloquear uma conquista")+
   row("Notificações do sistema",pend(7),"Desbloqueios, sincronizações e alertas")+
   row("Alertas de sincronização",pend(7));
  return sec("notif","Notificações","Avisos do app e do sistema",b)}
function secPriv(){
  var roms=hasN()&&Native.folderName?Native.folderName():"",ach=hasN()&&Native.dirName?Native.dirName("ach"):"";
  var b='<p class="mu">Credenciais nunca são enviadas a ninguém além do serviço que você configurou.</p>'+
   row("Ver apps instalados",tag("Declarada","ok"),"Necessária para importar e abrir jogos")+
   row("Acesso à internet",tag("Declarada","ok"),"Buscas de capas e testes de conexão")+
   row("Pasta de ROMs",tag(roms||"Sem acesso",roms?"ok":""))+row("Pasta de conquistas",tag(ach||"Sem acesso",ach?"ok":""))+
   '<div class="sub"><h4>Backup e exportação</h4><div class="mu">Salva biblioteca, conquistas personalizadas e configurações em um arquivo. As imagens baixadas não vão no arquivo: use Buscar capas depois de restaurar.</div>'+
   '<label class="rw" style="margin-top:6px"><span>Incluir chaves e credenciais no arquivo</span><input type="checkbox" class="tg" id="bk-cred"></label>'+
   '<div class="btrow" style="margin-top:8px"><button class="bt sm" data-act="export" style="margin:0">Exportar backup</button><button class="bt ghost sm" data-act="restore" style="margin:0">Restaurar backup</button></div><div class="st-msg" id="bk-msg"></div></div>'+
   '<div class="sub"><h4>Dados locais</h4><div class="btrow"><button class="bt ghost sm dg" data-act="wipe-creds" style="margin:0">Apagar credenciais salvas</button><button class="bt dg sm" data-act="wipe-all" style="margin:0">Apagar todos os dados</button></div></div>';
  return sec("priv","Privacidade e segurança","Permissões, dados locais, backup e exportação",b)}
function secSobre(){
  var b=row("Aplicativo","<b>VORTEX</b>")+row("Versão","<b>"+esc(window.bpVer||"")+"</b>")+row("Etapa atual","4 de 8 · banco de dados e RetroAchievements")+
   '<div class="sub"><h4>Atualizações</h4><div class="mu">As atualizações chegam pelos Releases do GitHub. Instale o APK novo por cima do atual.</div><label>Repositório (usuário/nome)</label><input type="text" data-repo="1" value="'+esc(cfg.repo)+'" autocapitalize="off" spellcheck="false"><div class="btrow" style="margin-top:10px"><button class="bt sm" data-act="releases" style="margin:0">Abrir página de Releases</button></div></div>'+
   '<div class="sub"><h4>Créditos</h4><div class="mu">Capas e fundos: SteamGridDB e IGDB (Twitch). Conquistas de consoles clássicos: RetroAchievements. As imagens e os dados pertencem aos seus respectivos donos.</div></div>'+
   '<div class="sub"><h4>Licenças</h4><div class="mu">O VORTEX não inclui bibliotecas de terceiros. Os ícones do menu usam o conjunto Material Icons (Apache 2.0).</div></div>';
  return sec("sobre","Sobre","Versão, créditos, licenças e atualizações",b)}

function render(){
  var host=$("#set-body");if(!host)return;
  var sc=host.scrollTop;loadInfo();
  host.innerHTML=secGeral()+secConq()+secContas()+secApis()+secJogos()+secNotif()+secPriv()+secSobre();
  host.scrollTop=sc}

/* ---- ações ---- */
function openSec(id){open[id]=true;render();var e=document.querySelector('.st-sec[data-id="'+id+'"]');if(e)e.scrollIntoView({block:"start"})}
function exportData(incl){
  var g=gamesArr().map(function(x){var c=Object.assign({},x);["cover","bg","bgL","bgP"].forEach(function(k){if(typeof c[k]==="string"&&c[k].indexOf("file://")===0)c[k]=""});return c});
  var o={app:"VORTEX",schema:1,version:window.bpVer||"",exportedAt:new Date().toISOString(),games:g,achievements:jget("bp_ach",{}),settings:cfg,ui:jget("bp_achui",{}),db:(window.DB&&DB.available?DB.exportData():null)};
  if(incl){o.credentials={};CRED.forEach(function(k){var v=ls(k);if(v)o.credentials[k]=v})}
  return JSON.stringify(o,null,1)}
function restore(txt){
  var o=jparse(txt);if(!o||o.app!=="VORTEX"||!Array.isArray(o.games)){toast("Arquivo de backup inválido");return}
  if(!confirm("Restaurar "+o.games.length+" jogo(s)? Isso substitui a biblioteca, as conquistas e as configurações atuais."))return;
  lset("bp_games",JSON.stringify(o.games));
  if(o.achievements)lset("bp_ach",JSON.stringify(o.achievements));
  if(o.settings)lset("bp_set",JSON.stringify(o.settings));
  if(o.ui)lset("bp_achui",JSON.stringify(o.ui));
  if(window.DB&&DB.available){DB.syncGames(o.games);if(o.db)DB.importData(o.db)}
  if(o.credentials)Object.keys(o.credentials).forEach(function(k){if(CRED.indexOf(k)>-1)lset(k,String(o.credentials[k]))});
  toast("Backup restaurado");setTimeout(function(){location.reload()},700)}
window.onSaved=function(okk,err){var m=$("#bk-msg");var t=okk?"Backup salvo.":"Não foi possível salvar: "+err;if(m)m.textContent=t;toast(t)};
window.onOpened=function(name,txt,err){if(err){toast(err==="cancelado"?"Cancelado":"Falha ao ler: "+err);return}restore(txt)};
window.onDir=function(tag){toast("Pasta salva");render()};
document.addEventListener("folderchange",function(){render()});

var host=$("#set-body");
host.addEventListener("click",function(e){
  var t=e.target.closest("button");if(!t)return;
  if(t.dataset.sec){var id=t.dataset.sec;open[id]=!open[id];t.parentNode.classList.toggle("open",!!open[id]);return}
  if(t.dataset.acc){cfg.accent=t.dataset.acc;save();apply();render();return}
  if(t.dataset.go){openSec("apis");var s=document.getElementById("svc-"+t.dataset.go);if(s)s.scrollIntoView({block:"center"});return}
  if(t.dataset.pw){var i=host.querySelector('input[data-field="'+t.dataset.pw+'"]');if(i){var sh=i.type==="password";i.type=sh?"text":"password";t.textContent=sh?"Ocultar":"Mostrar"}return}
  if(t.dataset.url){if(hasN()&&Native.openUrl&&Native.openUrl(t.dataset.url))return;toast("Não foi possível abrir o navegador");return}
  if(t.dataset.test){
    var s=SVC.filter(function(x){return x.id===t.dataset.test})[0],m=document.getElementById("msg-"+s.id);
    t.disabled=true;if(m)m.textContent="Testando…";
    s.test().then(function(r){var all=tests();all[s.id]={ok:r.ok,msg:r.msg,ts:Date.now()};lset("bp_tests",JSON.stringify(all));
      render();var mm=document.getElementById("msg-"+s.id);if(mm)mm.textContent=(r.ok?"✓ ":"✕ ")+r.msg;toast((r.ok?"Conexão ok: ":"Falhou: ")+r.msg)});
    return}
  var a=t.dataset.act;if(!a)return;
  if(a==="folder-roms"){if(hasN()&&Native.pickFolder){window.bpFolderCtx="settings";Native.pickFolder()}else toast("Disponível só no aplicativo")}
  else if(a==="dir-ach"){if(hasN()&&Native.pickDir)Native.pickDir("ach");else toast("Disponível só no aplicativo")}
  else if(a==="import-apps"){var mn=$("#mn");if(mn)mn.click()}
  else if(a==="rescan"){render();toast("Contagem atualizada")}
  else if(a==="clear-imgs"){if(confirm("Apagar as imagens baixadas? As capas e os fundos voltam ao padrão até você buscar de novo.")){var n=0;try{n=Native.clearImages()}catch(x){}
    var g=gamesArr();g.forEach(function(x){["cover","bg","bgL","bgP"].forEach(function(k){if(typeof x[k]==="string"&&x[k].indexOf("file://")===0)x[k]=""})});lset("bp_games",JSON.stringify(g));toast(n+" imagem(ns) apagada(s)");render()}}
  else if(a==="export"){var inc=!!(document.getElementById("bk-cred")||{}).checked;
    if(hasN()&&Native.saveFile)Native.saveFile("vortex-backup-"+new Date().toISOString().slice(0,10)+".json","application/json",exportData(inc));else toast("Disponível só no aplicativo")}
  else if(a==="restore"){if(hasN()&&Native.openFile)Native.openFile();else toast("Disponível só no aplicativo")}
  else if(a==="wipe-creds"){if(confirm("Apagar todas as chaves e credenciais salvas neste aparelho?")){CRED.concat(["bp_tests"]).forEach(function(k){lset(k,"")});toast("Credenciais apagadas");render()}}
  else if(a==="wipe-all"){if(confirm("Apagar TODOS os dados do VORTEX (biblioteca, conquistas, configurações, chaves e imagens)? Isso não pode ser desfeito.")){try{Native.clearImages()}catch(x){}if(window.DB&&DB.available)["games","achievements","links","history","sync_runs","cache","kv"].forEach(function(t){DB.x("DELETE FROM "+t)});try{localStorage.clear()}catch(x){}location.reload()}}
  else if(a==="sync-all"){var sm=document.getElementById("sync-msg");if(window.Retro)Retro.autoAll({force:true,onMsg:function(m){if(sm)sm.textContent=m}}).then(function(r){return window.Xbox?Xbox.autoAll({force:true,onMsg:function(m){if(sm)sm.textContent=m}}).then(function(){return r}):r}).then(function(r){var s=window.DB&&DB.available?DB.kvGet("ra:summary"):"";if(sm&&s&&r&&!r.skip)sm.textContent=s;if(sm&&r&&r.skip==="config")sm.textContent="Configure o RetroAchievements em APIs e credenciais."});else toast("Indisponível")}
  else if(a==="clear-ra"){if(window.DB&&DB.available){DB.x("DELETE FROM cache WHERE key LIKE 'ra:%'");toast("Cache limpo");render()}}
  else if(a==="releases"){var u="https://github.com/"+(cfg.repo||"").replace(/^\/+|\/+$/g,"")+"/releases";if(hasN()&&Native.openUrl&&Native.openUrl(u))return;toast("Não foi possível abrir o navegador")}});
host.addEventListener("change",function(e){
  var t=e.target;
  if(t.dataset.set){var k=t.dataset.set,v=t.type==="checkbox"?t.checked:t.value;
    if(k==="fx"){window.bpFx=v;lset("bp_fx",v?"1":"0")}else{cfg[k]=v;save();apply()}return}
  if(t.dataset.reader){cfg.readers[t.dataset.reader]=t.checked;save();return}
  if(t.dataset.field){lset(t.dataset.field,t.value.trim());render();return}
  if(t.dataset.repo){cfg.repo=t.value.trim();save()}});

window.Settings={render:render,apply:apply};
})();
