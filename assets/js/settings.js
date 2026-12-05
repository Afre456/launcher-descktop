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
var DEF={lang:"pt-BR",accent:"auto",accentHex:"#1a9fff",theme:"padrao",dim:0,quality:"high",homesize:"auto",reduce:false,start:"home",hint:true,arrows:true,clock:true,battery:true,pad:true,cardsize:"m",notify:true,autoread:false,autosync:false,interval:"60",
  readers:{json:true,jsonl:true,xml:true,ini:true,txt:true,log:true,sqlite:true,dat:false,bin:false},repo:"Afre456/launcher"};
var cfg=load();
function load(){var s=jget("bp_set",{});var c=Object.assign({},DEF,s);c.readers=Object.assign({},DEF.readers,s.readers||{});return c}
var saveT=null;
function save(){clearTimeout(saveT);saveT=setTimeout(function(){try{localStorage.setItem("bp_set",JSON.stringify(cfg))}catch(e){}},120)}
function saveNow(){clearTimeout(saveT);try{localStorage.setItem("bp_set",JSON.stringify(cfg))}catch(e){}}
var ACC={blue:"#1a9fff",green:"#4cd964",purple:"#7a3cff",pink:"#ff5fa2",orange:"#ff9f1a",red:"#ff4d5e",teal:"#19d3c5",yellow:"#ffd23f"};
function apply(){
  var b=document.body,r=document.documentElement;
  b.classList.toggle("reduce",!!cfg.reduce);window.bpReduce=!!cfg.reduce;
  b.classList.toggle("nohint",!cfg.hint);b.classList.toggle("noarrows",!cfg.arrows);
  b.classList.toggle("noclock",!cfg.clock);b.classList.toggle("nobat",!cfg.battery);
  b.classList.toggle("lowfx",cfg.quality==="low");
  var pn={high:46,med:22,low:0}[cfg.quality];window.bpPN=pn==null?null:pn;
  window.bpPad=cfg.pad!==false;
  if(cfg.theme&&cfg.theme!=="padrao")r.dataset.theme=cfg.theme;else delete r.dataset.theme;
  r.style.setProperty("--dim",(Math.min(60,Math.max(0,+cfg.dim||0))/100).toFixed(2));
  r.style.setProperty("--hs",1);
  var hex=cfg.accent==="custom"&&/^#[0-9a-f]{6}$/i.test(cfg.accentHex)?cfg.accentHex:(ACC[cfg.accent]||null);
  if(hex){window.bpAccent=hex;r.style.setProperty("--ac",hex)}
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
var open={},curSec=ls("bp_setsec")||"aparencia";
function tag(t,c){return'<span class="tag'+(c==="ok"?" ok":"")+'">'+esc(t)+'</span>'}
function pend(n){return tag("Pendente · etapa "+n)}
function row(label,ctrl,hint,cls){return'<div class="rw'+(cls?" "+cls:"")+'"><span>'+label+(hint?'<small class="hn">'+hint+'</small>':"")+'</span>'+ctrl+'</div>'}
function tog(key,val,label,hint){return'<label class="rw"><span>'+label+(hint?'<small class="hn">'+hint+'</small>':"")+'</span><input type="checkbox" class="tg" data-set="'+key+'"'+(val?" checked":"")+'></label>'}
function sel(key,val,opts){var h='<select class="sel2" data-set="'+key+'">';opts.forEach(function(o){h+='<option value="'+o[0]+'"'+(String(val)===o[0]?" selected":"")+'>'+o[1]+'</option>'});return h+'</select>'}
function kb(n){return n>1048576?(n/1048576).toFixed(1)+" MB":Math.max(1,Math.round(n/1024))+" KB"}
function lsBytes(){var n=0;try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);n+=(k.length+(localStorage.getItem(k)||"").length)*2}}catch(e){}return n}
var gc={s:null,v:null};
function gamesArr(){var s=localStorage.getItem("bp_games")||"[]";if(gc.s!==s){gc.s=s;gc.v=jparse(s)||[]}return gc.v}
function isPC(){return hasN()&&!!Native.pcGet}
function pcGet(){try{return jparse(Native.pcGet())||{}}catch(e){return{}}}
var MQ=window.matchMedia?matchMedia("(min-width:1000px) and (min-height:560px)"):null;
function wide(){return !!(MQ&&MQ.matches)}

/* ---- temas e cores ---- */
var THEMES=[["padrao","Vortex","#0b1118","#1a2330"],["amoled","AMOLED","#000000","#0c0c0e"],["grafite","Grafite","#121316","#1d1f24"],["meianoite","Meia-noite","#0a0d1f","#161b38"],["floresta","Floresta","#0a1410","#14241c"],["vinho","Vinho","#150b12","#27121f"],["areia","Areia","#17130d","#2a2317"]];
function themeName(){var t=THEMES.filter(function(x){return x[0]===cfg.theme})[0];return t?t[1]:"Vortex"}
function themeTiles(){var h='<div class="themes">';
  THEMES.forEach(function(t){h+='<button class="th'+(cfg.theme===t[0]?" on":"")+'" data-theme="'+t[0]+'"><span class="tp" style="background:'+t[2]+'"><i style="background:'+t[3]+'"></i><i class="ac"></i></span><b>'+t[1]+'</b></button>'});
  return h+'</div>'}
