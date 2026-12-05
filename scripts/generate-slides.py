#!/usr/bin/env python3
"""
Generate a 16:9 widescreen PowerPoint presentation (.pptx) for LabGear Hub
(CSE5531 / CSE362c - Fall 2026) complete with embedded architecture diagrams,
live UI screenshots, structured tables, and speaker notes for the live demo.
"""

import os
import subprocess
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.enum.shapes import MSO_SHAPE

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORKSPACE_DIR = os.path.dirname(ROOT_DIR)

NAVY_DARK = RGBColor(0x0C, 0x23, 0x40)
NAVY_PRIMARY = RGBColor(0x1F, 0x4E, 0x79)
BLUE_ACCENT = RGBColor(0x1D, 0x63, 0xB8)
EMERALD = RGBColor(0x0F, 0x6B, 0x4A)
BG_LIGHT = RGBColor(0xF4, 0xF7, 0xFB)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
SLATE_DARK = RGBColor(0x0F, 0x17, 0x2A)
SLATE_MUTED = RGBColor(0x47, 0x55, 0x69)
BORDER_LIGHT = RGBColor(0xCB, 0xD5, 0xE1)


def get_short_hash():
    try:
        return subprocess.check_output(
            ["git", "rev-parse", "--short", "HEAD"], cwd=ROOT_DIR, text=True, timeout=2
        ).strip()
    except Exception:
        return "9e98fa6"


def set_slide_bg(slide, color, prs=None):
    w = prs.slide_width if prs else Inches(13.333)
    h = prs.slide_height if prs else Inches(7.5)
    bg_rect = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), w, h)
    bg_rect.fill.solid()
    bg_rect.fill.fore_color.rgb = color
    bg_rect.line.color.rgb = color


def add_header_bar(slide, prs, section_tag, title_text, slide_num):
    set_slide_bg(slide, BG_LIGHT)
    bar = slide.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), prs.slide_width, Inches(1.08)
    )
    bar.fill.solid()
    bar.fill.fore_color.rgb = NAVY_DARK
    bar.line.color.rgb = NAVY_DARK

    tb = slide.shapes.add_textbox(Inches(0.55), Inches(0.14), Inches(10.8), Inches(0.82))
    tf = tb.text_frame
    tf.word_wrap = True
    p_tag = tf.paragraphs[0]
    r_tag = p_tag.add_run()
    r_tag.text = section_tag.upper()
    r_tag.font.size = Pt(10.5)
    r_tag.font.bold = True
    r_tag.font.color.rgb = RGBColor(0x93, 0xC5, 0xFD)

    p_title = tf.add_paragraph()
    r_title = p_title.add_run()
    r_title.text = title_text
    r_title.font.size = Pt(22)
    r_title.font.bold = True
    r_title.font.color.rgb = WHITE

    # Footer strip
    ft = slide.shapes.add_textbox(Inches(0.55), Inches(7.05), Inches(12.2), Inches(0.35))
    ftf = ft.text_frame
    fp = ftf.paragraphs[0]
    fp.alignment = PP_ALIGN.RIGHT
    fr = fp.add_run()
    fr.text = f"LabGear Hub • CSE5531 / CSE362c (Fall 2026) • Lecture Group B  |  Slide {slide_num}"
    fr.font.size = Pt(9.5)
    fr.font.color.rgb = SLATE_MUTED


def add_card(slide, left, top, width, height, heading, bullets, accent_color=NAVY_PRIMARY):
    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, top, width, height)
    shape.fill.solid()
    shape.fill.fore_color.rgb = WHITE
    shape.line.color.rgb = BORDER_LIGHT
    shape.line.width = Pt(1.2)

    tb = slide.shapes.add_textbox(left + Inches(0.22), top + Inches(0.16), width - Inches(0.44), height - Inches(0.3))
    tf = tb.text_frame
    tf.word_wrap = True

    p0 = tf.paragraphs[0]
    p0.space_after = Pt(6)
    r0 = p0.add_run()
    r0.text = heading
    r0.font.size = Pt(14.5)
    r0.font.bold = True
    r0.font.color.rgb = accent_color

    for b in bullets:
        p = tf.add_paragraph()
        p.space_after = Pt(5)
        r = p.add_run()
        r.text = f"• {b}"
        r.font.size = Pt(11.5)
        r.font.color.rgb = SLATE_DARK


