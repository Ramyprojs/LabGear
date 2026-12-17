import { bootstrapDatabase, DEFAULT_DB_PATH } from '../server/repositories/dbBootstrap.js';

const dbPath = process.env.LABGEAR_DB_PATH || DEFAULT_DB_PATH;
const client = bootstrapDatabase(dbPath, { reset: true });

const equipCount = client.prepare('SELECT COUNT(*) AS cnt FROM equipment').get().cnt;
const loanCount = client.prepare('SELECT COUNT(*) AS cnt FROM loans').get().cnt;
const userCount = client.prepare('SELECT COUNT(*) AS cnt FROM staff_users').get().cnt;

client.close();

console.log(
  `Database reset complete (${dbPath}) — driver: ${client.driver}, equipment: ${equipCount}, loans: ${loanCount}, accounts: ${userCount}`
);
