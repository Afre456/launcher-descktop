'use strict';
// Busca de capas/fundos (SteamGridDB e IGDB/Twitch) e salvamento local das imagens.
const { nativeImage, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const UA = 'VORTEX/alpha0.0.15 (Desktop)';

async function fetchText(url, opts, timeout) {
  const r = await fetch(url, Object.assign({ signal: AbortSignal.timeout(timeout || 20000), headers: { 'User-Agent': UA } }, opts || {}));
  return r;
}

async function post(u, headers, body) {
  const r = await fetch(u, { method: 'POST', headers: Object.assign({ 'User-Agent': UA }, headers), body: body || undefined, signal: AbortSignal.timeout(20000) });
  if (r.status !== 200) throw new Error('HTTP ' + r.status + ([400, 401, 403].includes(r.status) ? ' (credenciais inválidas)' : ''));
  return r.text();
}

async function http(u, key) {
  const r = await fetchText(u, { headers: { 'User-Agent': UA, Authorization: 'Bearer ' + key } }, 20000);
  if (r.status !== 200) throw new Error('HTTP ' + r.status + (r.status === 401 ? ' (chave inválida)' : ''));
  return r.text();
}

// ---- IGDB ----
let igdbToken = '';
let igdbExp = 0;

async function igdbAuth(id, sec) {
  if (igdbToken && Date.now() < igdbExp) return igdbToken;
  const url = 'https://id.twitch.tv/oauth2/token?client_id=' + encodeURIComponent(id) + '&client_secret=' + encodeURIComponent(sec) + '&grant_type=client_credentials';
  const r = JSON.parse(await post(url, {}, ''));
  igdbToken = r.access_token;
  igdbExp = Date.now() + ((r.expires_in || 3600) - 300) * 1000;
  return igdbToken;
}

async function igdbGames(name, id, sec) {
  const tok = await igdbAuth(id, sec);
  const q = 'search "' + name.replace(/"/g, ' ') + '"; fields name,cover.image_id,artworks.image_id,screenshots.image_id; limit 6;';
  return JSON.parse(await post('https://api.igdb.com/v4/games', { 'Client-ID': id, Authorization: 'Bearer ' + tok, Accept: 'application/json' }, q));
}

function igdbItems(kind, games) {
  const out = [];
  const base = 'https://images.igdb.com/igdb/image/upload/t_';
  if (kind === 'logo' || kind === 'icon') return out;
  const wantCover = kind === 'cover' || kind === 'bgp';
  const wantWide = kind !== 'cover';
  if (wantCover) {
    for (const g of games) {
      if (!g.cover) continue;
      const iid = g.cover.image_id;
      out.push({ t: base + 'cover_big/' + iid + '.jpg', u: base + 'cover_big_2x/' + iid + '.jpg' });
    }
  }
  if (wantWide) {
    for (const g of games) {
      for (const key of ['artworks', 'screenshots']) {
        for (const a of g[key] || []) {
          out.push({ t: base + 'screenshot_med/' + a.image_id + '.jpg', u: base + '1080p/' + a.image_id + '.jpg' });
        }
      }
    }
  }
  return out;
}

// ---- SteamGridDB ----
async function sgdbItems(kind, name, key) {
  const s = JSON.parse(await http('https://www.steamgriddb.com/api/v2/search/autocomplete/' + encodeURIComponent(name), key)).data;
  if (!s || !s.length) return [];
  const gid = s[0].id;
  const base = 'https://www.steamgriddb.com/api/v2/';
  const urls = [];
  if (kind === 'cover' || kind === 'bgp') urls.push(base + 'grids/game/' + gid + '?dimensions=600x900,342x482,660x930');
  if (kind === 'bg' || kind === 'bgp' || kind === 'hero') urls.push(base + 'heroes/game/' + gid);
  if (kind === 'logo') urls.push(base + 'logos/game/' + gid);
  if (kind === 'icon') urls.push(base + 'icons/game/' + gid);
  const out = [];
  for (const u of urls) {
    const d = JSON.parse(await http(u, key)).data || [];
    for (const o of d.slice(0, 24)) out.push({ t: o.thumb || o.url, u: o.url });
  }
  return out;
}

// ---- salvar imagem redimensionada ----
// Se o formato não for lido pelo nativeImage (ex.: webp em alguns sistemas), decodifica via canvas do Chromium.
async function decodeViaCanvas(buf, w, png, quality) {
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true } });
  try {
    await win.loadURL('about:blank');
    const mime = png ? 'image/png' : 'image/jpeg';
    const js = `(async()=>{const b=await (await fetch('data:application/octet-stream;base64,${buf.toString('base64')}')).blob();
      const bmp=await createImageBitmap(b);const tw=Math.min(bmp.width,${w});const th=Math.round(bmp.height*tw/bmp.width);
      const c=document.createElement('canvas');c.width=tw;c.height=th;c.getContext('2d').drawImage(bmp,0,0,tw,th);
      return c.toDataURL('${mime}',${quality / 100});})()`;
    const data = await win.webContents.executeJavaScript(js);
    return Buffer.from(data.split(',')[1], 'base64');
  } finally { win.destroy(); }
}

async function saveImg(url, w, tag, dir) {
  if (!/^https:\/\//i.test(url)) throw new Error('somente https');
  const r = await fetchText(url, {}, 30000);
  if (r.status !== 200) throw new Error('HTTP ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  const png = tag === 'logo' || tag === 'icon';
  let out;
  let img = nativeImage.createFromBuffer(buf);
  if (!img.isEmpty()) {
    const sz = img.getSize();
    const tw = Math.min(sz.width, w);
    if (tw < sz.width) img = img.resize({ width: tw, quality: 'best' });
    out = png ? img.toPNG() : img.toJPEG(86);
  } else {
    try { out = await decodeViaCanvas(buf, w, png, 86); } catch (e) { throw new Error('imagem inválida'); }
  }
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, tag + '_' + Date.now() + (png ? '.png' : '.jpg'));
  fs.writeFileSync(f, out);
  return pathToFileURL(f).href;
}

module.exports = { igdbGames, igdbItems, sgdbItems, saveImg, decodeViaCanvas };
