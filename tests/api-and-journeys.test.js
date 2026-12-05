'use strict';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { initializeDatabase } = require('../scripts/init-db');
const { createApp } = require('../server/app');

function futureDateIso(daysAhead) {
  const dt = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function sendJson(baseUrl, routePath, { method = 'GET', body, token, rawBody } = {}) {
  const parsedUrl = new URL(`${baseUrl}${routePath}`);
  const payloadStr =
    rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined;

  const headers = { Accept: 'application/json', Connection: 'close' };
  if (payloadStr !== undefined) {
    headers['Content-Type'] = 'application/json';
    headers['Content-Length'] = Buffer.byteLength(payloadStr);
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: parsedUrl.hostname,
        port: Number(parsedUrl.port),
        path: `${parsedUrl.pathname}${parsedUrl.search}`,
        method,
        headers,
        agent: false
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try {
            json = JSON.parse(text);
          } catch {
            json = null;
          }
          const headerGetter = {
            get(name) {
              const val = res.headers[String(name).toLowerCase()];
              return val === undefined ? null : Array.isArray(val) ? val.join(', ') : val;
            }
          };
          resolve({
            status: res.statusCode,
            headers: headerGetter,
            body: json,
            rawText: text
          });
        });
      }
    );
    req.on('error', reject);
    if (payloadStr !== undefined) {
      req.write(payloadStr);
    }
    req.end();
  });
}

