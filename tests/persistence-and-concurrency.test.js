import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { openSqliteDatabase } from '../server/repositories/sqliteClient.js';
import { createApp } from '../server/app.js';

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

async function waitForHealth(baseUrl, timeoutMs = 6000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return;
    } catch {
      // retry until server binds
    }
    await new Promise((r) => setTimeout(r, 80));
  }
  throw new Error(`Timed out waiting for ${baseUrl}/api/health`);
}

function startChildServer(port, dbPath) {
  const child = spawn(process.execPath, ['server/index.js'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', LABGEAR_DB_PATH: dbPath },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return child;
}

async function stopChildServer(child) {
  if (child.exitCode !== null) return;
  const exited = new Promise((resolve) => child.once('exit', resolve));
  child.kill('SIGTERM');
  await exited;
}

function futureIsoDate(daysAhead) {
  return new Date(Date.now() + daysAhead * 86_400_000).toISOString().slice(0, 10);
}

test('Persistence: loan created via HTTP survives full Node.js process stop and restart', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'labgear-persist-'));
  const dbPath = path.join(tmpDir, 'persist.sqlite');

  const port1 = await getFreePort();
  const base1 = `http://127.0.0.1:${port1}`;
  const proc1 = startChildServer(port1, dbPath);
  let createdLoanId = null;

  try {
    await waitForHealth(base1);
    const createRes = await fetch(`${base1}/api/loans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentName: 'Ramy Emad Adel',
        studentId: '241897',
        studentEmail: 'ramy.emad1@msa.edu.eg',
        equipmentId: 2,
        requestedQuantity: 1,
        courseCode: 'CSE362c',
        expectedReturnDate: futureIsoDate(7),
        purpose: 'Restart persistence verification',
      }),
    });
    assert.equal(createRes.status, 201);
    createdLoanId = (await createRes.json()).loan.id;

    const beforeRestartApi = await fetch(`${base1}/api/loans`).then((r) => r.json());
    assert.equal(beforeRestartApi.loans.some((l) => l.id === createdLoanId), true);
  } finally {
    await stopChildServer(proc1);
  }

  // Verify directly on disk while server is down
  const diskDb = openSqliteDatabase(dbPath);
  const diskRow = diskDb.prepare('SELECT id, student_id, status FROM loans WHERE id = ?').get(createdLoanId);
  diskDb.close();
  assert.equal(diskRow.student_id, '241897');
  assert.equal(diskRow.status, 'Pending');

  // Start a fresh server process on a new port pointing to the same SQLite DB
  const port2 = await getFreePort();
  const base2 = `http://127.0.0.1:${port2}`;
  const proc2 = startChildServer(port2, dbPath);

  try {
    await waitForHealth(base2);
    const afterRestartApi = await fetch(`${base2}/api/loans`).then((r) => r.json());
    const persisted = afterRestartApi.loans.find((l) => l.id === createdLoanId);
    assert.ok(persisted, 'Loan must remain accessible after server restart');
    assert.equal(persisted.purpose, 'Restart persistence verification');
    assert.equal(persisted.status, 'Pending');
  } finally {
    await stopChildServer(proc2);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Concurrency: two simultaneous checkouts for the last 1 available unit allow exactly one 200 and one 409', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'labgear-conc-'));
  const dbPath = path.join(tmpDir, 'conc.sqlite');
  const { app, dbClient } = createApp({ dbPath });
  const server = await new Promise((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'tech.ahmed', password: 'LabStaff2026!' }),
    });
    const cookie = loginRes.headers.get('set-cookie').split(';')[0];
    const { csrfToken } = await loginRes.json();

    // Create equipment with exactly 1 unit
    const equipRes = await fetch(`${baseUrl}/api/equipment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
      body: JSON.stringify({
        code: 'CONC-01',
        name: 'Single-Unit Spectrum Analyzer',
        category: 'Electronics',
        labRoom: 'Lab A109',
        totalStock: 1,
        specs: 'RF spectrum analyzer 9kHz-3GHz',
      }),
    });
    assert.equal(equipRes.status, 201);
    const equipId = (await equipRes.json()).item.id;

    // Submit two competing pending loans for quantity 1
    const [l1, l2] = await Promise.all([
      fetch(`${baseUrl}/api/loans`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: 'Ramy Emad Adel',
          studentId: '241897',
          studentEmail: 'ramy.emad1@msa.edu.eg',
          equipmentId: equipId,
          requestedQuantity: 1,
          courseCode: 'CSE362c',
          expectedReturnDate: futureIsoDate(3),
        }),
      }).then((r) => r.json()),
      fetch(`${baseUrl}/api/loans`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: 'Youssef Basem Badie',
          studentId: '240919',
          studentEmail: 'youssef.bassem1@msa.edu.eg',
          equipmentId: equipId,
          requestedQuantity: 1,
          courseCode: 'CSE362c',
          expectedReturnDate: futureIsoDate(3),
        }),
      }).then((r) => r.json()),
    ]);

    // Dispatch both checkouts simultaneously
    const [res1, res2] = await Promise.all([
      fetch(`${baseUrl}/api/loans/${l1.loan.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
        body: JSON.stringify({ status: 'Checked Out', staffNote: 'Attempt 1' }),
      }),
      fetch(`${baseUrl}/api/loans/${l2.loan.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
        body: JSON.stringify({ status: 'Checked Out', staffNote: 'Attempt 2' }),
      }),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [200, 409]);

    const row = dbClient.prepare('SELECT available_stock FROM equipment WHERE id = ?').get(equipId);
    assert.equal(row.available_stock, 0, 'available_stock must never drop below 0');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    dbClient.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
