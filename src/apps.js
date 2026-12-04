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
    if (!seen.has(key)) seen.set(key, { name, pkg: f, target: fs.existsSync(target) ? target : f });
  }
  return [...seen.values()];
}

// ---------- macOS ----------
async function scanMac() {
  const files = [];
  ['/Applications', path.join(os.homedir(), 'Applications'), '/System/Applications', '/System/Applications/Utilities']
    .forEach((d) => walk(d, 1, [], files));
  return files.map((f) => ({ name: path.basename(f, '.app'), pkg: f, target: f }));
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
    if (!seen.has(key)) seen.set(key, { name: o.Name, pkg: f, icon: linuxIconData(o.Icon, o.Name) });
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
        const nm = (t.match(/"name"\s+"([^"]+)"/) || [])[1];
        if (!id || !nm || /^Steamworks Common|^Proton |^Steam Linux Runtime/i.test(nm)) continue;
        out.push({ name: nm, pkg: 'steam://rungameid/' + id, icon: letterIcon(nm) });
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
  for (const a of list) {
    if (!a.icon) a.icon = await iconOf(a.target || a.pkg, a.name);
    delete a.target;
  }
  try { list = list.concat(steamGames()); } catch (e) { /* ignora */ }
  list.sort((a, b) => a.name.localeCompare(b.name));
  return list;
}

function refresh() {
  if (!pending) pending = scan().then((l) => { cache = l; pending = null; return l; }, () => { pending = null; return cache || []; });
  return pending;
}

async function listApps(force) {
  if (force || !cache) return refresh();
  refresh(); // atualiza em segundo plano para a próxima chamada
  return cache;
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

module.exports = { listApps, refresh, exists, launch, launchEmu, splitArgs, sleep };
