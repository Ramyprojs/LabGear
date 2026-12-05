# LabGear Hub — Engineering Lab Equipment Lending & Inventory ServiceHub

**Course:** CSE362c / CSE5531 — Web Design Concepts (Fall 2026)  
**Instructor:** Dr. Ahmed Ayoub  
**Department:** Computer Systems Engineering, MSA University  
**Team Identifier:** Lecture Group B  
**Submitted Release Tag:** `v1.0.0`  

## Team Roster

| Full Name | Student ID | University Email | Primary Engineering Ownership |
| :--- | :--- | :--- | :--- |
| **Ramy Emad Adel** | `241897` | `ramy.emad1@msa.edu.eg` | Express REST API, Server Validation, SQLite Schema & ACID Transactions, `scrypt` RBAC Security, Persistence & HTTP Evidence |
| **Youssef Basem Badie** | `240919` | `youssef.bassem1@msa.edu.eg` | Semantic HTML5, Responsive CSS3, Accessible Labeled Forms, Modular ES6 Client Store/Rendering (`state.js`, `render.js`, `app.js`), UI Evidence |

---

## 1. Project Scope Summary

**LabGear Hub** replaces manual laboratory borrowing sheets with a local full-stack web ServiceHub where engineering students discover real-time bench hardware availability and submit server-validated short-term loan requests, while authorized lab technicians manage loan lifecycles (`Pending` → `Checked Out` → `Returned`, or `Pending` → `Rejected`) with atomic SQLite stock adjustments and full CRUD control.

- **Included Scope:** Responsive catalog discovery (search, category, In-Stock-Only filter, detail modal, empty state); server-validated loan submission persisted in SQLite across restarts; role-protected (`role = 'staff'`) loan status workflow and inventory CRUD.
- **Excluded Scope:** Online payment/financial billing, physical RFID/barcode scanners, and external SMS/university-wide SSO integration.

---

## 2. Prerequisites & Tested Local Setup Instructions

### Prerequisites
- **Node.js:** `v20.0.0` or newer (tested on `v22.19.0`)
- **npm:** `v10+`
- **OS:** macOS, Linux, or Windows (no external database daemon required; SQLite runs embedded on disk via `better-sqlite3`)

### Clean Install, Seed, Test & Run
```bash
# 1. Install dependencies
npm install

# 2. Initialize / reset the persistent SQLite database (data/labgear.db) from db/schema.sql + db/seed.sql
npm run db:reset

# 3. Run the automated cross-layer test suite (J1-J3, validation, restart persistence, RBAC, security, M2 regression)
npm test

# 4. Start the local ServiceHub web server
npm start
```
Open **`http://localhost:3000`** in any modern browser.

### Optional: Regenerate All Evidence Artifacts
```bash
npm run evidence
```

---

## 3. Local Evaluation Accounts (Salted `scrypt` Hashes in `db/seed.sql`)

No plaintext passwords or secrets are stored in source code or SQL scripts. Use the following local evaluation credentials to test Journey J3 and RBAC controls:

| Role | Username | Local Test Passcode | Expected J3 Access Behavior |
| :--- | :--- | :--- | :--- |
| **Authorized Lab Staff** (`role = 'staff'`) | `tech.b204` | `LabStaff#2026` | Full access (`200 OK` / `201 Created`) to loan status progression and inventory CRUD |
| **Electronics Lab Supervisor** (`role = 'staff'`) | `tech.c110` | `LabStaff#2026` | Full staff access |
| **Standard Student Account** (`role = 'student'`) | `student.demo` | `Student#2026` | Blocked on staff routes with **`HTTP 403 Forbidden`** (`STAFF_ROLE_REQUIRED`) |

---

## 4. Three Required End-to-End User Journeys

