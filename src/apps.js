'use strict';
// Descoberta e abertura de programas no PC (substitui PackageManager/Intents do Android).
// "pkg" no PC = caminho do programa (.lnk/.exe/.app/.desktop/executável) ou um link (ex.: steam://rungameid/220).
const { app, shell, nativeImage } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { fileURLToPath } = require('url');

const isWin = process.platform === 'win32';
const isMac = process.platform === 'darwin';
const URL_RE = /^[a-z][a-z0-9+.-]*:\/\//i;
const BLOCKED_SCHEMES = /^(file|javascript|data|vbscript|blob):/i;
const SKIP_NAME = /(uninstall|desinstal|readme|leia-?me|license|licen[cç]a|manual|documenta|help|ajuda|release notes|changelog|website|site da web|update|atualiza)/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function letterIcon(name) {
  const ch = (String(name).trim()[0] || '?').toUpperCase().replace(/[<>&"']/g, '?');
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" rx="18" fill="#1a2330"/>' +
    '<text x="48" y="64" font-family="Segoe UI,Arial,sans-serif" font-size="52" font-weight="700" fill="#8b9bb0" text-anchor="middle">' + ch + '</text></svg>';
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}

async function iconOf(target, name) {
  try {
    const img = await app.getFileIcon(target, { size: 'large' });
    if (img && !img.isEmpty()) {
      const s = img.getSize();
      return (s.width < 64 ? img.resize({ width: 96, height: 96, quality: 'best' }) : img).toDataURL();
    }
  } catch (e) { /* cai para a letra */ }
  return letterIcon(name);
}

function walk(dir, depth, exts, out) {
  let ents;
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (isMac && e.name.endsWith('.app')) { out.push(p); continue; }
      if (depth > 0) walk(p, depth - 1, exts, out);
    } else if (exts.includes(path.extname(e.name).toLowerCase())) out.push(p);
  }
}


const fsp = fs.promises;

// Disco/volume de um caminho: "C:", "D:" (Windows), nome do volume (macOS/Linux) ou "Sistema".
function driveOf(p) {
  p = String(p || '');
  if (isWin) { const m = /^([A-Za-z]):/.exec(p); return m ? m[1].toUpperCase() + ':' : 'Outros'; }
  if (isMac) { const m = /^\/Volumes\/([^/]+)/.exec(p); return m ? m[1] : 'Macintosh HD'; }
  const m = /^(?:\/mnt|\/media\/[^/]+|\/run\/media\/[^/]+)\/([^/]+)/.exec(p);
  return m ? m[1] : 'Sistema';
}

const EXE_SKIP = /(unins|uninst|setup|install|redist|vcredist|vc_redist|dxsetup|dotnet|physx|crash|report|helper|updater|update|easyanticheat|eac_|battleye|beservice|cefsubprocess|ue4prereq|oalinst|notification|webhelper|sentry|cleanup|benchmark)/i;
const DIR_SKIP = /^(redist|_commonredist|directx|dotnet|vcredist|__installer|crashreport|crashreporter|plugins|mono|engine|data|redistributables|prerequisites)$/i;
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

async function exesIn(dir, depth, out) {
  if (out.length >= 60) return;
  let ents;
  try { ents = await fsp.readdir(dir, { withFileTypes: true }); } catch (e) { return; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    if (e.isFile()) { if (/\.exe$/i.test(e.name) && !EXE_SKIP.test(e.name)) out.push(p); }
    else if (e.isDirectory() && depth > 0 && !DIR_SKIP.test(e.name)) await exesIn(p, depth - 1, out);
  }
}

// Escolhe o executável principal da pasta de um jogo: nome parecido com a pasta; senão, o maior.
async function mainExe(dir, folderName) {
  const list = [];
  await exesIn(dir, 2, list);
  if (!list.length) return null;
  const fn = norm(folderName);
  let best = null;
  let bestScore = -1;
  for (const f of list) {
    const bn = norm(path.basename(f, '.exe'));
    let size = 0;
    try { size = (await fsp.stat(f)).size; } catch (e) { /* ignora */ }
    const score = (bn && fn && (fn.includes(bn) || bn.includes(fn)) ? 1e12 : 0) + size - (/shipping|win64|x64/i.test(f) ? 0 : 0);
    if (score > bestScore) { bestScore = score; best = f; }
  }
  return best;
}