function swatches(){
  var sw='<div class="swatches"><button class="auto'+(cfg.accent==="auto"?" on":"")+'" data-acc="auto" title="Automática (cor de cada jogo)" aria-label="Automática"></button>';
  Object.keys(ACC).forEach(function(k){sw+='<button class="'+(cfg.accent===k?"on":"")+'" style="background:'+ACC[k]+'" data-acc="'+k+'" aria-label="'+k+'"></button>'});
  sw+='<label class="cpick'+(cfg.accent==="custom"?" on":"")+'" title="Cor personalizada"><input type="color" data-color="accentHex" value="'+esc(/^#[0-9a-f]{6}$/i.test(cfg.accentHex)?cfg.accentHex:"#1a9fff")+'"></label></div>';
  return sw}

/* ---- corpos das seções (montados só quando a seção é aberta) ---- */
function secAparencia(){
  var b=row("Tema",themeTiles(),"Muda o fundo e as superfícies do app","col")+
   row("Cor de destaque",swatches(),"Automática usa a cor de cada jogo")+
   row("Escurecer o fundo",'<span class="rg"><input type="range" min="0" max="60" step="5" value="'+(+cfg.dim||0)+'" data-range="dim"><b id="rv-dim">'+(+cfg.dim||0)+'%</b></span>',"Mais contraste para ler os textos sobre a arte do jogo")+
   row("Interface dos jogos",'<button class="bt ghost sm" data-gosec="interface" style="margin:0">Personalizar</button>',"Capas, reflexos, ângulo, profundidade e transições");
  if(isPC())b+=row("Zoom da interface",sel("pc.zoom",String(pcGet().zoom||1),[["0.8","80%"],["0.9","90%"],["1","100%"],["1.1","110%"],["1.25","125%"],["1.5","150%"]]),"Útil em telas 2K e 4K");
  b+=row("Qualidade dos efeitos",sel("quality",cfg.quality,[["high","Alta"],["med","Média"],["low","Baixa (melhor desempenho)"]]),"Partículas, brilho e desfoque do fundo")+
   tog("fx",window.bpFx!==false,"Partículas animadas")+
   tog("reduce",cfg.reduce,"Reduzir animações","Menos movimento nas transições")+
   tog("hint",cfg.hint,"Mostrar dica de atalhos na Home")+
   tog("arrows",cfg.arrows,"Botões laterais ‹ › na Home")+
   tog("clock",cfg.clock,"Mostrar relógio")+
   tog("battery",cfg.battery,"Mostrar bateria");
  return b}
function secGeral(){
  return row("Idioma",sel("lang",cfg.lang,[["pt-BR","Português (Brasil)"]]),"Outros idiomas: pendente")+
   row("Abrir o app em",sel("start",cfg.start,[["home","Home"],["achievements","Achievements"],["settings","Settings"]]))+
   row("Tamanho dos cards de Achievements",sel("cardsize",cfg.cardsize,[["s","Pequeno"],["m","Médio"],["l","Grande"]]))}
function secPC(){
  var s=pcGet(),b="";
  if(s.platform==="win32"||s.platform==="darwin")b+=tog("pc.autostart",s.autostart,"Iniciar com o sistema","Abre o VORTEX quando você entra no computador");
  b+=tog("pc.fsStart",s.fsStart,"Abrir em tela cheia")+
   row("Tela cheia agora",'<button class="bt ghost sm" data-pc="fullscreen" style="margin:0">Alternar (F11)</button>')+
   tog("pc.tray",s.tray,"Manter na bandeja ao fechar","Fechar a janela só esconde o VORTEX. Para sair de vez, use o ícone da bandeja")+
   tog("pc.shortcut",s.shortcut,"Atalho global "+esc(s.shortcutKeys||"Ctrl+Alt+V"),"Mostra ou esconde o VORTEX de qualquer programa")+
   tog("pc.minOnLaunch",s.minOnLaunch,"Minimizar ao abrir um jogo","Deixa o jogo na frente e o VORTEX esperando")+
   tog("pad",cfg.pad,"Navegar com controle","Direcional ou analógico move, A confirma, B volta")+
   tog("pc.hw",s.hw,"Aceleração de hardware","Desligue se notar falhas gráficas. Vale depois de reiniciar")+
   row("Reiniciar o VORTEX",'<button class="bt ghost sm" data-pc="restart" style="margin:0">Reiniciar</button>',"Aplica as mudanças que pedem reinício")+
   row("Pasta de dados",'<button class="bt ghost sm" data-pc="openData" style="margin:0">Abrir</button>',esc(s.dataDir||""))+
   row("Pasta de imagens salvas",'<button class="bt ghost sm" data-pc="openImages" style="margin:0">Abrir</button>')+
   row("Motor do aplicativo","<b>Electron "+esc(s.electron||"")+"</b>","Chromium "+esc(s.chrome||""));
  return b}
function secConq(){
  var b=tog("autoread",cfg.autoread,"Leitura automática dos arquivos","Pendente · etapa 5")+
   tog("autosync",cfg.autosync,"Sincronização automática","Pendente · etapa 7")+
   row("Intervalo de sincronização",sel("interval",cfg.interval,[["15","15 minutos"],["30","30 minutos"],["60","1 hora"],["180","3 horas"],["360","6 horas"],["1440","1 vez ao dia"]]),"Pendente · etapa 7")+
   row("Identificar e sincronizar (RetroAchievements e Xbox)",'<button class="bt sm" data-act="sync-all" style="margin:0">Executar agora</button>',"Procura todos os jogos de emulador compatíveis e atualiza as conquistas")+'<div class="st-msg" id="sync-msg"></div>'+
   '<div class="rw" style="border:0;padding-bottom:0"><span><b>Leitores habilitados</b><small class="hn">Os leitores chegam na etapa 5. O formato só é importado depois de validado.</small></span></div>';
  [["json","JSON"],["jsonl","JSONL"],["xml","XML"],["ini","INI"],["txt","TXT"],["log","LOG"],["sqlite","SQLite"],["dat","DAT (apenas formatos documentados)"],["bin","BIN (apenas formatos documentados)"]].forEach(function(r){
    b+='<label class="rw"><span>'+r[1]+'</span><input type="checkbox" class="tg" data-reader="'+r[0]+'"'+(cfg.readers[r[0]]?" checked":"")+'></label>'});
  return b}
function secContas(){
  var b='<p class="mu">Fontes de conquistas do VORTEX. Nenhuma conquista é inventada: cada uma mostra a origem.</p>';
  sources().forEach(function(s){b+='<div class="sub"><h4><span>'+esc(s.n)+'</span>'+tag(s.t,s.c)+'</h4><div class="mu">'+esc(s.d)+(s.s?"<br>"+esc(s.s):"")+'</div>'+(s.go?'<div class="btrow" style="margin-top:8px"><button class="bt ghost sm" data-go="'+s.go+'" style="margin:0">Configurar</button></div>':"")+'</div>'});
  b+='<p class="mu" style="margin-top:12px">Outras plataformas: chegam pelo RetroAchievements e pelo site VORTEX Achievements.</p>';
  var n=sources().filter(function(s){return s.c==="ok"}).length;
  return b}
function secApis(){
  var t=tests(),b='<p class="mu">As chaves ficam só neste computador. Clique em Testar conexão para confirmar.</p>';
  SVC.forEach(function(s){
    var st=status(s),res=t[s.id];
    b+='<div class="sub" id="svc-'+s.id+'"><h4><span>'+esc(s.name)+'</span>'+tag(st.t,st.c)+'</h4><div class="mu">Usado para: '+esc(s.use)+'</div>';
    s.fields.forEach(function(f){
      b+='<label>'+esc(f[1])+'</label><div class="fr"><input type="'+(f[2]?"password":(f[0]==="bp_vxurl"?"url":"text"))+'" data-field="'+f[0]+'" value="'+esc(ls(f[0]))+'" autocomplete="off" autocapitalize="off" spellcheck="false">'+(f[2]?'<button data-pw="'+f[0]+'">Mostrar</button>':"")+'</div>'});
    b+='<div class="btrow" style="margin-top:10px"><button class="bt sm" data-test="'+s.id+'" style="margin:0">Testar conexão</button>'+(s.url?'<button class="bt ghost sm" data-url="'+esc(s.url)+'" style="margin:0">Abrir página</button>':"")+'</div>';
    b+='<div class="st-msg" id="msg-'+s.id+'">'+(res&&configured(s)?(res.ok?"Último teste: ok":"Último teste: "+esc(res.msg))+" · "+new Date(res.ts).toLocaleString("pt-BR"):"")+'</div>';
    b+='<details><summary>Como obter</summary><ol>'+s.how.map(function(x){return"<li>"+esc(x)+"</li>"}).join("")+'</ol></details></div>'});
  var c=SVC.filter(configured).length;
  return b}
function secNotif(){
  var b=tog("notify",cfg.notify,"Avisos dentro do app","Mostra uma mensagem ao desbloquear ou bloquear uma conquista")+
   row("Notificações do sistema",pend(7),"Desbloqueios, sincronizações e alertas")+
   row("Alertas de sincronização",pend(7));
  return b}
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
  return b}
