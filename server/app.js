'use strict';

const path = require('path');
const express = require('express');
const { createDatabaseConnection } = require('./db');
const {
  sanitizeText,
  verifyPassword,
  createSession,
  securityHeadersMiddleware,
  requireAuth,
  requireStaff
} = require('./security');
const {
  VALID_LOAN_STATUSES,
  validateLoanSubmission,
  validateStatusUpdatePayload,
  isTransitionAllowed,
  validateEquipmentPayload
} = require('./validation');

function escapeLikePattern(str) {
  return str.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

const LOAN_SELECT_SQL = `
  SELECT
    l.id,
    l.equipment_id,
    e.code AS equipment_code,
    e.name AS equipment_name,
    e.category AS equipment_category,
    e.lab_room,
    e.available_stock AS equipment_available_stock,
    e.total_stock AS equipment_total_stock,
    l.student_name,
    l.student_id,
    l.university_email,
    l.course_code,
    l.quantity,
    l.expected_return_date,
    l.purpose,
    l.status,
    l.staff_note,
    l.reviewed_by,
    l.created_at,
    l.updated_at
  FROM loans l
  JOIN equipment e ON e.id = l.equipment_id
`;

function createApp({ dbPath } = {}) {
  const db = createDatabaseConnection(dbPath);
  const app = express();

  app.disable('x-powered-by');
  app.use(securityHeadersMiddleware);
  app.use(express.json({ limit: '32kb' }));

  const publicDir = path.resolve(__dirname, '..', 'public');
  app.use(express.static(publicDir));

  // Health & operational stats endpoint
  app.get('/api/health', (_req, res) => {
    const equipmentStats = db
      .prepare(
        `SELECT
           COUNT(*) AS totalItems,
           COALESCE(SUM(total_stock), 0) AS totalUnits,
           COALESCE(SUM(available_stock), 0) AS availableUnits,
           SUM(CASE WHEN available_stock > 0 THEN 1 ELSE 0 END) AS inStockItems
         FROM equipment`
      )
      .get();
    const loanStats = db
      .prepare(
        `SELECT
           COUNT(*) AS totalLoans,
           SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pendingCount,
           SUM(CASE WHEN status = 'Checked Out' THEN 1 ELSE 0 END) AS checkedOutCount,
           SUM(CASE WHEN status = 'Returned' THEN 1 ELSE 0 END) AS returnedCount,
           SUM(CASE WHEN status = 'Rejected' THEN 1 ELSE 0 END) AS rejectedCount
         FROM loans`
      )
      .get();

    res.status(200).json({
      status: 'ok',
      service: 'LabGear Hub ServiceHub API',
      timestamp: new Date().toISOString(),
      stats: {
        equipment: equipmentStats,
        loans: loanStats
      }
    });
  });

  // Authentication Endpoints
  app.post('/api/auth/login', (req, res) => {
    const body = req.body || {};
    const username = sanitizeText(body.username, 60);
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username || !password) {
      return res.status(400).json({
        error: 'BadRequest',
        code: 'MISSING_CREDENTIALS',
        message: 'Both username and password are required.'
      });
    }

    const userRow = db
      .prepare(
        'SELECT id, username, full_name, email, role, password_salt, password_hash FROM staff_users WHERE username = ?'
      )
      .get(username);

    if (!userRow || !verifyPassword(password, userRow.password_salt, userRow.password_hash)) {
      return res.status(401).json({
        error: 'Unauthorized',
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid username or password.'
      });
    }

    const session = createSession(db, userRow.id);
    return res.status(200).json({
      token: session.token,
      expiresAt: session.expiresAt,
      user: {
        id: userRow.id,
        username: userRow.username,
        fullName: userRow.full_name,
        email: userRow.email,
        role: userRow.role
      }
    });
  });

  app.get('/api/auth/me', requireAuth(db), (req, res) => {
    res.status(200).json({
      user: {
        id: req.user.id,
        username: req.user.username,
        fullName: req.user.fullName,
        email: req.user.email,
        role: req.user.role
      }
    });
  });

  app.post('/api/auth/logout', requireAuth(db), (req, res) => {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(req.user.tokenHash);
    res.status(200).json({ message: 'Session terminated successfully.' });
  });

  // J1: Equipment Catalog Discovery & Staff Equipment CRUD
  app.get('/api/equipment', (req, res) => {
    const q = sanitizeText(req.query.q || '', 100);
    const category = sanitizeText(req.query.category || '', 60);
    const inStockParam = String(req.query.inStock || '').toLowerCase();
    const inStockOnly = inStockParam === 'true' || inStockParam === '1';

    const whereClauses = [];
    const params = {};

    if (category && category.toLowerCase() !== 'all') {
      whereClauses.push('(LOWER(category) = LOWER(@category) OR LOWER(category) LIKE LOWER(@categoryPrefix) ESCAPE \'\\\')');
      params.category = category;
      params.categoryPrefix = `${escapeLikePattern(category)}%`;
    }

    if (inStockOnly) {
      whereClauses.push('available_stock > 0');
    }

    if (q) {
      whereClauses.push(
        `(LOWER(name) LIKE LOWER(@search) ESCAPE '\\'
          OR LOWER(code) LIKE LOWER(@search) ESCAPE '\\'
          OR LOWER(specs) LIKE LOWER(@search) ESCAPE '\\'
          OR LOWER(lab_room) LIKE LOWER(@search) ESCAPE '\\'
          OR LOWER(description) LIKE LOWER(@search) ESCAPE '\\')`
      );
      params.search = `%${escapeLikePattern(q)}%`;
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const items = db
      .prepare(
        `SELECT
           id, code, name, category, lab_room, specs, description,
           condition_status, total_stock, available_stock, created_at, updated_at
         FROM equipment
         ${whereSql}
         ORDER BY category ASC, code ASC`
      )
      .all(params);

    return res.status(200).json(items);
  });

  app.get('/api/equipment/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        error: 'BadRequest',
        code: 'INVALID_ID',
        message: 'Equipment ID must be a positive integer.'
      });
    }

    const item = db
      .prepare(
        `SELECT
           id, code, name, category, lab_room, specs, description,
           condition_status, total_stock, available_stock, created_at, updated_at
         FROM equipment
         WHERE id = ?`
      )
      .get(id);

    if (!item) {
      return res.status(404).json({
        error: 'NotFound',
        code: 'EQUIPMENT_NOT_FOUND',
        message: `Equipment item #${id} was not found.`
      });
    }

    const activeLoanSummary = db
      .prepare(
        `SELECT
           SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pendingRequests,
           SUM(CASE WHEN status = 'Checked Out' THEN quantity ELSE 0 END) AS checkedOutUnits
         FROM loans
         WHERE equipment_id = ?`
      )
      .get(id);

    return res.status(200).json({
      ...item,
      pending_requests: activeLoanSummary.pendingRequests || 0,
      checked_out_units: activeLoanSummary.checkedOutUnits || 0
    });
  });

  app.post('/api/equipment', requireStaff(db), (req, res) => {
    const validation = validateEquipmentPayload(req.body, { partial: false });
    if (!validation.ok) {
      return res.status(validation.status).json({
        error: validation.error,
        code: validation.code,
        message: validation.message,
        details: validation.details
      });
    }

    const d = validation.data;
    const duplicate = db.prepare('SELECT id FROM equipment WHERE UPPER(code) = UPPER(?)').get(d.code);
    if (duplicate) {
      return res.status(409).json({
        error: 'Conflict',
        code: 'DUPLICATE_EQUIPMENT_CODE',
        message: `An equipment item with code '${d.code}' already exists.`
      });
    }

    const info = db
      .prepare(
        `INSERT INTO equipment (
           code, name, category, lab_room, specs, description,
           condition_status, total_stock, available_stock
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        d.code,
        d.name,
        d.category,
        d.labRoom,
        d.specs,
        d.description,
        d.conditionStatus,
        d.totalStock,
        d.availableStock
      );

    const created = db.prepare('SELECT * FROM equipment WHERE id = ?').get(info.lastInsertRowid);
    return res.status(201).json(created);
  });

  app.patch('/api/equipment/:id', requireStaff(db), (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        error: 'BadRequest',
        code: 'INVALID_ID',
        message: 'Equipment ID must be a positive integer.'
      });
    }

    const existing = db.prepare('SELECT * FROM equipment WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({
        error: 'NotFound',
        code: 'EQUIPMENT_NOT_FOUND',
        message: `Equipment item #${id} was not found.`
      });
    }

    const validation = validateEquipmentPayload(req.body, { partial: true });
    if (!validation.ok) {
      return res.status(validation.status).json({
        error: validation.error,
        code: validation.code,
        message: validation.message,
        details: validation.details
      });
    }

    const updates = validation.data;
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        error: 'BadRequest',
        code: 'EMPTY_UPDATE',
        message: 'Provide at least one valid equipment field to update.'
      });
    }

    const checkedOutUnits = db
      .prepare("SELECT COALESCE(SUM(quantity), 0) AS count FROM loans WHERE equipment_id = ? AND status = 'Checked Out'")
      .get(id).count;

    const nextCode = updates.code !== undefined ? updates.code : existing.code;
    if (nextCode !== existing.code) {
      const codeClash = db.prepare('SELECT id FROM equipment WHERE UPPER(code) = UPPER(?) AND id != ?').get(nextCode, id);
      if (codeClash) {
        return res.status(409).json({
          error: 'Conflict',
          code: 'DUPLICATE_EQUIPMENT_CODE',
          message: `Equipment code '${nextCode}' is already assigned to another item.`
        });
      }
    }

    const nextTotalStock = updates.totalStock !== undefined ? updates.totalStock : existing.total_stock;
    if (nextTotalStock < checkedOutUnits) {
      return res.status(409).json({
        error: 'Conflict',
        code: 'STOCK_BELOW_CHECKED_OUT',
        message: `Cannot set total stock (${nextTotalStock}) below currently checked-out units (${checkedOutUnits}).`
      });
    }

    let nextAvailableStock;
    if (updates.availableStock !== undefined) {
      nextAvailableStock = updates.availableStock;
    } else if (updates.totalStock !== undefined) {
      nextAvailableStock = Math.max(0, nextTotalStock - checkedOutUnits);
    } else {
      nextAvailableStock = existing.available_stock;
    }

    if (nextAvailableStock > nextTotalStock - checkedOutUnits) {
      return res.status(422).json({
        error: 'ValidationError',
        code: 'INVALID_AVAILABLE_STOCK',
        message: `Available stock (${nextAvailableStock}) cannot exceed total stock minus checked-out units (${nextTotalStock - checkedOutUnits}).`
      });
    }

    const nowIso = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    db.prepare(
      `UPDATE equipment
       SET code = ?,
           name = ?,
           category = ?,
           lab_room = ?,
           specs = ?,
           description = ?,
           condition_status = ?,
           total_stock = ?,
           available_stock = ?,
           updated_at = ?
       WHERE id = ?`
    ).run(
      nextCode,
      updates.name !== undefined ? updates.name : existing.name,
      updates.category !== undefined ? updates.category : existing.category,
      updates.labRoom !== undefined ? updates.labRoom : existing.lab_room,
      updates.specs !== undefined ? updates.specs : existing.specs,
      updates.description !== undefined ? updates.description : existing.description,
      updates.conditionStatus !== undefined ? updates.conditionStatus : existing.condition_status,
      nextTotalStock,
      nextAvailableStock,
      nowIso,
      id
    );

    const updated = db.prepare('SELECT * FROM equipment WHERE id = ?').get(id);
    return res.status(200).json(updated);
  });

  app.delete('/api/equipment/:id', requireStaff(db), (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        error: 'BadRequest',
        code: 'INVALID_ID',
        message: 'Equipment ID must be a positive integer.'
      });
    }

    const existing = db.prepare('SELECT * FROM equipment WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({
        error: 'NotFound',
        code: 'EQUIPMENT_NOT_FOUND',
        message: `Equipment item #${id} was not found.`
      });
    }

    const linkedLoansCount = db
      .prepare('SELECT COUNT(*) AS count FROM loans WHERE equipment_id = ?')
      .get(id).count;

    if (linkedLoansCount > 0) {
      return res.status(409).json({
        error: 'Conflict',
        code: 'EQUIPMENT_HAS_LOAN_RECORDS',
        message: `Cannot delete '${existing.name}' because ${linkedLoansCount} loan record(s) reference this equipment item.`
      });
    }

    db.prepare('DELETE FROM equipment WHERE id = ?').run(id);
    return res.status(200).json({
      deletedId: id,
      code: existing.code,
      message: `Equipment '${existing.name}' (${existing.code}) deleted.`
    });
  });

  // J2 & J3: Equipment Loans Endpoints
  app.get('/api/loans', (req, res) => {
    const status = sanitizeText(req.query.status || '', 30);
    const studentId = sanitizeText(req.query.studentId || '', 20);
    const q = sanitizeText(req.query.q || '', 100);

    const whereClauses = [];
    const params = {};

    if (status && status.toLowerCase() !== 'all') {
      if (!VALID_LOAN_STATUSES.includes(status)) {
        return res.status(422).json({
          error: 'ValidationError',
          code: 'INVALID_STATUS_FILTER',
          message: `Status filter must be one of: ${VALID_LOAN_STATUSES.join(', ')}.`
        });
      }
      whereClauses.push('l.status = @status');
      params.status = status;
    }

    if (studentId) {
      whereClauses.push('l.student_id = @studentId');
      params.studentId = studentId;
    }

    if (q) {
      whereClauses.push(
        `(LOWER(l.student_name) LIKE LOWER(@search) ESCAPE '\\'
          OR l.student_id LIKE @search ESCAPE '\\'
          OR LOWER(l.course_code) LIKE LOWER(@search) ESCAPE '\\'
          OR LOWER(e.name) LIKE LOWER(@search) ESCAPE '\\'
          OR LOWER(e.code) LIKE LOWER(@search) ESCAPE '\\')`
      );
      params.search = `%${escapeLikePattern(q)}%`;
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const loans = db
      .prepare(`${LOAN_SELECT_SQL} ${whereSql} ORDER BY l.id DESC`)
      .all(params);

    return res.status(200).json(loans);
  });

  app.get('/api/loans/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        error: 'BadRequest',
        code: 'INVALID_ID',
        message: 'Loan ID must be a positive integer.'
      });
    }

    const loan = db.prepare(`${LOAN_SELECT_SQL} WHERE l.id = ?`).get(id);
    if (!loan) {
      return res.status(404).json({
        error: 'NotFound',
        code: 'LOAN_NOT_FOUND',
        message: `Loan record #${id} was not found.`
      });
    }

    return res.status(200).json(loan);
  });

  app.post('/api/loans', (req, res) => {
    const validation = validateLoanSubmission(req.body);
    if (!validation.ok) {
      return res.status(validation.status).json({
        error: validation.error,
        code: validation.code,
        message: validation.message,
        details: validation.details
      });
    }

    const d = validation.data;
    const equipment = db
      .prepare('SELECT id, code, name, available_stock, total_stock, condition_status FROM equipment WHERE id = ?')
      .get(d.equipmentId);

    if (!equipment) {
      return res.status(404).json({
        error: 'NotFound',
        code: 'EQUIPMENT_NOT_FOUND',
        message: `Selected equipment item #${d.equipmentId} does not exist.`
      });
    }

    if (d.quantity > equipment.available_stock) {
      return res.status(422).json({
        error: 'ValidationError',
        code: 'INSUFFICIENT_STOCK',
        message:
          equipment.available_stock === 0
            ? `'${equipment.name}' currently has 0 units available for borrowing.`
            : `Requested quantity (${d.quantity}) exceeds currently available stock (${equipment.available_stock}) for '${equipment.name}'.`,
        details: [
          {
            field: 'quantity',
            message: `Maximum requestable quantity for '${equipment.name}' is ${equipment.available_stock}.`
          }
        ]
      });
    }

    const info = db
      .prepare(
        `INSERT INTO loans (
           equipment_id, student_name, student_id, university_email,
           course_code, quantity, expected_return_date, purpose, status
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`
      )
      .run(
        d.equipmentId,
        d.studentName,
        d.studentId,
        d.universityEmail,
        d.courseCode,
        d.quantity,
        d.expectedReturnDate,
        d.purpose
      );

    const createdLoan = db.prepare(`${LOAN_SELECT_SQL} WHERE l.id = ?`).get(info.lastInsertRowid);
    return res.status(201).json(createdLoan);
  });

  app.patch('/api/loans/:id/status', requireStaff(db), (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        error: 'BadRequest',
        code: 'INVALID_ID',
        message: 'Loan ID must be a positive integer.'
      });
    }

    const validation = validateStatusUpdatePayload(req.body);
    if (!validation.ok) {
      return res.status(validation.status).json({
        error: validation.error,
        code: validation.code,
        message: validation.message
      });
    }

    const { status: nextStatus, staffNote } = validation.data;

    const executeStatusTransition = db.transaction(() => {
      const loan = db.prepare('SELECT * FROM loans WHERE id = ?').get(id);
      if (!loan) {
        return {
          ok: false,
          status: 404,
          body: {
            error: 'NotFound',
            code: 'LOAN_NOT_FOUND',
            message: `Loan record #${id} was not found.`
          }
        };
      }

      if (!isTransitionAllowed(loan.status, nextStatus)) {
        return {
          ok: false,
          status: 409,
          body: {
            error: 'Conflict',
            code: 'INVALID_STATE_TRANSITION',
            message: `Invalid loan status transition from '${loan.status}' to '${nextStatus}'. Allowed lifecycle: Pending -> Checked Out -> Returned, or Pending -> Rejected.`
          }
        };
      }

      const equipment = db.prepare('SELECT * FROM equipment WHERE id = ?').get(loan.equipment_id);
      const nowIso = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

      if (nextStatus === 'Checked Out') {
        if (equipment.available_stock <= 0 || equipment.available_stock < loan.quantity) {
          return {
            ok: false,
            status: 409,
            body: {
              error: 'Conflict',
              code: 'INSUFFICIENT_STOCK',
              message: `Cannot approve checkout for ${loan.quantity} unit(s) of '${equipment.name}': only ${equipment.available_stock} unit(s) currently in stock.`
            }
          };
        }

        db.prepare(
          'UPDATE equipment SET available_stock = available_stock - ?, updated_at = ? WHERE id = ?'
        ).run(loan.quantity, nowIso, equipment.id);
      } else if (nextStatus === 'Returned') {
        const restoredStock = Math.min(equipment.total_stock, equipment.available_stock + loan.quantity);
        db.prepare(
          'UPDATE equipment SET available_stock = ?, updated_at = ? WHERE id = ?'
        ).run(restoredStock, nowIso, equipment.id);
      }

      const resolvedNote = staffNote || loan.staff_note || '';
      db.prepare(
        `UPDATE loans
         SET status = ?,
             staff_note = ?,
             reviewed_by = ?,
             updated_at = ?
         WHERE id = ?`
      ).run(nextStatus, resolvedNote, req.user.username, nowIso, id);

      const updatedLoan = db.prepare(`${LOAN_SELECT_SQL} WHERE l.id = ?`).get(id);
      const updatedEquipment = db.prepare('SELECT * FROM equipment WHERE id = ?').get(equipment.id);

      return {
        ok: true,
        status: 200,
        body: {
          loan: updatedLoan,
          equipment: updatedEquipment
        }
      };
    });

    const outcome = executeStatusTransition();
    return res.status(outcome.status).json(outcome.body);
  });

  app.delete('/api/loans/:id', requireStaff(db), (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        error: 'BadRequest',
        code: 'INVALID_ID',
        message: 'Loan ID must be a positive integer.'
      });
    }

    const existing = db.prepare('SELECT * FROM loans WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({
        error: 'NotFound',
        code: 'LOAN_NOT_FOUND',
        message: `Loan record #${id} was not found.`
      });
    }

    if (existing.status === 'Checked Out') {
      return res.status(409).json({
        error: 'Conflict',
        code: 'ACTIVE_LOAN_CANNOT_BE_DELETED',
        message: 'Cannot delete a Checked Out loan while hardware is still issued. Mark the item Returned first so stock counts remain accurate.'
      });
    }

    db.prepare('DELETE FROM loans WHERE id = ?').run(id);
    return res.status(200).json({
      deletedId: id,
      message: `Loan record #${id} deleted successfully.`
    });
  });

  // Unknown API route handler
  app.use('/api', (req, res) => {
    res.status(404).json({
      error: 'NotFound',
      code: 'ROUTE_NOT_FOUND',
      message: `API endpoint '${req.method} ${req.originalUrl}' does not exist.`
    });
  });

  // Centralized error handler (malformed JSON, payload too large, unexpected server errors)
  app.use((err, _req, res, _next) => {
    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({
        error: 'BadRequest',
        code: 'MALFORMED_JSON',
        message: 'Request body contains malformed JSON.'
      });
    }
    if (err && err.type === 'entity.too.large') {
      return res.status(413).json({
        error: 'PayloadTooLarge',
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request payload exceeds the maximum allowed size (32 KB).'
      });
    }
    console.error('[LabGear Error]', err);
    return res.status(500).json({
      error: 'InternalServerError',
      code: 'INTERNAL_ERROR',
      message: 'An unexpected server error occurred while processing the request.'
    });
  });

  app.locals.db = db;
  app.closeDatabase = () => {
    if (db && db.open) {
      db.close();
    }
  };

  return app;
}

module.exports = { createApp };
