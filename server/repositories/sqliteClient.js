import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

/**
 * Opens a SQLite database connection using `better-sqlite3` primarily,
 * falling back to Node 22's built-in `node:sqlite` only if native compilation is unavailable.
 */
export function openSqliteDatabase(dbPath) {
  try {
    const BetterSqlite3 = require('better-sqlite3');
    const db = new BetterSqlite3(dbPath);
    return {
      driver: 'better-sqlite3',
      exec: (sql) => db.exec(sql),
      prepare: (sql) => db.prepare(sql),
      runImmediateTransaction: (work) => {
        const txn = db.transaction(work);
        return txn.immediate();
      },
      close: () => db.close(),
    };
  } catch (err) {
    // Fallback to Node 22 built-in SQLite if native addon cannot load
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(dbPath);
    return {
      driver: 'node:sqlite',
      exec: (sql) => db.exec(sql),
      prepare: (sql) => db.prepare(sql),
      runImmediateTransaction: (work) => {
        db.exec('BEGIN IMMEDIATE');
        try {
          const result = work();
          db.exec('COMMIT');
          return result;
        } catch (txnErr) {
          db.exec('ROLLBACK');
          throw txnErr;
        }
      },
      close: () => db.close(),
    };
  }
}