describe('LabGear Hub Cross-Layer API, Journeys J1-J3, Persistence & Security Suite', () => {
  let tmpDir;
  let dbPath;
  let app;
  let server;
  let baseUrl;
  let staffToken;
  let studentToken;

  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'labgear-test-'));
    dbPath = path.join(tmpDir, 'test-labgear.db');
    initializeDatabase({ dbPath, reset: true, seed: true });

    app = createApp({ dbPath });
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (server) {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    }
    if (app && app.closeDatabase) {
      app.closeDatabase();
    }
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('J1.1 returns seeded equipment catalog with HTTP 200 and valid stock invariants', async () => {
    const res = await sendJson(baseUrl, '/api/equipment');
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body));
    assert.equal(res.body.length, 11);

    for (const item of res.body) {
      assert.ok(item.available_stock >= 0);
      assert.ok(item.available_stock <= item.total_stock);
      assert.ok(item.code && item.name && item.category && item.lab_room && item.specs);
    }
  });

  it('J1.2 filters catalog via GET /api/equipment?category=Embedded&inStock=true&q=ESP32', async () => {
    const res = await sendJson(baseUrl, '/api/equipment?category=Embedded&inStock=true&q=ESP32');
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 1);
    assert.equal(res.body[0].code, 'EMB-001');
    assert.equal(res.body[0].category, 'Embedded Systems');
    assert.ok(res.body[0].available_stock > 0);
  });

  it('J1.3 returns controlled empty array when search matches zero hardware kits', async () => {
    const res = await sendJson(baseUrl, '/api/equipment?q=QUANTUM_FLUX_CAPACITOR_999');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, []);
  });

  it('J1.4 inspects single equipment item detail and returns 404 for unknown ID', async () => {
    const detail = await sendJson(baseUrl, '/api/equipment/1');
    assert.equal(detail.status, 200);
    assert.equal(detail.body.code, 'EMB-001');
    assert.equal(typeof detail.body.checked_out_units, 'number');

    const missing = await sendJson(baseUrl, '/api/equipment/9999');
    assert.equal(missing.status, 404);
    assert.equal(missing.body.code, 'EQUIPMENT_NOT_FOUND');
  });

  it('J2.1 creates a valid persistent Pending loan and returns HTTP 201 Created', async () => {
    const beforeCount = app.locals.db.prepare('SELECT COUNT(*) AS count FROM loans').get().count;

    const payload = {
      studentName: 'Ramy Emad Adel',
      studentId: '241897',
      universityEmail: 'ramy.emad1@msa.edu.eg',
      courseCode: 'CSE5531',
      equipmentId: 4, // STM32 Nucleo-F446RE (9 available)
      quantity: 2,
      expectedReturnDate: futureDateIso(7),
      purpose: 'ARM Cortex-M4 timer interrupt lab verification'
    };

    const res = await sendJson(baseUrl, '/api/loans', { method: 'POST', body: payload });
    assert.equal(res.status, 201);
    assert.equal(res.body.status, 'Pending');
    assert.equal(res.body.student_id, '241897');
    assert.equal(res.body.quantity, 2);
    assert.equal(res.body.equipment_code, 'EMB-004');

    const afterCount = app.locals.db.prepare('SELECT COUNT(*) AS count FROM loans').get().count;
    assert.equal(afterCount, beforeCount + 1);
  });

  it('J2.2 rejects missing required fields, invalid 6-digit Student ID, invalid dates, and excess stock without DB mutation', async () => {
    const snapshotCount = app.locals.db.prepare('SELECT COUNT(*) AS count FROM loans').get().count;

    // 1. Missing required fields -> 400 Bad Request
    const missingRes = await sendJson(baseUrl, '/api/loans', {
      method: 'POST',
      body: { studentName: 'Incomplete Student' }
    });
    assert.equal(missingRes.status, 400);
    assert.equal(missingRes.body.code, 'MISSING_REQUIRED_FIELDS');

    // 2. Invalid Student ID (not 6 digits) -> 422 Unprocessable Entity
    const badIdRes = await sendJson(baseUrl, '/api/loans', {
      method: 'POST',
      body: {
        studentName: 'Youssef Basem Badie',
        studentId: '24A91',
        universityEmail: 'youssef.bassem1@msa.edu.eg',
        courseCode: 'CSE362c',
        equipmentId: 4,
        quantity: 1,
        expectedReturnDate: futureDateIso(5)
      }
    });
    assert.equal(badIdRes.status, 422);
    assert.ok(badIdRes.body.details.some((d) => d.field === 'studentId'));

    // 3. Past return date -> 422 Unprocessable Entity
    const pastDateRes = await sendJson(baseUrl, '/api/loans', {
      method: 'POST',
      body: {
        studentName: 'Youssef Basem Badie',
        studentId: '240919',
        universityEmail: 'youssef.bassem1@msa.edu.eg',
        courseCode: 'CSE362c',
        equipmentId: 4,
        quantity: 1,
        expectedReturnDate: '2023-05-01'
      }
    });
    assert.equal(pastDateRes.status, 422);

    // 4. Beyond 14-day window -> 422 Unprocessable Entity
    const farDateRes = await sendJson(baseUrl, '/api/loans', {
      method: 'POST',
      body: {
        studentName: 'Youssef Basem Badie',
        studentId: '240919',
        universityEmail: 'youssef.bassem1@msa.edu.eg',
        courseCode: 'CSE362c',
        equipmentId: 4,
        quantity: 1,
        expectedReturnDate: futureDateIso(21)
      }
    });
    assert.equal(farDateRes.status, 422);

    // 5. Quantity exceeding available_stock -> 422 Unprocessable Entity
    const excessQtyRes = await sendJson(baseUrl, '/api/loans', {
      method: 'POST',
      body: {
        studentName: 'Youssef Basem Badie',
        studentId: '240919',
        universityEmail: 'youssef.bassem1@msa.edu.eg',
        courseCode: 'CSE362c',
        equipmentId: 1, // 8 available
        quantity: 50,
        expectedReturnDate: futureDateIso(6)
      }
    });
    assert.equal(excessQtyRes.status, 422);
    assert.equal(excessQtyRes.body.code, 'INSUFFICIENT_STOCK');

    // Confirm zero database changes occurred across all negative requests
    const finalCount = app.locals.db.prepare('SELECT COUNT(*) AS count FROM loans').get().count;
    assert.equal(finalCount, snapshotCount);
  });

  it('J2.3 persists newly created loan records across full HTTP server & SQLite connection restart', async () => {
    const createRes = await sendJson(baseUrl, '/api/loans', {
      method: 'POST',
      body: {
        studentName: 'Youssef Basem Badie',
        studentId: '240919',
        universityEmail: 'youssef.bassem1@msa.edu.eg',
        courseCode: 'CSE362c',
        equipmentId: 6, // Fluke 117 Multimeter
        quantity: 1,
        expectedReturnDate: futureDateIso(4),
        purpose: 'Persistence restart verification test'
      }
    });
    assert.equal(createRes.status, 201);
    const createdLoanId = createRes.body.id;

    // Stop server and close SQLite database completely
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    app.closeDatabase();

    // Start a brand-new server instance bound to the same SQLite file on disk
    app = createApp({ dbPath });
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    const afterRestartRes = await sendJson(baseUrl, `/api/loans/${createdLoanId}`);
    assert.equal(afterRestartRes.status, 200);
    assert.equal(afterRestartRes.body.id, createdLoanId);
    assert.equal(afterRestartRes.body.purpose, 'Persistence restart verification test');
  });

  it('SEC.1 enforces 401 Unauthorized for unauthenticated requests and 403 Forbidden for student role', async () => {
    // 1. Unauthenticated PATCH & DELETE -> 401
    const unauthPatch = await sendJson(baseUrl, '/api/loans/1/status', {
      method: 'PATCH',
      body: { status: 'Checked Out' }
    });
    assert.equal(unauthPatch.status, 401);

    const unauthDelete = await sendJson(baseUrl, '/api/loans/1', { method: 'DELETE' });
    assert.equal(unauthDelete.status, 401);

    // 2. Authenticate as student role -> token valid, but role != 'staff' -> 403 Forbidden
    const studentLogin = await sendJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'student.demo', password: 'Student#2026' }
    });
    assert.equal(studentLogin.status, 200);
    assert.equal(studentLogin.body.user.role, 'student');
    studentToken = studentLogin.body.token;

    const studentPatch = await sendJson(baseUrl, '/api/loans/1/status', {
      method: 'PATCH',
      token: studentToken,
      body: { status: 'Checked Out' }
    });
    assert.equal(studentPatch.status, 403);
    assert.equal(studentPatch.body.code, 'STAFF_ROLE_REQUIRED');

    const studentDelete = await sendJson(baseUrl, '/api/loans/1', {
      method: 'DELETE',
      token: studentToken
    });
    assert.equal(studentDelete.status, 403);
  });

  it('J3.1 allows authorized Lab Staff to approve checkout and atomically decrements/increments available_stock', async () => {
    const staffLogin = await sendJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'tech.b204', password: 'LabStaff#2026' }
    });
    assert.equal(staffLogin.status, 200);
    assert.equal(staffLogin.body.user.role, 'staff');
    staffToken = staffLogin.body.token;

    // Filter Pending loans
    const pendingList = await sendJson(baseUrl, '/api/loans?status=Pending');
    assert.equal(pendingList.status, 200);
    assert.ok(pendingList.body.every((l) => l.status === 'Pending'));

    // Inspect EMB-001 before approving Loan #1 (quantity = 1, initial available_stock = 8)
    const beforeEquip = await sendJson(baseUrl, '/api/equipment/1');
    assert.equal(beforeEquip.body.available_stock, 8);

    // Approve Checkout: Pending -> Checked Out
    const checkoutRes = await sendJson(baseUrl, '/api/loans/1/status', {
      method: 'PATCH',
      token: staffToken,
      body: {
        status: 'Checked Out',
        staffNote: 'Issued kit #04 in Lab B204'
      }
    });
    assert.equal(checkoutRes.status, 200);
    assert.equal(checkoutRes.body.loan.status, 'Checked Out');
    assert.equal(checkoutRes.body.loan.staff_note, 'Issued kit #04 in Lab B204');
    assert.equal(checkoutRes.body.equipment.available_stock, 7);

    // Record Return: Checked Out -> Returned
    const returnRes = await sendJson(baseUrl, '/api/loans/1/status', {
      method: 'PATCH',
      token: staffToken,
      body: {
        status: 'Returned',
        staffNote: 'Returned verified in Lab B204'
      }
    });
    assert.equal(returnRes.status, 200);
    assert.equal(returnRes.body.loan.status, 'Returned');
    assert.equal(returnRes.body.equipment.available_stock, 8);
  });

  it('J3.2 Business-Rule Test: blocks invalid lifecycle transitions and concurrent stock over-allocation with HTTP 409', async () => {
    // Loan #1 is now Returned; attempting Returned -> Checked Out must fail with 409 Conflict
    const illegalReopen = await sendJson(baseUrl, '/api/loans/1/status', {
      method: 'PATCH',
      token: staffToken,
      body: { status: 'Checked Out' }
    });
    assert.equal(illegalReopen.status, 409);
    assert.equal(illegalReopen.body.code, 'INVALID_STATE_TRANSITION');

    // Create two competing Pending loans each requesting 2 units of ROB-001 (TurtleBot3, available_stock = 3)
    const loanA = await sendJson(baseUrl, '/api/loans', {
      method: 'POST',
      body: {
        studentName: 'Ramy Emad Adel',
        studentId: '241897',
        universityEmail: 'ramy.emad1@msa.edu.eg',
        courseCode: 'CSE5531',
        equipmentId: 10, // ROB-001 (available_stock = 3)
        quantity: 2,
        expectedReturnDate: futureDateIso(6)
      }
    });
    const loanB = await sendJson(baseUrl, '/api/loans', {
      method: 'POST',
      body: {
        studentName: 'Youssef Basem Badie',
        studentId: '240919',
        universityEmail: 'youssef.bassem1@msa.edu.eg',
        courseCode: 'CSE362c',
        equipmentId: 10, // ROB-001 (still 3 available while loanA is Pending)
        quantity: 2,
        expectedReturnDate: futureDateIso(6)
      }
    });
    assert.equal(loanA.status, 201);
    assert.equal(loanB.status, 201);

    // First checkout succeeds: available_stock becomes 3 - 2 = 1
    const approveA = await sendJson(baseUrl, `/api/loans/${loanA.body.id}/status`, {
      method: 'PATCH',
      token: staffToken,
      body: { status: 'Checked Out', staffNote: 'Issued robots #1 and #2' }
    });
    assert.equal(approveA.status, 200);
    assert.equal(approveA.body.equipment.available_stock, 1);

    // Second checkout requests 2 units when only 1 remains -> rejected with HTTP 409 Conflict!
    const approveB = await sendJson(baseUrl, `/api/loans/${loanB.body.id}/status`, {
      method: 'PATCH',
      token: staffToken,
      body: { status: 'Checked Out', staffNote: 'Attempted over-allocation' }
    });
    assert.equal(approveB.status, 409);
    assert.equal(approveB.body.code, 'INSUFFICIENT_STOCK');

    // Verify DB integrity: ROB-001 still has available_stock = 1 and loanB remains Pending
    const robAfter = await sendJson(baseUrl, '/api/equipment/10');
    assert.equal(robAfter.body.available_stock, 1);
    const loanBAfter = await sendJson(baseUrl, `/api/loans/${loanB.body.id}`);
    assert.equal(loanBAfter.body.status, 'Pending');
  });

  it('J3.3 completes full CRUD lifecycle on Equipment and Loans with referential guardrails', async () => {
    // Create Equipment
    const createEq = await sendJson(baseUrl, '/api/equipment', {
      method: 'POST',
      token: staffToken,
      body: {
        code: 'ELC-099',
        name: 'Keysight EDU33212A Waveform Generator',
        category: 'Electronics',
        labRoom: 'Lab C110',
        specs: '20 MHz 2-Channel Arbitrary Function Generator, USB/LAN',
        description: 'Benchtop signal generator for analog filter characterization.',
        conditionStatus: 'Operational',
        totalStock: 5
      }
    });
    assert.equal(createEq.status, 201);
    const newEqId = createEq.body.id;
    assert.equal(createEq.body.available_stock, 5);

    // Update Equipment
    const updateEq = await sendJson(baseUrl, `/api/equipment/${newEqId}`, {
      method: 'PATCH',
      token: staffToken,
      body: { totalStock: 7, conditionStatus: 'Calibration Due' }
    });
    assert.equal(updateEq.status, 200);
    assert.equal(updateEq.body.total_stock, 7);
    assert.equal(updateEq.body.available_stock, 7);
    assert.equal(updateEq.body.condition_status, 'Calibration Due');

    // Delete unreferenced Equipment -> 200 OK
    const delEq = await sendJson(baseUrl, `/api/equipment/${newEqId}`, {
      method: 'DELETE',
      token: staffToken
    });
    assert.equal(delEq.status, 200);

    // Delete Equipment with loan history (#1) -> 409 Conflict
    const delReferencedEq = await sendJson(baseUrl, '/api/equipment/1', {
      method: 'DELETE',
      token: staffToken
    });
    assert.equal(delReferencedEq.status, 409);

    // Delete active Checked Out loan (#3) -> 409 Conflict
    const delActiveLoan = await sendJson(baseUrl, '/api/loans/3', {
      method: 'DELETE',
      token: staffToken
    });
    assert.equal(delActiveLoan.status, 409);

    // Delete Rejected loan (#9) -> 200 OK
    const delRejectedLoan = await sendJson(baseUrl, '/api/loans/9', {
      method: 'DELETE',
      token: staffToken
    });
    assert.equal(delRejectedLoan.status, 200);
  });

  it('SEC.2 verifies XSS blocking, SQL injection parameterization, scrypt hashing, and security headers', async () => {
    // 1. Security Headers present
    const health = await sendJson(baseUrl, '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(health.headers.get('x-frame-options'), 'DENY');
    assert.ok(health.headers.get('content-security-policy').includes("script-src 'self'"));
    assert.equal(health.headers.get('x-powered-by'), null);

    // 2. XSS script payload blocked at API boundary -> 400 UNSAFE_INPUT
    const xssAttempt = await sendJson(baseUrl, '/api/loans', {
      method: 'POST',
      body: {
        studentName: '<script>alert("xss")</script>',
        studentId: '241897',
        universityEmail: 'ramy.emad1@msa.edu.eg',
        courseCode: 'CSE5531',
        equipmentId: 4,
        quantity: 1,
        expectedReturnDate: futureDateIso(5)
      }
    });
    assert.equal(xssAttempt.status, 400);
    assert.equal(xssAttempt.body.code, 'UNSAFE_INPUT');

    // 3. SQL Injection payloads treated safely as literal bound parameters
    const sqliSearch = await sendJson(
      baseUrl,
      `/api/equipment?q=${encodeURIComponent("' OR 1=1; DROP TABLE equipment; --")}`
    );
    assert.equal(sqliSearch.status, 200);
    assert.deepEqual(sqliSearch.body, []);

    const sqliLogin = await sendJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: "' OR '1'='1", password: "' OR '1'='1" }
    });
    assert.equal(sqliLogin.status, 401);

    // 4. Malformed JSON handled cleanly with 400 Bad Request (no stack leak)
    const badJson = await sendJson(baseUrl, '/api/loans', {
      method: 'POST',
      rawBody: '{"brokenJson": '
    });
    assert.equal(badJson.status, 400);
    assert.equal(badJson.body.code, 'MALFORMED_JSON');

    // 5. Verify staff_users stores 128-hex-char scrypt hashes (zero plaintext secrets)
    const users = app.locals.db.prepare('SELECT username, password_salt, password_hash FROM staff_users').all();
    assert.equal(users.length, 3);
    for (const u of users) {
      assert.equal(u.password_salt.length, 32);
      assert.equal(u.password_hash.length, 128);
      assert.ok(!u.password_hash.includes('LabStaff'));
      assert.ok(!u.password_hash.includes('Student'));
    }
  });
});