function secSobre(){
  var b=row("Aplicativo","<b>VORTEX</b>")+row("Versão","<b>"+esc(window.bpVer||"")+"</b>")+row("Etapa atual","4 de 8 · banco de dados e RetroAchievements")+
   '<div class="sub"><h4>Atualizações</h4><div class="mu">As atualizações chegam pelos Releases do GitHub. Baixe o VORTEX-Setup novo e instale por cima do atual: sua biblioteca e suas configurações continuam.</div><label>Repositório (usuário/nome)</label><input type="text" data-repo="1" value="'+esc(cfg.repo)+'" autocapitalize="off" spellcheck="false"><div class="btrow" style="margin-top:10px"><button class="bt sm" data-act="releases" style="margin:0">Abrir página de Releases</button></div></div>'+
   '<div class="sub"><h4>Créditos</h4><div class="mu">Capas e fundos: SteamGridDB e IGDB (Twitch). Conquistas de consoles clássicos: RetroAchievements. As imagens e os dados pertencem aos seus respectivos donos.</div></div>'+
   '<div class="sub"><h4>Licenças</h4><div class="mu">O VORTEX não inclui bibliotecas de terceiros. Os ícones do menu usam o conjunto Material Icons (Apache 2.0).</div></div>';
  return b}


function secJogos(){
  var g=gamesArr(),com=g.filter(function(x){return x.cover}).length,fav=g.filter(function(x){return x.fav}).length;
  var roms=hasN()&&Native.folderName?Native.folderName():"",ach=hasN()&&Native.dirName?Native.dirName("ach"):"";
  var b=(isPC()?row("Pastas de ROMs, jogos e conquistas",'<button class="bt ghost sm" data-gosec="pastas" style="margin:0">Abrir</button>',"Escolha a pasta de cada console e de cada tipo de conquista"):"")+
   row("Programas encontrados no computador",'<b id="st-apps">…</b>',"Atalhos, Steam e pastas de jogos dos seus discos")+
   '<div class="btrow"><button class="bt sm" data-act="import-apps" style="margin:0">Importar programas e buscar capas</button><button class="bt ghost sm" data-act="rescan" style="margin:0">Procurar de novo</button></div>'+
   '<div style="height:10px"></div>'+row("Jogos na biblioteca","<b>"+g.length+"</b>")+row("Com capa",'<b>'+com+'</b>')+row("Favoritos","<b>"+fav+"</b>")+
   row("Banco de dados (SQLite)",'<span class="tag" id="st-db">Carregando…</span>','<span id="st-dbh"></span>')+
   '<div class="rw"><span>Cache do RetroAchievements<small class="hn">Listas de jogos e consoles baixadas</small></span><button class="bt ghost sm" data-act="clear-ra" style="margin:0">Limpar</button></div>'+
   row("Dados em uso",'<b id="st-bytes">…</b>',"Configurações, biblioteca e conquistas")+
   row("Imagens salvas",'<b id="st-imgs">…</b>')+
   '<div class="btrow"><button class="bt ghost sm" data-act="clear-imgs" style="margin:0">Limpar imagens salvas</button></div>';
  return b}
function fillJogosInfo(){
  setTimeout(function(){
    var el=function(i){return document.getElementById(i)};
    if(!el("st-apps"))return;
    try{var n=Native.appCount();el("st-apps").textContent=n<0?"Procurando…":String(n)}catch(e){el("st-apps").textContent="—"}
    try{var im=jparse(Native.storageInfo())||{};if(el("st-imgs"))el("st-imgs").textContent=(im.imgCount||0)+" · "+kb(im.imgBytes||0)}catch(e){}
    if(el("st-bytes"))el("st-bytes").textContent=kb(lsBytes());
    var d=window.DB&&DB.available?DB.info():null;
    if(el("st-db")){el("st-db").textContent=d?"Ativo · "+kb(d.bytes||0):"Indisponível";if(d)el("st-db").classList.add("ok")}
    if(el("st-dbh")&&d)el("st-dbh").textContent=(d.games||0)+" jogos · "+(d.achievements||0)+" conquistas · "+(d.links||0)+" vínculos · "+(d.history||0)+" no histórico"},30)}


/* ---- pastas por tipo (ROMs, jogos e conquistas) ---- */
var ROMTAGS=[["rom_ps1","PlayStation 1","DuckStation e similares"],["rom_ps2","PlayStation 2","PCSX2"],["rom_psp","PSP","PPSSPP"],["rom_switch","Nintendo Switch","Eden, Yuzu, Ryujinx"],["rom_all","Outros / pasta geral","Usada quando o console não tem pasta própria"]];
var ACHTAGS=[["ach","Software local VORTEX","Leitor local de conquistas"],["ach_steam","Emuladores de Steam","Goldberg, CODEX, SmartSteamEmu…"],["ach_rpcs3","RPCS3","Troféus do PlayStation 3"],["ach_xenia","Xenia","Conquistas do Xbox 360"],["ach_retroarch","RetroArch / RALibretro","Saves e conquistas locais"],["ach_other","Outra pasta","Qualquer outra origem"]];
function shortPath(p){p=String(p||"");return p.length>52?p.slice(0,20)+"…"+p.slice(-30):p}
function dirRow(tag,label,hint){
  var p="";try{p=Native.dirGet(tag)||""}catch(e){}
  var ctrl='<span class="dirc">'+(p?'<span class="tag ok" title="'+esc(p)+'">'+esc(shortPath(p))+'</span>':'<span class="tag">Não definida</span>')+
   '<button class="bt ghost sm" data-dir="'+tag+'" data-dl="'+esc(label)+'" style="margin:0">'+(p?"Trocar":"Escolher")+'</button>'+(p?'<button class="bt ghost sm" data-dirclear="'+tag+'" title="Remover" style="margin:0">✕</button>':"")+'</span>';
  return row(label,ctrl,hint)}
