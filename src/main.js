'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, Menu, Tray, nativeImage, globalShortcut } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { Db } = require('./db');
const Apps = require('./apps');
const Img = require('./images');

const VERSION = 'alpha0.0.15';
if (process.env.VORTEX_TEST === '1') global.__vx = { Img: require('./images'), fs: require('fs'), Apps: require('./apps') }; // gancho só para testes automatizados
const UA = 'VORTEX/' + VERSION + ' (Desktop)';
const INDEX = path.join(__dirname, '..', 'assets', 'index.html');

if (!app.requestSingleInstanceLock()) { app.quit(); }

let win = null;
let db = null;
let prefs = {};
let tray = null;
let quitting = false;
const udir = app.getPath('userData');
const prefsFile = path.join(udir, 'prefs.json');
const stateFile = path.join(udir, 'window.json');
const imgDir = path.join(udir, 'img');

// ---------- preferências (substitui SharedPreferences "l") ----------
function loadPrefs() { try { prefs = JSON.parse(fs.readFileSync(prefsFile, 'utf8')); } catch (e) { prefs = {}; } }
loadPrefs();
if (prefs.nohw) app.disableHardwareAcceleration(); // opção "Aceleração de hardware" desligada (vale após reiniciar)
function setPref(k, v) { prefs[k] = v; try { fs.writeFileSync(prefsFile, JSON.stringify(prefs)); } catch (e) { /* ignora */ } }
const baseName = (p) => (p ? path.basename(p) || p : '');

// ---------- janela ----------
function loadState() { try { return JSON.parse(fs.readFileSync(stateFile, 'utf8')); } catch (e) { return {}; } }
function saveState() {
  if (!win || win.isDestroyed()) return;
  const b = win.isMaximized() || win.isFullScreen() ? (win._lastBounds || win.getNormalBounds()) : win.getBounds();
  try { fs.writeFileSync(stateFile, JSON.stringify({ bounds: b, max: win.isMaximized(), full: win.isFullScreen() })); } catch (e) { /* ignora */ }
}

function runJs(code) {
  if (win && !win.isDestroyed()) win.webContents.executeJavaScript(code, true).catch(() => {});
}
const q = (s) => JSON.stringify(String(s == null ? '' : s));
const goBack = () => runJs('(window.onBack?window.onBack():false)');

