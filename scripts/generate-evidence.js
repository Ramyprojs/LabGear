import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openSqliteDatabase } from '../server/repositories/sqliteClient.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function writeJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

function writeText(filePath, text) {
  fs.writeFileSync(filePath, text.endsWith('\n') ? text : `${text}\n`, 'utf8');
}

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

async function waitForHealth(baseUrl) {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 80));
  }
  throw new Error('Server failed to start');
}

function spawnServer(port, dbPath) {
  return spawn(process.execPath, ['server/index.js'], {
    cwd: ROOT_DIR,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', LABGEAR_DB_PATH: dbPath },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

async function stopServer(child) {
  if (child.exitCode !== null) return;
  const done = new Promise((r) => child.once('exit', r));
  child.kill('SIGTERM');
  await done;
}

function futureIsoDate(days) {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

async function main() {
  const dirs = [
    path.join(ROOT_DIR, 'evidence/01-ui-journeys'),
    path.join(ROOT_DIR, 'evidence/02-http-traces'),
    path.join(ROOT_DIR, 'evidence/03-validation-and-persistence'),
    path.join(ROOT_DIR, 'evidence/04-security-verification'),
    path.join(ROOT_DIR, 'evidence/05-quality-and-diagnosis'),
  ];
  dirs.forEach(ensureDir);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'labgear-evidence-'));
  const dbPath = path.join(tmpDir, 'evidence.sqlite');

  const port1 = await getFreePort();
  const base1 = `http://127.0.0.1:${port1}`;
  let srv = spawnServer(port1, dbPath);

  try {
    await waitForHealth(base1);

    // 1. J1 Trace
    const j1Url = `${base1}/api/equipment?category=Embedded&inStock=true&q=ESP32`;
    const j1Res = await fetch(j1Url);
    const j1Body = await j1Res.json();
    writeJson(path.join(ROOT_DIR, 'evidence/02-http-traces/j1-browse-trace.json'), {
      request: { method: 'GET', url: '/api/equipment?category=Embedded&inStock=true&q=ESP32' },
      response: { status: j1Res.status, body: j1Body },
    });

    // 2. J2 Positive Trace
    const j2Payload = {
      studentName: 'Ramy Emad Adel',
      studentId: '241897',
      studentEmail: 'ramy.emad1@msa.edu.eg',
      equipmentId: 1,
      requestedQuantity: 2,
      courseCode: 'CSE362c',
      expectedReturnDate: futureIsoDate(7),
      purpose: 'Embedded telemetry lab kit',
    };
    const j2Res = await fetch(`${base1}/api/loans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(j2Payload),
    });
    const j2Body = await j2Res.json();
    writeJson(path.join(ROOT_DIR, 'evidence/02-http-traces/j2-create-loan-trace.json'), {
      request: { method: 'POST', url: '/api/loans', body: j2Payload },
      response: { status: j2Res.status, body: j2Body },
    });
    const createdLoanId = j2Body.loan.id;

    // 3. Negative Validation Traces (bypassing UI)
    const negCases = [
      { name: 'missing-fields-400', body: { studentName: 'Only Name' } },
      { name: 'invalid-student-id-422', body: { ...j2Payload, studentId: 'ABC12' } },
      { name: 'past-return-date-422', body: { ...j2Payload, expectedReturnDate: '2025-01-01' } },
      { name: 'excess-quantity-422', body: { ...j2Payload, requestedQuantity: 99 } },
    ];
    const negResults = [];
    for (const nc of negCases) {
      const r = await fetch(`${base1}/api/loans`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nc.body),
      });
      negResults.push({ case: nc.name, status: r.status, response: await r.json() });
    }
    writeJson(path.join(ROOT_DIR, 'evidence/03-validation-and-persistence/negative-validation-checks.json'), negResults);

    // 4. Security Verification (401 anonymous, 403 student, 403 missing CSRF)
    const anonPatch = await fetch(`${base1}/api/loans/${createdLoanId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Checked Out' }),
    });
    const studentLogin = await fetch(`${base1}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'student.ramy', password: 'Student2026!' }),
    });
    const studentCookie = studentLogin.headers.get('set-cookie').split(';')[0];
    const studentCsrf = (await studentLogin.json()).csrfToken;

    const studentPatch = await fetch(`${base1}/api/loans/${createdLoanId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: studentCookie, 'X-CSRF-Token': studentCsrf },
      body: JSON.stringify({ status: 'Checked Out' }),
    });
    const studentDelete = await fetch(`${base1}/api/loans/${createdLoanId}`, {
      method: 'DELETE',
      headers: { Cookie: studentCookie, 'X-CSRF-Token': studentCsrf },
    });

    const staffLogin = await fetch(`${base1}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'tech.ahmed', password: 'LabStaff2026!' }),
    });
    const staffCookie = staffLogin.headers.get('set-cookie').split(';')[0];
    const staffCsrf = (await staffLogin.json()).csrfToken;

    const missingCsrf = await fetch(`${base1}/api/loans/${createdLoanId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: staffCookie },
      body: JSON.stringify({ status: 'Checked Out' }),
    });

    writeJson(path.join(ROOT_DIR, 'evidence/04-security-verification/access-control-checks.json'), {
      anonymousPatch: { status: anonPatch.status, body: await anonPatch.json() },
      studentRolePatch: { status: studentPatch.status, body: await studentPatch.json() },
      studentRoleDelete: { status: studentDelete.status, body: await studentDelete.json() },
      staffMissingCsrfPatch: { status: missingCsrf.status, body: await missingCsrf.json() },
    });

    // 5. J3 Before & After DB state + PATCH transition + Return + 409 Conflict
    const beforeLoans = await fetch(`${base1}/api/loans?status=Pending`).then((r) => r.json());
    const dbCheckBefore = openSqliteDatabase(dbPath);
    const sqlEquipBefore = dbCheckBefore.prepare('SELECT id, code, name, total_stock, available_stock FROM equipment WHERE id = 1').get();
    const sqlLoanBefore = dbCheckBefore.prepare('SELECT id, student_id, requested_quantity, status, staff_note FROM loans WHERE id = ?').get(createdLoanId);
    dbCheckBefore.close();

    const j3PatchPayload = { status: 'Checked Out', staffNote: 'Issued kit #04 in Lab B204' };
    const j3PatchRes = await fetch(`${base1}/api/loans/${createdLoanId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: staffCookie, 'X-CSRF-Token': staffCsrf },
      body: JSON.stringify(j3PatchPayload),
    });
    const j3PatchBody = await j3PatchRes.json();

    const dbCheckAfter = openSqliteDatabase(dbPath);
    const sqlEquipAfter = dbCheckAfter.prepare('SELECT id, code, name, total_stock, available_stock FROM equipment WHERE id = 1').get();
    const sqlLoanAfter = dbCheckAfter.prepare('SELECT id, student_id, requested_quantity, status, staff_note, reviewed_by FROM loans WHERE id = ?').get(createdLoanId);
    dbCheckAfter.close();

    const returnRes = await fetch(`${base1}/api/loans/${createdLoanId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: staffCookie, 'X-CSRF-Token': staffCsrf },
      body: JSON.stringify({ status: 'Returned', staffNote: 'Returned intact' }),
    });
    const returnBody = await returnRes.json();

    const conflictRes = await fetch(`${base1}/api/loans/${createdLoanId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: staffCookie, 'X-CSRF-Token': staffCsrf },
      body: JSON.stringify({ status: 'Checked Out' }),
    });
    const conflictBody = await conflictRes.json();

    writeJson(path.join(ROOT_DIR, 'evidence/02-http-traces/j3-review-update-trace.json'), {
      step1_filterPending: { method: 'GET', url: '/api/loans?status=Pending', count: beforeLoans.loans.length },
      step2_checkout: { method: 'PATCH', url: `/api/loans/${createdLoanId}/status`, body: j3PatchPayload, status: j3PatchRes.status, response: j3PatchBody },
      step3_return: { method: 'PATCH', url: `/api/loans/${createdLoanId}/status`, status: returnRes.status, response: returnBody },
      step4_invalidRevertConflict: { method: 'PATCH', url: `/api/loans/${createdLoanId}/status`, status: conflictRes.status, response: conflictBody },
    });

    writeJson(path.join(ROOT_DIR, 'evidence/03-validation-and-persistence/before-after-sqlite-state.json'), {
      beforeCheckout: { equipment: sqlEquipBefore, loan: sqlLoanBefore },
      afterCheckout: { equipment: sqlEquipAfter, loan: sqlLoanAfter },
    });

    // 6. Stop & Restart Persistence Proof
    const beforeRestartLoans = await fetch(`${base1}/api/loans`).then((r) => r.json());
    await stopServer(srv);

    const dbWhileDown = openSqliteDatabase(dbPath);
    const sqlAllLoans = dbWhileDown.prepare('SELECT id, student_name, student_id, equipment_id, requested_quantity, status FROM loans ORDER BY id ASC').all();
    dbWhileDown.close();

    const port2 = await getFreePort();
    const base2 = `http://127.0.0.1:${port2}`;
    srv = spawnServer(port2, dbPath);
    await waitForHealth(base2);
    const afterRestartLoans = await fetch(`${base2}/api/loans`).then((r) => r.json());

    writeJson(path.join(ROOT_DIR, 'evidence/03-validation-and-persistence/restart-persistence-proof.json'), {
      createdLoanId,
      beforeRestartCount: beforeRestartLoans.loans.length,
      sqliteDirectRowsWhileServerStopped: sqlAllLoans,
      afterRestartCount: afterRestartLoans.loans.length,
      persistedRecordAfterRestart: afterRestartLoans.loans.find((l) => l.id === createdLoanId),
    });

    // 7. Capture npm test results
    const testOutput = execSync('npm test', { cwd: ROOT_DIR, encoding: 'utf8' });
    writeText(path.join(ROOT_DIR, 'evidence/05-quality-and-diagnosis/npm-test-results.txt'), testOutput);
    console.log('Generated reproducible evidence files under evidence/');
  } finally {
    await stopServer(srv);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