let extraRoots = [];
function setExtraRoots(list) { extraRoots = (Array.isArray(list) ? list : []).filter(Boolean); }

let drvCache = { t: 0, list: null };
async function existingDrives() {
  const out = [];
  const letters = 'CDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  await Promise.all(letters.map((l) => Promise.race([
    fsp.access(l + ':\\').then(() => out.push(l + ':\\'), () => {}),
    new Promise((r) => setTimeout(r, 2500)),
  ])));
  return out.sort();
}

const GAME_DIRS = ['Games', 'Jogos', 'Game', 'Epic Games', 'GOG Games', 'GOG Galaxy\\Games', 'XboxGames', 'Riot Games',
  'Program Files\\Epic Games', 'Program Files\\EA Games', 'Program Files (x86)\\Origin Games',
  'Program Files (x86)\\Ubisoft\\Ubisoft Game Launcher\\games', 'Program Files\\Ubisoft\\Ubisoft Game Launcher\\games'];

// Jogos instalados em pastas comuns de cada disco (Windows): cada subpasta = um jogo.
async function scanGameFolders() {
  if (!isWin) return [];
  const roots = [];
  for (const d of await existingDrives()) {
    for (const g of GAME_DIRS) {
      const p = path.join(d, g);
      try { if ((await fsp.stat(p)).isDirectory()) roots.push(p); } catch (e) { /* não existe */ }
    }
  }
  for (const x of extraRoots) {
    try { if ((await fsp.stat(x)).isDirectory() && !roots.some((r) => r.toLowerCase() === x.toLowerCase())) roots.push(x); } catch (e) { /* não existe */ }
  }
  const out = [];
  for (const root of roots) {
    let ents;
    try { ents = await fsp.readdir(root, { withFileTypes: true }); } catch (e) { continue; }
    for (const e of ents.slice(0, 300)) {
      if (!e.isDirectory() || e.name.startsWith('.') || /^(common|redist|_commonredist|launcher|installer)$/i.test(e.name)) continue;
      const dir = path.join(root, e.name);
      const exe = await mainExe(dir, e.name);
      if (exe) out.push({ name: e.name, pkg: exe, target: exe, disk: driveOf(exe), src: 'pasta', dir });
    }
  }
  return out;
}

// ---------- Windows ----------
async function scanWindows() {
  const dirs = [
    path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
    path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
    path.join(os.homedir(), 'Desktop'),
    path.join(process.env.PUBLIC || 'C:\\Users\\Public', 'Desktop'),
  ];
  const files = [];
  dirs.forEach((d) => d && walk(d, 4, ['.lnk'], files));
  const seen = new Map();
  for (const f of files) {
    const name = path.basename(f, '.lnk');
    if (SKIP_NAME.test(name)) continue;
    let link;
    try { link = shell.readShortcutLink(f); } catch (e) { continue; }
    const target = link && link.target;
    if (!target || !/\.(exe|bat|cmd)$/i.test(target)) continue;
    if (/^(unins|setup|install)/i.test(path.basename(target))) continue;
    const key = name.toLowerCase();
    if (!seen.has(key)) {
      const t = fs.existsSync(target) ? target : f;
      seen.set(key, { name, pkg: f, target: t, disk: driveOf(t), src: 'menu', dir: path.dirname(t) });
    }
  }
  return [...seen.values()];
}

// ---------- macOS ----------
async function scanMac() {
  const files = [];
  ['/Applications', path.join(os.homedir(), 'Applications'), '/System/Applications', '/System/Applications/Utilities']
    .forEach((d) => walk(d, 1, [], files));
  return files.map((f) => ({ name: path.basename(f, '.app'), pkg: f, target: f, disk: driveOf(f), src: 'menu', dir: path.dirname(f) }));
}

// ---------- Linux ----------
function parseDesktop(file) {
  let txt;
  try { txt = fs.readFileSync(file, 'utf8'); } catch (e) { return null; }
  const o = {};
  let inEntry = false;
  for (const line of txt.split(/\r?\n/)) {
    if (/^\[.*\]$/.test(line)) { inEntry = line === '[Desktop Entry]'; continue; }
    if (!inEntry) continue;
    const m = line.match(/^([A-Za-z-]+)(\[[^\]]+\])?=(.*)$/);
    if (m && !m[2] && o[m[1]] === undefined) o[m[1]] = m[3];
  }
  return o;
}

