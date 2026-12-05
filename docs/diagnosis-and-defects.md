# LabGear Hub — Defect Diagnosis, Insufficient-Evidence Case & Open Defect Register

**Course:** CSE362c / CSE5531 — Web Design Concepts (Fall 2026)  
**Team:** Lecture Group B — Ramy Emad Adel (`241897`), Youssef Basem Badie (`240919`)

---

## 1. Milestone M2 Resolved Defect Case (Diagnosed & Fixed with Before/After Evidence)

### 1.1 Observed Symptom
During Milestone M2 testing of Journey J1 (`Browse or Discover`), entering keyword `ESP32` with category `Embedded Systems` and `In Stock Only` checked correctly rendered 1 matching card (`EMB-001`). However, two unintended side effects occurred immediately afterward:
1. The top KPI header strip unexpectedly dropped from **`11 Hardware Kits` / `60 / 69 Available Units`** down to **`1 Hardware Kit` / `8 / 10 Available Units`**.
2. Navigating to Journey J2 (`Request Equipment Loan`) displayed only `EMB-001` inside the `<select id="loan-equipment-id">` equipment dropdown, preventing students from selecting hardware from any other category until the J1 filters were manually reset.

### 1.2 Root-Cause Diagnosis
Inspecting `public/js/state.js` revealed a state-derivation conflation defect in the unidirectional pipeline (`event -> state -> derived data -> rendered interface`):
- Both `selectKpiMetrics(state)` and `selectBorrowableEquipment(state)` derived their values from `state.equipment` (the filtered J1 query result array) instead of reading from `state.allEquipment` (the canonical unfiltered inventory snapshot).
- Consequently, whenever `applyCatalogFilters()` updated `state.equipment` with a filtered API subset, global inventory metrics and the J2 borrowing selector were inadvertently coupled to transient J1 search state.

### 1.3 Implemented Fix & Regression Verification
- Added `allEquipment: []` explicitly to `createInitialState()` in `public/js/state.js`.
- Updated `selectKpiMetrics(state)` and `selectBorrowableEquipment(state)` to read exclusively from `state.allEquipment` (falling back to `state.equipment` only before initial hydration), while `selectCatalogResults(state)` continues reading `state.equipment`.
- Added automated regression test **`M2.2 Regression Check`** in `tests/state-and-diagnosis.test.js` asserting that when `state.equipment` is filtered to 1 item, `selectCatalogResults(state)` returns `1`, while `selectKpiMetrics(state)` and `selectBorrowableEquipment(state)` preserve all catalog items and total stock counts.

---

## 2. Milestone M4 Insufficient-Evidence Diagnosis Case (Course Rule 3)

> **Course Rule Requirement:** *"Include a diagnosis case where the initial evidence is insufficient to identify a root cause. Explain what further evidence is needed."*

### 2.1 Initial Incident Report & Provided Evidence
During a peer testing session on Journey J3 (`Review or Update`), a tester submitted a single cropped browser screenshot showing:
- The Staff Review card for **Loan #2 (`Rigol DS1054Z Oscilloscope`, Qty: 1)** still displaying a yellow **`Pending`** badge after the tester clicked **`Approve Checkout`**, accompanied by a red banner reading: *"Status transition failed."*

### 2.2 Why Initial Evidence Is Insufficient to Identify the Root Cause
A single UI screenshot showing an unprogressed badge or generic error banner **cannot isolate which architectural layer failed**, because at least **four distinct cross-layer root causes** produce visually identical browser symptoms:

| Candidate Hypothesis | Layer | Mechanism Producing the Identical UI Symptom |
| :--- | :--- | :--- |
| **H1 — Expired or Non-Staff Session Token** | Auth / Security Middleware | The `localStorage` bearer token expired (`401 Unauthorized`) or belonged to a `student` account (`403 Forbidden`), causing `requireStaff` middleware to reject `PATCH /api/loans/2/status` before controller execution. |
| **H2 — Concurrent Stock Depletion** | Domain Business Logic | Another lab technician checked out the remaining oscilloscope moments earlier, reducing `available_stock` to `0` and causing the transaction to abort with `HTTP 409 Conflict (INSUFFICIENT_STOCK)`. |
| **H3 — Stale UI / Double-Click Race** | State Lifecycle Machine | The loan had already been transitioned in another browser tab (`Checked Out -> Checked Out`), triggering `HTTP 409 Conflict (INVALID_STATE_TRANSITION)`. |
| **H4 — Client Post-Mutation Refresh Bug** | Front-End Rendering | `PATCH /api/loans/2/status` actually succeeded (`HTTP 200 OK`) and decremented SQLite `available_stock`, but a client-side exception inside `refreshAllData()` prevented the DOM from re-rendering while throwing into the `catch` handler! |

Notice how critical **H4** is: under H4, retrying the button would fail with `409` because the database **already changed**, whereas under H1–H3 the database **did not change**. Confirming whether business state is healthy therefore cannot rely on a screenshot or even an HTTP status code alone.

### 2.3 Further Evidence Required to Isolate the Root Cause
To deterministically pinpoint the root cause across layers, the following three diagnostic artifacts must be collected together:

1. **Browser DevTools Network Trace (`PATCH /api/loans/2/status`):**
   - Request URL, HTTP method, presence of `Authorization: Bearer <token>` header, and exact JSON request body (`{ "status": "Checked Out", "staffNote": "..." }`).
   - Exact HTTP response status (`200`, `401`, `403`, `409`, or `500`) and structured JSON error `code` (`INVALID_OR_EXPIRED_TOKEN`, `STAFF_ROLE_REQUIRED`, `INSUFFICIENT_STOCK`, or `INVALID_STATE_TRANSITION`).
2. **Browser Console & Client State Snapshot:**
   - Any uncaught JavaScript stack trace during `refreshAllData()` or `renderStaffView()`, plus `store.getState().auth.user` and `store.getState().staffLoans`.
3. **Direct SQLite Before/After Verification Query:**
   - Execute `SELECT id, status, quantity, reviewed_by, updated_at FROM loans WHERE id = 2;` and `SELECT id, code, total_stock, available_stock FROM equipment WHERE id = 5;` to verify authoritative stored state independent of the UI.

---

## 3. Open Defects, Known Limitations & Next Actions Register (M4 → M5)

| ID | Category | Description | Status at M5 (Week 15) | Next Action / Scope Decision |
| :--- | :--- | :--- | :--- | :--- |
| **DEF-01** | Client State (M2) | Filtering J1 catalog overwrote global KPI counts and J2 equipment dropdown options. | **Resolved (Closed)** | Fixed in M2-fix commit; guarded by `tests/state-and-diagnosis.test.js` (`M2.2`). |
| **DEF-02** | Error Clarity (M4) | Generic error fallback made cross-layer failures harder to distinguish in UI banner. | **Resolved (Closed)** | Server returns explicit `code` + descriptive `message` surfaced directly in `#global-banner`. |
| **LIM-01** | Real-Time Sync | Concurrent staff tabs require clicking `Refresh Queue` (or performing an action) to see updates made on another workstation. | **Known Limitation** | Introduce Server-Sent Events (SSE) or WebSockets in future iteration. |
| **LIM-02** | Notifications | Students check loan approval via the Loan Tracker rather than receiving automated email/SMS alerts. | **Excluded by Scope** | Explicitly excluded in approved Project Proposal Section 2; planned for Future Work. |
| **LIM-03** | Authentication | Uses local database `scrypt` credentials rather than university-wide Microsoft Entra / SSO. | **Excluded by Scope** | Explicitly excluded in approved Project Proposal Section 2; suitable for local campus pilot. |
