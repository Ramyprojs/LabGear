# Regression Verification Log (M2 → M5)

Every milestone change from Week 11 through Week 15 is guarded against regressions by executing `npm test` (`node --test tests/*.test.js`), covering 15 automated checks across two suites:

1. **Client State & Selector Regression (`tests/state-and-diagnosis.test.js`):**
   - `M2.1`: Store subscription lifecycle and immutable `setState` transitions.
   - `M2.2`: Regression guard for the M2 catalog/KPI state-conflation defect — ensures filtering `state.equipment` to 1 item never alters `selectKpiMetrics(state)` (`totalItems`, `availableUnits`) or `selectBorrowableEquipment(state)` (`J2` dropdown options).
   - `M2.3`: REST query URL builder (`GET /api/equipment?category=Embedded&inStock=true&q=ESP32`) and XSS character escaping (`escapeHtml`).

2. **Cross-Layer Integration, Persistence & Security Regression (`tests/api-and-journeys.test.js`):**
   - `J1.1 – J1.4`: Seeded catalog invariants, multi-parameter filtering, detail inspection, and empty-state search.
   - `J2.1 – J2.3`: Valid `201 Created` loan persistence, 5 negative server-side validation rules (`400`/`422`) with zero DB mutation, and full HTTP server + SQLite connection restart persistence.
   - `SEC.1 – SEC.2`: Unauthenticated `401`, student-role `403`, `<script>` XSS blocking (`400`), parameterized SQL injection safety, salted `scrypt` password digest verification, and CSP/security headers.
   - `J3.1 – J3.3`: Authorized staff checkout/return stock math, `409 Conflict` lifecycle & concurrent over-checkout business rules, and full Equipment & Loan CRUD with referential guardrails.
