# LabGear Hub — Complete Course Rules & Milestones Verification Matrix (M0–M5)

**Course:** CSE362c / CSE5531 — Web Design Concepts (Fall 2026)  
**Team Identifier:** Lecture Group B  
**Students:** Ramy Emad Adel (`241897`), Youssef Basem Badie (`240919`)  
**Release Tag:** `v1.0.0`

---

## 1. Milestone Gate Traceability (Weeks 9–15)

| Gate | Target Week | Course Requirement | Status | Repository Deliverable / Evidence Path |
| :--- | :--- | :--- | :--- | :--- |
| **M0** | Week 9 | Approved domain; team roster; repository; one-page scope with README summary; J1, J2, J3. | **PASS** | `README.md`, `docs/scope-and-state-plan.md`, `db/schema.sql`, `db/seed.sql` |
| **M1** | Week 10 | Semantic & responsive interface; labeled forms; interaction/state plan; meaningful repo history. | **PASS** | `public/index.html`, `public/css/styles.css`, `docs/scope-and-state-plan.md` |
| **M2** | Week 11 | Working client interaction (`event -> state -> derived data -> rendered interface`); modular JS; one defect diagnosed & fixed with before/after evidence. | **PASS** | `public/js/{state,api,render,app}.js`, `evidence/06-diagnosis/m2-defect-{before-fix.txt,after-fix.txt,fix.patch}` |
| **M3** | Week 12 | Browser/server integration; correct HTTP contract; server-side validation; persistent data surviving restart; end-to-end journey. | **PASS** | `server/{app,db,validation,security,index}.js`, `evidence/03-validation-and-persistence/j2-restart-persistence-proof.txt` |
| **M4** | Week 13 | Accessibility/compatibility & regression checks; verified security controls; business-rule test; insufficient-evidence diagnosis; open defects & next actions. | **PASS** | `tests/*.test.js`, `evidence/04-quality/`, `evidence/05-security/`, `docs/diagnosis-and-defects.md` |
| **M5** | Weeks 14–15 | Final tagged version (`v1.0.0`); tested setup; reproducible J1–J3; complete evidence, report, presentation/demo script; individual-defense readiness. | **PASS** | `docs/CSE5531-CSE362c_LabGear_Hub_Final_Report_2026.docx`, `docs/CSE5531-CSE362c_LabGear_Hub_Presentation_2026.pptx`, `docs/Demo_Script_and_Defense_Guide.md` |

---

## 2. Final Submission Checklist Verification

- [x] **README:** Prerequisites, tested `npm install && npm run db:reset && npm test && npm start` instructions, local evaluation credentials, and complete J1–J3 walkthroughs (`README.md`).
- [x] **Source and Data:** Full Express + Vanilla ES6 modular codebase plus reproducible `db/schema.sql` and `db/seed.sql` (`npm run db:reset`).
- [x] **Evidence Folders:** Organized cleanly into `01-ui`, `02-http`, `03-validation-and-persistence`, `04-quality`, `05-security`, and `06-diagnosis`, regenerable via `npm run evidence`.
- [x] **Final Report:** Built directly on `CSE5531-CSE362c_Project_Report_Template_2026.docx` covering scope, system structure, decisions, API/validation, data, quality/security tests, both diagnosis cases, limitations, and individual contributions.
- [x] **Presentation & Demo Script:** 11-slide widescreen `.pptx` presentation plus `docs/Demo_Script_and_Defense_Guide.md` recording release tag `v1.0.0` and individual cross-layer walkthroughs.
