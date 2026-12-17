# LabGear Hub: Engineering Lab Equipment Lending & Inventory ServiceHub

**Course:** CSE362c / CSE5531 — Web Design Concepts | Fall 2026 | MSA University  
**Team Identifier:** Lecture Group B  
**Team Members:**
- Ramy Emad Adel (Student ID: `241897`) — `ramy.emad1@msa.edu.eg`
- Youssef Basem Badie (Student ID: `240919`) — `youssef.bassem1@msa.edu.eg`

## Project Scope (M0 Summary)
LabGear Hub replaces manual paper/spreadsheet lab logs with an integrated ServiceHub web application for university engineering hardware lending:
- **J1 Browse or Discover:** Responsive equipment catalog with keyword search, category filter (`Embedded Systems`, `Electronics`, `Networking`, `Robotics`), availability filter (`In Stock Only`), and item detail inspection.
- **J2 Create or Submit:** Labeled, accessible loan request form with server-side input & business-rule validation (6-digit Student ID, university email, future <= 14-day return window, `1 <= quantity <= available_stock`) persisted to SQLite.
- **J3 Review or Update:** Role-protected Lab Staff workflow (`Pending` -> `Checked Out` / `Rejected`, `Checked Out` -> `Returned`) with atomic inventory updates and equipment/loan CRUD.

## Out of Scope
- Online payment gateways or automated late-fee billing.
- Physical barcode/RFID scanner hardware integration.
- External SMS/email notification services and university-wide SSO.
