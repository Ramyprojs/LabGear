function mapEquipmentRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    category: row.category,
    labRoom: row.lab_room,
    specs: row.specs,
    totalStock: row.total_stock,
    availableStock: row.available_stock,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapLoanRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    studentName: row.student_name,
    studentId: row.student_id,
    studentEmail: row.student_email,
    equipmentId: row.equipment_id,
    equipmentCode: row.equipment_code,
    equipmentName: row.equipment_name,
    equipmentCategory: row.equipment_category,
    labRoom: row.lab_room,
    requestedQuantity: row.requested_quantity,
    courseCode: row.course_code,
    expectedReturnDate: row.expected_return_date,
    purpose: row.purpose,
    status: row.status,
    staffNote: row.staff_note,
    reviewedBy: row.reviewed_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createSqliteRepository(db) {
  return {
    driver: db.driver,

    runImmediateTransaction(work) {
      return db.runImmediateTransaction(work);
    },

    listEquipment({ category = '', inStock = false, q = '' } = {}) {
      const clauses = [];
      const params = [];

      const trimmedCategory = String(category || '').trim();
      if (trimmedCategory) {
        clauses.push('(LOWER(category) = LOWER(?) OR LOWER(category) LIKE LOWER(?))');
        params.push(trimmedCategory, `${trimmedCategory}%`);
      }

      if (inStock === true || String(inStock).toLowerCase() === 'true') {
        clauses.push('available_stock > 0');
      }

      const trimmedQ = String(q || '').trim();
      if (trimmedQ) {
        const pattern = `%${trimmedQ}%`;
        clauses.push('(LOWER(name) LIKE LOWER(?) OR LOWER(code) LIKE LOWER(?) OR LOWER(specs) LIKE LOWER(?) OR LOWER(lab_room) LIKE LOWER(?))');
        params.push(pattern, pattern, pattern, pattern);
      }

      const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
      const rows = db
        .prepare(`SELECT * FROM equipment ${whereSql} ORDER BY id ASC`)
        .all(...params);
      return rows.map(mapEquipmentRow);
    },

    findEquipmentById(id) {
      const row = db.prepare('SELECT * FROM equipment WHERE id = ?').get(Number(id));
      return mapEquipmentRow(row);
    },

    findEquipmentByCode(code) {
      const row = db.prepare('SELECT * FROM equipment WHERE LOWER(code) = LOWER(?)').get(String(code).trim());
      return mapEquipmentRow(row);
    },

    createEquipment({ code, name, category, labRoom, specs, totalStock }) {
      const res = db
        .prepare(
          `INSERT INTO equipment (code, name, category, lab_room, specs, total_stock, available_stock)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(code, name, category, labRoom, specs, totalStock, totalStock);
      return this.findEquipmentById(res.lastInsertRowid);
    },

    updateEquipment(id, fields) {
      const sets = [];
      const params = [];

      if (fields.code !== undefined) {
        sets.push('code = ?');
        params.push(fields.code);
      }
      if (fields.name !== undefined) {
        sets.push('name = ?');
        params.push(fields.name);
      }
      if (fields.category !== undefined) {
        sets.push('category = ?');
        params.push(fields.category);
      }
      if (fields.labRoom !== undefined) {
        sets.push('lab_room = ?');
        params.push(fields.labRoom);
      }
      if (fields.specs !== undefined) {
        sets.push('specs = ?');
        params.push(fields.specs);
      }
      if (fields.totalStock !== undefined) {
        sets.push('total_stock = ?');
        params.push(fields.totalStock);
      }
      if (fields.availableStock !== undefined) {
        sets.push('available_stock = ?');
        params.push(fields.availableStock);
      }

      sets.push("updated_at = datetime('now')");
      params.push(Number(id));

      db.prepare(`UPDATE equipment SET ${sets.join(', ')} WHERE id = ?`).run(...params);
      return this.findEquipmentById(id);
    },

    countLoansForEquipment(equipmentId) {
      return db
        .prepare('SELECT COUNT(*) AS cnt FROM loans WHERE equipment_id = ?')
        .get(Number(equipmentId)).cnt;
    },

    countCheckedOutUnitsForEquipment(equipmentId) {
      const row = db
        .prepare(
          "SELECT COALESCE(SUM(requested_quantity), 0) AS total_out FROM loans WHERE equipment_id = ? AND status = 'Checked Out'"
        )
        .get(Number(equipmentId));
      return row.total_out;
    },

    deleteEquipment(id) {
      const res = db.prepare('DELETE FROM equipment WHERE id = ?').run(Number(id));
      return res.changes > 0;
    },

    listLoans({ status = '', studentId = '', q = '' } = {}) {
      const clauses = [];
      const params = [];

      const trimmedStatus = String(status || '').trim();
      if (trimmedStatus) {
        clauses.push('l.status = ?');
        params.push(trimmedStatus);
      }

      const trimmedStudentId = String(studentId || '').trim();
      if (trimmedStudentId) {
        clauses.push('l.student_id = ?');
        params.push(trimmedStudentId);
      }

      const trimmedQ = String(q || '').trim();
      if (trimmedQ) {
        const pattern = `%${trimmedQ}%`;
        clauses.push('(LOWER(l.student_name) LIKE LOWER(?) OR l.student_id LIKE ? OR LOWER(l.course_code) LIKE LOWER(?) OR LOWER(e.name) LIKE LOWER(?))');
        params.push(pattern, pattern, pattern, pattern);
      }

      const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
      const rows = db
        .prepare(
          `SELECT l.*, e.code AS equipment_code, e.name AS equipment_name, e.category AS equipment_category, e.lab_room AS lab_room
           FROM loans l
           JOIN equipment e ON e.id = l.equipment_id
           ${whereSql}
           ORDER BY l.id DESC`
        )
        .all(...params);
      return rows.map(mapLoanRow);
    },

    findLoanById(id) {
      const row = db
        .prepare(
          `SELECT l.*, e.code AS equipment_code, e.name AS equipment_name, e.category AS equipment_category, e.lab_room AS lab_room
           FROM loans l
           JOIN equipment e ON e.id = l.equipment_id
           WHERE l.id = ?`
        )
        .get(Number(id));
      return mapLoanRow(row);
    },

    createLoan({
      studentName,
      studentId,
      studentEmail,
      equipmentId,
      requestedQuantity,
      courseCode,
      expectedReturnDate,
      purpose,
    }) {
      const res = db
        .prepare(
          `INSERT INTO loans (
             student_name, student_id, student_email, equipment_id,
             requested_quantity, course_code, expected_return_date, purpose, status
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`
        )
        .run(
          studentName,
          studentId,
          studentEmail,
          Number(equipmentId),
          Number(requestedQuantity),
          courseCode,
          expectedReturnDate,
          purpose
        );
      return this.findLoanById(res.lastInsertRowid);
    },

    updateLoanStatus(id, { status, staffNote, reviewedBy }) {
      db.prepare(
        `UPDATE loans
         SET status = ?, staff_note = ?, reviewed_by = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(status, staffNote, reviewedBy, Number(id));
      return this.findLoanById(id);
    },

    adjustEquipmentAvailableStock(equipmentId, delta) {
      db.prepare(
        `UPDATE equipment
         SET available_stock = available_stock + ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(Number(delta), Number(equipmentId));
      return this.findEquipmentById(equipmentId);
    },

    deleteLoan(id) {
      const res = db.prepare('DELETE FROM loans WHERE id = ?').run(Number(id));
      return res.changes > 0;
    },

    findUserByUsername(username) {
      return db
        .prepare(
          'SELECT id, username, display_name, role, student_id, email, password_hash FROM staff_users WHERE username = ?'
        )
        .get(String(username || '').trim());
    },

    createSession({ token, userId, csrfToken, expiresAt }) {
      db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(new Date().toISOString());
      db.prepare(
        'INSERT INTO sessions (token, user_id, csrf_token, expires_at) VALUES (?, ?, ?, ?)'
      ).run(token, userId, csrfToken, expiresAt);
    },

    findSessionByToken(token) {
      if (!token) return null;
      const row = db
        .prepare(
          `SELECT s.token, s.csrf_token, s.expires_at, u.id AS user_id, u.username, u.display_name, u.role, u.student_id, u.email
           FROM sessions s
           JOIN staff_users u ON u.id = s.user_id
           WHERE s.token = ?`
        )
        .get(token);
      if (!row) return null;
      if (row.expires_at <= new Date().toISOString()) {
        db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
        return null;
      }
      return {
        token: row.token,
        csrfToken: row.csrf_token,
        expiresAt: row.expires_at,
        user: {
          id: row.user_id,
          username: row.username,
          displayName: row.display_name,
          role: row.role,
          studentId: row.student_id || '',
          email: row.email || '',
        },
      };
    },

    deleteSession(token) {
      if (!token) return;
      db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    },
  };
}