function linuxIconPath(icon) {
  if (!icon) return '';
  if (path.isAbsolute(icon)) return fs.existsSync(icon) ? icon : '';
  const bases = ['/usr/share/icons', path.join(os.homedir(), '.local/share/icons'), '/var/lib/flatpak/exports/share/icons',
    path.join(os.homedir(), '.local/share/flatpak/exports/share/icons')];
  const sizes = ['256x256', '128x128', '96x96', '64x64', '48x48', 'scalable'];
  for (const b of bases) {
    for (const s of sizes) {
      for (const ext of ['png', 'svg']) {
        const p = path.join(b, 'hicolor', s, 'apps', icon + '.' + ext);
        if (fs.existsSync(p)) return p;
      }
    }
  }
  for (const ext of ['png', 'svg', 'xpm']) {
    const p = path.join('/usr/share/pixmaps', icon + '.' + ext);
    if (fs.existsSync(p)) return p;
  }
  return '';
}

function linuxIconData(icon, name) {
  const p = linuxIconPath(icon);
  if (!p) return letterIcon(name);
  try {
    if (p.endsWith('.svg')) return 'data:image/svg+xml;base64,' + fs.readFileSync(p).toString('base64');
    const img = nativeImage.createFromPath(p);
    if (!img.isEmpty()) return img.resize({ width: 96, height: 96, quality: 'best' }).toDataURL();
  } catch (e) { /* letra */ }
  return letterIcon(name);
}

async function scanLinux() {
  const dirs = ['/usr/share/applications', '/usr/local/share/applications', path.join(os.homedir(), '.local/share/applications'),
    '/var/lib/flatpak/exports/share/applications', path.join(os.homedir(), '.local/share/flatpak/exports/share/applications'),
    '/var/lib/snapd/desktop/applications'];
  const files = [];
  dirs.forEach((d) => walk(d, 2, ['.desktop'], files));
  const seen = new Map();
  for (const f of files) {
    const o = parseDesktop(f);
    if (!o || o.Type !== 'Application' || o.NoDisplay === 'true' || o.Hidden === 'true' || !o.Name || !o.Exec) continue;
    const key = o.Name.toLowerCase();
    if (!seen.has(key)) {
      const ex = (o.Exec.match(/^"?(\/[^\s"]+)/) || [])[1] || '';
      seen.set(key, { name: o.Name, pkg: f, icon: linuxIconData(o.Icon, o.Name), disk: ex ? driveOf(ex) : 'Sistema', src: 'menu', dir: ex ? path.dirname(ex) : '' });
    }
  }
  return [...seen.values()];
}

// ---------- Steam (jogos instalados) ----------
function steamRoots() {
  const h = os.homedir();
  const c = isWin
    ? ['C:\\Program Files (x86)\\Steam', 'C:\\Program Files\\Steam', 'D:\\Steam', 'D:\\SteamLibrary']
    : isMac ? [path.join(h, 'Library/Application Support/Steam')]
      : [path.join(h, '.steam/steam'), path.join(h, '.local/share/Steam'), path.join(h, '.var/app/com.valvesoftware.Steam/.local/share/Steam')];
  return c.filter((p) => fs.existsSync(p));
}

function steamGames() {
  const libs = new Set();
  for (const root of steamRoots()) {
    libs.add(root);
    try {
      const vdf = fs.readFileSync(path.join(root, 'steamapps', 'libraryfolders.vdf'), 'utf8');
      for (const m of vdf.matchAll(/"path"\s+"([^"]+)"/g)) libs.add(m[1].replace(/\\\\/g, '\\'));
    } catch (e) { /* sem vdf */ }
  }
  const out = [];
  for (const lib of libs) {
    const dir = path.join(lib, 'steamapps');
    let names;
    try { names = fs.readdirSync(dir); } catch (e) { continue; }
    for (const n of names) {
      if (!/^appmanifest_\d+\.acf$/.test(n)) continue;
      try {
        const t = fs.readFileSync(path.join(dir, n), 'utf8');
        const id = (t.match(/"appid"\s+"(\d+)"/) || [])[1];
        const inst = (t.match(/"installdir"\s+"([^"]+)"/) || [])[1] || '';
        const nm = (t.match(/"name"\s+"([^"]+)"/) || [])[1];
        if (!id || !nm || /^Steamworks Common|^Proton |^Steam Linux Runtime/i.test(nm)) continue;
        out.push({ name: nm, pkg: 'steam://rungameid/' + id, icon: letterIcon(nm), disk: driveOf(lib), src: 'steam', dir: path.join(dir, 'common', inst) });
      } catch (e) { /* ignora */ }
    }
  }
  return out;
}

