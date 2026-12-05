'use strict';

const { sanitizeText, containsDangerousMarkup } = require('./security');

const VALID_CATEGORIES = ['Embedded Systems', 'Electronics', 'Networking', 'Robotics'];
const VALID_CONDITIONS = ['Operational', 'Calibration Due', 'Maintenance'];
const VALID_LOAN_STATUSES = ['Pending', 'Checked Out', 'Rejected', 'Returned'];

const ALLOWED_TRANSITIONS = {
  Pending: ['Checked Out', 'Rejected'],
  'Checked Out': ['Returned'],
  Rejected: [],
  Returned: []
};

const STUDENT_ID_REGEX = /^\d{6}$/;
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const COURSE_CODE_REGEX = /^[A-Za-z]{2,6}[- ]?\d{3}[A-Za-z0-9]?$/;
const EQUIPMENT_CODE_REGEX = /^[A-Z]{2,5}-\d{3,4}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MAX_LOAN_WINDOW_DAYS = 14;

function getLocalIsoDateString(referenceDate = new Date()) {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const day = String(referenceDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseStrictIsoDate(dateStr) {
  if (!ISO_DATE_REGEX.test(dateStr)) {
    return null;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  if (
    utc.getUTCFullYear() !== y ||
    utc.getUTCMonth() !== m - 1 ||
    utc.getUTCDate() !== d
  ) {
    return null;
  }
  return utc;
}

function validateLoanSubmission(payload, referenceDate = new Date()) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      ok: false,
      status: 400,
      error: 'BadRequest',
      code: 'INVALID_JSON_OBJECT',
      message: 'Request body must be a structured JSON object.',
      details: []
    };
  }

  const rawStrings = [
    payload.studentName,
    payload.studentId,
    payload.universityEmail,
    payload.courseCode,
    payload.expectedReturnDate,
    payload.purpose
  ];
  if (rawStrings.some((val) => typeof val === 'string' && containsDangerousMarkup(val))) {
    return {
      ok: false,
      status: 400,
      error: 'BadRequest',
      code: 'UNSAFE_INPUT',
      message: 'Executable HTML/script content is not permitted in form fields.',
      details: [{ field: 'payload', message: 'Unsafe markup or script pattern detected.' }]
    };
  }

  const studentName = sanitizeText(payload.studentName, 100);
  const studentId = sanitizeText(payload.studentId, 20);
  const universityEmail = sanitizeText(payload.universityEmail, 120).toLowerCase();
  const courseCode = sanitizeText(payload.courseCode, 20).replace(/\s+/g, '');
  const expectedReturnDate = sanitizeText(payload.expectedReturnDate, 20);
  const purpose = sanitizeText(payload.purpose || '', 300);
  const rawEquipmentId = payload.equipmentId;
  const rawQuantity = payload.quantity;

  const missingFields = [];
  if (rawEquipmentId === undefined || rawEquipmentId === null || String(rawEquipmentId).trim() === '') {
    missingFields.push({ field: 'equipmentId', message: 'Equipment item selection is required.' });
  }
  if (!studentName) {
    missingFields.push({ field: 'studentName', message: 'Full Name is required.' });
  }
  if (!studentId) {
    missingFields.push({ field: 'studentId', message: 'Student ID is required.' });
  }
  if (!universityEmail) {
    missingFields.push({ field: 'universityEmail', message: 'University Email is required.' });
  }
  if (!courseCode) {
    missingFields.push({ field: 'courseCode', message: 'Course Code is required.' });
  }
  if (rawQuantity === undefined || rawQuantity === null || String(rawQuantity).trim() === '') {
    missingFields.push({ field: 'quantity', message: 'Requested Quantity is required.' });
  }
  if (!expectedReturnDate) {
    missingFields.push({ field: 'expectedReturnDate', message: 'Expected Return Date is required.' });
  }

  if (missingFields.length > 0) {
    return {
      ok: false,
      status: 400,
      error: 'BadRequest',
      code: 'MISSING_REQUIRED_FIELDS',
      message: 'One or more required loan fields are missing.',
      details: missingFields
    };
  }

  const validationErrors = [];

  const equipmentId = Number(rawEquipmentId);
  if (!Number.isInteger(equipmentId) || equipmentId <= 0) {
    validationErrors.push({
      field: 'equipmentId',
      message: 'Equipment ID must be a positive integer.'
    });
  }

  if (studentName.length < 3) {
    validationErrors.push({
      field: 'studentName',
      message: 'Full Name must be at least 3 characters long.'
    });
  }

  if (!STUDENT_ID_REGEX.test(studentId)) {
    validationErrors.push({
      field: 'studentId',
      message: 'Student ID must be an exact 6-digit university ID (e.g., 241897).'
    });
  }

  if (!EMAIL_REGEX.test(universityEmail)) {
    validationErrors.push({
      field: 'universityEmail',
      message: 'Enter a valid university email address (e.g., name@msa.edu.eg).'
    });
  }

  if (!COURSE_CODE_REGEX.test(courseCode)) {
    validationErrors.push({
      field: 'courseCode',
      message: 'Course Code must match standard department format (e.g., CSE362c or CSE5531).'
    });
  }

  const quantity = Number(rawQuantity);
  if (!Number.isInteger(quantity) || quantity < 1) {
    validationErrors.push({
      field: 'quantity',
      message: 'Requested Quantity must be a whole number of at least 1.'
    });
  }

  const parsedReturnDate = parseStrictIsoDate(expectedReturnDate);
  const todayIso = getLocalIsoDateString(referenceDate);
  const parsedToday = parseStrictIsoDate(todayIso);

  if (!parsedReturnDate) {
    validationErrors.push({
      field: 'expectedReturnDate',
      message: 'Expected Return Date must be a valid calendar date in YYYY-MM-DD format.'
    });
  } else {
    const diffDays = Math.round((parsedReturnDate.getTime() - parsedToday.getTime()) / (24 * 60 * 60 * 1000));
    if (diffDays <= 0) {
      validationErrors.push({
        field: 'expectedReturnDate',
        message: 'Expected Return Date must be in the future (at least tomorrow).'
      });
    } else if (diffDays > MAX_LOAN_WINDOW_DAYS) {
      validationErrors.push({
        field: 'expectedReturnDate',
        message: `Expected Return Date must be within the maximum ${MAX_LOAN_WINDOW_DAYS}-day borrowing window.`
      });
    }
  }

  if (validationErrors.length > 0) {
    return {
      ok: false,
      status: 422,
      error: 'ValidationError',
      code: 'INVALID_FIELD_VALUES',
      message: validationErrors[0].message,
      details: validationErrors
    };
  }

  return {
    ok: true,
    data: {
      equipmentId,
      studentName,
      studentId,
      universityEmail,
      courseCode,
      quantity,
      expectedReturnDate,
      purpose
    }
  };
}

function validateStatusUpdatePayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      ok: false,
      status: 400,
      error: 'BadRequest',
      code: 'INVALID_JSON_OBJECT',
      message: 'Status update body must be a JSON object.'
    };
  }

  if (typeof payload.staffNote === 'string' && containsDangerousMarkup(payload.staffNote)) {
    return {
      ok: false,
      status: 400,
      error: 'BadRequest',
      code: 'UNSAFE_INPUT',
      message: 'Staff handover note contains disallowed HTML/script markup.'
    };
  }

  const status = sanitizeText(payload.status, 30);
  const staffNote = sanitizeText(payload.staffNote || '', 300);

  if (!status) {
    return {
      ok: false,
      status: 400,
      error: 'BadRequest',
      code: 'MISSING_STATUS',
      message: 'Target loan status is required.'
    };
  }

  if (!VALID_LOAN_STATUSES.includes(status)) {
    return {
      ok: false,
      status: 422,
      error: 'ValidationError',
      code: 'UNKNOWN_STATUS',
      message: `Status must be one of: ${VALID_LOAN_STATUSES.join(', ')}.`
    };
  }

  return { ok: true, data: { status, staffNote } };
}

function isTransitionAllowed(currentStatus, nextStatus) {
  const allowed = ALLOWED_TRANSITIONS[currentStatus] || [];
  return allowed.includes(nextStatus);
}

