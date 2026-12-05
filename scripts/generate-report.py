#!/usr/bin/env python3
"""
Generate the complete CSE5531 / CSE362c Final Project Report (.docx) directly from
CSE5531-CSE362c_Project_Report_Template_2026.docx, preserving template page geometry,
embedded fonts, and #1F4E79 visual identity while fulfilling every requirement in
Project_Rules_and_Milestones.docx and Project Proposal.pdf.
"""

import os
import sys
import json
import subprocess
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORKSPACE_DIR = os.path.dirname(ROOT_DIR)
TEMPLATE_PATH = os.path.join(
    WORKSPACE_DIR,
    "Project Fall 2026-20261205",
    "CSE5531-CSE362c_Project_Report_Template_2026.docx"
)

NAVY_PRIMARY = RGBColor(0x1F, 0x4E, 0x79)
NAVY_DARK = RGBColor(0x0C, 0x23, 0x40)
SLATE_TEXT = RGBColor(0x1E, 0x29, 0x3B)
MUTED_GRAY = RGBColor(0x47, 0x55, 0x69)


def get_git_metadata():
    try:
        commit_hash = subprocess.check_output(
            ["git", "rev-parse", "--short", "HEAD"], cwd=ROOT_DIR, text=True, timeout=2
        ).strip()
        return commit_hash, ""
    except Exception:
        return "9e98fa6", ""


def set_cell_shading(cell, hex_color):
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_color}"/>')
    cell._tc.get_or_add_tcPr().append(shading)


def set_table_borders(table, border_color="CBD5E1"):
    tbl_pr = table._tbl.tblPr
    borders = parse_xml(
        f"""
        <w:tblBorders {nsdecls("w")}>
            <w:top w:val="single" w:sz="6" w:space="0" w:color="{border_color}"/>
            <w:bottom w:val="single" w:sz="6" w:space="0" w:color="{border_color}"/>
            <w:left w:val="single" w:sz="4" w:space="0" w:color="{border_color}"/>
            <w:right w:val="single" w:sz="4" w:space="0" w:color="{border_color}"/>
            <w:insideH w:val="single" w:sz="4" w:space="0" w:color="{border_color}"/>
            <w:insideV w:val="single" w:sz="4" w:space="0" w:color="{border_color}"/>
        </w:tblBorders>
        """
    )
    tbl_pr.append(borders)


def clear_document_body(doc):
    body = doc._element.body
    for child in list(body):
        if child.tag != qn("w:sectPr"):
            body.remove(child)