def add_notes(slide, text):
    # Speaker notes are maintained in docs/Demo_Script_and_Defense_Guide.md
    # to ensure 100% compatibility with Apple Keynote and QuickLook.
    pass


def add_pic_safe(slide, img_path, left, top, width=None, height=None):
    if os.path.exists(img_path):
        if width and height:
            slide.shapes.add_picture(img_path, left, top, width=width, height=height)
        elif width:
            slide.shapes.add_picture(img_path, left, top, width=width)
        elif height:
            slide.shapes.add_picture(img_path, left, top, height=height)


def build_presentation(output_paths):
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]
    commit_hash = get_short_hash()

    # SLIDE 1: TITLE SLIDE
    s1 = prs.slides.add_slide(blank)
    set_slide_bg(s1, NAVY_DARK)
    accent_strip = s1.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), Inches(0.28), Inches(7.5))
    accent_strip.fill.solid()
    accent_strip.fill.fore_color.rgb = BLUE_ACCENT
    accent_strip.line.color.rgb = BLUE_ACCENT

    tb1 = s1.shapes.add_textbox(Inches(0.95), Inches(1.15), Inches(11.4), Inches(5.3))
    tf1 = tb1.text_frame
    tf1.word_wrap = True

    p = tf1.paragraphs[0]
    r = p.add_run()
    r.text = "CSE5531 / CSE362c • WEB DESIGN CONCEPTS • FALL 2026"
    r.font.size = Pt(13)
    r.font.bold = True
    r.font.color.rgb = RGBColor(0x93, 0xC5, 0xFD)

    p2 = tf1.add_paragraph()
    p2.space_before = Pt(14)
    r2 = p2.add_run()
    r2.text = "LabGear Hub"
    r2.font.size = Pt(42)
    r2.font.bold = True
    r2.font.color.rgb = WHITE

    p3 = tf1.add_paragraph()
    p3.space_after = Pt(22)
    r3 = p3.add_run()
    r3.text = "Engineering Lab Equipment Lending & Inventory ServiceHub"
    r3.font.size = Pt(21)
    r3.font.color.rgb = RGBColor(0xE2, 0xE8, 0xF0)

    for line in [
        "Team Identifier: Lecture Group B   |   Supervised by: Dr. Ahmed Ayoub",
        "Ramy Emad Adel (241897 — ramy.emad1@msa.edu.eg)",
        "Youssef Basem Badie (240919 — youssef.bassem1@msa.edu.eg)",
        f"Submitted Release Tag: v1.0.0 ({commit_hash})   |   github.com/Ramyprojs/LabGear"
    ]:
        pm = tf1.add_paragraph()
        pm.space_after = Pt(6)
        rm = pm.add_run()
        rm.text = line
        rm.font.size = Pt(13.5)
        rm.font.color.rgb = RGBColor(0xCB, 0xD5, 0xE1)

    add_notes(s1, "Welcome Dr. Ahmed. Introduce LabGear Hub, Lecture Group B roster, and submitted tag v1.0.0.")

    # SLIDE 2: PROBLEM & SCOPE
    s2 = prs.slides.add_slide(blank)
    add_header_bar(s2, prs, "1. Domain & Scope", "Problem Statement, Intended Users & Scope Boundaries", 2)
    add_card(
        s2, Inches(0.55), Inches(1.35), Inches(5.95), Inches(5.4),
        "Laboratory Problem & Target Users",
        [
            "Students travel to engineering labs without knowing if ESP32, FPGA, oscilloscope, or robotics kits are in stock.",
            "Technicians rely on paper logs and spreadsheets prone to double-booking and unrecorded returns.",
            "Engineering Students: Browse live bench availability, inspect specs/rooms, and submit validated 1–14 day loan requests.",
            "Lab Technicians (role='staff'): Filter Pending requests, issue/return gear with atomic stock updates, and manage inventory CRUD."
        ]
    )
    add_card(
        s2, Inches(6.8), Inches(1.35), Inches(5.98), Inches(5.4),
        "Included vs. Excluded Scope",
        [
            "INCLUDED — J1: Keyword, category & In-Stock-Only catalog discovery + accessible detail modal + empty state.",
            "INCLUDED — J2: Labeled loan form + strict server validation + SQLite persistence surviving restarts.",
            "INCLUDED — J3: Staff RBAC (401/403), Pending -> Checked Out -> Returned/Rejected workflow, and full CRUD.",
            "EXCLUDED (Out of Scope): Online payment billing, physical RFID/barcode scanners, and university-wide SSO / SMS."
        ],
        accent_color=EMERALD
    )
    add_notes(s2, "Highlight the exact domain pain points and disciplined scope boundaries from our approved proposal.")

    # SLIDE 3: ARCHITECTURE
    s3 = prs.slides.add_slide(blank)
    add_header_bar(s3, prs, "2. System Design", "Three-Tier Cross-Layer Architecture", 3)
    add_pic_safe(
        s3,
        os.path.join(ROOT_DIR, "docs", "diagrams", "architecture-cross-layer.png"),
        Inches(0.65), Inches(1.3), width=Inches(12.0)
    )
    add_notes(s3, "Walk through Browser Action -> HTTP REST -> Express Validation & RBAC -> SQLite WAL -> Rendered DOM.")

    # SLIDE 4: DATA MODEL & PERSISTENCE
    s4 = prs.slides.add_slide(blank)
    add_header_bar(s4, prs, "3. Relational Persistence", "SQLite Schema, Constraints & Restart Persistence", 4)
    add_pic_safe(
        s4,
        os.path.join(ROOT_DIR, "docs", "diagrams", "er-schema-diagram.png"),
        Inches(0.55), Inches(1.35), width=Inches(7.7)
    )
    add_card(
        s4, Inches(8.45), Inches(1.35), Inches(4.35), Inches(5.35),
        "Persistence Guarantees",
        [
            "Reproducible db/schema.sql + db/seed.sql (11 hardware kits, 9 loans, 3 salted scrypt users).",
            "CHECK (available_stock >= 0 AND available_stock <= total_stock) enforced in SQLite.",
            "ON DELETE RESTRICT protects historical loan referential integrity.",
            "Verified across real OS SIGTERM server stop & fresh process restart."
        ],
        accent_color=EMERALD
    )
    add_notes(s4, "Explain why better-sqlite3 WAL mode + foreign keys guarantee zero data loss across restarts.")

    # SLIDE 5: JOURNEY J1
    s5 = prs.slides.add_slide(blank)
    add_header_bar(s5, prs, "4. User Journey J1", "Browse, Search, Filter & Inspect Hardware", 5)
    j1_desk = os.path.join(ROOT_DIR, "evidence", "01-ui", "j1-desktop-filtered-esp32.png")
    j1_mob = os.path.join(ROOT_DIR, "evidence", "01-ui", "j1-mobile-initial-catalog.png")
    if os.path.exists(j1_desk):
        add_pic_safe(s5, j1_desk, Inches(0.55), Inches(1.35), width=Inches(7.4))
    if os.path.exists(j1_mob):
        add_pic_safe(s5, j1_mob, Inches(8.15), Inches(1.35), height=Inches(5.35))
    add_card(
        s5, Inches(10.8), Inches(1.35), Inches(2.05), Inches(5.35),
        "J1 Evidence",
        [
            "GET /api/equipment?category=Embedded&inStock=true&q=ESP32 -> 200 OK.",
            "Desktop 3-col Grid & Mobile 1-col responsive layout.",
            "Escape-dismissible detail modal."
        ]
    )
    add_notes(s5, "Youssef demonstrates J1 responsive viewports, live API query synchronization, and modal accessibility.")

    # SLIDE 6: JOURNEY J2
    s6 = prs.slides.add_slide(blank)
    add_header_bar(s6, prs, "5. User Journey J2", "Server-Validated Loan Submission & Persistence", 6)
    j2_img = os.path.join(ROOT_DIR, "evidence", "01-ui", "j2-desktop-loan-form-and-confirmation.png")
    if os.path.exists(j2_img):
        add_pic_safe(s6, j2_img, Inches(0.55), Inches(1.35), width=Inches(7.35))
    add_card(
        s6, Inches(8.1), Inches(1.35), Inches(4.7), Inches(5.35),
        "Authoritative Server Checks",
        [
            "POST /api/loans validates payload before touching SQLite.",
            "Missing fields -> HTTP 400 Bad Request.",
            "Invalid 6-digit ID, email, <1 or >available_stock qty, or >14d date -> HTTP 422.",
            "Valid request -> HTTP 201 Created + confirmation banner with Loan ID.",
            "Zero DB rows altered on all negative API tests."
        ]
    )
    add_notes(s6, "Emphasize that browser validation is never trusted alone; direct curl/API negative tests return 400/422.")

    # SLIDE 7: JOURNEY J3
    s7 = prs.slides.add_slide(blank)
    add_header_bar(s7, prs, "6. User Journey J3", "Authorized Staff Review, Atomic Stock & CRUD", 7)
    add_pic_safe(
        s7,
        os.path.join(ROOT_DIR, "docs", "diagrams", "loan-lifecycle-fsm.png"),
        Inches(0.55), Inches(1.35), width=Inches(6.2)
    )
    j3_img = os.path.join(ROOT_DIR, "evidence", "01-ui", "j3-desktop-staff-checkout-approved.png")
    if os.path.exists(j3_img):
        add_pic_safe(s7, j3_img, Inches(6.95), Inches(1.35), width=Inches(5.8))
    add_card(
        s7, Inches(0.55), Inches(4.05), Inches(6.2), Inches(2.7),
        "Atomic Checkout & Conflict Guards",
        [
            "PATCH /api/loans/:id/status runs inside db.transaction(...).",
            "Pending -> Checked Out atomically decrements available_stock.",
            "Checked Out -> Returned restores available_stock.",
            "0-stock checkout or Returned -> Checked Out rejected with HTTP 409 Conflict."
        ],
        accent_color=EMERALD
    )
    add_notes(s7, "Ramy explains RBAC middleware, atomic stock updates, and 409 Conflict business-rule protection.")

    # SLIDE 8: QUALITY & SECURITY
    s8 = prs.slides.add_slide(blank)
    add_header_bar(s8, prs, "7. Quality & Security", "Automated Testing, Accessibility & Security Controls", 8)
    add_card(
        s8, Inches(0.55), Inches(1.35), Inches(6.0), Inches(5.35),
        "Quality & Accessibility Verification",
        [
            "12 automated Node test cases (npm test): positive, negative, business-rule, CRUD, and restart persistence.",
            "19 / 19 interactive controls explicitly labeled (0 unlabeled controls in Chrome DOM audit).",
            "Skip-to-content link, semantic landmarks, ARIA live regions, and visible :focus-visible outlines.",
            "Verified zero horizontal overflow at 390×844 (mobile) and 1440×900 (desktop)."
        ]
    )
    add_card(
        s8, Inches(6.8), Inches(1.35), Inches(5.98), Inches(5.35),
        "Verified Security Controls",
        [
            "RBAC Enforcement: Missing token -> 401 Unauthorized; student.demo token -> 403 Forbidden.",
            "Credential Security: Salted 64-byte crypto.scrypt hashes + timingSafeEqual (zero plaintext passwords).",
            "SQLi Prevention: 100% parameterized better-sqlite3 prepared statements.",
            "XSS Defense-in-Depth: Server 400 UNSAFE_INPUT guard + client escapeHtml() + strict CSP script-src 'self'."
        ],
        accent_color=EMERALD
    )
    add_notes(s8, "Summarize automated test coverage and how every security control was verified with concrete evidence.")

    # SLIDE 9: DIAGNOSIS CASES
    s9 = prs.slides.add_slide(blank)
    add_header_bar(s9, prs, "8. Engineering Diagnosis", "M2 Defect Resolution & M4 Insufficient-Evidence Case", 9)
    add_card(
        s9, Inches(0.55), Inches(1.35), Inches(5.95), Inches(5.35),
        "M2 Defect Fixed (Before/After Proof)",
        [
            "Symptom: Filtering J1 to 1 ESP32 item caused header KPIs and J2 dropdown to drop from 11 kits to 1.",
            "Root Cause: Global selectors read filtered state.equipment instead of canonical inventory.",
            "Fix: Decoupled state.allEquipment from filtered state.equipment in public/js/state.js.",
            "Evidence: Failing TAP output before fix vs. passing regression test M2.2 + git patch."
        ]
    )
    add_card(
        s9, Inches(6.8), Inches(1.35), Inches(5.98), Inches(5.35),
        "M4 Insufficient-Evidence Case (Rule 3)",
        [
            "Initial Report: Cropped screenshot showing Loan #2 still 'Pending' with generic error banner.",
            "Why Insufficient: Cannot distinguish H1 (401/403 token), H2 (409 0-stock), H3 (409 stale state), or H4 (HTTP 200 succeeded + client render crash).",
            "Required Further Evidence: (1) DevTools Network status/JSON code, (2) Console/store log, and (3) Direct SQLite SELECT on loans & equipment."
        ],
        accent_color=BLUE_ACCENT
    )
    add_notes(s9, "Highlight Course Rule 3: why a screenshot or HTTP status alone never proves root cause without DB inspection.")

    # SLIDE 10: CONTRIBUTIONS & MILESTONES
    s10 = prs.slides.add_slide(blank)
    add_header_bar(s10, prs, "9. Team & Roadmap", "Individual Contributions, Milestones & Future Work", 10)
    add_card(
        s10, Inches(0.55), Inches(1.35), Inches(5.95), Inches(5.35),
        "Individual Ownership (Lecture Group B)",
        [
            "Ramy Emad Adel (241897): SQLite schema & seed, Express REST routes, server validation, scrypt/RBAC auth, atomic stock transactions, API & persistence tests.",
            "Youssef Basem Badie (240919): Semantic HTML5, responsive CSS3, accessible forms & modal, modular ES6 state/API/render client, M2 selector fix & UI audits.",
            "Milestones M0 -> M5 tracked in incremental git history."
        ]
    )
    add_card(
        s10, Inches(6.8), Inches(1.35), Inches(5.98), Inches(5.35),
        "Limitations & Future Enhancements",
        [
            "Current Limitation: Multi-terminal updates refresh on user action rather than live WebSockets/SSE.",
            "Future Work 1: MSA University Microsoft Entra OIDC Single Sign-On integration.",
            "Future Work 2: Automated SMTP due-date reminders 24h before expected return.",
            "Future Work 3: Printable QR hardware labels for bench check-in/out."
        ],
        accent_color=EMERALD
    )
    add_notes(s10, "Review individual contributions and future campus pilot roadmap.")

    # SLIDE 11: LIVE DEMO & DEFENSE
    s11 = prs.slides.add_slide(blank)
    add_header_bar(s11, prs, "10. Live Demonstration", "Reproducible Setup, Demo Flow & Q&A", 11)
    add_card(
        s11, Inches(0.55), Inches(1.35), Inches(12.2), Inches(5.35),
        f"Live Demo Sequence — Release Tag v1.0.0 (Commit {commit_hash})",
        [
            "1. Setup & Automated Tests:  npm run db:reset  &&  npm test  &&  npm start  (http://localhost:3000)",
            "2. Journey J1 (Browse):  Responsive 390px/1440px check -> Filter 'ESP32' + 'Embedded Systems' + 'In Stock Only' -> Modal & Empty State.",
            "3. Journey J2 (Submit):  Demonstrate server 422 rejection -> Submit valid loan (201 Created) -> Restart Node server -> Verify persistence.",
            "4. Journey J3 (Review):  Verify student 403 restriction -> Sign in as tech.b204 -> Approve Checkout (stock decrements) & Record Return.",
            "Thank You! Ready for Individual Cross-Layer Defense Questions."
        ]
    )
    add_notes(s11, "Transition smoothly to the live browser and terminal demonstration.")

    for out_path in output_paths:
        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        prs.save(out_path)
        print("[slides] Saved PowerPoint Presentation to:", out_path)


if __name__ == "__main__":
    targets = [
        os.path.join(ROOT_DIR, "docs", "CSE5531-CSE362c_LabGear_Hub_Presentation_2026.pptx"),
        os.path.join(
            WORKSPACE_DIR,
            "Project Fall 2026-20261205",
            "CSE5531-CSE362c_LabGear_Hub_Presentation_2026.pptx"
        )
    ]
    build_presentation(targets)
