export const ALLOWED_CATEGORIES = [
  'Embedded Systems',
  'Electronics',
  'Networking',
  'Robotics',
];

export const ALLOWED_LOAN_STATUSES = [
  'Pending',
  'Checked Out',
  'Rejected',
  'Returned',
];

export const ALLOWED_TRANSITIONS = {
  Pending: ['Checked Out', 'Rejected'],
  'Checked Out': ['Returned'],
  Rejected: [],
  Returned: [],
};

export const MAX_LOAN_DAYS = 14;

/**
 * Computes whole calendar days between two YYYY-MM-DD strings (target - base).
 */
export function calendarDayDiff(baseDateStr, targetDateStr) {
  const baseMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(baseDateStr || '').trim());
  const targetMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(targetDateStr || '').trim());
  if (!baseMatch || !targetMatch) {
    return null;
  }
  const baseUtc = Date.UTC(Number(baseMatch[1]), Number(baseMatch[2]) - 1, Number(baseMatch[3]));
  const targetUtc = Date.UTC(Number(targetMatch[1]), Number(targetMatch[2]) - 1, Number(targetMatch[3]));
  return Math.round((targetUtc - baseUtc) / 86_400_000);
}

/**
 * Validates a loan creation payload against structural and domain rules.
 * Returns { missingFields: string[], validationErrors: { field: string, message: string }[] }.
 */
export function validateLoanRequestInput(payload, equipment, todayDateStr) {
  const body = payload && typeof payload === 'object' ? payload : {};
  const missingFields = [];
  const validationErrors = [];

  const studentName = String(body.studentName ?? '').trim();
  const studentId = String(body.studentId ?? '').trim();
  const studentEmail = String(body.studentEmail ?? '').trim();
  const equipmentIdRaw = body.equipmentId;
  const requestedQuantityRaw = body.requestedQuantity;
  const courseCode = String(body.courseCode ?? '').trim();
  const expectedReturnDate = String(body.expectedReturnDate ?? '').trim();

  if (!studentName) missingFields.push('studentName');
  if (!studentId) missingFields.push('studentId');
  if (!studentEmail) missingFields.push('studentEmail');
  if (equipmentIdRaw === undefined || equipmentIdRaw === null || String(equipmentIdRaw).trim() === '') {
    missingFields.push('equipmentId');
  }
  if (
    requestedQuantityRaw === undefined ||
    requestedQuantityRaw === null ||
    String(requestedQuantityRaw).trim() === ''
  ) {
    missingFields.push('requestedQuantity');
  }
  if (!courseCode) missingFields.push('courseCode');
  if (!expectedReturnDate) missingFields.push('expectedReturnDate');

  if (missingFields.length > 0) {
    return { missingFields, validationErrors };
  }

  if (studentName.length < 3 || studentName.length > 100) {
    validationErrors.push({
      field: 'studentName',
      message: 'Full name must be between 3 and 100 characters.',
    });
  }

  if (!/^\d{6}$/.test(studentId)) {
    validationErrors.push({
      field: 'studentId',
      message: 'Student ID must be exactly 6 numeric digits (e.g., 241897).',
    });
  }

  if (!/^[^\s@]+@msa\.edu\.eg$/i.test(studentEmail)) {
    validationErrors.push({
      field: 'studentEmail',
      message: 'University email must be a valid @msa.edu.eg address.',
    });
  }

  if (!/^[A-Za-z]{2,6}\d{3}[A-Za-z]?$/.test(courseCode)) {
    validationErrors.push({
      field: 'courseCode',
      message: 'Course code must follow university format (e.g., CSE362c).',
    });
  }

  const quantity = Number(requestedQuantityRaw);
  if (!Number.isInteger(quantity) || quantity < 1) {
    validationErrors.push({
      field: 'requestedQuantity',
      message: 'Requested quantity must be a positive integer of at least 1.',
    });
  } else if (equipment && quantity > equipment.availableStock) {
    validationErrors.push({
      field: 'requestedQuantity',
      message: `Requested quantity (${quantity}) exceeds available stock (${equipment.availableStock}).`,
    });
  }

  const diffDays = calendarDayDiff(todayDateStr, expectedReturnDate);
  if (diffDays === null) {
    validationErrors.push({
      field: 'expectedReturnDate',
      message: 'Expected return date must use YYYY-MM-DD format.',
    });
  } else if (diffDays < 1) {
    validationErrors.push({
      field: 'expectedReturnDate',
      message: 'Expected return date must be in the future (at least 1 day from today).',
    });
  } else if (diffDays >= MAX_LOAN_DAYS) {
    // M2 defect: rejects exact 14-day boundary (should allow <= 14 days, i.e., diffDays > MAX_LOAN_DAYS)
    validationErrors.push({
      field: 'expectedReturnDate',
      message: `Expected return date must be within a maximum ${MAX_LOAN_DAYS}-day loan window.`,
    });
  }

  return { missingFields, validationErrors };
}

/**
 * Checks whether transitioning a loan from currentStatus to nextStatus is permitted
 * and whether availableStock supports the checkout.
 */
export function evaluateLoanTransition(currentStatus, nextStatus, requestedQuantity, availableStock) {
  if (!ALLOWED_LOAN_STATUSES.includes(nextStatus)) {
    return { ok: false, status: 422, code: 'INVALID_STATUS', message: `Unsupported status: ${nextStatus}` };
  }
  const allowedNext = ALLOWED_TRANSITIONS[currentStatus] || [];
  if (!allowedNext.includes(nextStatus)) {
    return {
      ok: false,
      status: 409,
      code: 'INVALID_TRANSITION',
      message: `Cannot transition loan from "${currentStatus}" to "${nextStatus}".`,
    };
  }
  if (nextStatus === 'Checked Out' && availableStock < requestedQuantity) {
    return {
      ok: false,
      status: 409,
      code: 'INSUFFICIENT_STOCK',
      message: `Insufficient stock to check out ${requestedQuantity} unit(s); only ${availableStock} available.`,
    };
  }
  return { ok: true };
}