function createWindow() {
  const st = loadState();
  win = new BrowserWindow({
    width: (st.bounds && st.bounds.width) || 1280,
    height: (st.bounds && st.bounds.height) || 720,
    x: st.bounds && st.bounds.x,
    y: st.bounds && st.bounds.y,
    minWidth: 720,
    minHeight: 480,
    backgroundColor: '#0b1118',
    title: 'VORTEX',
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    autoHideMenuBar: true,
    fullscreen: prefs.fsStart ? true : !!st.full,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  if (st.max) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.webContents.on('did-finish-load', () => { if (prefs.zoom && prefs.zoom !== 1) win.webContents.setZoomFactor(Number(prefs.zoom)); });
  win.on('resize', () => { if (!win.isMaximized() && !win.isFullScreen()) win._lastBounds = win.getBounds(); });
  win.on('move', () => { if (!win.isMaximized() && !win.isFullScreen()) win._lastBounds = win.getBounds(); });
  win.on('close', (e) => {
    saveState();
    if (prefs.tray && !quitting && tray) { e.preventDefault(); win.hide(); }
  });
  win.on('closed', () => { win = null; });

  win.loadFile(INDEX);

  // Sem navegação para fora do app; links https abrem no navegador do sistema.
  win.webContents.on('will-navigate', (e, url) => {
    if (url !== pathToFileURL(INDEX).href && !url.startsWith(pathToFileURL(INDEX).href + '#')) e.preventDefault();
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  // Atalhos: F11 tela cheia, F12 ferramentas (só se VORTEX_DEV=1), Alt+Esquerda / botão "voltar" do mouse = voltar.
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    else if (input.key === 'F12' && process.env.VORTEX_DEV === '1') win.webContents.toggleDevTools();
    else if (input.alt && input.key === 'ArrowLeft') { goBack(); e.preventDefault(); }
  });
  win.on('app-command', (e, cmd) => { if (cmd === 'browser-backward') goBack(); });
}

// ---------- recursos só do PC ----------
const SHORTCUT = 'CommandOrControl+Alt+V';
function toggleWindow() {
  if (!win) { createWindow(); return; }
  if (win.isVisible() && win.isFocused()) win.hide(); else { win.show(); win.focus(); }
}
function setTray(on) {
  try {
    if (on && !tray) {
      const img = nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'icon.png')).resize({ width: 20, height: 20 });
      tray = new Tray(img);
      tray.setToolTip('VORTEX');
      tray.setContextMenu(Menu.buildFromTemplate([
        { label: 'Abrir VORTEX', click: () => { if (!win) createWindow(); else { win.show(); win.focus(); } } },
        { type: 'separator' },
        { label: 'Sair', click: () => { quitting = true; app.quit(); } },
      ]));
      tray.on('click', () => { if (win) { win.show(); win.focus(); } });
    } else if (!on && tray) { tray.destroy(); tray = null; }
  } catch (e) { tray = null; }
}
function setShortcut(on) {
  try {
    globalShortcut.unregister(SHORTCUT);
    if (on) globalShortcut.register(SHORTCUT, toggleWindow);
  } catch (e) { /* ignora */ }
}
function pcState() {
  let auto = false;
  try { auto = app.getLoginItemSettings().openAtLogin; } catch (e) { /* ignora */ }
  return {
    platform: process.platform, version: app.getVersion(), electron: process.versions.electron, chrome: process.versions.chrome,
    autostart: auto, fsStart: !!prefs.fsStart, fullscreen: !!(win && win.isFullScreen()), tray: !!prefs.tray, shortcut: !!prefs.gshort,
    shortcutKeys: SHORTCUT.replace('CommandOrControl', 'Ctrl'), minOnLaunch: !!prefs.minOnLaunch, hw: !prefs.nohw, zoom: prefs.zoom || 1,
    dataDir: udir,
  };
}
const PCSET = {
  autostart(v) { try { app.setLoginItemSettings({ openAtLogin: !!v }); } catch (e) { /* ignora */ } },
  fsStart(v) { setPref('fsStart', !!v); },
  tray(v) { setPref('tray', !!v); setTray(!!v); },
  shortcut(v) { setPref('gshort', !!v); setShortcut(!!v); },
  minOnLaunch(v) { setPref('minOnLaunch', !!v); },
  hw(v) { setPref('nohw', !v); },
  zoom(v) { const z = Math.min(2, Math.max(0.6, Number(v) || 1)); setPref('zoom', z); if (win) win.webContents.setZoomFactor(z); },
};
const PCACT = {
  fullscreen() { if (win) win.setFullScreen(!win.isFullScreen()); },
  openData() { shell.openPath(udir); },
  openImages() { fs.mkdirSync(imgDir, { recursive: true }); shell.openPath(imgDir); },
  restart() { app.relaunch(); quitting = true; app.exit(0); },
};
function afterLaunch(ok) { if (ok && prefs.minOnLaunch && win && !win.isDestroyed()) win.minimize(); }

// ---------- ponte Native ----------
function trustedSender(e) {
  try { return e.senderFrame && e.senderFrame.url.startsWith(pathToFileURL(INDEX).href); } catch (err) { return false; }
}

function walkRoms(dir, depth, out) {
  let ents;
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
  for (const e of ents) {
    if (e.name.startsWith('.') || out.length >= 20000) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (depth < 2) walkRoms(p, depth + 1, out); }
    else out.push({ name: e.name, uri: pathToFileURL(p).href, path: p });
  }
}

