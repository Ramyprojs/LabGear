import { ALLOWED_CATEGORIES } from './loanRules.js';

export function validateEquipmentInput(payload, { isUpdate = false } = {}) {
  const body = payload && typeof payload === 'object' ? payload : {};
  const missingFields = [];
  const validationErrors = [];

  if (!isUpdate) {
    if (!String(body.code ?? '').trim()) missingFields.push('code');
    if (!String(body.name ?? '').trim()) missingFields.push('name');
    if (!String(body.category ?? '').trim()) missingFields.push('category');
    if (!String(body.labRoom ?? '').trim()) missingFields.push('labRoom');
    if (!String(body.specs ?? '').trim()) missingFields.push('specs');
    if (body.totalStock === undefined || body.totalStock === null || String(body.totalStock).trim() === '') {
      missingFields.push('totalStock');
    }
    if (missingFields.length > 0) {
      return { missingFields, validationErrors };
    }
  }

  if (body.code !== undefined) {
    const code = String(body.code).trim();
    if (!/^[A-Za-z0-9-]{3,24}$/.test(code)) {
      validationErrors.push({
        field: 'code',
        message: 'Asset code must be 3-24 alphanumeric/hyphen characters.',
      });
    }
  }

  if (body.name !== undefined) {
    const name = String(body.name).trim();
    if (name.length < 3 || name.length > 120) {
      validationErrors.push({
        field: 'name',
        message: 'Equipment name must be between 3 and 120 characters.',
      });
    }
  }

  if (body.category !== undefined && !ALLOWED_CATEGORIES.includes(String(body.category).trim())) {
    validationErrors.push({
      field: 'category',
      message: `Category must be one of: ${ALLOWED_CATEGORIES.join(', ')}.`,
    });
  }

  if (body.labRoom !== undefined) {
    const labRoom = String(body.labRoom).trim();
    if (labRoom.length < 2 || labRoom.length > 40) {
      validationErrors.push({
        field: 'labRoom',
        message: 'Lab room must be between 2 and 40 characters.',
      });
    }
  }

  if (body.specs !== undefined) {
    const specs = String(body.specs).trim();
    if (specs.length < 5 || specs.length > 400) {
      validationErrors.push({
        field: 'specs',
        message: 'Technical specifications must be between 5 and 400 characters.',
      });
    }
  }

  if (body.totalStock !== undefined) {
    const totalStock = Number(body.totalStock);
    if (!Number.isInteger(totalStock) || totalStock < 0 || totalStock > 1000) {
      validationErrors.push({
        field: 'totalStock',
        message: 'Total stock must be a whole integer between 0 and 1000.',
      });
    }
  }

  if (body.availableStock !== undefined) {
    const availableStock = Number(body.availableStock);
    if (!Number.isInteger(availableStock) || availableStock < 0 || availableStock > 1000) {
      validationErrors.push({
        field: 'availableStock',
        message: 'Available stock must be a whole integer between 0 and 1000.',
      });
    }
  }

  return { missingFields, validationErrors };
}
