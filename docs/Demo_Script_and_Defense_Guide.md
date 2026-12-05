# LabGear Hub — Live Demo Script & Individual-Defense Readiness Guide (M5)

**Course:** CSE362c / CSE5531 — Web Design Concepts (Fall 2026)  
**Instructor:** Dr. Ahmed Ayoub  
**Team Identifier:** Lecture Group B  
**Submitted Release Tag:** `v1.0.0`  
**Repository:** https://github.com/Ramyprojs/LabGear  

| Team Member | Student ID | University Email | Primary Defense Ownership |
| :--- | :--- | :--- | :--- |
| **Ramy Emad Adel** | `241897` | `ramy.emad1@msa.edu.eg` | Express REST API, Server-Side Validation, SQLite ACID Transactions, RBAC (`401`/`403`), Security Controls & Restart Persistence |
| **Youssef Basem Badie** | `240919` | `youssef.bassem1@msa.edu.eg` | Semantic HTML5, Responsive CSS3, Accessibility, Modular ES6 State/Selectors/Rendering (`state.js`, `render.js`, `app.js`) & M2 Defect Fix |

---

## Part 1: Concise Live Presentation & Demo Script (8 Minutes)

### Minute 0:00 – 1:00 | Clean Local Setup & Architecture Overview (Both)
1. Show terminal in `LabGear/` at tag `v1.0.0` (`git status`, `git describe --tags --always`).
2. Run reproducible database reset and test suite:
   ```bash
   npm run db:reset
   npm test
   npm start
   ```
3. Open `http://localhost:3000` with Browser DevTools (**Network** tab open) side-by-side. Point out the header KPI telemetry (`11 Hardware Kits`, `60 / 69 Available Units`, `2 Pending Loans`, `5 Checked Out`).

### Minute 1:00 – 3:00 | Journey J1: Browse & Discover (Youssef Basem Badie — `240919`)
1. **Responsive Layout Check:** Toggle DevTools Device Toolbar (`390 × 844` mobile vs `1440 × 900` desktop) showing CSS Grid collapsing cleanly to 1 column with zero horizontal scroll and accessible `<label>` controls.
2. **Filtered Search & HTTP Synchronization:**
   - Enter Keyword: `ESP32`
   - Select Lab Category: `Embedded Systems`
   - Check **`In Stock Only`** and click **Apply Filters**.
   - Highlight Network request `GET /api/equipment?category=Embedded+Systems&inStock=true&q=ESP32` returning `HTTP 200 OK` with `EMB-001` (`8 / 10 Available`) while filtering out `EMB-002` (`0 / 3 Out of Stock`).
   - Point out the **M2 Defect Fix**: global header KPIs still accurately show `11 Hardware Kits` while the catalog shows `1 of 11`.
3. **Detailed Inspection & Keyboard Accessibility:** Click **Inspect Details** on `EMB-001` to open the `role="dialog"` modal, inspect lab room (`Lab B204`) and specs, then press `Escape` to close and restore focus.
4. **Controlled Empty State:** Search `QUANTUM_999` → show controlled empty state panel → click **Clear All Filters**.

### Minute 3:00 – 5:30 | Journey J2: Validated Loan Submission & Restart Persistence (Ramy & Youssef)
1. **Negative Server-Side Validation Proof:**
   - Switch to **2. Request Equipment Loan**. Submit with an invalid 4-digit Student ID (`2418`) or quantity `99` → show `POST /api/loans` returning `HTTP 422 Unprocessable Entity` with structured field-level errors (`aria-invalid="true"`) and zero database changes.
2. **Valid Loan Submission (`201 Created`):**
   - Complete the form: `Ramy Emad Adel`, ID `241897`, `ramy.emad1@msa.edu.eg`, Course `CSE5531`, Item `[EMB-004] STM32 Nucleo-F446RE`, Qty `2`, Return Date `+7 days`.
   - Submit → show `POST /api/loans` returning `HTTP 201 Created` and green confirmation banner with assigned **Loan #10 (`Pending`)**.
3. **Persistence Across Server Restart:**
   - In terminal, press `Ctrl+C` (`SIGINT`) to stop Node.js completely, then run `npm start` again.
   - Refresh **Loan Tracker** → filter by `241897` → confirm **Loan #10** is retrieved intact from `data/labgear.db`.

