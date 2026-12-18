import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/app.js';

function futureIsoDate(daysAhead) {
  return new Date(Date.now() + daysAhead * 86_400_000).toISOString().slice(0, 10);
}

function pastIsoDate(daysAgo) {
  return new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 10);
}

async function startTestServer() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'labgear-api-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');
  const { app, dbClient } = createApp({ dbPath });
  const server = await new Promise((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    baseUrl,
    dbClient,
    async close() {
      await new Promise((resolve) => server.close(resolve));
      dbClient.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

async function loginAs(baseUrl, username, password) {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  assert.equal(res.status, 200);
  const cookie = res.headers.get('set-cookie').split(';')[0];
  const body = await res.json();
  return { cookie, csrfToken: body.csrfToken, user: body.user };
}

test('J1: catalog browse, category prefix filter, inStock filter, detail lookup, and empty search', async () => {
  const ctx = await startTestServer();
  try {
    const j1Res = await fetch(`${ctx.baseUrl}/api/equipment?category=Embedded&inStock=true&q=ESP32`);
    assert.equal(j1Res.status, 200);
    const j1Body = await j1Res.json();
    assert.equal(j1Body.items.length, 1);
    assert.equal(j1Body.items[0].code, 'EMB-101');
    assert.equal(j1Body.items[0].availableStock, 10);

    const detailRes = await fetch(`${ctx.baseUrl}/api/equipment/1`);
    assert.equal(detailRes.status, 200);
    const detailBody = await detailRes.json();
    assert.equal(detailBody.item.name, 'ESP32-S3 DevKitC Microcontroller Kit');

    const emptyRes = await fetch(`${ctx.baseUrl}/api/equipment?q=QuantumLaser999`);
    assert.equal(emptyRes.status, 200);
    const emptyBody = await emptyRes.json();
    assert.equal(emptyBody.items.length, 0);

    const missingRes = await fetch(`${ctx.baseUrl}/api/equipment/9999`);
    assert.equal(missingRes.status, 404);

    // MSA University catalog additions: Blue Pill, Black Pill, and Resistor box
    const bluePill = await fetch(`${ctx.baseUrl}/api/equipment?q=Blue%20Pill`).then((r) => r.json());
    assert.equal(bluePill.items.some((i) => i.code === 'EMB-104'), true);

    const blackPill = await fetch(`${ctx.baseUrl}/api/equipment?q=Black%20Pill`).then((r) => r.json());
    assert.equal(blackPill.items.some((i) => i.code === 'EMB-105'), true);

    const resistor = await fetch(`${ctx.baseUrl}/api/equipment?q=Resistor`).then((r) => r.json());
    assert.equal(resistor.items.some((i) => i.code === 'ELC-204'), true);
  } finally {
    await ctx.close();
  }
});

test('J2: positive loan creation returns 201 and negative server-side validation leaves DB untouched', async () => {
  const ctx = await startTestServer();
  try {
    const initialCount = ctx.dbClient.prepare('SELECT COUNT(*) AS cnt FROM loans').get().cnt;

    const okRes = await fetch(`${ctx.baseUrl}/api/loans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentName: 'Ramy Emad Adel',
        studentId: '241897',
        studentEmail: 'ramy.emad1@msa.edu.eg',
        equipmentId: 1,
        requestedQuantity: 2,
        courseCode: 'CSE362c',
        expectedReturnDate: futureIsoDate(7),
        purpose: 'Embedded telemetry node',
      }),
    });
    assert.equal(okRes.status, 201);
    const okBody = await okRes.json();
    assert.equal(okBody.loan.status, 'Pending');
    assert.equal(okBody.loan.studentId, '241897');
    assert.equal(okBody.loan.requestedQuantity, 2);

    const afterCreateCount = ctx.dbClient.prepare('SELECT COUNT(*) AS cnt FROM loans').get().cnt;
    assert.equal(afterCreateCount, initialCount + 1);

    // Negative 1: missing required fields -> 400
    const missingRes = await fetch(`${ctx.baseUrl}/api/loans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentName: 'Missing Fields' }),
    });
    assert.equal(missingRes.status, 400);

    // Negative 2: malformed JSON -> 400
    const malformedRes = await fetch(`${ctx.baseUrl}/api/loans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"studentName": ',
    });
    assert.equal(malformedRes.status, 400);

    // Negative 3: invalid 6-digit studentId -> 422
    const badIdRes = await fetch(`${ctx.baseUrl}/api/loans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentName: 'Test User',
        studentId: '12345',
        studentEmail: 'test.user@msa.edu.eg',
        equipmentId: 1,
        requestedQuantity: 1,
        courseCode: 'CSE362c',
        expectedReturnDate: futureIsoDate(5),
      }),
    });
    assert.equal(badIdRes.status, 422);

    // Negative 4: past return date -> 422
    const pastDateRes = await fetch(`${ctx.baseUrl}/api/loans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentName: 'Test User',
        studentId: '240919',
        studentEmail: 'youssef.bassem1@msa.edu.eg',
        equipmentId: 1,
        requestedQuantity: 1,
        courseCode: 'CSE362c',
        expectedReturnDate: pastIsoDate(2),
      }),
    });
    assert.equal(pastDateRes.status, 422);

    // Negative 5: quantity exceeding available_stock -> 422
    const overStockRes = await fetch(`${ctx.baseUrl}/api/loans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentName: 'Youssef Basem Badie',
        studentId: '240919',
        studentEmail: 'youssef.bassem1@msa.edu.eg',
        equipmentId: 1,
        requestedQuantity: 99,
        courseCode: 'CSE362c',
        expectedReturnDate: futureIsoDate(5),
      }),
    });
    assert.equal(overStockRes.status, 422);

    const finalCount = ctx.dbClient.prepare('SELECT COUNT(*) AS cnt FROM loans').get().cnt;
    assert.equal(finalCount, afterCreateCount, 'Negative tests must not alter loans table');
  } finally {
    await ctx.close();
  }
});

