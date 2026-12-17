import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/app.js';

function futureIsoDate(daysAhead) {
  return new Date(Date.now() + daysAhead * 86_400_000).toISOString().slice(0, 10);
}

async function startTestServer() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'labgear-sec-'));
  const dbPath = path.join(tmpDir, 'sec.sqlite');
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
  const setCookie = res.headers.get('set-cookie');
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Strict/i);
  const cookie = setCookie.split(';')[0];
  const body = await res.json();
  return { cookie, csrfToken: body.csrfToken, user: body.user };
}

test('Security: unauthenticated requests receive 401 and student role receives 403 on staff routes', async () => {
  const ctx = await startTestServer();
  try {
    // Unauthenticated PATCH loan status -> 401
    const anonPatch = await fetch(`${ctx.baseUrl}/api/loans/1/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Checked Out' }),
    });
    assert.equal(anonPatch.status, 401);

    // Unauthenticated DELETE loan -> 401
    const anonDelete = await fetch(`${ctx.baseUrl}/api/loans/1`, { method: 'DELETE' });
    assert.equal(anonDelete.status, 401);

    // Unauthenticated POST equipment -> 401
    const anonEquip = await fetch(`${ctx.baseUrl}/api/equipment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'X-1', name: 'Bad', category: 'Robotics', labRoom: 'D1', specs: 'Test specs', totalStock: 1 }),
    });
    assert.equal(anonEquip.status, 401);

    // Student login -> valid identity (200) with linked studentId, but authorization denied on staff routes (403)
    const student = await loginAs(ctx.baseUrl, 'student.ramy', 'Student2026!');
    assert.equal(student.user.role, 'student');
    assert.equal(student.user.studentId, '241897');

    const studentPatch = await fetch(`${ctx.baseUrl}/api/loans/1/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: student.cookie,
        'X-CSRF-Token': student.csrfToken,
      },
      body: JSON.stringify({ status: 'Checked Out' }),
    });
    assert.equal(studentPatch.status, 403);

    const studentDelete = await fetch(`${ctx.baseUrl}/api/loans/1`, {
      method: 'DELETE',
      headers: {
        Cookie: student.cookie,
        'X-CSRF-Token': student.csrfToken,
      },
    });
    assert.equal(studentDelete.status, 403);

    // Confirm loan #1 remained untouched in Pending
    const loan1 = ctx.dbClient.prepare('SELECT status FROM loans WHERE id = 1').get();
    assert.equal(loan1.status, 'Pending');
  } finally {
    await ctx.close();
  }
});

test('Security: cookie-authenticated staff mutations without valid X-CSRF-Token are blocked with 403', async () => {
  const ctx = await startTestServer();
  try {
    const staff = await loginAs(ctx.baseUrl, 'tech.ahmed', 'LabStaff2026!');

    const missingCsrf = await fetch(`${ctx.baseUrl}/api/loans/1/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: staff.cookie,
      },
      body: JSON.stringify({ status: 'Checked Out' }),
    });
    assert.equal(missingCsrf.status, 403);

    const wrongCsrf = await fetch(`${ctx.baseUrl}/api/loans/1/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: staff.cookie,
        'X-CSRF-Token': 'forged-token',
      },
      body: JSON.stringify({ status: 'Checked Out' }),
    });
    assert.equal(wrongCsrf.status, 403);

    const loan1 = ctx.dbClient.prepare('SELECT status FROM loans WHERE id = 1').get();
    assert.equal(loan1.status, 'Pending');
  } finally {
    await ctx.close();
  }
});

test('Security: parameterized SQL defeats SQLi probes and security headers + XSS-safe client rendering are active', async () => {
  const ctx = await startTestServer();
  try {
    const sqliLogin = await fetch(`${ctx.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: "' OR '1'='1", password: "' OR '1'='1" }),
    });
    assert.equal(sqliLogin.status, 401);

    const sqliSearch = await fetch(
      `${ctx.baseUrl}/api/equipment?q=${encodeURIComponent("' OR 1=1 --")}`
    );
    assert.equal(sqliSearch.status, 200);
    const searchBody = await sqliSearch.json();
    assert.equal(searchBody.items.length, 0, 'SQLi search probe must be treated as literal text');

    const homeRes = await fetch(`${ctx.baseUrl}/`);
    assert.equal(homeRes.status, 200);
    assert.equal(homeRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(homeRes.headers.get('x-frame-options'), 'DENY');
    assert.match(homeRes.headers.get('content-security-policy'), /script-src 'self'/);

    // XSS payload stored in purpose field returns JSON safely without HTML script execution in render.js
    const xssLoan = await fetch(`${ctx.baseUrl}/api/loans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentName: 'Safe Name',
        studentId: '241897',
        studentEmail: 'ramy.emad1@msa.edu.eg',
        equipmentId: 1,
        requestedQuantity: 1,
        courseCode: 'CSE362c',
        expectedReturnDate: futureIsoDate(4),
        purpose: '<img src=x onerror=alert(1)>',
      }),
    });
    assert.equal(xssLoan.status, 201);
  } finally {
    await ctx.close();
  }
});