### J1 — Browse or Discover
1. Open `http://localhost:3000` (`1. Browse Catalog`).
2. Enter keyword `ESP32`, select category `Embedded Systems`, check **`In Stock Only`**, and click **Apply Filters**.
3. Client state synchronizes with `GET /api/equipment?category=Embedded+Systems&inStock=true&q=ESP32` (`HTTP 200 OK`), rendering `EMB-001` (`8 / 10 Available`) while excluding out-of-stock `EMB-002`.
4. Click **Inspect Details** to open the accessible keyboard-dismissible (`Escape`) modal, or search a non-existent keyword to verify the controlled empty state.

### J2 — Create or Submit
1. Open **`2. Request Equipment Loan`** (or click **Request Loan** on any available kit).
2. Complete all labeled fields: Full Name, 6-digit Student ID (`241897`), University Email (`ramy.emad1@msa.edu.eg`), Course Code (`CSE5531`), Equipment Item, Quantity (`1 <= quantity <= available_stock`), and Expected Return Date (`1–14 days` ahead).
3. Submitting sends `POST /api/loans`. Valid payloads persist in `data/labgear.db` (`Pending`), survive server restarts, and return `HTTP 201 Created` with the assigned Loan ID; invalid payloads return `HTTP 400` or `422` without modifying SQLite.

### J3 — Review or Update
1. Open **`3. Staff Review & Inventory`** and sign in as `tech.b204` / `LabStaff#2026`.
2. Filter by **`Pending Approval`** (`GET /api/loans?status=Pending`), enter a handover note (e.g., `Issued kit #04 in Lab B204`), and click **Approve Checkout**.
3. Server verifies `role = 'staff'`, validates the lifecycle transition (`Pending -> Checked Out`), updates the loan record, and atomically decrements `equipment.available_stock` inside a SQLite transaction (`HTTP 200 OK`). Recording a return (`Checked Out -> Returned`) atomically restores `available_stock`.

---

## 5. Repository Structure & Evidence Organization

```text
LabGear/
├── db/
│   ├── schema.sql                       # Relational tables, foreign keys, CHECK constraints & indexes
│   └── seed.sql                         # Reproducible hardware kits, loans & salted scrypt accounts
├── public/
│   ├── index.html                       # Semantic HTML5 views, landmarks, labeled forms & modal
│   ├── css/styles.css                   # Responsive CSS3 Grid/Flexbox (mobile & desktop) + focus states
│   └── js/
│       ├── state.js                     # Centralized store & pure derived selectors
│       ├── api.js                       # REST fetch wrapper & Bearer token persistence
│       ├── render.js                    # Escaped DOM rendering (XSS-safe)
│       └── app.js                       # Cross-view event controller
├── server/
│   ├── index.js                         # HTTP entrypoint & graceful SQLite shutdown
│   ├── app.js                           # Express REST routes & atomic SQLite transactions
│   ├── db.js                            # better-sqlite3 WAL connection bootstrapper
│   ├── validation.js                    # Authoritative server format & domain validation
│   └── security.js                      # CSP/security headers, scrypt verification & RBAC middleware
├── tests/
│   ├── api-and-journeys.test.js         # Integration, validation, restart, CRUD & security tests
│   └── state-and-diagnosis.test.js      # Client state store & M2 regression tests
├── evidence/
│   ├── 01-ui/                           # Live Chrome screenshots (390px mobile & 1440px desktop)
│   ├── 02-http/                         # Captured raw HTTP request/response traces (J1-J3 & CRUD)
│   ├── 03-validation-and-persistence/   # 400/422 negative checks, restart proof & SQLite stock diffs
│   ├── 04-quality/                      # TAP test output & automated accessibility/viewport audit
│   ├── 05-security/                     # 401/403 RBAC traces, XSS/SQLi & scrypt hash verification
│   └── 06-diagnosis/                    # M2 defect before/after proof + M4 insufficient-evidence case
└── docs/
    ├── CSE5531-CSE362c_LabGear_Hub_Final_Report_2026.docx
    ├── CSE5531-CSE362c_LabGear_Hub_Presentation_2026.pptx
    ├── Demo_Script_and_Defense_Guide.md
    ├── diagnosis-and-defects.md
    ├── scope-and-state-plan.md
    └── diagrams/
```