// ---------- cache da lista ----------
let cache = null;
let pending = null;

async function scan() {
  let list = [];
  try { list = isWin ? await scanWindows() : isMac ? await scanMac() : await scanLinux(); } catch (e) { list = []; }
  try {
    const have = new Set(list.map((a) => String(a.target || a.pkg).toLowerCase()));
    const haveName = new Set(list.map((a) => a.name.toLowerCase()));
    for (const g of await scanGameFolders()) {
      if (have.has(g.target.toLowerCase()) || haveName.has(g.name.toLowerCase())) continue;
      list.push(g);
    }
  } catch (e) { /* ignora */ }
  for (const a of list) {
    if (!a.icon) a.icon = await iconOf(a.target || a.pkg, a.name);
    delete a.target;
  }
  try {
    const steam = steamGames();
    // esconde "Steam" duplicado do Menu Iniciar? não: mantém, só junta os jogos
    list = list.concat(steam);
  } catch (e) { /* ignora */ }
  list.sort((x, y) => x.name.localeCompare(y.name));
  return list;
}

function refresh() {
  if (!pending) pending = scan().then((l) => { cache = l; pending = null; return l; }, () => { pending = null; return cache || []; });
  return pending;
}

async function listApps(force) {
  if (force) { cache = null; pending = null; return refresh(); }
  return cache || refresh();
}


// ---------- navegador de pastas: discos e atalhos ----------
async function drives() {
  if (drvCache.list && Date.now() - drvCache.t < 30000) return drvCache.list;
  let list = [];
  if (isWin) {
    list = (await existingDrives()).map((d) => ({ n: 'Disco ' + d.slice(0, 2), p: d }));
  } else {
    list.push({ n: isMac ? 'Macintosh HD' : 'Sistema (/)', p: '/' });
    const bases = isMac ? ['/Volumes'] : ['/mnt', '/media', '/run/media'];
    for (const b of bases) {
      let ents = [];
      try { ents = await fsp.readdir(b, { withFileTypes: true }); } catch (e) { continue; }
      for (const e of ents) {
        if (!e.isDirectory() && !e.isSymbolicLink()) continue;
        const p = path.join(b, e.name);
        if (b === '/media' || b === '/run/media') {
          let sub = [];
          try { sub = await fsp.readdir(p, { withFileTypes: true }); } catch (x) { continue; }
          sub.filter((q) => q.isDirectory()).forEach((q) => list.push({ n: q.name, p: path.join(p, q.name) }));
        } else if (!(isMac && e.name === 'Macintosh HD')) list.push({ n: e.name, p });
      }
    }
  }
  drvCache = { t: Date.now(), list };
  return list;
}

async function quickPlaces() {
  const out = [];
  const seen = new Set();
  const push = (n, p) => { const k = p.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push({ n, p }); } };
  const isDir = async (p) => { try { return (await fsp.stat(p)).isDirectory(); } catch (e) { return false; } };
  if (isWin) {
    const extra = ['Program Files', 'Program Files (x86)', 'SteamLibrary\\steamapps\\common', 'Steam\\steamapps\\common'];
    for (const d of (await drives()).map((x) => x.p)) {
      for (const g of GAME_DIRS.concat(extra)) {
        const p = path.join(d, g);
        if (await isDir(p)) push(g.split('\\').pop() + ' (' + d.slice(0, 2) + ')', p);
      }
    }
  } else {
    for (const g of ['Games', 'Jogos']) { const p = path.join(os.homedir(), g); if (await isDir(p)) push(g, p); }
  }
  for (const r of steamRoots()) { const c = path.join(r, 'steamapps', 'common'); if (await isDir(c)) push('Steam · common', c); }
  for (const x of extraRoots) push(path.basename(x) || x, x);
  return out.slice(0, 30);
}

