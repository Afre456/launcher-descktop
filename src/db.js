'use strict';
// Banco central do VORTEX (SQLite). Mesmo esquema do app Android (vortex.db, versão 2).
const Database = require('better-sqlite3');
const fs = require('fs');

const TABLES = ['games', 'achievements', 'links', 'history', 'sync_runs', 'cache', 'game_meta'];

class Db {
  constructor(file) {
    this.file = file;
    this.db = new Database(file);
    this.db.pragma('journal_mode = WAL');
    this.create();
  }

  create() {
    const d = this.db;
    d.exec(`
      CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY, ord INTEGER, name TEXT NOT NULL, pkg TEXT, platform TEXT, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS achievements(id INTEGER PRIMARY KEY AUTOINCREMENT, game_id TEXT NOT NULL, source TEXT NOT NULL, ext_id TEXT NOT NULL, title TEXT, description TEXT, points INTEGER DEFAULT 0, secret INTEGER DEFAULT 0, badge TEXT, order_idx INTEGER DEFAULT 0, unlocked INTEGER DEFAULT 0, unlocked_at INTEGER, hardcore INTEGER DEFAULT 0, extra TEXT, UNIQUE(game_id, source, ext_id));
      CREATE INDEX IF NOT EXISTS idx_ach_game ON achievements(game_id);
      CREATE TABLE IF NOT EXISTS links(game_id TEXT NOT NULL, source TEXT NOT NULL, ext_game_id TEXT NOT NULL, title TEXT, console_id INTEGER, console_name TEXT, image TEXT, num_ach INTEGER, linked_at INTEGER, meta TEXT, PRIMARY KEY(game_id, source));
      CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY AUTOINCREMENT, game_id TEXT, source TEXT, ext_id TEXT, title TEXT, at INTEGER, kind TEXT);
      CREATE TABLE IF NOT EXISTS sync_runs(id INTEGER PRIMARY KEY AUTOINCREMENT, source TEXT, game_id TEXT, at INTEGER, ok INTEGER, message TEXT);
      CREATE TABLE IF NOT EXISTS cache(key TEXT PRIMARY KEY, value TEXT, fetched INTEGER);
      CREATE TABLE IF NOT EXISTS kv(key TEXT PRIMARY KEY, value TEXT);
      CREATE TABLE IF NOT EXISTS game_meta(game_id TEXT PRIMARY KEY, data TEXT, fetched INTEGER);
    `);
    d.pragma('user_version = 2');
  }

  // Inteiros grandes (ex.: Date.now()) precisam entrar como INTEGER, não REAL.
  bind(args) {
    return (args || []).map((v) => {
      if (v === null || v === undefined) return null;
      if (typeof v === 'boolean') return v ? 1 : 0;
      if (typeof v === 'number') return Number.isInteger(v) ? BigInt(v) : v;
      if (typeof v === 'object') return JSON.stringify(v);
      return v;
    });
  }

  // O Android usava rawQuery com todos os argumentos como texto; o SQLite aplica a afinidade da coluna.
  query(sql, args) {
    const sa = (args || []).map((v) => (v === null || v === undefined ? '' : String(v)));
    return this.db.prepare(sql).all(...sa);
  }

  exec(sql, args) {
    this.db.prepare(sql).run(...this.bind(args));
  }

  batch(stmts) {
    const run = this.db.transaction((list) => {
      for (const s of list) this.db.prepare(s.sql).run(...this.bind(s.args));
    });
    run(stmts);
    return stmts.length;
  }

  info() {
    const o = { bytes: 0 };
    try { o.bytes = fs.statSync(this.file).size; } catch (e) { /* ignora */ }
    for (const t of TABLES) o[t] = this.db.prepare('SELECT COUNT(*) AS c FROM ' + t).get().c;
    return o;
  }

  close() { try { this.db.close(); } catch (e) { /* ignora */ } }
}

module.exports = { Db };
