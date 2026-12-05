#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_DB_PATH = path.join(ROOT_DIR, 'data', 'labgear.db');
const SCHEMA_PATH = path.join(ROOT_DIR, 'db', 'schema.sql');
const SEED_PATH = path.join(ROOT_DIR, 'db', 'seed.sql');

function initializeDatabase({ dbPath = process.env.DB_PATH || DEFAULT_DB_PATH, reset = false, seed = true } = {}) {
  const resolvedPath = path.resolve(ROOT_DIR, dbPath);
  const dir = path.dirname(resolvedPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  if (reset && fs.existsSync(resolvedPath)) {
    fs.unlinkSync(resolvedPath);
    for (const ext of ['-shm', '-wal']) {
      if (fs.existsSync(resolvedPath + ext)) {
        fs.unlinkSync(resolvedPath + ext);
      }
    }
  }

  const db = new Database(resolvedPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  db.exec(schemaSql);

  const existingEquipmentCount = db.prepare('SELECT COUNT(*) AS count FROM equipment').get().count;
  if (seed && (reset || existingEquipmentCount === 0)) {
    const seedSql = fs.readFileSync(SEED_PATH, 'utf8');
    const runSeed = db.transaction(() => {
      db.exec(seedSql);
    });
    runSeed();
  }

  const summary = {
    dbPath: resolvedPath,
    equipmentCount: db.prepare('SELECT COUNT(*) AS count FROM equipment').get().count,
    loansCount: db.prepare('SELECT COUNT(*) AS count FROM loans').get().count,
    usersCount: db.prepare('SELECT COUNT(*) AS count FROM staff_users').get().count
  };

  db.close();
  return summary;
}

if (require.main === module) {
  const reset = process.argv.includes('--reset');
  const summary = initializeDatabase({ reset, seed: true });
  console.log(
    `[db:init] Initialized SQLite database at ${summary.dbPath} ` +
      `(equipment=${summary.equipmentCount}, loans=${summary.loansCount}, users=${summary.usersCount}, reset=${reset})`
  );
}

module.exports = { initializeDatabase };
