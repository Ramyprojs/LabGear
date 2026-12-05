'use strict';

const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const { initializeDatabase } = require('../scripts/init-db');

const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_DB_PATH = path.join(ROOT_DIR, 'data', 'labgear.db');

function createDatabaseConnection(customDbPath) {
  const targetPath = path.resolve(ROOT_DIR, customDbPath || process.env.DB_PATH || DEFAULT_DB_PATH);

  if (!fs.existsSync(targetPath)) {
    initializeDatabase({ dbPath: targetPath, reset: false, seed: true });
  } else {
    // Ensure schema tables exist even if an empty SQLite file was created
    initializeDatabase({ dbPath: targetPath, reset: false, seed: false });
  }

  const db = new Database(targetPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  return db;
}

module.exports = {
  createDatabaseConnection,
  DEFAULT_DB_PATH
};
