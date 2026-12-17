# LabGear Hub: Engineering Lab Equipment Lending & Inventory ServiceHub

**Course:** CSE362c / CSE5531 — Web Design Concepts | Fall 2026 | MSA University  
**Instructor:** Dr. Ahmed Ayoub  
**Team Identifier:** Lecture Group B  
**Team Members:**
- **Ramy Emad Adel** (Student ID: `241897`) — `ramy.emad1@msa.edu.eg`
- **Youssef Basem Badie** (Student ID: `240919`) — `youssef.bassem1@msa.edu.eg`

**Repository:** `https://github.com/Ramyprojs/LabGear` | **Release Tag:** `v1.0.0`

---

## 1. Overview & Scope
LabGear Hub replaces manual paper binders and static spreadsheets in university engineering labs with an integrated ServiceHub web application built on semantic HTML5, responsive CSS3 (Grid & Flexbox), modular Vanilla ES6 JavaScript, Node.js + Express 5, and disk-persisted SQLite (`better-sqlite3`).

### Included Core Journeys
- **J1 Browse or Discover:** Browse lab hardware kits, search by keyword (model, asset code, specs, lab room), filter by category (`Embedded Systems`, `Electronics`, `Networking`, `Robotics`) and stock availability (`In Stock Only`), inspect full specifications in an accessible native `<dialog>`, and handle zero-match searches with a controlled empty state.
- **J2 Create or Submit:** Submit a labeled loan request (`Full Name`, 6-digit `Student ID`, `@msa.edu.eg` email, `Equipment Item`, `Requested Quantity`, `Course Code`, `Expected Return Date` within 1–14 days, optional `Purpose`) validated on the server and persisted in SQLite with status `Pending`.
- **J3 Review or Update:** Authenticated Lab Staff (`role = 'staff'`) filter incoming requests, progress records along valid transitions (`Pending -> Checked Out -> Returned` or `Pending -> Rejected`) with atomic `BEGIN IMMEDIATE` stock updates, and perform full Equipment/Loan CRUD.

### Excluded Scope
- Online payment gateways or late-fee billing.
- Physical barcode/RFID hardware scanner integration.
- External SMS/email alerts and university-wide Single Sign-On (SSO).

---

## 2. Prerequisites & Setup

- **Node.js:** `>= 22.0.0` (verified on `v22.19.0`)
- **npm:** `>= 10.x` (verified on `10.9.3`)
- **Build tools (for `better-sqlite3` native binding if installing fresh):** C++ compiler & `make`

### Install Dependencies
```bash
npm install
# Or if working offline with cached Express 5.3.0 & better-sqlite3 13.2.0:
npm install --offline --no-audit --no-fund express@5.3.0 better-sqlite3@13.2.0
```

### Reset / Seed Database
Creates `data/labgear.sqlite` from `db/schema.sql`, `db/seed.sql` (10 hardware items, 5 sample loans), and salted `scrypt` demo accounts:
```bash
npm run db:reset
```

### Run the Application
```bash
npm start
```
Then open `http://127.0.0.1:3000`.

### Fictional Sandbox Accounts
| Username | Password | Role | Permitted Actions |
| :--- | :--- | :--- | :--- |
| `tech.ahmed` | `LabStaff2026!` | `staff` | J3 loan status transitions, handover notes, Equipment & Loan CRUD |
| `tech.sara` | `LabStaff2026!` | `staff` | J3 loan status transitions, handover notes, Equipment & Loan CRUD |
| `student.ramy` | `Student2026!` | `student` | Authenticated student identity (staff routes rejected with `403 Forbidden`) |

---

## 3. Automated Tests & Reproducible Evidence

Run the full automated suite (unit rules, REST API integration, security RBAC/CSRF/SQLi, `SIGTERM` restart persistence, and last-unit concurrency):
```bash
npm test
```

Regenerate reproducible HTTP, SQLite before/after, validation, restart, and security trace artifacts under `evidence/`:
```bash
npm run evidence
```

### Evidence Directory Structure
- `evidence/01-ui-journeys/` — Live Chromium screenshots for J1 (desktop, filtered, modal, empty state), mobile (`375x812`), J2 submission confirmation, and J3 staff checkout + live stock update.
- `evidence/02-http-traces/` — JSON request/response traces for J1, J2, and J3 (`409` conflict included).
- `evidence/03-validation-and-persistence/` — Negative server validation checks (`400`/`422`), before/after SQLite queries, and `SIGTERM` restart persistence proof.
- `evidence/04-security-verification/` — Anonymous (`401`), student-role (`403`), and missing-CSRF (`403`) verification logs.
- `evidence/05-quality-and-diagnosis/` — `npm test` output, M2 before/after defect diagnosis + patch, M4 insufficient-evidence diagnosis case, and WCAG/responsive checklist.
- `evidence/diagrams/` — System architecture, database ERD, and loan lifecycle diagrams.
- `docs/` — Completed report (`LabGear_Hub_Project_Report_Fall2026.docx`), slides (`LabGear_Hub_Presentation.pptx`), and `Demo_Script.md`.

---

## 4. REST API Summary

| Endpoint | Method | Auth | Status Codes |
| :--- | :--- | :--- | :--- |
| `/api/health` | `GET` | Public | `200` |
| `/api/auth/session` | `GET` | Public | `200` |
| `/api/auth/login` | `POST` | Public | `200`, `400`, `401` |
| `/api/auth/logout` | `POST` | Session + CSRF | `200`, `403` |
| `/api/equipment` | `GET` | Public | `200` (`?category=&inStock=true&q=`) |
| `/api/equipment/:id` | `GET` | Public | `200`, `400`, `404` |
| `/api/equipment` | `POST` | Staff + CSRF | `201`, `400`, `401`, `403`, `409`, `422` |
| `/api/equipment/:id` | `PATCH` / `DELETE` | Staff + CSRF | `200`, `401`, `403`, `404`, `409`, `422` |
| `/api/loans` | `GET` | Public | `200` (`?status=&studentId=&q=`) |
| `/api/loans` | `POST` | Public | `201`, `400`, `404`, `422` |
| `/api/loans/:id/status` | `PATCH` | Staff + CSRF | `200`, `400`, `401`, `403`, `404`, `409`, `422` |
| `/api/loans/:id` | `DELETE` | Staff + CSRF | `200`, `400`, `401`, `403`, `404` |