// ---------- abrir ----------
function exists(p) {
  if (!p) return false;
  if (URL_RE.test(p)) return !BLOCKED_SCHEMES.test(p);
  try { return fs.existsSync(p); } catch (e) { return false; }
}

function spawnWait(cmd, args, opts) {
  return new Promise((resolve) => {
    let done = false;
    const fin = (v) => { if (!done) { done = true; resolve(v); } };
    try {
      const c = spawn(cmd, args, Object.assign({ detached: true, stdio: 'ignore' }, opts || {}));
      c.once('error', (e) => fin(e.code === 'ENOENT' ? 'programa não encontrado: ' + cmd : (e.message || 'erro')));
      c.once('spawn', () => { c.unref(); fin('ok'); });
    } catch (e) { fin(e.message || 'erro'); }
  });
}

function desktopCmd(file) {
  const o = parseDesktop(file);
  if (!o || !o.Exec) return null;
  const exec = o.Exec.replace(/%[fFuUdDnNickvm]/g, '').replace(/\s+/g, ' ').trim();
  return { exec, cwd: o.Path || undefined, terminal: o.Terminal === 'true' };
}

async function launch(p) {
  if (!p) return false;
  try {
    if (URL_RE.test(p)) {
      if (BLOCKED_SCHEMES.test(p)) return false;
      await shell.openExternal(p);
      return true;
    }
    if (!fs.existsSync(p)) return false;
    if (isWin) {
      if (/\.exe$/i.test(p)) return (await spawnWait(p, [], { cwd: path.dirname(p) })) === 'ok';
      return (await shell.openPath(p)) === '';
    }
    if (isMac) return (await shell.openPath(p)) === '';
    if (p.endsWith('.desktop')) {
      const gl = spawnSync('which', ['gtk-launch']);
      if (gl.status === 0) return (await spawnWait('gtk-launch', [path.basename(p)])) === 'ok';
      const c = desktopCmd(p);
      return !!c && (await spawnWait('sh', ['-c', c.exec], { cwd: c.cwd })) === 'ok';
    }
    return (await spawnWait(p, [], { cwd: path.dirname(p) })) === 'ok';
  } catch (e) { return false; }
}

// "{rom}" é substituído pelo caminho do jogo; aspas simples/duplas agrupam argumentos.
function splitArgs(s) {
  const out = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(s || ''))) out.push(m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2] : m[3]);
  return out;
}

async function launchEmu(emu, mode, uri, romPath, template) {
  try {
    if (!emu) return 'emulador não definido';
    let rom = romPath || '';
    if (!rom && uri && /^file:/i.test(uri)) { try { rom = fileURLToPath(uri); } catch (e) { rom = ''; } }
    if (!rom) return 'jogo não definido';
    if (!fs.existsSync(rom)) return 'arquivo do jogo não encontrado';
    if (!fs.existsSync(emu)) return 'emulador não encontrado (' + emu + ')';
    let args;
    if (mode === 'args' && template && template.trim()) {
      args = splitArgs(template).map((a) => a.split('{rom}').join(rom));
      if (!/\{rom\}/.test(template)) args.push(rom);
    } else args = [rom];
    let exe = emu;
    let cwd = path.dirname(emu);
    if (isWin && /\.lnk$/i.test(emu)) {
      const l = shell.readShortcutLink(emu);
      exe = l.target;
      cwd = l.cwd || path.dirname(exe);
      if (l.args) args = splitArgs(l.args).concat(args);
    }
    if (isMac && emu.endsWith('.app')) return spawnWait('open', ['-a', emu, '--args'].concat(args));
    if (emu.endsWith('.desktop')) return 'escolha o programa do emulador (arquivo executável), não o atalho .desktop';
    return await spawnWait(exe, args, { cwd });
  } catch (e) { return e.message || 'erro'; }
}

// Quantidade de programas já encontrados, sem esperar a varredura (-1 = ainda procurando).
function count() { return cache ? cache.length : -1; }

module.exports = { listApps, refresh, exists, launch, launchEmu, splitArgs, sleep, count, setExtraRoots, drives, quickPlaces };