function validateEquipmentPayload(payload, { partial = false } = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      ok: false,
      status: 400,
      error: 'BadRequest',
      code: 'INVALID_JSON_OBJECT',
      message: 'Equipment payload must be a JSON object.'
    };
  }

  for (const key of ['code', 'name', 'category', 'labRoom', 'specs', 'description', 'conditionStatus']) {
    if (typeof payload[key] === 'string' && containsDangerousMarkup(payload[key])) {
      return {
        ok: false,
        status: 400,
        error: 'BadRequest',
        code: 'UNSAFE_INPUT',
        message: `Field '${key}' contains disallowed script/HTML markup.`
      };
    }
  }

  const errors = [];
  const data = {};

  if (!partial || payload.code !== undefined) {
    const code = sanitizeText(payload.code, 20).toUpperCase();
    if (!code) {
      errors.push({ field: 'code', message: 'Equipment code is required (e.g., EMB-005).' });
    } else if (!EQUIPMENT_CODE_REGEX.test(code)) {
      errors.push({ field: 'code', message: 'Equipment code must match pattern ABC-001.' });
    } else {
      data.code = code;
    }
  }

  if (!partial || payload.name !== undefined) {
    const name = sanitizeText(payload.name, 120);
    if (!name || name.length < 3) {
      errors.push({ field: 'name', message: 'Equipment name must be at least 3 characters.' });
    } else {
      data.name = name;
    }
  }

  if (!partial || payload.category !== undefined) {
    const category = sanitizeText(payload.category, 50);
    if (!VALID_CATEGORIES.includes(category)) {
      errors.push({
        field: 'category',
        message: `Category must be one of: ${VALID_CATEGORIES.join(', ')}.`
      });
    } else {
      data.category = category;
    }
  }

  if (!partial || payload.labRoom !== undefined) {
    const labRoom = sanitizeText(payload.labRoom, 40);
    if (!labRoom) {
      errors.push({ field: 'labRoom', message: 'Lab room location is required (e.g., Lab B204).' });
    } else {
      data.labRoom = labRoom;
    }
  }

  if (!partial || payload.specs !== undefined) {
    const specs = sanitizeText(payload.specs, 300);
    if (!specs) {
      errors.push({ field: 'specs', message: 'Technical specifications are required.' });
    } else {
      data.specs = specs;
    }
  }

  if (!partial || payload.description !== undefined) {
    const description = sanitizeText(payload.description, 500);
    if (!description) {
      errors.push({ field: 'description', message: 'Equipment description is required.' });
    } else {
      data.description = description;
    }
  }

  if (!partial || payload.conditionStatus !== undefined) {
    const conditionStatus = sanitizeText(payload.conditionStatus || 'Operational', 40);
    if (!VALID_CONDITIONS.includes(conditionStatus)) {
      errors.push({
        field: 'conditionStatus',
        message: `Condition status must be one of: ${VALID_CONDITIONS.join(', ')}.`
      });
    } else {
      data.conditionStatus = conditionStatus;
    }
  }

  if (!partial || payload.totalStock !== undefined) {
    const totalStock = Number(payload.totalStock);
    if (!Number.isInteger(totalStock) || totalStock < 0) {
      errors.push({ field: 'totalStock', message: 'Total stock must be a non-negative integer.' });
    } else {
      data.totalStock = totalStock;
    }
  }

  if (!partial || payload.availableStock !== undefined) {
    const availableStock =
      payload.availableStock === undefined && !partial ? data.totalStock : Number(payload.availableStock);
    if (!Number.isInteger(availableStock) || availableStock < 0) {
      errors.push({ field: 'availableStock', message: 'Available stock must be a non-negative integer.' });
    } else {
      data.availableStock = availableStock;
    }
  }

  if (
    data.totalStock !== undefined &&
    data.availableStock !== undefined &&
    data.availableStock > data.totalStock
  ) {
    errors.push({
      field: 'availableStock',
      message: 'Available stock cannot exceed total stock.'
    });
  }

  if (errors.length > 0) {
    const missingRequired = !partial && errors.some((e) => e.message.includes('is required'));
    return {
      ok: false,
      status: missingRequired ? 400 : 422,
      error: missingRequired ? 'BadRequest' : 'ValidationError',
      code: missingRequired ? 'MISSING_REQUIRED_FIELDS' : 'INVALID_EQUIPMENT_DATA',
      message: errors[0].message,
      details: errors
    };
  }

  return { ok: true, data };
}

module.exports = {
  VALID_CATEGORIES,
  VALID_CONDITIONS,
  VALID_LOAN_STATUSES,
  ALLOWED_TRANSITIONS,
  MAX_LOAN_WINDOW_DAYS,
  getLocalIsoDateString,
  validateLoanSubmission,
  validateStatusUpdatePayload,
  isTransitionAllowed,
  validateEquipmentPayload
};
