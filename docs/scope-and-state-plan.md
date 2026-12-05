# LabGear Hub — Scope, Interaction & State Plan (M0–M1)

**Course:** CSE362c / CSE5531 — Web Design Concepts (Fall 2026)  
**Instructor:** Dr. Ahmed Ayoub  
**Team Identifier:** Lecture Group B  
**Repository:** https://github.com/Ramyprojs/LabGear  

## Team Roster

| Full Name | Student ID | University Email | Primary Focus |
| :--- | :--- | :--- | :--- |
| **Ramy Emad Adel** | `241897` | `ramy.emad1@msa.edu.eg` | Backend API, SQLite Schema & Transactions, Validation, RBAC Security, Persistence & HTTP Evidence |
| **Youssef Basem Badie** | `240919` | `youssef.bassem1@msa.edu.eg` | Semantic HTML5, Responsive CSS3, Modular ES6 Client State/Rendering, Accessibility & UI Evidence |

---

## 1. One-Page Service Domain & Scope Summary

### Problem & Intended Users
Engineering students frequently travel to university laboratories without knowing whether required hardware kits (microcontrollers, FPGA boards, oscilloscopes, networking switches, robotics platforms) are currently in stock, while lab technicians rely on manual paper/spreadsheet logs that cause double-bookings, stock discrepancies, and unrecorded returns.

- **Engineering Students:** Browse real-time hardware availability, inspect specifications/lab room locations, and submit server-validated short-term equipment loan requests.
- **Lab Technicians / Staff:** Authenticate into an authorized Staff Management workspace to filter loan requests, transition loan lifecycles (`Pending` → `Checked Out` → `Returned`, or `Pending` → `Rejected`), atomically adjust `available_stock`, and perform full equipment/loan CRUD management.

### Included vs. Excluded Scope
- **Included:**
  1. **J1 Browse & Discover:** Responsive equipment catalog with keyword search (`q`), lab category filter (`Embedded Systems`, `Electronics`, `Networking`, `Robotics`), availability toggle (`inStock=true`), detailed hardware inspection modal, and controlled empty state.
  2. **J2 Create & Submit:** Accessible, labeled loan request form (`POST /api/loans`) with strict server-side format and domain validation (6-digit Student ID, university email, 1–14 day future return window, `1 <= quantity <= available_stock`) persisted in SQLite.
  3. **J3 Review & Update:** Role-protected Staff Review & Inventory Management view (`PATCH /api/loans/:id/status`, plus full equipment & loan CRUD) enforcing valid lifecycle transitions and atomic SQLite stock updates.
- **Excluded:** Online financial billing/payment gateways, physical barcode/RFID hardware scanners, and external SMS/university-wide SSO integration.

---

## 2. Explicit Client State & Interaction Plan (M1–M2)

The front-end is structured into modular ES6 responsibilities (`public/js/state.js`, `public/js/api.js`, `public/js/render.js`, `public/js/app.js`) following a deterministic unidirectional data flow:

`User Event → Action Handler → API / State Transition → Derived Selectors → Idempotent DOM Render`

### Centralized Application State Shape (`state.js`)
```json
{
  "activeTab": "catalog",
  "equipment": [],
  "loans": [],
  "filters": {
    "q": "",
    "category": "",
    "inStock": false
  },
  "staffLoanFilter": "Pending",
  "selectedEquipmentId": null,
  "preselectedLoanEquipmentId": null,
  "auth": {
    "token": null,
    "user": null
  },
  "ui": {
    "loadingCatalog": false,
    "loadingLoans": false,
    "banner": null,
    "formErrors": {}
  }
}
```