const SYNC = {
  async apps(force) {
    const l = await Apps.listApps(!!force);
    return JSON.stringify(l);
  },
  async installedPkgs() { return JSON.stringify((await Apps.listApps(false)).map((a) => a.pkg)); },
  async launch(pkg) { const ok = await Apps.launch(String(pkg || '').trim()); afterLaunch(ok); return ok; },
  async launchEmu(pkg, mode, uri, p, comp, extra) { const r = await Apps.launchEmu(String(pkg || '').trim(), mode, uri, p, extra); afterLaunch(r === 'ok'); return r; },
  appCount() { return Apps.count(); },
  pcGet() { return JSON.stringify(pcState()); },
  pcSet(k, v) { if (PCSET[k]) PCSET[k](v); return JSON.stringify(pcState()); },
  pcAct(k) { if (PCACT[k]) PCACT[k](); return 'ok'; },
  exists(p) { return Apps.exists(p); },
  dbQuery(sql, args) {
    try { return JSON.stringify(db.query(sql, JSON.parse(args))); } catch (e) { return JSON.stringify({ error: e.message || 'erro' }); }
  },
  dbExec(sql, args) { try { db.exec(sql, JSON.parse(args)); return 'ok'; } catch (e) { return e.message || 'erro'; } },
  dbBatch(stmts) { try { db.batch(JSON.parse(stmts)); return 'ok'; } catch (e) { return e.message || 'erro'; } },
  dbInfo() { try { return JSON.stringify(db.info()); } catch (e) { return '{}'; } },
  openUrl(u) {
    if (!/^https:\/\//i.test(u || '')) return false;
    shell.openExternal(u).catch(() => {});
    return true;
  },
  dirName(tag) { return baseName(prefs['dir_' + tag]); },
  folderName() { return baseName(prefs.roms); },
  listRoms() {
    const out = [];
    if (prefs.roms) walkRoms(prefs.roms, 0, out);
    return JSON.stringify(out);
  },
  storageInfo() {
    let n = 0;
    let b = 0;
    try { for (const f of fs.readdirSync(imgDir)) { n++; b += fs.statSync(path.join(imgDir, f)).size; } } catch (e) { /* vazio */ }
    return JSON.stringify({ imgCount: n, imgBytes: b });
  },
  clearImages() {
    let n = 0;
    try { for (const f of fs.readdirSync(imgDir)) { try { fs.unlinkSync(path.join(imgDir, f)); n++; } catch (e) { /* ignora */ } } } catch (e) { /* vazio */ }
    return n;
  },
  version() { return VERSION; },
};

const dlgOpts = (extra) => Object.assign({}, extra);

const ASYNC = {
  async request(id, method, url, headers, body) {
    let status = 0;
    let text = '';
    let err = '';
    try {
      if (!/^https:\/\//i.test(url)) throw new Error('somente https');
      const h = Object.assign({ 'User-Agent': UA }, headers ? JSON.parse(headers) : {});
      const init = { method, headers: h, signal: AbortSignal.timeout(25000) };
      if (body || method === 'POST') init.body = body || '';
      const r = await fetch(url, init);
      status = r.status;
      text = await r.text();
      if (text.length > 2000000) text = text.substring(0, 2000000);
    } catch (e) { err = (e && e.cause && e.cause.message) || (e && e.message) || 'erro'; }
    runJs('window.onHttp(' + Number(id) + ',' + status + ',' + q(text) + ',' + q(err) + ')');
  },

  async saveFile(name, mime, content) {
    const ext = path.extname(name || '').replace('.', '') || 'json';
    const r = await dialog.showSaveDialog(win, { defaultPath: name || 'vortex-backup.json', filters: [{ name: mime || 'Arquivo', extensions: [ext] }, { name: 'Todos', extensions: ['*'] }] });
    if (r.canceled || !r.filePath) { runJs('window.onSaved(false,"cancelado")'); return; }
    let err = '';
    try { fs.writeFileSync(r.filePath, content || '', 'utf8'); } catch (e) { err = e.message || 'erro'; }
    runJs('window.onSaved(' + (err ? 'false' : 'true') + ',' + q(err) + ')');
  },

  async openFile() {
    const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Backup / JSON', extensions: ['json', 'txt'] }, { name: 'Todos', extensions: ['*'] }] });
    if (r.canceled || !r.filePaths[0]) { runJs('window.onOpened("","","cancelado")'); return; }
    const p = r.filePaths[0];
    let txt = '';
    let err = '';
    try {
      const b = fs.readFileSync(p);
      if (b.length > 8 * 1024 * 1024) err = 'arquivo muito grande'; else txt = b.toString('utf8');
    } catch (e) { err = e.message || 'erro'; }
    runJs('window.onOpened(' + q(path.basename(p)) + ',' + q(txt) + ',' + q(err) + ')');
  },

  async pickDir(tag) {
    const r = await dialog.showOpenDialog(win, dlgOpts({ properties: ['openDirectory'], defaultPath: prefs['dir_' + tag] || undefined }));
    if (r.canceled || !r.filePaths[0]) return;
    setPref('dir_' + tag, r.filePaths[0]);
    runJs('window.onDir(' + q(tag) + ')');
  },

  async pickFolder() {
    const r = await dialog.showOpenDialog(win, dlgOpts({ properties: ['openDirectory'], defaultPath: prefs.roms || undefined }));
    if (r.canceled || !r.filePaths[0]) return;
    setPref('roms', r.filePaths[0]);
    runJs('window.onFolder()');
  },

  async pickRom() {
    const r = await dialog.showOpenDialog(win, dlgOpts({ properties: ['openFile'], defaultPath: prefs.roms || undefined }));
    if (r.canceled || !r.filePaths[0]) return;
    const p = r.filePaths[0];
    runJs('window.onRom(' + q(pathToFileURL(p).href) + ',' + q(p) + ',' + q(path.basename(p)) + ')');
  },

  async cover(id, name, key, tid, tsec) {
    let c = '';
    let err = '';
    try {
      if (key) {
        try {
          const l = await Img.sgdbItems('cover', name, key);
          if (l.length) c = await Img.saveImg(l[0].u, 900, id + '_c', imgDir);
        } catch (e) { err = e.message || 'erro'; }
      }
      if (!c && tid && tsec) {
        const l = Img.igdbItems('cover', await Img.igdbGames(name, tid, tsec));
        if (l.length) { c = await Img.saveImg(l[0].u, 900, id + '_c', imgDir); err = ''; }
      }
      if (!c && !err) err = 'sem resultado';
    } catch (e) { err = e.message || 'erro'; }
    runJs('window.onCover(' + q(id) + ',' + q(c) + ',' + q(err) + ')');
  },

  search(sid, kind, name, sg, tid, tsec) {
    const emit = (src, items, err) => runJs('window.onResults(' + Number(sid) + ',' + q(kind) + ',' + q(src) + ',' + JSON.stringify(items) + ',' + q(err) + ')');
    if (sg) {
      Img.sgdbItems(kind, name, sg).then((it) => emit('SteamGridDB', it, ''), (e) => emit('SteamGridDB', [], e.message || 'erro'));
    }
    if (tid && tsec) {
      Img.igdbGames(name, tid, tsec).then((g) => emit('IGDB', Img.igdbItems(kind, g), ''), (e) => emit('IGDB', [], e.message || 'erro'));
    }
  },

  async pickImage(kind, url) {
    let d = '';
    let err = '';
    try { d = await Img.saveImg(url, kind === 'cover' ? 900 : kind === 'logo' ? 800 : kind === 'icon' ? 256 : 1920, kind, imgDir); } catch (e) { err = e.message || 'erro'; }
    runJs('window.onPicked(' + q(kind) + ',' + q(d) + ',' + q(err) + ')');
  },
};

ipcMain.on('native:sync', async (e, name, args) => {
  let rv = '';
  if (trustedSender(e) && SYNC[name]) {
    try { rv = await SYNC[name](...(args || [])); } catch (err) { rv = ''; }
  }
  e.returnValue = rv === undefined ? '' : rv;
});

ipcMain.on('native:async', (e, name, args) => {
  if (!trustedSender(e) || !ASYNC[name]) return;
  Promise.resolve(ASYNC[name](...(args || []))).catch(() => {});
});

// ---------- ciclo de vida ----------
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(() => {
  fs.mkdirSync(udir, { recursive: true });
  db = new Db(path.join(udir, 'vortex.db'));
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
  Apps.refresh(); // varre os programas em segundo plano
  createWindow();
  if (prefs.tray) setTray(true);
  if (prefs.gshort) setShortcut(true);
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin' && !(prefs.tray && tray)) app.quit(); });
app.on('before-quit', () => { quitting = true; if (db) db.close(); });
app.on('will-quit', () => { try { globalShortcut.unregisterAll(); } catch (e) { /* ignora */ } });
