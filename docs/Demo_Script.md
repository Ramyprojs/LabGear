# LabGear Hub — Live Defense & Demo Script (v1.0.0)

**Team:** Lecture Group B — Ramy Emad Adel (`241897`) & Youssef Basem Badie (`240919`)  
**Repository:** `https://github.com/Ramyprojs/LabGear` | **Tag:** `v1.0.0`

## Pre-Demo Setup (1 minute)
```bash
npm run db:reset
npm test
npm start
```
Open `http://127.0.0.1:3000` with Browser DevTools -> Network tab open.

## Step 1 — Journey J1: Browse, Filter, Inspect, and Responsive Check (90 seconds)
1. Show the initial catalog (10 items, 57 total available units, 1 out-of-stock item, 2 pending requests).
2. Type `ESP32`, select `Embedded Systems`, check `In Stock Only`. Highlight `GET /api/equipment?category=Embedded+Systems&inStock=true&q=ESP32` returning HTTP `200 OK` in Network tab.
3. Click **Inspect Details** to open `<dialog>`, then close it.
4. Search `QuantumLaser999` to demonstrate the controlled empty state, then click **Show All Equipment**.
5. Toggle DevTools device toolbar (`375x812`) to verify mobile responsiveness with zero horizontal overflow.

## Step 2 — Journey J2: Validated Loan Submission & Persistence (90 seconds)
1. In **Request Equipment Loan**, enter:
   - Full Name: `Ramy Emad Adel`
   - Student ID: `241897`
   - University Email: `ramy.emad1@msa.edu.eg`
   - Equipment: `ESP32-S3 DevKitC Microcontroller Kit` (Qty `2`)
   - Course Code: `CSE362c`, Expected Return Date: 7 days ahead
2. Submit and show `POST /api/loans` returning `201 Created` and the confirmation banner (`Assigned Loan ID #6 | Status: Pending`).
3. Show negative server-side validation (`400`/`422`) and explain how `SIGTERM` stop + restart preserves Loan #6 on disk (`data/labgear.sqlite`).

## Step 3 — Journey J3: Role-Protected Staff Review & Atomic Stock Sync (90 seconds)
1. Click **Student (student.ramy)** -> **Sign In** and show that attempting staff actions returns `403 Forbidden` (authenticated identity != staff authorization).
2. Sign out, click **Staff (tech.ahmed)** -> **Sign In**.
3. Filter loans by `Pending`, enter staff note `Issued kit #04 in Lab B204` on Loan #6, and click **Approve & Check Out**.
4. Show `PATCH /api/loans/6/status` (`200 OK`) with `X-CSRF-Token`, the updated `Checked Out` badge, and the ESP32 catalog card immediately updating from `10 / 12` to `8 / 12`.
5. Click **Record Return** to restore stock back to `10 / 12`.