### Minute 5:30 – 8:00 | Journey J3: Staff RBAC, Atomic Stock Update & Business Rules (Ramy Emad Adel — `241897`)
1. **RBAC Security Verification (`403 Forbidden` vs `200 OK`):**
   - Open **3. Staff Review & Inventory** and sign in with `student.demo` / `Student#2026` → show the `HTTP 403 Role Restriction` screen blocking non-staff access (`server/security.js` `requireStaff`).
   - Sign out and sign in as authorized Lab Technician `tech.b204` / `LabStaff#2026`.
2. **Loan Approval & Atomic Stock Decrement:**
   - Filter queue by **`Pending Approval`** (`GET /api/loans?status=Pending`).
   - On **Loan #10** (`STM32 Nucleo-F446RE`, Qty `2`, Stock `9/9`), enter handover note `"Issued kits #03 and #04 in Lab B206"` and click **Approve Checkout**.
   - Show Network trace `PATCH /api/loans/10/status` (`HTTP 200 OK`) and verify `available_stock` immediately decremented from `9` to `7` (`server/app.js` SQLite transaction).
3. **Return Lifecycle & Staff Inventory CRUD:**
   - Switch filter to **`Checked Out (Active)`** → click **Record Return (+Stock)** on Loan #10 → verify `available_stock` restores from `7` back to `9`, and note that re-checking out an already `Returned` loan is blocked on the server with `HTTP 409 Conflict`.

---

## Part 2: Cross-Layer Journey Walkthrough for Individual Defense

Every team member must be ready to trace a complete journey across all six stages:
**Browser Action → HTTP Request → Server Validation & Logic → Stored SQLite Data → HTTP Response → Updated Interface**

### Complete Cross-Layer Trace Example (Journey J3 Checkout Approval)
1. **Browser Action (`public/js/app.js`):** Staff clicks `Approve Checkout` (`[data-action="staff-transition"]`), reading `staffNote` from `#staff-note-1` and invoking `api.updateLoanStatus(1, { status: "Checked Out", staffNote }, token)`.
2. **HTTP Request (`public/js/api.js`):** Sends `PATCH /api/loans/1/status` with `Content-Type: application/json` and `Authorization: Bearer <64-hex-token>`.
3. **Server Auth & Validation (`server/security.js`, `server/validation.js`):**
   - `requireStaff(db)` hashes the Bearer token with SHA-256, joins `sessions` + `staff_users`, verifies token expiry and `role === 'staff'` (rejecting missing tokens with `401` and students with `403`).
   - `validateStatusUpdatePayload()` sanitizes input, blocks dangerous script tags (`400`), and verifies target status (`422`).
4. **Atomic Business Logic & Stored Data (`server/app.js` `db.transaction`):**
   - Reads current `loans` row and `equipment` row inside a single synchronous `better-sqlite3` transaction.
   - Verifies `isTransitionAllowed('Pending', 'Checked Out')` (`409` if invalid) and `equipment.available_stock >= loan.quantity` (`409` if `0` or insufficient).
   - Executes parameterized `UPDATE equipment SET available_stock = available_stock - ?` and `UPDATE loans SET status = 'Checked Out', staff_note = ?, reviewed_by = ?`.
5. **HTTP Response:** Returns `HTTP 200 OK` containing `{ loan: updatedLoan, equipment: updatedEquipment }`.
6. **Updated Interface (`public/js/app.js` → `state.js` → `render.js`):** `refreshAllData()` updates `store.setState(...)`, triggering `renderApp(state)` which re-renders header KPIs, catalog cards, and the staff queue via `escapeHtml()`.

---

## Part 3: Key Viva Questions & Prepared Answers

- **Q1: Why is client-side HTML5 `required` / `min` / `max` validation insufficient?**  
  *Answer:* Any client can send raw HTTP requests via `curl`, Postman, or DevTools bypassing the DOM completely. Therefore `server/validation.js` and `server/app.js` enforce every format rule, date window, stock limit (`1 <= quantity <= available_stock`), and state transition before touching SQLite.
- **Q2: Why doesn't `HTTP 200 OK` alone prove a business operation succeeded?**  
  *Answer:* A buggy endpoint could return `200 OK` without committing changes, decrementing stock on the wrong item, or surviving a server restart. Our tests (`tests/api-and-journeys.test.js`) and evidence (`evidence/03-validation-and-persistence/`) directly inspect SQLite rows before and after requests and across full server restarts.
- **Q3: How are passwords and SQL queries protected?**  
  *Answer:* Passwords are never stored or committed in plaintext; `staff_users` stores a 16-byte random salt and 64-byte `crypto.scryptSync` digest verified with `crypto.timingSafeEqual`. Every SQL query uses `better-sqlite3` prepared statements with bound parameters (`?` / `@param`), preventing SQL injection.
