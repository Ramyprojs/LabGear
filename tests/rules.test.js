import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calendarDayDiff,
  evaluateLoanTransition,
  validateLoanRequestInput,
} from '../server/rules/loanRules.js';
import { getSummaryMetrics, getTrackerLoans } from '../public/js/state.js';

const sampleEquipment = {
  id: 1,
  name: 'ESP32-S3 DevKitC Microcontroller Kit',
  availableStock: 5,
  totalStock: 8,
};

const basePayload = {
  studentName: 'Ramy Emad Adel',
  studentId: '241897',
  studentEmail: 'ramy.emad1@msa.edu.eg',
  equipmentId: 1,
  requestedQuantity: 2,
  courseCode: 'CSE362c',
  expectedReturnDate: '2026-12-24',
};

test('calendarDayDiff computes exact whole day difference', () => {
  assert.equal(calendarDayDiff('2026-12-17', '2026-12-31'), 14);
  assert.equal(calendarDayDiff('2026-12-17', '2026-12-17'), 0);
  assert.equal(calendarDayDiff('2026-12-17', '2026-12-16'), -1);
});

test('validateLoanRequestInput allows exact 14-day maximum loan boundary and rejects 15 days', () => {
  const exact14 = validateLoanRequestInput(
    { ...basePayload, expectedReturnDate: '2026-12-31' },
    sampleEquipment,
    '2026-12-17'
  );
  assert.equal(exact14.missingFields.length, 0);
  assert.equal(exact14.validationErrors.length, 0, 'Exact 14-day loan window should be allowed');

  const over14 = validateLoanRequestInput(
    { ...basePayload, expectedReturnDate: '2027-01-01' },
    sampleEquipment,
    '2026-12-17'
  );
  assert.equal(over14.validationErrors.some((e) => e.field === 'expectedReturnDate'), true);
});

test('validateLoanRequestInput rejects past dates, bad student ID, bad email, and over-stock quantity', () => {
  const past = validateLoanRequestInput(
    { ...basePayload, expectedReturnDate: '2026-12-10' },
    sampleEquipment,
    '2026-12-17'
  );
  assert.equal(past.validationErrors.some((e) => e.field === 'expectedReturnDate'), true);

  const badId = validateLoanRequestInput(
    { ...basePayload, studentId: '24A9' },
    sampleEquipment,
    '2026-12-17'
  );
  assert.equal(badId.validationErrors.some((e) => e.field === 'studentId'), true);

  const badEmail = validateLoanRequestInput(
    { ...basePayload, studentEmail: 'student@gmail.com' },
    sampleEquipment,
    '2026-12-17'
  );
  assert.equal(badEmail.validationErrors.some((e) => e.field === 'studentEmail'), true);

  const overStock = validateLoanRequestInput(
    { ...basePayload, requestedQuantity: 6 },
    sampleEquipment,
    '2026-12-17'
  );
  assert.equal(overStock.validationErrors.some((e) => e.field === 'requestedQuantity'), true);
});

test('getSummaryMetrics sums availableStock units rather than counting catalog rows', () => {
  const metrics = getSummaryMetrics({
    catalog: [
      { id: 1, availableStock: 5 },
      { id: 2, availableStock: 3 },
      { id: 3, availableStock: 0 },
    ],
    allEquipment: [
      { id: 1, availableStock: 5 },
      { id: 2, availableStock: 3 },
      { id: 3, availableStock: 0 },
    ],
    loans: [
      { id: 10, status: 'Pending', requestedQuantity: 1 },
      { id: 11, status: 'Checked Out', requestedQuantity: 3 },
    ],
  });

  assert.equal(metrics.matchingItems, 3);
  assert.equal(metrics.totalAvailableUnits, 8);
  assert.equal(metrics.outOfStockItems, 1);
  assert.equal(metrics.pendingRequests, 1);
  assert.equal(metrics.currentlyLoanedUnits, 3);
});

test('getTrackerLoans filters by checked-out mode and studentId', () => {
  const sampleState = {
    allLoans: [
      { id: 1, studentId: '241897', status: 'Checked Out' },
      { id: 2, studentId: '241897', status: 'Pending' },
      { id: 3, studentId: '240919', status: 'Checked Out' },
    ],
    tracker: { mode: 'checked-out', studentId: '' },
  };
  assert.deepEqual(getTrackerLoans(sampleState).map((l) => l.id), [1, 3]);

  sampleState.tracker = { mode: 'mine', studentId: '241897' };
  assert.deepEqual(getTrackerLoans(sampleState).map((l) => l.id), [1, 2]);
});

test('evaluateLoanTransition enforces valid lifecycle and stock availability rules', () => {
  assert.deepEqual(evaluateLoanTransition('Pending', 'Checked Out', 2, 2), { ok: true });
  assert.deepEqual(evaluateLoanTransition('Pending', 'Rejected', 2, 0), { ok: true });
  assert.deepEqual(evaluateLoanTransition('Checked Out', 'Returned', 2, 0), { ok: true });

  const zeroStock = evaluateLoanTransition('Pending', 'Checked Out', 1, 0);
  assert.equal(zeroStock.ok, false);
  assert.equal(zeroStock.status, 409);

  const invalidRevert = evaluateLoanTransition('Returned', 'Checked Out', 1, 5);
  assert.equal(invalidRevert.ok, false);
  assert.equal(invalidRevert.status, 409);
});