function secPastas(){
  var b='<div class="sbh">ROMs por console</div>';
  ROMTAGS.forEach(function(r){b+=dirRow(r[0],r[1],r[2])});
  b+='<div class="sbh">Jogos de PC</div>';
  var gd=[];try{gd=jparse(Native.gameDirs())||[]}catch(e){}
  if(!gd.length)b+='<div class="rw"><span><small class="hn" style="margin:0">Nenhuma pasta extra. O VORTEX já procura em Games, Jogos, Epic Games, XboxGames, GOG Games e na Steam.</small></span></div>';
  gd.forEach(function(p){b+='<div class="rw"><span>'+esc(shortPath(p))+'<small class="hn">Cada subpasta é um jogo; o executável é escolhido sozinho</small></span><button class="bt ghost sm" data-gdel="'+esc(p)+'" style="margin:0">Remover</button></div>'});
  b+='<div class="btrow"><button class="bt sm" data-gadd="1" style="margin:0 0 8px">Adicionar pasta de jogos</button><button class="bt ghost sm" data-act="rescan-games" style="margin:0 0 8px">Procurar jogos agora</button></div>';
  b+='<div class="sbh">Conquistas por tipo</div><div class="rw"><span><small class="hn" style="margin:0">As pastas ficam salvas por origem para o leitor de conquistas locais (etapa 5) usar quando ele for ativado.</small></span></div>';
  ACHTAGS.forEach(function(r){b+=dirRow(r[0],r[1],r[2])});
  return b}