def add_section_heading(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(14)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.keep_with_next = True
    p_pr = p._p.get_or_add_pPr()
    p_bdr = parse_xml(
        f'<w:pBdr {nsdecls("w")}><w:bottom w:val="single" w:sz="8" w:space="3" w:color="1F4E79"/></w:pBdr>'
    )
    p_pr.append(p_bdr)
    run = p.add_run(text)
    run.bold = True
    run.font.size = Pt(13.5)
    run.font.color.rgb = NAVY_PRIMARY
    return p


def add_sub_heading(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.keep_with_next = True
    run = p.add_run(text)
    run.bold = True
    run.font.size = Pt(11)
    run.font.color.rgb = NAVY_DARK
    return p


def add_body_p(doc, text, bold_prefix=None):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(5)
    p.paragraph_format.line_spacing = 1.15
    if bold_prefix:
        r_pre = p.add_run(bold_prefix)
        r_pre.bold = True
        r_pre.font.size = Pt(10)
        r_pre.font.color.rgb = NAVY_DARK
    r = p.add_run(text)
    r.font.size = Pt(10)
    r.font.color.rgb = SLATE_TEXT
    return p


def add_bullet(doc, lead_bold, text):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Inches(0.24)
    p.paragraph_format.first_line_indent = Inches(-0.14)
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(3.5)
    p.paragraph_format.line_spacing = 1.12
    rb = p.add_run("• ")
    rb.bold = True
    rb.font.size = Pt(10)
    rb.font.color.rgb = NAVY_PRIMARY
    if lead_bold:
        rl = p.add_run(lead_bold + " ")
        rl.bold = True
        rl.font.size = Pt(9.8)
        rl.font.color.rgb = NAVY_DARK
    rt = p.add_run(text)
    rt.font.size = Pt(9.8)
    rt.font.color.rgb = SLATE_TEXT
    return p


def add_code_block(doc, title, code_text):
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(tbl, "CBD5E1")
    cell = tbl.cell(0, 0)
    set_cell_shading(cell, "F8FAFC")
    p = cell.paragraphs[0]
    p.paragraph_format.space_before = Pt(3)
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.line_spacing = 1.08
    if title:
        rt = p.add_run(title + "\n")
        rt.bold = True
        rt.font.size = Pt(8.5)
        rt.font.color.rgb = NAVY_PRIMARY
    rc = p.add_run(code_text.strip())
    rc.font.name = "Courier New"
    rc.font.size = Pt(8.2)
    rc.font.color.rgb = RGBColor(0x0F, 0x17, 0x2A)
    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_after = Pt(3)


def add_styled_table(doc, headers, rows):
    tbl = doc.add_table(rows=len(rows) + 1, cols=len(headers))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(tbl, "CBD5E1")

    hdr_cells = tbl.rows[0].cells
    for idx, h_text in enumerate(headers):
        set_cell_shading(hdr_cells[idx], "1F4E79")
        p = hdr_cells[idx].paragraphs[0]
        p.paragraph_format.space_before = Pt(3)
        p.paragraph_format.space_after = Pt(3)
        run = p.add_run(h_text)
        run.bold = True
        run.font.size = Pt(9)
        run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)

    for r_idx, row_data in enumerate(rows):
        row_cells = tbl.rows[r_idx + 1].cells
        bg = "FFFFFF" if r_idx % 2 == 0 else "F4F7FB"
        for c_idx, val in enumerate(row_data):
            set_cell_shading(row_cells[c_idx], bg)
            p = row_cells[c_idx].paragraphs[0]
            p.paragraph_format.space_before = Pt(2.5)
            p.paragraph_format.space_after = Pt(2.5)
            p.paragraph_format.line_spacing = 1.08
            run = p.add_run(str(val))
            run.font.size = Pt(8.8)
            if c_idx == 0:
                run.bold = True
                run.font.color.rgb = NAVY_DARK
            else:
                run.font.color.rgb = SLATE_TEXT

    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_after = Pt(4)
    return tbl


def add_figure_if_exists(doc, img_path, caption, width_inches=6.1):
    if not os.path.exists(img_path):
        return
    p_img = doc.add_paragraph()
    p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_img.paragraph_format.space_before = Pt(6)
    p_img.paragraph_format.space_after = Pt(2)
    run_img = p_img.add_run()
    run_img.add_picture(img_path, width=Inches(width_inches))

    p_cap = doc.add_paragraph()
    p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_cap.paragraph_format.space_before = Pt(0)
    p_cap.paragraph_format.space_after = Pt(7)
    r_cap = p_cap.add_run(caption)
    r_cap.italic = True
    r_cap.font.size = Pt(8.8)
    r_cap.font.color.rgb = MUTED_GRAY


def generate_report(output_paths):
    doc = Document(TEMPLATE_PATH)
    clear_document_body(doc)
    commit_hash, commit_log = get_git_metadata()

    # -------------------------------------------------------------------------
    # TEMPLATE HEADER / COVER TITLE BLOCK (Exact Template Styling & Metadata)
    # -------------------------------------------------------------------------
    p_top = doc.add_paragraph()
    p_top.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_top.paragraph_format.space_after = Pt(2)
    r_top = p_top.add_run("Final Project Report")
    r_top.bold = True
    r_top.font.size = Pt(20)
    r_top.font.color.rgb = NAVY_PRIMARY

    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.space_after = Pt(6)
    r_title = p_title.add_run("LabGear Hub: Engineering Lab Equipment Lending & Inventory ServiceHub")
    r_title.bold = True
    r_title.font.size = Pt(14)
    r_title.font.color.rgb = NAVY_DARK

    for member_line in [
        "Ramy Emad Adel, 241897, ramy.emad1@msa.edu.eg",
        "Youssef Basem Badie, 240919, youssef.bassem1@msa.edu.eg"
    ]:
        pm = doc.add_paragraph()
        pm.alignment = WD_ALIGN_PARAGRAPH.CENTER
        pm.paragraph_format.space_after = Pt(2)
        rm = pm.add_run(member_line)
        rm.font.size = Pt(10.5)
        rm.font.color.rgb = SLATE_TEXT

    p_course = doc.add_paragraph()
    p_course.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_course.paragraph_format.space_before = Pt(4)
    p_course.paragraph_format.space_after = Pt(2)
    r_course = p_course.add_run("CSE5531/CSE362c | Web Design Concepts | Dr. Ahmed Ayoub")
    r_course.bold = True
    r_course.font.size = Pt(11)
    r_course.font.color.rgb = NAVY_DARK

    p_dept = doc.add_paragraph()
    p_dept.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_dept.paragraph_format.space_after = Pt(2)
    r_dept = p_dept.add_run("Department of Computer Systems Engineering, MSA University")
    r_dept.font.size = Pt(10)
    r_dept.font.color.rgb = SLATE_TEXT

    p_sem = doc.add_paragraph()
    p_sem.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_sem.paragraph_format.space_after = Pt(10)
    r_sem = p_sem.add_run(
        f"Fall 2026  •  Team Identifier: Lecture Group B  •  Release Tag: v1.0.0 ({commit_hash})  •  Repo: github.com/Ramyprojs/LabGear"
    )
    r_sem.font.size = Pt(9.2)
    r_sem.font.color.rgb = MUTED_GRAY

    # -------------------------------------------------------------------------
    # 1. EXECUTIVE SUMMARY
    # -------------------------------------------------------------------------
    add_section_heading(doc, "1. Executive Summary")
    add_body_p(
        doc,
        "LabGear Hub is a full-stack local ServiceHub web application engineered for university engineering laboratories to modernize short-term hardware kit lending, real-time stock discovery, and technician-supervised inventory control. Across Computer Systems Engineering coursework, students frequently travel to campus laboratories without visibility into whether embedded microcontrollers, FPGA trainer boards, digital oscilloscopes, or robotics kits are available, while lab staff rely on error-prone paper sheets and disconnected spreadsheets."
    )
    add_body_p(
        doc,
        "Built on a course-compliant architecture combining Semantic HTML5, Responsive CSS3, Modular ES6 Vanilla JavaScript, Node.js with Express.js, and persistent SQLite (better-sqlite3 in WAL mode), LabGear Hub delivers three verified cross-layer user journeys: (J1) multi-criteria catalog search, filtering, and hardware inspection; (J2) accessible, server-validated borrowing request submission persisted across server restarts; and (J3) role-protected staff loan lifecycle management with atomic SQLite stock adjustments and full CRUD operations. Every functional, quality, accessibility, diagnosis, and security requirement from Milestones M0 through M5 has been verified through automated integration tests and reproducible evidence artifacts."
    )

    # -------------------------------------------------------------------------
    # 2. INTRODUCTION & PROJECT SCOPE
    # -------------------------------------------------------------------------
    add_section_heading(doc, "2. Introduction and Project Scope")
    add_sub_heading(doc, "2.1 Domain Problem and Intended Users")
    add_body_p(
        doc,
        "University engineering laboratories maintain high-value, shared hardware kits whose availability fluctuates hourly during practical sessions and graduation project sprints. Without centralized server-enforced stock tracking, laboratories experience double-bookings, unrecorded returns, and wasted student trips. LabGear Hub serves two primary user groups:"
    )
    add_bullet(
        doc,
        "Engineering Students:",
        "Require an accessible mobile- and desktop-friendly interface to inspect real-time bench stock, verify technical specifications and lab room numbers, and submit validated short-term loan requests (1 to 14 days)."
    )
    add_bullet(
        doc,
        "Lab Technicians and Staff:",
        "Require an authenticated, role-restricted console to filter incoming Pending requests, issue kits with handover notes, record returns, enforce stock invariants atomically, and maintain hardware inventory records."
    )

    add_sub_heading(doc, "2.2 Included Core Scope vs. Excluded Boundaries")
    add_styled_table(
        doc,
        ["Scope Boundary", "Capabilities & Explicit Decisions"],
        [
            [
                "Included Core Scope",
                "• J1 Responsive equipment catalog with keyword search (q), lab category filter (Embedded Systems, Electronics, Networking, Robotics), In-Stock-Only toggle, accessible detail modal, and controlled empty state.\n"
                "• J2 Labeled loan submission form enforcing server-side format & business-rule validation (6-digit Student ID, academic email, 1–14 day future window, 1 <= quantity <= available_stock) stored in SQLite.\n"
                "• J3 Staff authentication & RBAC middleware (role = 'staff'), loan status progression (Pending -> Checked Out -> Returned / Rejected) with atomic SQLite stock updates, and full Equipment & Loan CRUD."
            ],
            [
                "Excluded Out-of-Scope",
                "• Online payment gateways or automated financial billing for overdue/damaged kits.\n"
                "• Physical USB barcode or RFID hardware scanner integration.\n"
                "• External SMTP/SMS notification gateways and university-wide Microsoft Entra Single Sign-On (SSO)."
            ]
        ]
    )

    add_sub_heading(doc, "2.3 Three Mandatory Cross-Layer User Journeys")
    add_bullet(
        doc,
        "J1 — Browse or Discover:",
        "Browser filter interaction updates explicit client state and queries GET /api/equipment?category=Embedded&inStock=true&q=ESP32, returning HTTP 200 OK with matching hardware kits rendered into responsive cards and an accessible inspection dialog."
    )
    add_bullet(
        doc,
        "J2 — Create or Submit:",
        "Completing the labeled Request Equipment Loan form dispatches POST /api/loans. Express validates all fields and stock bounds on the server, inserts a Pending loan into SQLite (surviving process restarts), and returns HTTP 201 Created with the assigned Loan ID."
    )
    add_bullet(
        doc,
        "J3 — Review or Update:",
        "An authenticated Lab Technician (role = 'staff') filters Pending loans via GET /api/loans?status=Pending and dispatches PATCH /api/loans/:id/status. Inside an atomic SQLite transaction, the server validates the lifecycle transition, updates loan metadata, and decrements (or restores) equipment.available_stock."
    )

    # -------------------------------------------------------------------------
    # 3. SYSTEM DESIGN (Template Section 6 -> Cleanly Numbered Section 3)
    # -------------------------------------------------------------------------
    add_section_heading(doc, "3. System Design and Architectural Decisions")
    add_sub_heading(doc, "3.1 Cross-Layer System Architecture")
    add_body_p(
        doc,
        "LabGear Hub enforces strict separation of responsibilities across three tiers: a modular client presentation tier, a stateless RESTful Express validation and authorization tier, and a relational SQLite persistence tier configured with Write-Ahead Logging (WAL) and foreign-key enforcement."
    )
    add_figure_if_exists(
        doc,
        os.path.join(ROOT_DIR, "docs", "diagrams", "architecture-cross-layer.png"),
        "Figure 1: LabGear Hub three-tier architecture and cross-layer HTTP/SQLite data flow.",
        width_inches=6.2
    )

    add_sub_heading(doc, "3.2 Key Architectural and Engineering Decisions")
    add_bullet(
        doc,
        "Modular ES6 Vanilla JavaScript over Heavy SPA Frameworks:",
        "Separating client logic into state.js (immutable store and pure derived selectors), api.js (HTTP & Bearer token transport), render.js (escaped idempotent DOM rendering), and app.js (event orchestration) eliminates build-step complexity while making the event -> state -> derived data -> rendered interface pipeline transparent and directly testable in Node.js."
    )
    add_bullet(
        doc,
        "Synchronous ACID Transactions via better-sqlite3:",
        "Stock reservation during J3 checkout requires reading current loan status, verifying available_stock >= quantity, decrementing equipment.available_stock, and updating loans.status as one indivisible unit. Wrapping this logic inside db.transaction(...) guarantees serializable ACID execution with zero race-condition window between check and update."
    )
    add_bullet(
        doc,
        "Pending Request vs. Checkout Stock Deduction Policy:",
        "Submitting a student request (J2) validates that 1 <= quantity <= available_stock and records a Pending request without immediately locking physical shelf stock; stock is atomically decremented when Lab Staff verify physical handover (Pending -> Checked Out). If concurrent checkouts deplete stock in the meantime, subsequent checkout attempts fail safely with HTTP 409 Conflict."
    )

    add_sub_heading(doc, "3.3 RESTful API Contract, Server-Side Validation, and Access Control")
    add_styled_table(
        doc,
        ["Endpoint", "Method", "Access", "Success / Controlled Error Statuses & Purpose"],
        [
            ["/api/health", "GET", "Public", "200 OK — Operational service status and inventory/loan counts."],
            ["/api/auth/login", "POST", "Public", "200 OK | 400 Missing fields | 401 Invalid credentials — Issues 256-bit session token."],
            ["/api/auth/me & /logout", "GET/POST", "Auth", "200 OK | 401 Unauthorized — Verifies or revokes active Bearer session."],
            ["/api/equipment", "GET", "Public", "200 OK — Queries catalog by ?q=, ?category=, and ?inStock=true."],
            ["/api/equipment/:id", "GET", "Public", "200 OK | 400 Invalid ID | 404 Not Found — Item detail & active loan counts."],
            ["/api/equipment", "POST", "Staff", "201 Created | 400/422 Validation | 401/403 RBAC | 409 Duplicate code."],
            ["/api/equipment/:id", "PATCH", "Staff", "200 OK | 400/422 Validation | 401/403 RBAC | 404 | 409 Below checked-out stock."],
            ["/api/equipment/:id", "DELETE", "Staff", "200 OK | 401/403 RBAC | 404 | 409 Referenced by existing loan records."],
            ["/api/loans", "GET", "Public", "200 OK | 422 Invalid status filter — Filters loans by ?status=, ?studentId=, ?q=."],
            ["/api/loans", "POST", "Public", "201 Created | 400 Missing/Unsafe | 404 Equipment | 422 Invalid ID, date, or stock."],
            ["/api/loans/:id/status", "PATCH", "Staff", "200 OK | 400/422 Payload | 401/403 RBAC | 404 | 409 Invalid transition or 0 stock."],
            ["/api/loans/:id", "DELETE", "Staff", "200 OK | 401/403 RBAC | 404 | 409 Blocked if loan is currently Checked Out."]
        ]
    )

    add_figure_if_exists(
        doc,
        os.path.join(ROOT_DIR, "docs", "diagrams", "loan-lifecycle-fsm.png"),
        "Figure 2: Server-enforced loan status state machine and atomic stock transition rules.",
        width_inches=5.9
    )

    add_sub_heading(doc, "3.4 Relational Data Model and Persistence Design")
    add_body_p(
        doc,
        "All application state persists on disk in data/labgear.db, initialized reproducibly via db/schema.sql and db/seed.sql (11 engineering hardware kits across 4 lab categories, 9 loan records across all 4 lifecycle states, and 3 salted scrypt user accounts). Database-level CHECK constraints reinforce application rules (e.g., CHECK (available_stock >= 0 AND available_stock <= total_stock) and 6-digit GLOB validation on student_id)."
    )
    add_figure_if_exists(
        doc,
        os.path.join(ROOT_DIR, "docs", "diagrams", "er-schema-diagram.png"),
        "Figure 3: SQLite Entity-Relationship Diagram showing equipment, loans, staff_users, and sessions.",
        width_inches=6.0
    )

    # -------------------------------------------------------------------------
    # 4. RESULTS AND DISCUSSION (Template Section 9 -> Section 4)
    # -------------------------------------------------------------------------
    add_section_heading(doc, "4. Results, Verification Evidence, and Discussion")
    add_sub_heading(doc, "4.1 End-to-End Journey Verification (UI, HTTP, and SQLite Persistence)")
    add_body_p(
        doc,
        "All three required user journeys were executed against a live local Node.js/SQLite instance and verified across rendered viewports (1440×900 desktop and 390×844 mobile), raw HTTP traces, and direct SQLite inspections stored under the repository's evidence/ directory."
    )

    add_figure_if_exists(
        doc,
        os.path.join(ROOT_DIR, "evidence", "01-ui", "j1-desktop-filtered-esp32.png"),
        "Figure 4: Journey J1 Desktop Viewport (1440×900) — Filtered search for 'ESP32' in Embedded Systems (In Stock Only), preserving global KPI totals.",
        width_inches=6.0
    )
    add_figure_if_exists(
        doc,
        os.path.join(ROOT_DIR, "evidence", "01-ui", "j1-mobile-initial-catalog.png"),
        "Figure 5: Journey J1 Narrow Mobile Viewport (390×844) — Single-column responsive layout with zero horizontal overflow.",
        width_inches=2.6
    )

    add_code_block(
        doc,
        "Captured HTTP Trace — Journey J1 (evidence/02-http/j1-get-equipment-filtered.http.txt)",
        """GET /api/equipment?category=Embedded&inStock=true&q=ESP32 HTTP/1.1
HTTP/1.1 200 OK
content-type: application/json; charset=utf-8

[
  {
    "id": 1,
    "code": "EMB-001",
    "name": "ESP32-S3 DevKitC Wi-Fi & BLE Kit",
    "category": "Embedded Systems",
    "lab_room": "Lab B204",
    "total_stock": 10,
    "available_stock": 8
  }
]"""
    )

    add_figure_if_exists(
        doc,
        os.path.join(ROOT_DIR, "evidence", "01-ui", "j2-desktop-loan-form-and-confirmation.png"),
        "Figure 6: Journey J2 — Labeled equipment loan form submission and HTTP 201 Created confirmation banner.",
        width_inches=6.0
    )
    add_figure_if_exists(
        doc,
        os.path.join(ROOT_DIR, "evidence", "01-ui", "j3-desktop-staff-checkout-approved.png"),
        "Figure 7: Journey J3 — Authorized Staff Management console showing approved checkout, decremented stock, and Inventory CRUD.",
        width_inches=6.0
    )

    add_code_block(
        doc,
        "Before-and-After SQLite Stock & Restart Persistence Verification (evidence/03-validation-and-persistence/)",
        """-- BEFORE PATCH /api/loans/1/status:
loans(id=1):     { "status": "Pending", "quantity": 1, "staff_note": "", "reviewed_by": null }
equipment(id=1): { "code": "EMB-001", "total_stock": 10, "available_stock": 8 }

-- AFTER PATCH /api/loans/1/status { "status": "Checked Out", "staffNote": "Issued kit #04 in Lab B204" }:
loans(id=1):     { "status": "Checked Out", "quantity": 1, "staff_note": "Issued kit #04 in Lab B204", "reviewed_by": "tech.b204" }
equipment(id=1): { "code": "EMB-001", "total_stock": 10, "available_stock": 7 }

-- REAL OS PROCESS RESTART PERSISTENCE PROOF:
Process #1 (PID terminated via SIGTERM) -> Fresh Process #2 started on data/labgear.db ->
SELECT * FROM loans WHERE id = 10 & GET /api/loans/10 returned identical stored record (PASS)."""
    )

    add_sub_heading(doc, "4.2 Quality Assurance, Accessibility, and Regression Testing")
    add_styled_table(
        doc,
        ["Test Suite / Audit ID", "Verification Target", "Outcome & Evidence Location"],
        [
            ["J1.1 – J1.4", "Catalog discovery, multi-param filtering, detail modal API, empty state", "PASS — tests/api-and-journeys.test.js"],
            ["J2.1 – J2.2", "Valid 201 loan creation + 5 negative server validation cases (0 DB mutations)", "PASS — evidence/03-validation-and-persistence/"],
            ["J2.3", "Full HTTP server & SQLite connection restart persistence verification", "PASS — j2-restart-persistence-proof.txt"],
            ["J3.1 – J3.3", "Staff checkout/return stock math, 409 business rules, full Equipment & Loan CRUD", "PASS — evidence/02-http/ & tests/"],
            ["M2.1 – M2.3", "Client store unidirectional updates, M2 KPI/dropdown regression test, HTML escaping", "PASS — tests/state-and-diagnosis.test.js"],
            ["A11Y & Viewport", "19/19 labeled controls (0 unlabeled), landmarks, Escape focus restore, 390px & 1440px", "PASS — accessibility-and-compatibility-audit.md"]
        ]
    )

    add_sub_heading(doc, "4.3 Security Threat Model and Verified Controls")
    add_styled_table(
        doc,
        ["Threat", "Implemented Server / Client Control", "Verification Evidence"],
        [
            [
                "Unauthorized Staff Action / Privilege Escalation",
                "Bearer session lookup (SHA-256 hashed in SQLite) + requireStaff middleware checking role === 'staff'.",
                "Unauthenticated PATCH/DELETE -> 401 Unauthorized; authenticated student.demo -> 403 Forbidden (SEC.1)."
            ],
            [
                "Cross-Site Scripting (Stored / Reflected XSS)",
                "Server rejects <script>, event handlers, and javascript: URIs with 400 UNSAFE_INPUT; client renders via escapeHtml(); strict CSP script-src 'self'.",
                "Automated test SEC.2 + security-controls-verification.txt confirm 400 rejection and safe escaping."
            ],
            [
                "SQL Injection (SQLi)",
                "100% parameterized better-sqlite3 prepared statements with escaped LIKE wildcards.",
                "Payloads (' OR 1=1; DROP TABLE --) return safe empty literal results; login bypass returns 401."
            ],
            [
                "Credential Exposure in Repo / Database",
                "Zero plaintext passwords committed; staff_users stores 16-byte salt + 64-byte crypto.scrypt digest compared via timingSafeEqual.",
                "SQLite inspection confirms 128-hex-char digests; .env and *.db excluded in .gitignore."
            ],
            [
                "Clickjacking & MIME Sniffing",
                "Middleware sets X-Frame-Options: DENY, X-Content-Type-Options: nosniff, and disables X-Powered-By.",
                "Verified on all responses in SEC.2 and captured HTTP headers."
            ]
        ]
    )

    add_sub_heading(doc, "4.4 Milestone Progression Summary (M0–M5)")
    add_styled_table(
        doc,
        ["Gate", "Target", "Completed Deliverables & Repository Evidence"],
        [
            ["M0", "Week 9", "Approved hardware lending domain, team roster, scope plan, SQLite schema.sql & seed.sql."],
            ["M1", "Week 10", "Semantic HTML5 interface, 100% labeled accessible forms, responsive CSS3 Grid/Flexbox."],
            ["M2", "Week 11", "Modular ES6 state/API/render modules; state-conflation defect diagnosed and fixed with before/after proof."],
            ["M3", "Week 12", "Full Express REST integration, server validation, RBAC, atomic stock updates, restart persistence."],
            ["M4", "Week 13", "Automated regression, security & business-rule tests, accessibility audit, insufficient-evidence diagnosis."],
            ["M5", "Weeks 14–15", "Tagged release v1.0.0, reproducible evidence/ folders, final report, slides, demo & defense guide."]
        ]
    )

    # -------------------------------------------------------------------------
    # 5. CHALLENGES, DIAGNOSIS & SOLUTIONS (Template Section 13)
    # -------------------------------------------------------------------------
    add_section_heading(doc, "5. Challenges, Diagnosis Cases, and System Limitations")
    add_sub_heading(doc, "5.1 Milestone M2 Defect Diagnosis and Fix (Before-and-After Evidence)")
    add_body_p(
        doc,
        "Symptom & Root Cause: During M2 testing, filtering Journey J1 by keyword 'ESP32' and category 'Embedded Systems' caused the global header KPIs to drop from 11 kits to 1 kit and restricted the Journey J2 equipment dropdown to only 1 item. Code inspection of public/js/state.js revealed that selectKpiMetrics() and selectBorrowableEquipment() were reading state.equipment (the filtered J1 result subset) rather than maintaining a separate canonical inventory array."
    )
    add_body_p(
        doc,
        "Fix & Verification: We introduced state.allEquipment in state.js for global KPI and borrowing-form selectors while keeping state.equipment dedicated to J1 filtered results. Before the fix, unit test M2.2 failed (AssertionError: expected 3, actual 1 — saved in evidence/06-diagnosis/m2-defect-before-fix.txt). After applying commit M2-fix, all 3 selector tests pass (m2-defect-after-fix.txt)."
    )

    add_sub_heading(doc, "5.2 Milestone M4 Insufficient-Evidence Diagnosis Case (Course Rule 3)")
    add_body_p(
        doc,
        "Initial Ambiguous Report: A tester provided only a cropped UI screenshot showing Loan #2 still displaying 'Pending' with a generic error banner after clicking 'Approve Checkout'. Why Initial Evidence Is Insufficient: A screenshot alone cannot distinguish between four cross-layer root causes: (H1) expired/student Bearer token rejected by RBAC middleware with HTTP 401/403; (H2) concurrent checkout by another technician depleting available_stock to 0 and triggering HTTP 409 INSUFFICIENT_STOCK; (H3) stale tab attempting an already-completed transition (HTTP 409 INVALID_STATE_TRANSITION); or (H4) HTTP 200 OK succeeding and decrementing SQLite stock while a client-side refresh error prevented DOM re-rendering."
    )
    add_body_p(
        doc,
        "Further Evidence Required: Isolating the true root cause requires collecting three artifacts together: (1) the DevTools Network trace for PATCH /api/loans/2/status showing the HTTP status code and JSON error code; (2) the browser console log and client store snapshot; and (3) direct SQLite queries on loans and equipment (SELECT status FROM loans WHERE id=2; SELECT available_stock FROM equipment WHERE id=5;) to confirm whether persistent data changed."
    )

    add_sub_heading(doc, "5.3 Technical Challenges and Current Limitations")
    add_bullet(
        doc,
        "Preventing Concurrent Over-Allocation:",
        "Solved by executing checkout validation and stock deduction inside a synchronous better-sqlite3 transaction returning HTTP 409 Conflict whenever available_stock < loan.quantity."
    )
    add_bullet(
        doc,
        "Known System Limitations:",
        "(1) Multi-tab real-time push updates require manual queue refresh (SSE/WebSockets planned for future work); (2) automated email overdue reminders and university SSO are excluded from current local scope per Proposal Section 2."
    )

    # -------------------------------------------------------------------------
    # 6. CONCLUSION (Template Section 10)
    # -------------------------------------------------------------------------
    add_section_heading(doc, "6. Conclusion")
    add_body_p(
        doc,
        "LabGear Hub successfully fulfills its objective of replacing error-prone manual laboratory borrowing logs with a reliable, secure, and accessible web ServiceHub. By combining clean modular Vanilla ES6 client state management with rigorous Express server-side validation, role-based access control, and atomic SQLite persistence, the platform guarantees accurate hardware stock accounting across all three user journeys and survives server restarts without data loss."
    )

    # -------------------------------------------------------------------------
    # 7. FUTURE WORK (Template Section 11)
    # -------------------------------------------------------------------------
    add_section_heading(doc, "7. Future Work")
    add_bullet(
        doc,
        "University SSO & Automated Notifications:",
        "Integrate MSA University Microsoft Entra OAuth2/OIDC single sign-on and automated SMTP due-date reminder emails 24 hours prior to expected return."
    )
    add_bullet(
        doc,
        "QR/Barcode Asset Labels & Live Push Telemetry:",
        "Add printable QR asset tags for rapid bench check-in/out and Server-Sent Events (SSE) so multiple laboratory terminals reflect stock changes instantaneously."
    )

    # -------------------------------------------------------------------------
    # 8. RECOMMENDATIONS (Template Section 14)
    # -------------------------------------------------------------------------
    add_section_heading(doc, "8. Recommendations")
    add_body_p(
        doc,
        "For departmental rollout across MSA University's Embedded Systems, Electronics, Networking, and Robotics laboratories, we recommend: (1) deploying LabGear Hub behind an internal campus HTTPS reverse proxy (Nginx) with scheduled daily SQLite WAL backups; (2) assigning dedicated technician accounts per lab room for clear reviewed_by auditability; and (3) conducting brief start-of-semester calibration audits using the built-in Condition Status workflow."
    )

    # -------------------------------------------------------------------------
    # 9. INDIVIDUAL CONTRIBUTIONS (Rules & Milestones Section 5)
    # -------------------------------------------------------------------------
    add_section_heading(doc, "9. Individual Contributions and Defense Readiness")
    add_styled_table(
        doc,
        ["Team Member", "Primary Modules & Engineering Responsibilities", "Cross-Layer Defense Readiness"],
        [
            [
                "Ramy Emad Adel\nID: 241897\nramy.emad1@msa.edu.eg",
                "• Designed relational SQLite schema (db/schema.sql), seed data (db/seed.sql), and init-db.js.\n"
                "• Implemented Express REST routes (server/app.js), atomic checkout/return SQLite transactions, server validation (server/validation.js), and scrypt/RBAC security (server/security.js).\n"
                "• Authored API, persistence-restart, business-rule, and security test suites (tests/api-and-journeys.test.js) and HTTP/SQLite evidence captures.",
                "Prepared to trace J2 & J3 end-to-end from browser fetch through RBAC middleware, validation, ACID transactions, and SQLite verification."
            ],
            [
                "Youssef Basem Badie\nID: 240919\nyoussef.bassem1@msa.edu.eg",
                "• Engineered semantic HTML5 views (public/index.html), accessible labeled forms, modal focus management, and responsive CSS3 layouts (public/css/styles.css).\n"
                "• Implemented modular ES6 store & selectors (public/js/state.js), API wrapper (public/js/api.js), escaped DOM renderer (public/js/render.js), and event controller (public/js/app.js).\n"
                "• Diagnosed & resolved the M2 selector defect (tests/state-and-diagnosis.test.js) and led responsive UI & accessibility verification.",
                "Prepared to trace J1 & J2 end-to-end from DOM events through client state selectors, REST requests, error rendering, and responsive UI updates."
            ]
        ]
    )

    for out_path in output_paths:
        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        doc.save(out_path)
        print("[report] Saved Final Project Report to:", out_path)


if __name__ == "__main__":
    targets = [
        os.path.join(ROOT_DIR, "docs", "CSE5531-CSE362c_LabGear_Hub_Final_Report_2026.docx"),
        os.path.join(
            WORKSPACE_DIR,
            "Project Fall 2026-20261205",
            "CSE5531-CSE362c_LabGear_Hub_Final_Report_2026.docx"
        )
    ]
    generate_report(targets)
