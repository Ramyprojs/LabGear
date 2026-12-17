import crypto from 'node:crypto';
import { evaluateLoanTransition, validateLoanRequestInput } from '../rules/loanRules.js';
import { validateEquipmentInput } from '../rules/equipmentRules.js';
import { AppError } from '../utils/errors.js';
import { verifyPassword } from '../utils/password.js';

function sanitizeText(value, maxLength = 250) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

export function createLabGearService(repo, { getToday = todayIsoDate } = {}) {
  return {
    authenticate(username, password) {
      const cleanUser = sanitizeText(username, 64);
      const cleanPass = String(password ?? '');
      if (!cleanUser || !cleanPass) {
        throw new AppError(400, 'MISSING_CREDENTIALS', 'Username and password are required.');
      }
      const user = repo.findUserByUsername(cleanUser);
      if (!user || !verifyPassword(cleanPass, user.password_hash)) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid username or password.');
      }

      const token = crypto.randomBytes(32).toString('hex');
      const csrfToken = crypto.randomBytes(24).toString('hex');
      const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();

      repo.createSession({
        token,
        userId: user.id,
        csrfToken,
        expiresAt,
      });

      return {
        token,
        csrfToken,
        expiresAt,
        user: {
          id: user.id,
          username: user.username,
          displayName: user.display_name,
          role: user.role,
          studentId: user.student_id || '',
          email: user.email || '',
        },
      };
    },

    getSession(token) {
      return repo.findSessionByToken(token);
    },

    logout(token) {
      repo.deleteSession(token);
    },

    listEquipment(filters) {
      return repo.listEquipment(filters);
    },

    getEquipmentById(id) {
      const numericId = Number(id);
      if (!Number.isInteger(numericId) || numericId <= 0) {
        throw new AppError(400, 'INVALID_EQUIPMENT_ID', 'Equipment ID must be a positive integer.');
      }
      const item = repo.findEquipmentById(numericId);
      if (!item) {
        throw new AppError(404, 'EQUIPMENT_NOT_FOUND', `Equipment item #${numericId} was not found.`);
      }
      return item;
    },

    createEquipment(payload) {
      const { missingFields, validationErrors } = validateEquipmentInput(payload, { isUpdate: false });
      if (missingFields.length > 0) {
        throw new AppError(
          400,
          'MISSING_FIELDS',
          `Missing required fields: ${missingFields.join(', ')}.`,
          missingFields.map((field) => ({ field, message: `${field} is required.` }))
        );
      }
      if (validationErrors.length > 0) {
        throw new AppError(422, 'VALIDATION_ERROR', 'Equipment validation failed.', validationErrors);
      }

      const cleanCode = sanitizeText(payload.code, 24).toUpperCase();
      if (repo.findEquipmentByCode(cleanCode)) {
        throw new AppError(409, 'DUPLICATE_CODE', `Asset code "${cleanCode}" already exists.`);
      }

      return repo.createEquipment({
        code: cleanCode,
        name: sanitizeText(payload.name, 120),
        category: sanitizeText(payload.category, 40),
        labRoom: sanitizeText(payload.labRoom, 40),
        specs: sanitizeText(payload.specs, 400),
        totalStock: Number(payload.totalStock),
      });
    },

    updateEquipment(id, payload) {
      const existing = this.getEquipmentById(id);
      const { validationErrors } = validateEquipmentInput(payload, { isUpdate: true });
      if (validationErrors.length > 0) {
        throw new AppError(422, 'VALIDATION_ERROR', 'Equipment update validation failed.', validationErrors);
      }

      const updates = {};
      if (payload.code !== undefined) {
        const cleanCode = sanitizeText(payload.code, 24).toUpperCase();
        const conflict = repo.findEquipmentByCode(cleanCode);
        if (conflict && conflict.id !== existing.id) {
          throw new AppError(409, 'DUPLICATE_CODE', `Asset code "${cleanCode}" already exists.`);
        }
        updates.code = cleanCode;
      }
      if (payload.name !== undefined) updates.name = sanitizeText(payload.name, 120);
      if (payload.category !== undefined) updates.category = sanitizeText(payload.category, 40);
      if (payload.labRoom !== undefined) updates.labRoom = sanitizeText(payload.labRoom, 40);
      if (payload.specs !== undefined) updates.specs = sanitizeText(payload.specs, 400);

      if (payload.totalStock !== undefined) {
        const newTotal = Number(payload.totalStock);
        const checkedOutUnits = repo.countCheckedOutUnitsForEquipment(existing.id);
        if (newTotal < checkedOutUnits) {
          throw new AppError(
            409,
            'STOCK_BELOW_CHECKED_OUT',
            `Cannot reduce total stock to ${newTotal} while ${checkedOutUnits} unit(s) are Checked Out.`
          );
        }
        updates.totalStock = newTotal;
        updates.availableStock =
          payload.availableStock !== undefined
            ? Math.min(Number(payload.availableStock), newTotal)
            : newTotal - checkedOutUnits;
      } else if (payload.availableStock !== undefined) {
        const nextAvail = Number(payload.availableStock);
        if (nextAvail > existing.totalStock) {
          throw new AppError(
            422,
            'VALIDATION_ERROR',
            `Available stock (${nextAvail}) cannot exceed total stock (${existing.totalStock}).`
          );
        }
        updates.availableStock = nextAvail;
      }

      return repo.updateEquipment(existing.id, updates);
    },

    deleteEquipment(id) {
      const existing = this.getEquipmentById(id);
      const linkedLoans = repo.countLoansForEquipment(existing.id);
      if (linkedLoans > 0) {
        throw new AppError(
          409,
          'EQUIPMENT_IN_USE',
          `Cannot delete "${existing.name}" because ${linkedLoans} loan record(s) reference it.`
        );
      }
      repo.deleteEquipment(existing.id);
      return { deletedId: existing.id };
    },

    listLoans(filters) {
      return repo.listLoans(filters);
    },

    getLoanById(id) {
      const numericId = Number(id);
      if (!Number.isInteger(numericId) || numericId <= 0) {
        throw new AppError(400, 'INVALID_LOAN_ID', 'Loan ID must be a positive integer.');
      }
      const loan = repo.findLoanById(numericId);
      if (!loan) {
        throw new AppError(404, 'LOAN_NOT_FOUND', `Loan #${numericId} was not found.`);
      }
      return loan;
    },

    createLoan(payload) {
      const body = payload && typeof payload === 'object' ? payload : {};
      const equipmentId = Number(body.equipmentId);
      const equipment =
        Number.isInteger(equipmentId) && equipmentId > 0 ? repo.findEquipmentById(equipmentId) : null;

      const { missingFields, validationErrors } = validateLoanRequestInput(body, equipment, getToday());

      if (missingFields.length > 0) {
        throw new AppError(
          400,
          'MISSING_FIELDS',
          `Missing required loan fields: ${missingFields.join(', ')}.`,
          missingFields.map((field) => ({ field, message: `${field} is required.` }))
        );
      }

      if (!Number.isInteger(equipmentId) || equipmentId <= 0) {
        throw new AppError(422, 'VALIDATION_ERROR', 'Invalid equipment selection.', [
          { field: 'equipmentId', message: 'Equipment ID must be a valid positive integer.' },
        ]);
      }

      if (!equipment) {
        throw new AppError(404, 'EQUIPMENT_NOT_FOUND', `Equipment item #${equipmentId} was not found.`);
      }

      if (validationErrors.length > 0) {
        throw new AppError(
          422,
          'VALIDATION_ERROR',
          validationErrors[0].message,
          validationErrors
        );
      }

      return repo.createLoan({
        studentName: sanitizeText(body.studentName, 100),
        studentId: sanitizeText(body.studentId, 6),
        studentEmail: sanitizeText(body.studentEmail, 120).toLowerCase(),
        equipmentId: equipment.id,
        requestedQuantity: Number(body.requestedQuantity),
        courseCode: sanitizeText(body.courseCode, 20).toUpperCase(),
        expectedReturnDate: sanitizeText(body.expectedReturnDate, 10),
        purpose: sanitizeText(body.purpose, 240),
      });
    },

    transitionLoanStatus(loanId, { status, staffNote = '' }, actor) {
      const numericId = Number(loanId);
      if (!Number.isInteger(numericId) || numericId <= 0) {
        throw new AppError(400, 'INVALID_LOAN_ID', 'Loan ID must be a positive integer.');
      }

      const nextStatus = sanitizeText(status, 30);
      if (!nextStatus) {
        throw new AppError(400, 'MISSING_STATUS', 'Target loan status is required.');
      }

      const cleanNote = sanitizeText(staffNote, 240);
      const reviewer = actor?.username || 'staff';

      return repo.runImmediateTransaction(() => {
        const loan = repo.findLoanById(numericId);
        if (!loan) {
          throw new AppError(404, 'LOAN_NOT_FOUND', `Loan #${numericId} was not found.`);
        }

        const equipment = repo.findEquipmentById(loan.equipmentId);
        if (!equipment) {
          throw new AppError(404, 'EQUIPMENT_NOT_FOUND', `Equipment #${loan.equipmentId} was not found.`);
        }

        const check = evaluateLoanTransition(
          loan.status,
          nextStatus,
          loan.requestedQuantity,
          equipment.availableStock
        );
        if (!check.ok) {
          throw new AppError(check.status, check.code, check.message);
        }

        let updatedEquipment = equipment;
        if (loan.status === 'Pending' && nextStatus === 'Checked Out') {
          updatedEquipment = repo.adjustEquipmentAvailableStock(equipment.id, -loan.requestedQuantity);
        } else if (loan.status === 'Checked Out' && nextStatus === 'Returned') {
          updatedEquipment = repo.adjustEquipmentAvailableStock(equipment.id, loan.requestedQuantity);
        }

        const updatedLoan = repo.updateLoanStatus(loan.id, {
          status: nextStatus,
          staffNote: cleanNote || loan.staffNote,
          reviewedBy: reviewer,
        });

        return { loan: updatedLoan, equipment: updatedEquipment };
      });
    },

    deleteLoan(loanId) {
      const numericId = Number(loanId);
      if (!Number.isInteger(numericId) || numericId <= 0) {
        throw new AppError(400, 'INVALID_LOAN_ID', 'Loan ID must be a positive integer.');
      }

      return repo.runImmediateTransaction(() => {
        const loan = repo.findLoanById(numericId);
        if (!loan) {
          throw new AppError(404, 'LOAN_NOT_FOUND', `Loan #${numericId} was not found.`);
        }
        if (loan.status === 'Checked Out') {
          repo.adjustEquipmentAvailableStock(loan.equipmentId, loan.requestedQuantity);
        }
        repo.deleteLoan(loan.id);
        return { deletedId: loan.id, restoredStock: loan.status === 'Checked Out' };
      });
    },
  };
}
