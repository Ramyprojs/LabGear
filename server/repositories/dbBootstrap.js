import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openSqliteDatabase } from './sqliteClient.js';
import { hashPassword } from '../utils/password.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

export const DEFAULT_DB_PATH = path.join(ROOT_DIR, 'data', 'labgear.sqlite');

const SEED_ACCOUNTS = [
  {
    username: 'tech.ahmed',
    displayName: 'Ahmed Mostafa (Lab Technician)',
    role: 'staff',
    studentId: '',
    email: 'ahmed.mostafa@msa.edu.eg',
    passwordEnv: 'LABGEAR_STAFF_PASS_AHMED',
    defaultSecret: 'LabStaff2026!',
  },
  {
    username: 'tech.sara',
    displayName: 'Sara Ibrahim (Senior Lab Engineer)',
    role: 'staff',
    studentId: '',
    email: 'sara.ibrahim@msa.edu.eg',
    passwordEnv: 'LABGEAR_STAFF_PASS_SARA',
    defaultSecret: 'LabStaff2026!',
  },
  {
    username: 'student.ramy',
    displayName: 'Ramy Emad Adel (Student)',
    role: 'student',
    studentId: '241897',
    email: 'ramy.emad1@msa.edu.eg',
    passwordEnv: 'LABGEAR_STUDENT_PASS_RAMY',
    defaultSecret: 'Student2026!',
  },
];

export function bootstrapDatabase(dbPath = DEFAULT_DB_PATH, { reset = false } = {}) {
  const dir = path.dirname(dbPath);
  if (dbPath !== ':memory:') {
    fs.mkdirSync(dir, { recursive: true });
    if (reset) {
      for (const suffix of ['', '-wal', '-shm', '-journal']) {
        const target = `${dbPath}${suffix}`;
        if (fs.existsSync(target)) {
          fs.unlinkSync(target);
        }
      }
    }
  }

  const client = openSqliteDatabase(dbPath);
  client.exec('PRAGMA foreign_keys = ON;');
  client.exec('PRAGMA busy_timeout = 5000;');
  if (dbPath !== ':memory:') {
    client.exec('PRAGMA journal_mode = WAL;');
  }

  const schemaSql = fs.readFileSync(path.join(ROOT_DIR, 'db', 'schema.sql'), 'utf8');
  client.exec(schemaSql);

  // Idempotent in-place migration for existing SQLite files so live loans/equipment are preserved
  const staffCols = client.prepare('PRAGMA table_info(staff_users)').all().map((c) => c.name);
  if (!staffCols.includes('student_id')) {
    client.exec("ALTER TABLE staff_users ADD COLUMN student_id TEXT NOT NULL DEFAULT ''");
  }
  if (!staffCols.includes('email')) {
    client.exec("ALTER TABLE staff_users ADD COLUMN email TEXT NOT NULL DEFAULT ''");
  }
  client
    .prepare("UPDATE staff_users SET student_id = ?, email = ? WHERE username = 'student.ramy' AND student_id = ''")
    .run('241897', 'ramy.emad1@msa.edu.eg');

  const equipmentCount = client.prepare('SELECT COUNT(*) AS cnt FROM equipment').get().cnt;
  if (equipmentCount === 0) {
    const seedSql = fs.readFileSync(path.join(ROOT_DIR, 'db', 'seed.sql'), 'utf8');
    client.exec(seedSql);
  }

  const userCount = client.prepare('SELECT COUNT(*) AS cnt FROM staff_users').get().cnt;
  if (userCount === 0) {
    const insertUser = client.prepare(
      'INSERT INTO staff_users (username, display_name, role, student_id, email, password_hash) VALUES (?, ?, ?, ?, ?, ?)'
    );
    for (const acc of SEED_ACCOUNTS) {
      const secret = process.env[acc.passwordEnv] || acc.defaultSecret;
      insertUser.run(
        acc.username,
        acc.displayName,
        acc.role,
        acc.studentId || '',
        acc.email || '',
        hashPassword(secret)
      );
    }
  }

  return client;
}