/* ---- Interface dos jogos: carrossel 3D com prévia ao vivo ---- */
function fmtv(v,u){return (u==="" ?String(v):v+u)}
function cfRng(k,label,min,max,step,unit,hint){
  var v=CF.cfg()[k];
  return'<div class="rw rgw"><span>'+label+(hint?'<small class="hn">'+hint+'</small>':"")+'</span><span class="rg"><input type="range" data-cf="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'"><b data-cfv="'+k+'" data-u="'+esc(unit)+'">'+fmtv(v,unit)+'</b><button class="rst" data-cfr="'+k+'" title="Restaurar padrão" aria-label="Restaurar padrão">↺</button></span></div>'}
function cfTog(k,label,hint){return'<label class="rw"><span>'+label+(hint?'<small class="hn">'+hint+'</small>':"")+'</span><input type="checkbox" class="tg" data-cf="'+k+'"'+(CF.cfg()[k]?" checked":"")+'></label>'}
function cfSel(k,label,opts,hint){var h='<div class="rw"><span>'+label+(hint?'<small class="hn">'+hint+'</small>':"")+'</span><select class="sel2" data-cf="'+k+'">';opts.forEach(function(o){h+='<option value="'+o[0]+'"'+(String(CF.cfg()[k])===o[0]?" selected":"")+'>'+o[1]+'</option>'});return h+'</select></div>'}
function cfTiles(map,attr,curKey){
  var h='<div class="cftiles">',cur=CF.cfg()[curKey];
  Object.keys(map).forEach(function(k){var o=map[k];h+='<button class="cft'+(cur===k?" on":"")+'" data-'+attr+'="'+k+'"><b>'+esc(o.label)+'</b>'+(o.desc?'<small>'+esc(o.desc)+'</small>':"")+'</button>'});
  return h+'</div>'}
function secInterface(){
  if(!window.CF)return'<div class="rw"><span>Carrossel indisponível</span></div>';
  var c=CF.cfg(),b="";
  b+=tog_cf_enabled();
  b+='<div class="cfp" id="cf-pv"><div class="cfrow"></div><div class="cfbar"><b id="cf-pvl"></b><span class="cfbtns"><button data-cfpv="prev" title="Anterior" aria-label="Anterior">‹</button><button data-cfpv="auto" id="cf-auto" title="Reproduzir automaticamente">▶ Auto</button><button data-cfpv="next" title="Próxima" aria-label="Próxima">›</button></span></div></div>';
  b+='<div class="sbh">Estilos prontos</div><div class="rw col"><span>Escolha um ponto de partida<small class="hn">Depois ajuste cada detalhe abaixo</small></span>'+cfTiles(CF.STYLES,"cfstyle","style")+'</div>';
  b+='<div class="sbh">Capas e espaçamento</div>'+
    cfRng("size","Tamanho das capas",50,170,5,"%","100% se ajusta à altura da janela")+
    cfRng("selScale","Tamanho da capa selecionada",100,150,1,"%")+
    cfRng("sideScale","Tamanho das capas de trás",40,100,1,"%")+
    cfRng("scaleFall","Encolher a cada capa mais distante",0,30,1,"%")+
    cfRng("gap","Espaço entre a selecionada e as vizinhas",-45,90,1,"%","Valores negativos fazem as capas se sobreporem")+
    cfRng("step","Espaço entre as capas de trás",6,130,1,"%","Menor = mais juntas")+
    cfRng("visible","Capas visíveis de cada lado",1,8,1,"")+
    cfRng("align","Alinhar as capas de trás ao chão",0,100,1,"%")+
    cfRng("lift","Levantar a capa selecionada",0,70,1,"px");
  b+='<div class="sbh">Ângulo e profundidade</div>'+
    cfRng("angle","Ângulo das capas de trás",0,85,1,"°")+
    cfRng("depth","Profundidade (afastar as de trás)",0,600,5,"px")+
    cfRng("persp","Perspectiva da câmera",300,3000,50,"px","Menor = mais dramático");
  b+='<div class="sbh">Opacidade e escurecimento</div>'+
    cfRng("sideOp","Opacidade da primeira vizinha",5,100,1,"%")+
    cfRng("fade","Sumir a cada capa mais distante",0,60,1,"%")+
    cfRng("dim","Escurecer as capas de trás",0,85,1,"%")+
    cfRng("blurFar","Desfocar as capas distantes",0,10,0.5,"px");
  b+='<div class="sbh">Reflexo no chão</div>'+
    cfTog("refl","Reflexo das capas no chão")+
    cfRng("reflI","Intensidade do reflexo",0,90,1,"%")+
    cfRng("reflL","Tamanho do reflexo",10,100,1,"%")+
    cfRng("reflO","Distância até o reflexo",0,40,1,"px")+
    cfTog("floor","Chão brilhante")+
    cfRng("floorGlow","Brilho colorido do chão",0,100,1,"%")+
    cfRng("floorGloss","Brilho do piso (gloss)",0,100,1,"%");
  b+='<div class="sbh">Reflexo nas capas</div>'+
    cfRng("shine","Intensidade do brilho",0,70,1,"%","Faixa de luz que passa sobre a capa")+
    cfRng("shineAngle","Ângulo do brilho",0,180,1,"°")+
    cfTog("shineSweep","Brilho acompanha o movimento");
  b+='<div class="sbh">Destaque da selecionada</div>'+
    cfSel("ringColor","Cor da borda",[["white","Branca"],["accent","Cor de destaque"],["none","Sem borda"]])+
    cfRng("ringW","Espessura da borda",0,8,1,"px")+
    cfRng("glowI","Intensidade do brilho",0,100,1,"%")+
    cfRng("glowS","Tamanho do brilho",0,90,1,"px");
  b+='<div class="sbh">Transição entre as capas</div><div class="rw col"><span>Tipo de transição<small class="hn">Cada tipo é um conjunto de ajustes. Mexer em qualquer controle abaixo vira “Personalizada”</small></span>'+cfTiles(CF.TRANS,"cftrans","tType")+'</div>'+
    cfRng("dur","Duração",40,2000,10,"ms")+
    cfRng("speed","Velocidade geral",25,300,5,"%","Multiplica a duração: 200% = metade do tempo")+
    cfSel("ease","Curva de movimento",[["out","Suave (desacelera)"],["expo","Rápida e suave"],["inout","Acelera e desacelera"],["sine","Senoidal"],["linear","Linear"],["spring","Mola (balança)"],["bezier","Curva personalizada"]])+
    '<div data-when="spring">'+cfRng("bounce","Balanço da mola",0,100,1,"%")+'</div>'+
    '<div data-when="bezier">'+cfBz()+'</div>'+
    cfRng("stagger","Atraso em cascata",0,200,5,"ms","Cada capa começa um pouco depois da anterior (onda)")+
    cfRng("ghost","Transparência durante o movimento",0,90,1,"%","Efeito fantasma do vídeo")+
    cfRng("compress","Juntar as capas durante o movimento",0,100,1,"%")+
    cfRng("spin","Giro extra durante o movimento",0,90,1,"°")+
    cfRng("hop","Salto das capas",0,120,1,"px")+
    cfRng("pulse","Pulso de zoom na selecionada",0,40,1,"%")+
    cfRng("mblur","Desfoque de movimento",0,14,0.5,"px")+
    cfTog("intro","Capas entram em cascata ao abrir a Home");
  b+='<div class="sbh">Teclado, mouse e controle</div>'+
    cfRng("repeat","Intervalo ao segurar a seta / rolar a roda",30,300,5,"ms","Menor = navega mais rápido")+
    cfRng("hold","Duração ao navegar rápido",20,100,1,"%","Encurta a transição quando você segue apertando");
  b+='<div class="btrow"><button class="bt ghost sm" data-cfreset="1" style="margin:0 0 8px">Restaurar tudo ao padrão</button></div>';
  return b}
function tog_cf_enabled(){return cfTog("enabled","Carrossel 3D na Home","Desligado: volta a rolagem plana de antes")}
function cfBz(){var z=CF.cfg().bz,h="";[["Ponto 1 · X",0,1],["Ponto 1 · Y",-.5,1.5],["Ponto 2 · X",0,1],["Ponto 2 · Y",-.5,1.5]].forEach(function(r,i){h+='<div class="rw rgw"><span>'+r[0]+'</span><span class="rg"><input type="range" data-cfbz="'+i+'" min="'+r[1]+'" max="'+r[2]+'" step="0.01" value="'+z[i]+'"><b data-cfbzv="'+i+'">'+(+z[i]).toFixed(2)+'</b></span></div>'});return h}

var cfpv=null;
function pvItems(){
  var g=gamesArr().filter(function(x){return x.cover}).slice(0,7),out=g.map(function(x){return{n:x.name,cover:x.cover}});
  var sample=[["Aventura","#2a6fb0","#0a1630"],["Corrida","#e0a020","#4a2a05"],["Ação","#c02030","#300510"],["Puzzle","#4cc43a","#0a3a14"],["Terror","#7a3cff","#1a0a40"],["Esporte","#19d3c5","#05302c"],["Luta","#e07a2a","#4a1a05"]];
  for(var i=0;out.length<7;i++){var sm=sample[i%sample.length];out.push({n:sm[0],h:sm[1],h2:sm[2]})}
  return out}
function pvLabel(){
  var l=document.getElementById("cf-pvl");if(!l||!cfpv)return;
  var c=CF.cfg(),t=c.tType==="custom"?"Personalizada":(CF.TRANS[c.tType]?CF.TRANS[c.tType].label:"");
  l.textContent=cfpv.items[cfpv.idx].n+" · "+t}
function unmountPreview(){if(!cfpv)return;clearTimeout(cfpv.timer);if(cfpv.off)cfpv.off();try{cfpv.flow.destroy()}catch(e){}cfpv=null}
function mountPreview(){
  unmountPreview();
  var host=document.getElementById("cf-pv");if(!host||!window.CF)return;
  var row=host.querySelector(".cfrow"),items=pvItems();
  items.forEach(function(it,i){
    var c=document.createElement("div");c.className="card";c.dataset.id="p"+i;
    if(it.cover){var im=document.createElement("img");im.className="cv";im.alt="";im.draggable=false;im.src=it.cover;c.appendChild(im)}
    else{c.style.background="linear-gradient(160deg,"+it.h+","+it.h2+")";var sp=document.createElement("span");sp.className="ini";sp.textContent=it.n[0];c.appendChild(sp);var nm=document.createElement("div");nm.className="nm";nm.textContent=it.n;c.appendChild(nm)}
    row.appendChild(c)});
  var f=CF.create(row,{preview:true,onPick:function(id,idx){cfpv.idx=idx;pvLabel()}});
  cfpv={flow:f,idx:2,dir:1,items:items,auto:ls("bp_cfauto")!=="0",timer:null,off:null};
  f.attach(true);f.go(2,true);
  cfpv.off=CF.onChange(function(){f.refresh();pvLabel()});
  row.addEventListener("click",function(e){var c=e.target.closest(".card");if(!c||window._dragged||!cfpv)return;var i=f.indexOf(c.dataset.id);cfpv.idx=i;f.go(i);pvLabel()});
  function paintAuto(){var b=document.getElementById("cf-auto");if(b){b.classList.toggle("on",cfpv&&cfpv.auto);b.textContent=cfpv&&cfpv.auto?"❚❚ Auto":"▶ Auto"}}
  paintAuto();pvLabel();
  function loop(){
    if(!cfpv)return;
    var vis=host.offsetParent!==null&&!document.hidden;
    if(cfpv.auto&&vis)cfStep(0);
    var c=CF.cfg();cfpv.timer=setTimeout(loop,Math.max(1000,c.dur/Math.max(.1,c.speed/100)+850))}
  cfpv.timer=setTimeout(loop,1200)}
function cfStep(dir){
  if(!cfpv)return;var n=cfpv.items.length,i=cfpv.idx;
  if(dir===0){if(i>=n-1)cfpv.dir=-1;else if(i<=0)cfpv.dir=1;dir=cfpv.dir}
  i=Math.max(0,Math.min(n-1,i+dir));cfpv.idx=i;cfpv.flow.go(i);pvLabel()}
function cfSync(){
  var h=$("#set-body");if(!h||!window.CF)return;var c=CF.cfg();
  [].forEach.call(h.querySelectorAll("[data-cf]"),function(el){var k=el.dataset.cf,v=c[k];
    if(el.type==="checkbox")el.checked=!!v;else{el.value=v;var l=h.querySelector('[data-cfv="'+k+'"]');if(l)l.textContent=fmtv(v,l.dataset.u)}});
  [].forEach.call(h.querySelectorAll("[data-cfbz]"),function(el){var i=+el.dataset.cfbz;el.value=c.bz[i];var l=h.querySelector('[data-cfbzv="'+i+'"]');if(l)l.textContent=(+c.bz[i]).toFixed(2)});
  [].forEach.call(h.querySelectorAll("[data-cfstyle]"),function(b){b.classList.toggle("on",b.dataset.cfstyle===c.style)});
  [].forEach.call(h.querySelectorAll("[data-cftrans]"),function(b){b.classList.toggle("on",b.dataset.cftrans===c.tType)});
  [].forEach.call(h.querySelectorAll("[data-when]"),function(e){e.style.display=e.dataset.when===c.ease?"":"none"});
  pvLabel()}

/* ---- estrutura: menu lateral (PC) e seções recolhíveis (janela estreita) ---- */
var SECS=[
 {id:"aparencia",t:"Aparência",ic:"✦",b:secAparencia,s:function(){return themeName()+" · "+({high:"efeitos altos",med:"efeitos médios",low:"efeitos baixos"}[cfg.quality]||"")}},
 {id:"interface",t:"Interface dos jogos",ic:"◫",b:secInterface,s:function(){var c=window.CF?CF.cfg():null;return c?(c.enabled?(CF.STYLES[c.style]?CF.STYLES[c.style].label:"Personalizado")+" · "+(CF.TRANS[c.tType]?CF.TRANS[c.tType].label:"Transição personalizada"):"Carrossel 3D desligado"):""}},
 {id:"geral",t:"Geral",ic:"⚙",b:secGeral,s:function(){return"Idioma, inicialização e Achievements"}},
 {id:"pastas",t:"Pastas e diretórios",ic:"▤",pc:true,b:secPastas,s:function(){return"ROMs por console, jogos de PC e conquistas"}},
 {id:"pc",t:"Computador",ic:"▭",pc:true,b:secPC,s:function(){return"Inicialização, bandeja, atalhos e desempenho"}},
 {id:"conq",t:"Conquistas",ic:"★",b:secConq,s:function(){return"Leitura, sincronização e leitores"}},
 {id:"contas",t:"Contas e integrações",ic:"☍",b:secContas,s:function(){return sources().filter(function(x){return x.c==="ok"}).length+" fonte(s) ativa(s)"}},
 {id:"apis",t:"APIs e credenciais",ic:"⌗",b:secApis,s:function(){return SVC.filter(configured).length+" de "+SVC.length+" configuradas"}},
 {id:"jogos",t:"Jogos e armazenamento",ic:"▦",b:secJogos,s:function(){return gamesArr().length+" jogo(s)"}},
 {id:"notif",t:"Notificações",ic:"✉",b:secNotif,s:function(){return"Avisos do app e do sistema"}},
 {id:"priv",t:"Privacidade e segurança",ic:"⛨",b:secPriv,s:function(){return"Permissões, dados locais e backup"}},
 {id:"sobre",t:"Sobre",ic:"ⓘ",b:secSobre,s:function(){return"Versão, créditos, licenças e atualizações"}}];
function secs(){return SECS.filter(function(x){return!x.pc||isPC()})}
function secById(id){return SECS.filter(function(x){return x.id===id})[0]}
function shown(x){return !!open[x.id]||(wide()&&x.id===curSec)}
function shell(x){
  var on=shown(x);
  return'<div class="cd st-sec'+(open[x.id]?" open":"")+(wide()&&x.id===curSec?" cur":"")+'" data-id="'+x.id+'" data-built="0"><button class="st-h" data-sec="'+x.id+'"><span><b>'+x.t+'</b><small>'+esc(x.s())+'</small></span><i></i></button>'+
   '<h2 class="st-title">'+x.t+'</h2><p class="st-sum">'+esc(x.s())+'</p><div class="st-b"></div></div>'}
function fillSec(el){
  var x=secById(el.dataset.id);if(!x)return;
  var b=el.querySelector(".st-b");b.innerHTML=x.b();el.dataset.built="1";
  if(x.id==="jogos")fillJogosInfo();
  if(x.id==="interface"){cfSync();mountPreview()}
  if(qv())filterSec(el)}
function ensure(el){if(el&&el.dataset.built!=="1")fillSec(el)}
function updSummaries(){
  [].forEach.call(document.querySelectorAll("#set-body .st-sec"),function(el){var x=secById(el.dataset.id);if(!x)return;
    var t=x.s(),a=el.querySelector(".st-h small"),c=el.querySelector(".st-sum");if(a)a.textContent=t;if(c)c.textContent=t})}
function renderSec(id){var el=document.querySelector('#set-body .st-sec[data-id="'+id+'"]');if(el&&el.dataset.built==="1")fillSec(el);updSummaries()}
function setCur(id){
  curSec=id;try{localStorage.setItem("bp_setsec",id)}catch(e){}
  [].forEach.call(document.querySelectorAll("#set-body .st-sec"),function(el){var on=el.dataset.id===id;el.classList.toggle("cur",wide()&&on);if(on&&(wide()||open[id]))ensure(el)});
  [].forEach.call(document.querySelectorAll("#set-body .sn"),function(b){b.classList.toggle("on",b.dataset.nav===id)});
  var m=document.querySelector("#set-body .st-main");if(m)m.scrollTop=0}

/* ---- busca ---- */
function qv(){var i=document.getElementById("set-q");return i?i.value.trim().toLowerCase():""}
function filterSec(el){
  var q=qv(),x=secById(el.dataset.id),title=x?x.t.toLowerCase():"",hit=false;
  [].forEach.call(el.querySelectorAll(".sbh"),function(h){h.classList.toggle("nomatch",!!q)});
  [].forEach.call(el.querySelectorAll(".rw,.sub"),function(r){
    var m=!q||title.indexOf(q)>-1||r.textContent.toLowerCase().indexOf(q)>-1;r.classList.toggle("nomatch",!m);if(m)hit=true});
  el.classList.toggle("hit",!q||hit||title.indexOf(q)>-1)}
function doSearch(){
  var q=qv(),wrap=document.querySelector("#set-body .st-wrap");if(!wrap)return;
  wrap.classList.toggle("searching",!!q);
  [].forEach.call(wrap.querySelectorAll(".st-sec"),function(el){if(q)ensure(el);filterSec(el)});
  if(!q)setCur(curSec)}

function render(){
  unmountPreview();
  var host=$("#set-body");if(!host)return;
  var list=secs();if(!secById(curSec)||(secById(curSec).pc&&!isPC()))curSec="aparencia";
  var nav='<div class="st-q"><input type="search" id="set-q" placeholder="Pesquisar configurações…" autocomplete="off" spellcheck="false"></div><nav class="st-nav">';
  list.forEach(function(x){nav+='<button class="sn'+(x.id===curSec?" on":"")+'" data-nav="'+x.id+'"><span class="ic">'+x.ic+'</span><span>'+x.t+'</span></button>'});
  nav+='</nav>';
  host.innerHTML='<div class="st-wrap"><aside class="st-side">'+nav+'</aside><main class="st-main">'+list.map(shell).join("")+'</main></div>';
  [].forEach.call(host.querySelectorAll(".st-sec"),function(el){var x=secById(el.dataset.id);if(x&&shown(x))ensure(el)})}

/* ---- ações ---- */
function renderBuilt(){[].forEach.call(document.querySelectorAll("#set-body .st-sec"),function(el){if(el.dataset.built==="1")fillSec(el)});updSummaries()}
function openSec(id){
  var e=document.querySelector('#set-body .st-sec[data-id="'+id+'"]');
  if(wide()){setCur(id)}else{open[id]=true;if(e){e.classList.add("open");ensure(e)}}
  if(e)e.scrollIntoView({block:"start"})}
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
window.onDir=function(tag){toast("Pasta salva");renderSec("jogos");renderSec("priv")};
document.addEventListener("folderchange",function(){renderSec("jogos");renderSec("priv")});

var host=$("#set-body");
host.addEventListener("click",function(e){
  var t=e.target.closest("button");if(!t)return;
  if(t.dataset.nav){setCur(t.dataset.nav);return}
  if(t.dataset.cfstyle){CF.applyStyle(t.dataset.cfstyle);cfSync();updSummaries();return}
  if(t.dataset.cftrans){CF.applyTrans(t.dataset.cftrans);cfSync();updSummaries();if(cfpv)cfStep(cfpv.idx>=cfpv.items.length-1?-1:1);return}
  if(t.dataset.cfr){var rk=t.dataset.cfr;CF.set(rk,CF.def()[rk]);cfSync();return}
  if(t.dataset.cfreset){if(confirm("Restaurar toda a interface dos jogos ao padrão?")){CF.reset();cfSync();updSummaries()}return}
  if(t.dataset.cfpv){var pk=t.dataset.cfpv;if(pk==="auto"){cfpv.auto=!cfpv.auto;lset("bp_cfauto",cfpv.auto?"1":"0");var ab=document.getElementById("cf-auto");if(ab){ab.classList.toggle("on",cfpv.auto);ab.textContent=cfpv.auto?"❚❚ Auto":"▶ Auto"}}else cfStep(pk==="next"?1:-1);return}
  if(t.dataset.gosec){openSec(t.dataset.gosec);return}
  if(t.dataset.dir){var tg=t.dataset.dir,lb=t.dataset.dl||"pasta",cur="";try{cur=Native.dirGet(tg)||""}catch(x){}
    FB.pick({mode:"dir",title:"Escolher pasta · "+lb,sub:"Abra a pasta e clique em Selecionar",start:cur,cb:function(p){var r=Native.dirSet(tg,p);if(r!=="ok")toast("Não foi possível salvar: "+r);else toast("Pasta salva");renderSec("pastas");renderSec("jogos");renderSec("priv")}});return}
  if(t.dataset.dirclear){try{Native.dirClear(t.dataset.dirclear)}catch(x){}renderSec("pastas");renderSec("jogos");renderSec("priv");toast("Pasta removida");return}
  if(t.dataset.gadd){FB.pick({mode:"dir",title:"Adicionar pasta de jogos",sub:"Escolha a pasta que contém as pastas dos jogos (ex.: D:\\Jogos)",cb:function(p){var r=Native.gameDirAdd(p);toast(r==="ok"?"Pasta adicionada. Procurando jogos…":"Não foi possível adicionar: "+r);renderSec("pastas")}});return}
  if(t.dataset.gdel){try{Native.gameDirDel(t.dataset.gdel)}catch(x){}renderSec("pastas");toast("Pasta removida");return}
  if(t.dataset.sec){var id=t.dataset.sec;open[id]=!open[id];t.parentNode.classList.toggle("open",!!open[id]);if(open[id])ensure(t.parentNode);return}
  if(t.dataset.theme){cfg.theme=t.dataset.theme;save();apply();[].forEach.call(host.querySelectorAll(".th"),function(b){b.classList.toggle("on",b===t)});updSummaries();return}
  if(t.dataset.acc){cfg.accent=t.dataset.acc;save();apply();[].forEach.call(host.querySelectorAll(".swatches button,.swatches .cpick"),function(b){b.classList.toggle("on",b===t)});return}
  if(t.dataset.pc){var pk=t.dataset.pc;if(pk==="restart"&&!confirm("Reiniciar o VORTEX agora?"))return;try{Native.pcAct(pk)}catch(x){}return}
  if(t.dataset.go){openSec("apis");var s=document.getElementById("svc-"+t.dataset.go);if(s)s.scrollIntoView({block:"center"});return}
  if(t.dataset.pw){var i=host.querySelector('input[data-field="'+t.dataset.pw+'"]');if(i){var sh=i.type==="password";i.type=sh?"text":"password";t.textContent=sh?"Ocultar":"Mostrar"}return}
  if(t.dataset.url){if(hasN()&&Native.openUrl&&Native.openUrl(t.dataset.url))return;toast("Não foi possível abrir o navegador");return}
  if(t.dataset.test){
    var s=SVC.filter(function(x){return x.id===t.dataset.test})[0],m=document.getElementById("msg-"+s.id);
    t.disabled=true;if(m)m.textContent="Testando…";
    s.test().then(function(r){var all=tests();all[s.id]={ok:r.ok,msg:r.msg,ts:Date.now()};lset("bp_tests",JSON.stringify(all));
      renderSec("contas");updSummaries();var mm=document.getElementById("msg-"+s.id);if(mm)mm.textContent=(r.ok?"✓ ":"✕ ")+r.msg;toast((r.ok?"Conexão ok: ":"Falhou: ")+r.msg)});
    return}
  var a=t.dataset.act;if(!a)return;
  if(a==="folder-roms"){if(hasN()&&Native.pickFolder){window.bpFolderCtx="settings";Native.pickFolder()}else toast("Disponível só no aplicativo")}
  else if(a==="dir-ach"){if(hasN()&&Native.pickDir)Native.pickDir("ach");else toast("Disponível só no aplicativo")}
  else if(a==="rescan-games"){toast("Procurando jogos…");setTimeout(function(){var n=0;try{n=JSON.parse(Native.apps(true)).length}catch(x){}toast(n+" programas e jogos encontrados")},60)}
  else if(a==="import-apps"){var mn=$("#mn");if(mn)mn.click()}
  else if(a==="rescan"){toast("Procurando nos discos…");setTimeout(function(){try{Native.apps(true)}catch(x){}var e=document.getElementById("st-apps");if(e)e.textContent="…";fillJogosInfo();toast("Lista atualizada")},60)}
  else if(a==="clear-imgs"){if(confirm("Apagar as imagens baixadas? As capas e os fundos voltam ao padrão até você buscar de novo.")){var n=0;try{n=Native.clearImages()}catch(x){}
    var g=gamesArr();g.forEach(function(x){["cover","bg","bgL","bgP"].forEach(function(k){if(typeof x[k]==="string"&&x[k].indexOf("file://")===0)x[k]=""})});lset("bp_games",JSON.stringify(g));toast(n+" imagem(ns) apagada(s)");renderSec("jogos")}}
  else if(a==="export"){var inc=!!(document.getElementById("bk-cred")||{}).checked;
    if(hasN()&&Native.saveFile)Native.saveFile("vortex-backup-"+new Date().toISOString().slice(0,10)+".json","application/json",exportData(inc));else toast("Disponível só no aplicativo")}
  else if(a==="restore"){if(hasN()&&Native.openFile)Native.openFile();else toast("Disponível só no aplicativo")}
  else if(a==="wipe-creds"){if(confirm("Apagar todas as chaves e credenciais salvas neste computador?")){CRED.concat(["bp_tests"]).forEach(function(k){lset(k,"")});toast("Credenciais apagadas");renderBuilt()}}
  else if(a==="wipe-all"){if(confirm("Apagar TODOS os dados do VORTEX (biblioteca, conquistas, configurações, chaves e imagens)? Isso não pode ser desfeito.")){try{Native.clearImages()}catch(x){}if(window.DB&&DB.available)["games","achievements","links","history","sync_runs","cache","kv"].forEach(function(t){DB.x("DELETE FROM "+t)});try{localStorage.clear()}catch(x){}location.reload()}}
  else if(a==="sync-all"){var sm=document.getElementById("sync-msg");if(window.Retro)Retro.autoAll({force:true,onMsg:function(m){if(sm)sm.textContent=m}}).then(function(r){return window.Xbox?Xbox.autoAll({force:true,onMsg:function(m){if(sm)sm.textContent=m}}).then(function(){return r}):r}).then(function(r){var s=window.DB&&DB.available?DB.kvGet("ra:summary"):"";if(sm&&s&&r&&!r.skip)sm.textContent=s;if(sm&&r&&r.skip==="config")sm.textContent="Configure o RetroAchievements em APIs e credenciais."});else toast("Indisponível")}
  else if(a==="clear-ra"){if(window.DB&&DB.available){DB.x("DELETE FROM cache WHERE key LIKE 'ra:%'");toast("Cache limpo");renderSec("jogos")}}
  else if(a==="releases"){var u="https://github.com/"+(cfg.repo||"").replace(/^\/+|\/+$/g,"")+"/releases";if(hasN()&&Native.openUrl&&Native.openUrl(u))return;toast("Não foi possível abrir o navegador")}});
host.addEventListener("change",function(e){
  var t=e.target;
  if(t.dataset.cf&&t.type!=="range"){var k2=t.dataset.cf,v2=t.type==="checkbox"?t.checked:(isNaN(+t.value)||t.value===""?t.value:+t.value);CF.set(k2,v2);cfSync();updSummaries();return}
  if(t.dataset.set){var k=t.dataset.set,v=t.type==="checkbox"?t.checked:t.value;
    if(k.indexOf("pc.")===0){var pv=t.type==="checkbox"?t.checked:(isNaN(+t.value)?t.value:+t.value);
      try{Native.pcSet(k.slice(3),pv)}catch(x){}
      if(k==="pc.hw")toast("Reinicie o VORTEX para aplicar");return}
    if(k==="fx"){window.bpFx=v;lset("bp_fx",v?"1":"0")}else{cfg[k]=v;save();apply();updSummaries()}return}
  if(t.dataset.reader){cfg.readers[t.dataset.reader]=t.checked;save();return}
  if(t.dataset.field){lset(t.dataset.field,t.value.trim());renderSec("contas");return}
  if(t.dataset.repo){cfg.repo=t.value.trim();save()}});

host.addEventListener("input",function(e){
  var t=e.target;
  if(t.dataset.cf&&t.type==="range"){var ck=t.dataset.cf;CF.set(ck,+t.value);var cl=host.querySelector('[data-cfv="'+ck+'"]');if(cl)cl.textContent=fmtv(+t.value,cl.dataset.u);
    [].forEach.call(host.querySelectorAll("[data-cftrans]"),function(b){b.classList.toggle("on",b.dataset.cftrans===CF.cfg().tType)});
    [].forEach.call(host.querySelectorAll("[data-cfstyle]"),function(b){b.classList.toggle("on",b.dataset.cfstyle===CF.cfg().style)});return}
  if(t.dataset.cfbz!=null&&t.dataset.cfbz!==""){var bi=+t.dataset.cfbz,bz=CF.cfg().bz.slice();bz[bi]=+t.value;CF.set("bz",bz);var bl=host.querySelector('[data-cfbzv="'+bi+'"]');if(bl)bl.textContent=(+t.value).toFixed(2);
    [].forEach.call(host.querySelectorAll("[data-cftrans]"),function(b){b.classList.toggle("on",false)});return}
  if(t.dataset.range){cfg[t.dataset.range]=+t.value;apply();var l=document.getElementById("rv-"+t.dataset.range);if(l)l.textContent=t.value+"%";save();return}
  if(t.dataset.color){cfg[t.dataset.color]=t.value;cfg.accent="custom";apply();save();
    [].forEach.call(host.querySelectorAll(".swatches button,.swatches .cpick"),function(b){b.classList.toggle("on",b===t.parentNode)});return}
  if(t.id==="set-q")doSearch()});
if(MQ&&MQ.addEventListener)MQ.addEventListener("change",function(){if(document.getElementById("pg-set")&&document.getElementById("pg-set").classList.contains("show"))render()});
window.Settings={render:render,apply:apply};
})();