test('J3 & CRUD: staff lifecycle transitions adjust stock atomically and enforce 409 conflicts', async () => {
  const ctx = await startTestServer();
  try {
    const staff = await loginAs(ctx.baseUrl, 'tech.ahmed', 'LabStaff2026!');

    // Create a pending loan for equipment 1 (currently 10 available)
    const createRes = await fetch(`${ctx.baseUrl}/api/loans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentName: 'Youssef Basem Badie',
        studentId: '240919',
        studentEmail: 'youssef.bassem1@msa.edu.eg',
        equipmentId: 1,
        requestedQuantity: 3,
        courseCode: 'CSE362c',
        expectedReturnDate: futureIsoDate(6),
      }),
    });
    assert.equal(createRes.status, 201);
    const createdLoanId = (await createRes.json()).loan.id;

    // Filter pending loans
    const pendingRes = await fetch(`${ctx.baseUrl}/api/loans?status=Pending`);
    assert.equal(pendingRes.status, 200);
    const pendingBody = await pendingRes.json();
    assert.equal(pendingBody.loans.some((l) => l.id === createdLoanId), true);

    // Approve & check out -> stock drops 10 -> 7
    const checkoutRes = await fetch(`${ctx.baseUrl}/api/loans/${createdLoanId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: staff.cookie,
        'X-CSRF-Token': staff.csrfToken,
      },
      body: JSON.stringify({ status: 'Checked Out', staffNote: 'Issued kit #04 in Lab B204' }),
    });
    assert.equal(checkoutRes.status, 200);
    const checkoutBody = await checkoutRes.json();
    assert.equal(checkoutBody.loan.status, 'Checked Out');
    assert.equal(checkoutBody.equipment.availableStock, 7);

    // Return -> stock restores 7 -> 10
    const returnRes = await fetch(`${ctx.baseUrl}/api/loans/${createdLoanId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: staff.cookie,
        'X-CSRF-Token': staff.csrfToken,
      },
      body: JSON.stringify({ status: 'Returned', staffNote: 'Verified all accessories' }),
    });
    assert.equal(returnRes.status, 200);
    const returnBody = await returnRes.json();
    assert.equal(returnBody.loan.status, 'Returned');
    assert.equal(returnBody.equipment.availableStock, 10);

    // Invalid transition Returned -> Checked Out must return 409 Conflict
    const invalidRevertRes = await fetch(`${ctx.baseUrl}/api/loans/${createdLoanId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: staff.cookie,
        'X-CSRF-Token': staff.csrfToken,
      },
      body: JSON.stringify({ status: 'Checked Out' }),
    });
    assert.equal(invalidRevertRes.status, 409);

    // Zero-stock checkout conflict test: create equipment with 1 unit, submit loan, reduce stock to 0, attempt checkout -> 409
    const addEquipRes = await fetch(`${ctx.baseUrl}/api/equipment`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: staff.cookie,
        'X-CSRF-Token': staff.csrfToken,
      },
      body: JSON.stringify({
        code: 'ELC-990',
        name: 'Keysight Bench Multimeter',
        category: 'Electronics',
        labRoom: 'Lab A105',
        totalStock: 1,
        specs: '6.5-digit precision digital multimeter',
      }),
    });
    assert.equal(addEquipRes.status, 201);
    const newEquipId = (await addEquipRes.json()).item.id;

    const zeroLoanRes = await fetch(`${ctx.baseUrl}/api/loans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentName: 'Ramy Emad Adel',
        studentId: '241897',
        studentEmail: 'ramy.emad1@msa.edu.eg',
        equipmentId: newEquipId,
        requestedQuantity: 1,
        courseCode: 'CSE362c',
        expectedReturnDate: futureIsoDate(4),
      }),
    });
    assert.equal(zeroLoanRes.status, 201);
    const zeroLoanId = (await zeroLoanRes.json()).loan.id;

    // Staff updates equipment stock to 0 before loan approval
    const patchEquipRes = await fetch(`${ctx.baseUrl}/api/equipment/${newEquipId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: staff.cookie,
        'X-CSRF-Token': staff.csrfToken,
      },
      body: JSON.stringify({ totalStock: 0 }),
    });
    assert.equal(patchEquipRes.status, 200);

    // Attempting to check out with 0 stock returns 409 Conflict
    const zeroCheckoutRes = await fetch(`${ctx.baseUrl}/api/loans/${zeroLoanId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: staff.cookie,
        'X-CSRF-Token': staff.csrfToken,
      },
      body: JSON.stringify({ status: 'Checked Out' }),
    });
    assert.equal(zeroCheckoutRes.status, 409);

    // Deleting referenced equipment returns 409; deleting loan then equipment succeeds
    const blockedDelEquip = await fetch(`${ctx.baseUrl}/api/equipment/${newEquipId}`, {
      method: 'DELETE',
      headers: { Cookie: staff.cookie, 'X-CSRF-Token': staff.csrfToken },
    });
    assert.equal(blockedDelEquip.status, 409);

    const delLoanRes = await fetch(`${ctx.baseUrl}/api/loans/${zeroLoanId}`, {
      method: 'DELETE',
      headers: { Cookie: staff.cookie, 'X-CSRF-Token': staff.csrfToken },
    });
    assert.equal(delLoanRes.status, 200);

    const delEquipRes = await fetch(`${ctx.baseUrl}/api/equipment/${newEquipId}`, {
      method: 'DELETE',
      headers: { Cookie: staff.cookie, 'X-CSRF-Token': staff.csrfToken },
    });
    assert.equal(delEquipRes.status, 200);
  } finally {
    await ctx.close();
  }
});
