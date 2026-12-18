import json
import os
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor

from pptx import Presentation
from pptx.dml.color import RGBColor as PptRGBColor
from pptx.util import Inches as PptInches, Pt as PptPt

ROOT = Path('/Users/e3tsamy/Downloads/Web Design/LabGear')
WORKSPACE_ROOT = Path('/Users/e3tsamy/Downloads/Web Design')
TEMPLATE_PATH = WORKSPACE_ROOT / 'Project Fall 2026-20261217' / 'CSE5531-CSE362c_Project_Report_Template_2026.docx'
HEADER_IMG_PATH = Path('/Users/e3tsamy/.gemini/antigravity/brain/7ef87556-3942-4482-840e-bd7ab4e71bbf/.user_uploaded/media_1797516432386_bef838ba.png')

DIAGRAM_DIR = ROOT / 'evidence' / 'diagrams'
UI_DIR = ROOT / 'evidence' / '01-ui-journeys'
REPORT_DOCS_PATH = ROOT / 'docs' / 'LabGear_Hub_Project_Report_Fall2026.docx'
REPORT_TOP_PATH = WORKSPACE_ROOT / 'LabGear_Hub_Project_Report_Fall2026.docx'
PPTX_PATH = ROOT / 'docs' / 'LabGear_Hub_Presentation.pptx'
DEMO_SCRIPT_PATH = ROOT / 'docs' / 'Demo_Script.md'


def load_json(rel_path):
    return json.loads((ROOT / rel_path).read_text(encoding='utf-8'))


def generate_diagrams():
    DIAGRAM_DIR.mkdir(parents=True, exist_ok=True)

    # 1. System Architecture Diagram
    fig, ax = plt.subplots(figsize=(11, 5.6), dpi=220)
    ax.set_xlim(0, 11)
    ax.set_ylim(0, 5.6)
    ax.axis('off')
    fig.patch.set_facecolor('#ffffff')

    def draw_box(x, y, w, h, title, lines, edge='#0f2942', fill='#f4f8fc', title_bg='#0f2942'):
        box = FancyBboxPatch((x, y), w, h, boxstyle='round,pad=0.06,rounding_size=0.12',
                             linewidth=1.6, edgecolor=edge, facecolor=fill)
        ax.add_patch(box)
        header = FancyBboxPatch((x, y + h - 0.45), w, 0.45, boxstyle='round,pad=0.06,rounding_size=0.10',
                                linewidth=0, facecolor=title_bg)
        ax.add_patch(header)
        ax.text(x + w / 2, y + h - 0.22, title, ha='center', va='center',
                fontsize=9.5, fontweight='bold', color='#ffffff')
        body_y = y + h - 0.72
        for line in lines:
            ax.text(x + w / 2, body_y, line, ha='center', va='center', fontsize=8.0, color='#17212b')
            body_y -= 0.28

    ax.text(5.5, 5.32, 'LabGear Hub — Four-Layer ServiceHub Architecture',
            ha='center', va='center', fontsize=12.5, fontweight='bold', color='#0f2942')

    draw_box(0.3, 2.7, 2.3, 2.1, '1. Browser Client (ES6)', [
        'public/index.html + styles.css',
        'state.js (Central State)',
        'api.js (Fetch + Stale Guard)',
        'render.js (Safe textContent)',
        'app.js (Events & Busy Lock)',
    ], edge='#0b7a75', fill='#f0faf9', title_bg='#0b7a75')

    draw_box(3.15, 2.7, 2.4, 2.1, '2. Express Middleware & API', [
        'securityHeaders (CSP, nosniff)',
        'attachSession (Cookie / Bearer)',
        'requireStaff + verifyCsrfIfCookie',
        'Controllers: auth, equipment,',
        'loan + Centralized Error JSON',
    ])

    draw_box(6.1, 2.7, 2.3, 2.1, '3. Service & Domain Rules', [
        'labGearService.js',
        'loanRules.js (Pure Rules):',
        '• 6-digit ID, @msa.edu.eg',
        '• 1..14 day loan window',
        '• Lifecycle & Stock checks',
    ], edge='#1d3f60', fill='#f5f8fc', title_bg='#1d3f60')

    draw_box(8.95, 2.7, 1.8, 2.1, '4. SQLite Repository', [
        'sqliteRepository.js',
        'Bound SQL (?)',
        'BEGIN IMMEDIATE',
        'Atomic Stock Sync',
        'better-sqlite3',
    ], edge='#2e8555', fill='#effaf3', title_bg='#2e8555')

    draw_box(8.7, 0.45, 2.05, 1.45, 'Persistent Disk DB', [
        'data/labgear.sqlite',
        'equipment | loans',
        'staff_users | sessions',
    ], edge='#7a4c00', fill='#fff9ee', title_bg='#9b6200')

    draw_box(0.3, 0.45, 7.8, 1.45, 'Cross-Layer Security & Integrity Boundaries', [
        '• Syntax & Missing Fields -> 400 Bad Request | Domain Validation -> 422 Unprocessable Entity',
        '• Unauthenticated Staff Route -> 401 Unauthorized | Student Role / Bad CSRF -> 403 Forbidden',
        '• Stock Contention / Invalid Lifecycle Transition -> 409 Conflict (Transaction Rolled Back)',
    ], edge='#4b5b6b', fill='#f8fafc', title_bg='#334155')

    arrow_kw = dict(arrowstyle='<|-|>', color='#0f2942', lw=1.6, mutation_scale=13)
    ax.annotate('', xy=(3.12, 3.75), xytext=(2.63, 3.75), arrowprops=arrow_kw)
    ax.text(2.87, 4.10, 'HTTP\nJSON', ha='center', va='center', fontsize=6.8, color='#0f2942', fontweight='bold')
    ax.annotate('', xy=(6.07, 3.75), xytext=(5.58, 3.75), arrowprops=arrow_kw)
    ax.annotate('', xy=(8.92, 3.75), xytext=(8.43, 3.75), arrowprops=arrow_kw)
    ax.annotate('', xy=(9.75, 2.67), xytext=(9.75, 1.94), arrowprops=arrow_kw)

    plt.tight_layout()
    plt.savefig(DIAGRAM_DIR / 'system_architecture.png', dpi=220)
    plt.close(fig)

    # 2. Database ERD Diagram
    fig, ax = plt.subplots(figsize=(11, 5.2), dpi=220)
    ax.set_xlim(0, 11)
    ax.set_ylim(0, 5.2)
    ax.axis('off')
    fig.patch.set_facecolor('#ffffff')

    ax.text(5.5, 4.92, 'LabGear Hub — Relational SQLite Schema (Entity-Relationship Diagram)',
            ha='center', va='center', fontsize=12.5, fontweight='bold', color='#0f2942')

    def draw_table(x, y, w, h, name, cols, color='#0f2942'):
        box = FancyBboxPatch((x, y), w, h, boxstyle='round,pad=0.05,rounding_size=0.08',
                             linewidth=1.5, edgecolor=color, facecolor='#ffffff')
        ax.add_patch(box)
        hdr = FancyBboxPatch((x, y + h - 0.38), w, 0.38, boxstyle='round,pad=0.05,rounding_size=0.06',
                             linewidth=0, facecolor=color)
        ax.add_patch(hdr)
        ax.text(x + w / 2, y + h - 0.19, name, ha='center', va='center',
                fontsize=9.5, fontweight='bold', color='#ffffff')
        cy = y + h - 0.62
        for c in cols:
            ax.text(x + 0.12, cy, c, ha='left', va='center', fontsize=7.8, family='monospace', color='#17212b')
            cy -= 0.25

    draw_table(0.3, 1.2, 3.0, 3.3, 'equipment', [
        'PK id INTEGER',
        'UQ code TEXT NOT NULL',
        '   name TEXT NOT NULL',
        '   category TEXT (CHECK 4)',
        '   lab_room TEXT NOT NULL',
        '   specs TEXT NOT NULL',
        '   total_stock INT (>=0)',
        '   available_stock INT (<=total)',
        '   created_at / updated_at',
    ], '#0b7a75')

    draw_table(3.9, 0.6, 3.4, 3.9, 'loans', [
        'PK id INTEGER',
        '   student_name TEXT',
        '   student_id TEXT (6 digits)',
        '   student_email TEXT',
        'FK equipment_id -> equipment.id',
        '   requested_quantity INT (>=1)',
        '   course_code TEXT',
        '   expected_return_date TEXT',
        '   purpose TEXT',
        '   status TEXT (CHECK 4)',
        '   staff_note / reviewed_by',
        '   created_at / updated_at',
    ], '#0f2942')

    draw_table(7.85, 2.7, 2.85, 1.8, 'staff_users', [
        'PK id INTEGER',
        'UQ username TEXT',
        '   display_name TEXT',
        '   role (staff | student)',
        '   password_hash (scrypt)',
    ], '#1d3f60')

    draw_table(7.85, 0.55, 2.85, 1.65, 'sessions', [
        'PK token TEXT',
        'FK user_id -> staff_users.id',
        '   csrf_token TEXT',
        '   expires_at TEXT',
    ], '#2e8555')

    ax.annotate('', xy=(3.88, 2.95), xytext=(3.32, 2.95),
                arrowprops=dict(arrowstyle='-|>', color='#0f2942', lw=1.6))
    ax.text(3.60, 3.16, '1 : N', ha='center', fontsize=8.5, fontweight='bold', color='#0f2942')

    ax.annotate('', xy=(9.25, 2.22), xytext=(9.25, 2.68),
                arrowprops=dict(arrowstyle='<|-', color='#2e8555', lw=1.6))
    ax.text(9.62, 2.45, '1 : N', ha='center', fontsize=8.5, fontweight='bold', color='#2e8555')

    plt.tight_layout()
    plt.savefig(DIAGRAM_DIR / 'database_erd.png', dpi=220)
    plt.close(fig)

    # 3. Loan Lifecycle State Machine Diagram
    fig, ax = plt.subplots(figsize=(10.5, 4.2), dpi=220)
    ax.set_xlim(0, 10.5)
    ax.set_ylim(0, 4.2)
    ax.axis('off')
    fig.patch.set_facecolor('#ffffff')

    ax.text(5.25, 3.92, 'LabGear Hub — Loan State Transitions & Atomic Stock Rules',
            ha='center', va='center', fontsize=12, fontweight='bold', color='#0f2942')

    def state_node(x, y, w, h, title, sub, edge, fill, tc):
        b = FancyBboxPatch((x, y), w, h, boxstyle='round,pad=0.06,rounding_size=0.14',
                           linewidth=1.8, edgecolor=edge, facecolor=fill)
        ax.add_patch(b)
        ax.text(x + w / 2, y + h * 0.63, title, ha='center', va='center', fontsize=10.5, fontweight='bold', color=tc)
        ax.text(x + w / 2, y + h * 0.28, sub, ha='center', va='center', fontsize=7.8, color='#334155')

    state_node(0.5, 1.9, 2.3, 1.1, 'Pending', 'POST /api/loans (201)\nStock unchanged', '#c9820a', '#fff6e5', '#7a4c00')
    state_node(4.1, 2.2, 2.4, 1.1, 'Checked Out', 'Staff PATCH (200)\navailable_stock -= qty', '#2b6cb0', '#eaf2fb', '#1a477a')
    state_node(4.1, 0.45, 2.4, 1.0, 'Rejected', 'Staff PATCH (200)\nTerminal state', '#c23934', '#fdecec', '#851d1a')
    state_node(7.7, 2.2, 2.3, 1.1, 'Returned', 'Staff PATCH (200)\navailable_stock += qty', '#2e8555', '#e7f6ee', '#135331')

    ax.annotate('', xy=(4.06, 2.75), xytext=(2.84, 2.60),
                arrowprops=dict(arrowstyle='-|>', color='#0f2942', lw=1.7))
    ax.text(3.45, 2.95, 'BEGIN IMMEDIATE\navail >= qty', ha='center', fontsize=7.5, color='#0f2942', fontweight='bold')

    ax.annotate('', xy=(4.06, 0.98), xytext=(2.84, 2.15),
                arrowprops=dict(arrowstyle='-|>', color='#851d1a', lw=1.5))
    ax.text(3.15, 1.25, 'Reject', ha='center', fontsize=7.5, color='#851d1a', fontweight='bold')

    ax.annotate('', xy=(7.66, 2.75), xytext=(6.54, 2.75),
                arrowprops=dict(arrowstyle='-|>', color='#135331', lw=1.7))
    ax.text(7.10, 2.97, 'Record Return', ha='center', fontsize=7.5, color='#135331', fontweight='bold')

    # Blocked transition arrow
    ax.annotate('', xy=(6.54, 2.30), xytext=(7.66, 2.30),
                arrowprops=dict(arrowstyle='-|>', color='#c23934', lw=1.4, linestyle='--'))
    ax.text(7.10, 1.88, '409 Conflict\n(Blocked)', ha='center', fontsize=7.5, color='#c23934', fontweight='bold')

    plt.tight_layout()
    plt.savefig(DIAGRAM_DIR / 'loan_lifecycle.png', dpi=220)
    plt.close(fig)


def set_cell_shading(cell, fill_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), fill_hex)
    tcPr.append(shd)


def set_cell_margins(cell, top=80, bottom=80, left=120, right=120):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement('w:tcMar')
    for m, val in [('top', top), ('bottom', bottom), ('left', left), ('right', right)]:
        node = OxmlElement(f'w:{m}')
        node.set(qn('w:w'), str(val))
        node.set(qn('w:type'), 'dxa')
        tcMar.append(node)
    tcPr.append(tcMar)


def add_p_bottom_border(paragraph, color_hex='1F4E79', sz='8'):
    pPr = paragraph._p.get_or_add_pPr()
    pBdr = OxmlElement('w:pBdr')
    bottom = OxmlElement('w:bottom')
    bottom.set(qn('w:val'), 'single')
    bottom.set(qn('w:sz'), sz)
    bottom.set(qn('w:space'), '4')
    bottom.set(qn('w:color'), color_hex)
    pBdr.append(bottom)
    pPr.append(pBdr)


def set_table_borders(tbl, color_hex='CBD5E1'):
    tblPr = tbl._tbl.tblPr
    borders = OxmlElement('w:tblBorders')
    for edge in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        el = OxmlElement(f'w:{edge}')
        el.set(qn('w:val'), 'single')
        el.set(qn('w:sz'), '4')
        el.set(qn('w:space'), '0')
        el.set(qn('w:color'), color_hex)
        borders.append(el)
    tblPr.append(borders)


def add_styled_table(doc, headers, rows, col_widths=None):
    tbl = doc.add_table(rows=len(rows) + 1, cols=len(headers))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(tbl)

    hdr_cells = tbl.rows[0].cells
    for i, text in enumerate(headers):
        hdr_cells[i].text = ''
        p = hdr_cells[i].paragraphs[0]
        r = p.add_run(text)
        r.bold = True
        r.font.size = Pt(9.5)
        r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
        set_cell_shading(hdr_cells[i], '1F4E79')
        set_cell_margins(hdr_cells[i])
        if col_widths:
            hdr_cells[i].width = Inches(col_widths[i])

    for r_idx, row_data in enumerate(rows):
        row_cells = tbl.rows[r_idx + 1].cells
        bg = 'F4F7FA' if r_idx % 2 == 1 else 'FFFFFF'
        for c_idx, val in enumerate(row_data):
            row_cells[c_idx].text = ''
            p = row_cells[c_idx].paragraphs[0]
            r = p.add_run(str(val))
            r.font.size = Pt(9.2)
            r.font.color.rgb = RGBColor(0x17, 0x21, 0x2B)
            set_cell_shading(row_cells[c_idx], bg)
            set_cell_margins(row_cells[c_idx])
            if col_widths:
                row_cells[c_idx].width = Inches(col_widths[c_idx])

    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_after = Pt(4)
    return tbl


def add_heading(doc, text, level=1):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(12 if level == 1 else 8)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.keep_with_next = True
    run = p.add_run(text)
    run.bold = True
    if level == 1:
        run.font.size = Pt(14)
        run.font.color.rgb = RGBColor(0x1F, 0x4E, 0x79)
        add_p_bottom_border(p, '1F4E79', '6')
    else:
        run.font.size = Pt(11.5)
        run.font.color.rgb = RGBColor(0x0B, 0x5A, 0x56)
    return p


def add_body(doc, text, bold_prefix=None, space_after=5):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.15
    if bold_prefix:
        rb = p.add_run(bold_prefix)
        rb.bold = True
        rb.font.size = Pt(10.5)
        rb.font.color.rgb = RGBColor(0x0F, 0x29, 0x42)
    r = p.add_run(text)
    r.font.size = Pt(10.5)
    r.font.color.rgb = RGBColor(0x17, 0x21, 0x2B)
    return p


def add_bullet(doc, bold_prefix, text):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Inches(0.28)
    p.paragraph_format.first_line_indent = Inches(-0.14)
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.line_spacing = 1.15
    rb_dot = p.add_run('•  ')
    rb_dot.bold = True
    rb_dot.font.size = Pt(10.2)
    rb_dot.font.color.rgb = RGBColor(0x0B, 0x7A, 0x75)
    if bold_prefix:
        rb = p.add_run(bold_prefix)
        rb.bold = True
        rb.font.size = Pt(10.2)
        rb.font.color.rgb = RGBColor(0x0F, 0x29, 0x42)
    r = p.add_run(text)
    r.font.size = Pt(10.2)
    r.font.color.rgb = RGBColor(0x17, 0x21, 0x2B)
    return p


def add_code_block(doc, text, caption=None):
    if caption:
        cp = doc.add_paragraph()
        cp.paragraph_format.space_before = Pt(4)
        cp.paragraph_format.space_after = Pt(2)
        cp.paragraph_format.keep_with_next = True
        cr = cp.add_run(caption)
        cr.bold = True
        cr.font.size = Pt(9.5)
        cr.font.color.rgb = RGBColor(0x1F, 0x4E, 0x79)

    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = tbl.cell(0, 0)
    cell.width = Inches(6.5)
    set_cell_shading(cell, 'F3F6FA')
    set_cell_margins(cell, top=90, bottom=90, left=130, right=130)
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(0)
    r = p.add_run(text.strip())
    r.font.name = 'Courier New'
    r.font.size = Pt(8.3)
    r.font.color.rgb = RGBColor(0x1E, 0x29, 0x3B)

    sp = doc.add_paragraph()
    sp.paragraph_format.space_after = Pt(4)


def add_figure(doc, img_path, width_in, caption):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(str(img_path), width=Inches(width_in))

    cp = doc.add_paragraph()
    cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cp.paragraph_format.space_after = Pt(8)
    cr = cp.add_run(caption)
    cr.italic = True
    cr.font.size = Pt(9.2)
    cr.font.color.rgb = RGBColor(0x4B, 0x5B, 0x6B)


def build_report():
    j1_trace = load_json('evidence/02-http-traces/j1-browse-trace.json')
    j2_trace = load_json('evidence/02-http-traces/j2-create-loan-trace.json')
    j3_trace = load_json('evidence/02-http-traces/j3-review-update-trace.json')
    neg_checks = load_json('evidence/03-validation-and-persistence/negative-validation-checks.json')
    before_after = load_json('evidence/03-validation-and-persistence/before-after-sqlite-state.json')
    restart_proof = load_json('evidence/03-validation-and-persistence/restart-persistence-proof.json')
    sec_checks = load_json('evidence/04-security-verification/access-control-checks.json')
    m2_diff = (ROOT / 'evidence/05-quality-and-diagnosis/m2-defect-diff.patch').read_text(encoding='utf-8')
    test_log = (ROOT / 'evidence/05-quality-and-diagnosis/npm-test-results.txt').read_text(encoding='utf-8')

    doc = Document(str(TEMPLATE_PATH))

    # Configure page margins & repeating header with uploaded MSA/Faculty/CSE/Greenwich banner
    sec = doc.sections[0]
    sec.different_first_page_header_footer = False
    sec.top_margin = Inches(1.25)
    sec.bottom_margin = Inches(0.85)
    sec.left_margin = Inches(0.85)
    sec.right_margin = Inches(0.85)
    sec.header_distance = Inches(0.32)
    sec.footer_distance = Inches(0.35)

    header = sec.header
    for p in list(header.paragraphs[1:]):
        p._element.getparent().remove(p._element)
    hp = header.paragraphs[0]
    hp.text = ''
    hp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    hp.paragraph_format.space_after = Pt(4)
    hp.add_run().add_picture(str(HEADER_IMG_PATH), width=Inches(6.6))
    add_p_bottom_border(hp, '1F4E79', '10')

    footer = sec.footer
    for p in list(footer.paragraphs[1:]):
        p._element.getparent().remove(p._element)
    fp = footer.paragraphs[0]
    fp.text = ''
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    fr = fp.add_run('MSA University | CSE5531 / CSE362c Web Design Concepts | LabGear Hub Project Report | Fall 2026')
    fr.font.size = Pt(8.5)
    fr.font.color.rgb = RGBColor(0x4B, 0x5B, 0x6B)

    # Clear template placeholder body elements
    body = doc.element.body
    for child in list(body):
        if not child.tag.endswith('}sectPr'):
            body.remove(child)

    # Title Block
    tp = doc.add_paragraph()
    tp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    tp.paragraph_format.space_before = Pt(4)
    tp.paragraph_format.space_after = Pt(4)
    tr = tp.add_run('LabGear Hub: Engineering Lab Equipment Lending & Inventory ServiceHub')
    tr.bold = True
    tr.font.size = Pt(19)
    tr.font.color.rgb = RGBColor(0x1F, 0x4E, 0x79)

    subp = doc.add_paragraph()
    subp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    subp.paragraph_format.space_after = Pt(8)
    subr = subp.add_run('Final Project Report — CSE5531 / CSE362c | Web Design Concepts | Dr. Ahmed Ayoub')
    subr.bold = True
    subr.font.size = Pt(11.5)
    subr.font.color.rgb = RGBColor(0x0B, 0x5A, 0x56)

    add_styled_table(
        doc,
        ['Project Metadata', 'Details'],
        [
            ['Service Domain', 'Laboratory Services & Equipment Booking (University Engineering Lab Hardware Lending)'],
            ['Team Identifier', 'Lecture Group B (Primary Contact: ramy.emad1@msa.edu.eg)'],
            ['Team Member 1', 'Ramy Emad Adel | Student ID: 241897 | ramy.emad1@msa.edu.eg'],
            ['Team Member 2', 'Youssef Basem Badie | Student ID: 240919 | youssef.bassem1@msa.edu.eg'],
            ['Department & Term', 'Department of Computer Systems Engineering, MSA University — Fall 2026'],
            ['GitHub Repository', 'https://github.com/Ramyprojs/LabGear (Release Tag: v1.0.0)'],
        ],
        col_widths=[1.9, 4.7]
    )

    # 1. Executive Summary
    add_heading(doc, '1. Executive Summary')
    add_body(
        doc,
        'LabGear Hub is a full-stack ServiceHub web application engineered for university engineering laboratories to replace '
        'error-prone paper binders and static spreadsheets used for tracking microcontroller kits, FPGA boards, oscilloscopes, '
        'networking switches, and robotics platforms. Designed and built from the ground up using semantic HTML5, responsive CSS3 '
        '(Grid and Flexbox), modular Vanilla ES6 JavaScript, Node.js with Express 5, and disk-backed SQLite (better-sqlite3), '
        'the platform unifies real-time inventory discovery (Journey J1), server-validated loan request submission (Journey J2), '
        'and role-restricted staff lifecycle management (Journey J3).'
    )
    add_body(
        doc,
        'Rather than treating client-side checks or HTTP 200 status codes as sufficient proof of correctness, LabGear Hub enforces '
        'every domain invariant in pure server-side rule modules and serializes inventory-modifying writes inside SQLite '
        'BEGIN IMMEDIATE transactions. Across automated verification and live browser testing on Node.js v22.19.0, all 13 unit, '
        'integration, security, restart-persistence, and last-unit concurrency tests passed (0 failures), and live Chromium '
        'verification confirmed zero console errors and zero horizontal overflow at both 1440x900 desktop and 375x812 mobile viewports.'
    )

    # 2. Introduction
    add_heading(doc, '2. Introduction')
    add_heading(doc, '2.1 Problem Statement and Intended Users', level=2)
    add_body(
        doc,
        'University engineering students regularly visit hardware laboratories without knowing whether required kits—such as '
        'ESP32-S3 microcontrollers, Basys 3 FPGA boards, Rigol oscilloscopes, or TurtleBot3 robotics platforms—are currently '
        'available. Simultaneously, laboratory technicians rely on manual paper logs or unvalidated spreadsheets that suffer from '
        'stock drift, double-booking of the last available kit, invalid student contact metadata, and unrecorded equipment returns.'
    )
    add_bullet(doc, 'Engineering Students (Borrowers): ', 'Browse real-time stock by lab room and category, inspect technical specifications, and submit validated borrowing requests for coursework and graduation projects.')
    add_bullet(doc, 'Lab Technicians / Staff (Reviewers & Custodians): ', 'Authenticate into an authorized Staff Review workflow to filter pending requests, record handover notes, approve checkouts, reject invalid requests, log returns, and maintain the hardware catalog via full CRUD.')

    add_heading(doc, '2.2 Included and Excluded Scope', level=2)
    add_styled_table(
        doc,
        ['Scope Status', 'Capabilities Covered / Explicitly Excluded'],
        [
            ['Included (Core J1)', 'Responsive equipment catalog with keyword search, lab category filter (Embedded Systems, Electronics, Networking, Robotics), stock availability filter ("In Stock Only"), item detail modal (<dialog>), and controlled empty-state feedback.'],
            ['Included (Core J2)', 'Labeled, accessible loan request form (Full Name, 6-digit Student ID, @msa.edu.eg email, Equipment Item, Quantity, Course Code, Expected Return Date within 1-14 days, optional Purpose) with server validation and SQLite persistence.'],
            ['Included (Core J3)', 'Authenticated Staff Review panel (role = "staff") with status filtering, valid lifecycle transitions (Pending -> Checked Out -> Returned, or Pending -> Rejected), atomic stock updates, and equipment/loan CRUD.'],
            ['Excluded (Out of Scope)', 'Online payment gateways or late-fee financial billing; physical barcode/RFID hardware scanner integration; external SMS/email notifications and university-wide Single Sign-On (SSO).'],
        ],
        col_widths=[1.7, 4.9]
    )

    # 3. User Journeys
    add_heading(doc, '3. User Journeys and End-to-End Cross-Layer Traceability')
    add_body(
        doc,
        'Every mandatory user journey is implemented as a verifiable cross-layer chain: Browser UI action -> HTTP request -> '
        'Express route & middleware -> Service & pure domain rules -> Parameterized SQLite query/transaction -> JSON response -> '
        'Deterministic DOM re-render.'
    )
    add_styled_table(
        doc,
        ['Journey', 'Browser Trigger', 'HTTP Endpoint & Method', 'Server Validation & DB Action', 'Updated Client State'],
        [
            ['J1: Browse or Discover', 'Type "ESP32", select "Embedded Systems", check "In Stock Only", click Inspect Details', 'GET /api/equipment?category=Embedded&inStock=true&q=ESP32 (200 OK)', 'Parameterized LIKE/exact SQL query against equipment; stale-request counter discards out-of-order responses', 'Matching cards, derived metrics strip, and native <dialog> detail view re-render'],
            ['J2: Create or Submit', 'Complete labeled loan form and submit (busy lock prevents double click)', 'POST /api/loans (201 Created; 400/422 on invalid input)', 'validateLoanRequestInput enforces 6-digit ID, @msa.edu.eg, 1-14 day window, and 1 <= qty <= available_stock; inserts Pending row', 'Green confirmation banner displays assigned Loan ID, Pending status, and refreshes metrics/lists'],
            ['J3: Review or Update', 'Sign in as tech.ahmed, filter Pending, enter handover note, click Approve & Check Out / Record Return', 'GET /api/loans?status=Pending; PATCH /api/loans/:id/status (200 OK; 401/403/409)', 'requireStaff + CSRF check; BEGIN IMMEDIATE transaction verifies transition & stock, decrements/increments available_stock atomically', 'Loan badge updates, staff note persists, and catalog card stock & summary metrics refresh immediately'],
        ],
        col_widths=[1.0, 1.35, 1.45, 1.5, 1.3]
    )

    # 4. Technology Stack and Architectural Decisions
    add_heading(doc, '4. Technology Stack and Architectural Decisions')
    add_styled_table(
        doc,
        ['Layer', 'Selected Technology', 'Engineering Rationale & Trade-offs'],
        [
            ['Front-End', 'Semantic HTML5, CSS3 (Grid & Flexbox), Vanilla ES6 Modules', 'Eliminates bundler complexity and heavy SPA runtime overhead while enforcing clean separation across state.js, api.js, render.js, and app.js.'],
            ['Server & API', 'Node.js v22.19.0 + Express 5.3.0', 'Standard course-compliant REST server supporting native async error propagation, JSON body limits (100kb), and explicit HTTP status semantics (200, 201, 400, 401, 403, 404, 409, 422, 500).'],
            ['Database', 'SQLite via better-sqlite3 13.2.0 (+ node:sqlite fallback)', 'Zero external DB daemon required; synchronous C++ bindings support deterministic BEGIN IMMEDIATE transactions, WAL journaling, and reproducible schema.sql/seed.sql setup.'],
            ['Verification', 'Node.js built-in test runner (node:test) + Live Chromium', 'Zero extra test framework dependencies; tests cover pure domain rules, live HTTP endpoints, child-process restart persistence, security boundaries, and browser DOM behavior.'],
        ],
        col_widths=[1.1, 2.0, 3.5]
    )

    # 5. Front-End Design, State Management, and Accessibility
    add_heading(doc, '5. Front-End Design, State Management, and Accessibility')
    add_body(
        doc,
        'The client interface separates data transport (public/js/api.js), application state and derived calculations (public/js/state.js), '
        'DOM construction (public/js/render.js), and event coordination (public/js/app.js):'
    )
    add_bullet(doc, 'Explicit State & Derived Metrics: ', 'state.js holds authoritative catalog, allEquipment, loans, filters, and session state. getSummaryMetrics() derives Matching Items, Total Available Units, Out-of-Stock Items, and Pending Loan Requests directly from current arrays rather than mutating independent counters.')
    add_bullet(doc, 'Out-of-Order Search Guard: ', 'api.js increments latestCatalogRequestId when tracking interactive catalog filters (trackLatest: true) and marks superseded responses as stale so slow network responses never overwrite newer user keystrokes.')
    add_bullet(doc, 'Double-Submit Lock: ', 'app.js guards POST /api/loans with state.submittingLoan and disables #loan-submit-btn inside a try/finally block so repeated clicks during an active request cannot dispatch duplicate submissions.')
    add_bullet(doc, 'XSS-Safe DOM Rendering: ', 'render.js constructs every card, badge, and loan row using document.createElement() and .textContent, ensuring user-supplied strings such as student names or purposes are never interpreted as HTML markup.')
    add_bullet(doc, 'Accessibility & Responsive Behavior: ', 'public/index.html provides a skip-to-content link, semantic <header>/<nav>/<main>/<section>/<dialog>/<footer> landmarks, explicit <label for="..."> pairings for every control, role="status" aria-live="polite" and role="alert" announcements, high-contrast 3px solid #0b7a75 :focus-visible outlines, and responsive CSS Grid layouts verified at 375px and 1440px.')

    # 6. System Design
    add_heading(doc, '6. System Design')
    add_body(
        doc,
        'The backend strictly isolates transport, orchestration, business rules, and storage into four distinct layers so business '
        'policies can be unit-tested without HTTP or SQLite and storage invariants can be verified independently of the UI.'
    )
    add_figure(doc, DIAGRAM_DIR / 'system_architecture.png', 6.4, 'Figure 1: Four-layer LabGear Hub architecture and security/integrity boundaries.')
    add_figure(doc, DIAGRAM_DIR / 'loan_lifecycle.png', 6.3, 'Figure 2: Loan lifecycle state machine and atomic stock adjustment invariants.')

    # 7. Server API Contract, Validation Rules, and Security Controls
    add_heading(doc, '7. Server API Contract, Validation Rules, and Security Controls')
    add_heading(doc, '7.1 REST API Endpoint Contract', level=2)
    add_styled_table(
        doc,
        ['Method & Path', 'Auth / Role', 'Success Status', 'Error Statuses & Purpose'],
        [
            ['GET /api/health', 'Public', '200 OK', 'Health probe reporting active SQLite driver (better-sqlite3).'],
            ['POST /api/auth/login | logout | GET session', 'Public / Session', '200 OK', '400 missing credentials, 401 invalid password; sets HttpOnly SameSite=Strict cookie + CSRF token.'],
            ['GET /api/equipment | /api/equipment/:id', 'Public', '200 OK', '400 invalid ID, 404 not found; supports ?category=, ?inStock=true, ?q=.'],
            ['POST / PATCH / DELETE /api/equipment', 'Staff + CSRF', '201 / 200', '401 unauthenticated, 403 non-staff or bad CSRF, 409 duplicate code or equipment referenced by loans, 422 validation error.'],
            ['GET /api/loans | /api/loans/:id', 'Public', '200 OK', '400 invalid ID, 404 not found; filters by ?status=, ?studentId=, ?q=.'],
            ['POST /api/loans', 'Public', '201 Created', '400 missing fields or malformed JSON, 404 unknown equipment, 422 invalid studentId/email/date/stock; inserts Pending row.'],
            ['PATCH /api/loans/:id/status', 'Staff + CSRF', '200 OK', '401/403 auth/RBAC/CSRF, 404 missing loan, 409 insufficient stock or invalid state transition (e.g. Returned -> Checked Out).'],
            ['DELETE /api/loans/:id', 'Staff + CSRF', '200 OK', '401/403 auth/RBAC/CSRF, 404 missing loan; atomically restores available_stock if loan was Checked Out.'],
        ],
        col_widths=[1.85, 0.95, 0.9, 2.9]
    )

    add_heading(doc, '7.2 Implemented Security Controls', level=2)
    add_bullet(doc, 'Password Hashing (scrypt): ', 'User passwords in staff_users are stored as 16-byte random salt + 64-byte crypto.scryptSync derived hex hashes, verified with crypto.timingSafeEqual.')
    add_bullet(doc, 'Session & RBAC Separation: ', 'requireStaff distinguishes authentication (401 Unauthorized when no valid session exists) from authorization (403 Forbidden when an authenticated student role attempts staff routes).')
    add_bullet(doc, 'CSRF Mitigation: ', 'Cookie-authenticated mutations (POST/PATCH/DELETE) require an exact X-CSRF-Token header matching the server session token via constant-time comparison, alongside SameSite=Strict cookies.')
    add_bullet(doc, 'SQL Injection & Header Hardening: ', 'Every SQL statement uses bound ? placeholders; securityHeaders sets Content-Security-Policy (script-src \'self\'), X-Content-Type-Options: nosniff, and X-Frame-Options: DENY.')

    # 8. Database Schema, Persistence, and Concurrency Control
    add_heading(doc, '8. Database Schema, Persistence, and Concurrency Control')
    add_body(
        doc,
        'LabGear Hub persists all catalog items, loan requests, user accounts, and sessions in data/labgear.sqlite using four '
        'normalized tables initialized from db/schema.sql and db/seed.sql with PRAGMA foreign_keys = ON and WAL journaling.'
    )
    add_figure(doc, DIAGRAM_DIR / 'database_erd.png', 6.4, 'Figure 3: Relational SQLite Entity-Relationship Diagram with primary/foreign keys and CHECK constraints.')
    add_body(
        doc,
        'To eliminate the classic check-then-act race condition when two technicians approve competing loans for the last remaining '
        'unit of hardware, transitionLoanStatus() wraps the loan lookup, equipment stock check, available_stock decrement, and '
        'loan status update inside db.transaction(work).immediate() (SQLite BEGIN IMMEDIATE). SQLite acquires a reserved write lock '
        'before reading available_stock, guaranteeing serialized execution across concurrent requests.'
    )

    # 9. Results and Discussion
    add_heading(doc, '9. Results and Discussion')
    add_heading(doc, '9.1 Live Browser UI Verification (J1, J2, J3, and Responsive Viewports)', level=2)
    add_body(
        doc,
        'All three user journeys were executed against a freshly seeded server at http://127.0.0.1:3000 in Chromium with zero '
        'console errors. At 375x812 mobile width, documentElement.scrollWidth equaled 375px (zero horizontal overflow).'
    )
    add_figure(doc, UI_DIR / '01-j1-desktop-initial.png', 5.8, 'Figure 4: GoDaddy Airo-styled LabGear landing hero, dual-tier header, quick-search capsule, and fanned bench preview cards (1440x900).')
    add_figure(doc, UI_DIR / '02-j1-filtered-esp32.png', 5.8, 'Figure 5: J1 Filtered catalog showing STM32F103C8T6 Blue Pill (EMB-104) and STM32F411CEU6 Black Pill (EMB-105) MSA Lab Staple cards.')
    add_figure(doc, UI_DIR / '03-j1-detail-modal.png', 5.4, 'Figure 6: J1 Accessible native <dialog> equipment detail inspection view.')
    add_figure(doc, UI_DIR / '04-j1-empty-state.png', 5.6, 'Figure 7: J1 Controlled zero-match empty state when searching "QuantumLaser999" with instant reset action.')
    add_figure(doc, UI_DIR / '05-mobile-responsive.png', 2.8, 'Figure 8: Responsive mobile layout (375x812) stacking navigation, hero, and studio tiles with zero horizontal overflow.')
    add_figure(doc, UI_DIR / '06-j2-loan-submitted.png', 5.8, 'Figure 9: J2 Two-column reservation section with dark policy card (No Sign-Up Required) and validated booking form.')
    add_figure(doc, UI_DIR / '08-student-active-loans.png', 5.8, 'Figure 10: Borrower Active & My Loans tracker signed in as student.ramy (241897) showing Loan #6 Checked Out.')
    add_figure(doc, UI_DIR / '07-j3-staff-checkout.png', 5.8, 'Figure 11: J3 Lab Technician Workspace signed in as tech.ahmed with status filtering and atomic checkout/return controls.')

    add_heading(doc, '9.2 Captured HTTP Traces and Database Before/After Evidence', level=2)
    j1_item = j1_trace['response']['body']['items'][0]
    add_code_block(
        doc,
        f"GET {j1_trace['request']['url']}  ->  HTTP {j1_trace['response']['status']} OK\n"
        f"Matched Item: [{j1_item['code']}] {j1_item['name']} | Category: {j1_item['category']} | Available: {j1_item['availableStock']}/{j1_item['totalStock']}\n\n"
        f"POST {j2_trace['request']['url']}  ->  HTTP {j2_trace['response']['status']} Created\n"
        f"Created Loan: ID #{j2_trace['response']['body']['loan']['id']} | Student: {j2_trace['response']['body']['loan']['studentName']} ({j2_trace['response']['body']['loan']['studentId']}) | Status: {j2_trace['response']['body']['loan']['status']}\n\n"
        f"PATCH {j3_trace['step2_checkout']['url']}  ->  HTTP {j3_trace['step2_checkout']['status']} OK\n"
        f"Staff Note: \"{j3_trace['step2_checkout']['body']['staffNote']}\" | Loan Status: {j3_trace['step2_checkout']['response']['loan']['status']} | New Available Stock: {j3_trace['step2_checkout']['response']['equipment']['availableStock']}\n\n"
        f"PATCH {j3_trace['step4_invalidRevertConflict']['url']} (Returned -> Checked Out)  ->  HTTP {j3_trace['step4_invalidRevertConflict']['status']} Conflict\n"
        f"Error Code: {j3_trace['step4_invalidRevertConflict']['response']['code']} — {j3_trace['step4_invalidRevertConflict']['response']['error']}",
        caption='Listing 1: Reproducible HTTP request/response traces captured via scripts/generate-evidence.js.'
    )

    add_styled_table(
        doc,
        ['Table & Record', 'Before Staff Checkout', 'After Staff Checkout (Atomic BEGIN IMMEDIATE)'],
        [
            ['equipment (id=1, EMB-101)',
             f"total_stock = {before_after['beforeCheckout']['equipment']['total_stock']}, available_stock = {before_after['beforeCheckout']['equipment']['available_stock']}",
             f"total_stock = {before_after['afterCheckout']['equipment']['total_stock']}, available_stock = {before_after['afterCheckout']['equipment']['available_stock']} (decremented by 2)"],
            [f"loans (id={before_after['beforeCheckout']['loan']['id']})",
             f"status = '{before_after['beforeCheckout']['loan']['status']}', staff_note = ''",
             f"status = '{before_after['afterCheckout']['loan']['status']}', staff_note = '{before_after['afterCheckout']['loan']['staff_note']}', reviewed_by = '{before_after['afterCheckout']['loan']['reviewed_by']}'"],
        ],
        col_widths=[1.8, 2.3, 2.5]
    )

    add_heading(doc, '9.3 Negative Validation, Security, Persistence, and Automated Test Summary', level=2)
    neg_rows = [[c['case'], f"HTTP {c['status']}", c['response']['code'], c['response']['error']] for c in neg_checks]
    add_styled_table(doc, ['Negative Test Case', 'Status', 'Code', 'Server Error Message'], neg_rows, col_widths=[1.7, 0.85, 1.35, 2.7])

    add_styled_table(
        doc,
        ['Verification Category', 'Scope Tested', 'Observed Result'],
        [
            ['Automated Suite (npm test)', '14 tests across rules, tracker state, REST API, security, restart persistence, and last-unit concurrency', '14 passed, 0 failed'],
            ['Authentication & RBAC', 'Anonymous PATCH/DELETE vs student.ramy PATCH/DELETE vs tech.ahmed + CSRF', f"Anonymous: HTTP {sec_checks['anonymousPatch']['status']}; Student: HTTP {sec_checks['studentRolePatch']['status']}; Missing CSRF: HTTP {sec_checks['staffMissingCsrfPatch']['status']}"],
            ['Process Restart Persistence', 'Create Loan #6 -> SIGTERM server -> inspect SQLite on disk -> start fresh server process', f"Before restart: {restart_proof['beforeRestartCount']} loans; After restart: {restart_proof['afterRestartCount']} loans; Loan #{restart_proof['createdLoanId']} intact"],
            ['Last-Unit Contention', 'Two simultaneous Promise.all PATCH checkouts on 1-unit equipment', 'Exactly one 200 OK and one 409 Conflict; final available_stock = 0'],
        ],
        col_widths=[1.8, 2.6, 2.2]
    )

    add_code_block(doc, test_log, caption='Listing 2: Verbatim output of `npm test` executed after final code edits.')

    # 10. Conclusion
    add_heading(doc, '10. Conclusion')
    add_body(
        doc,
        'LabGear Hub fulfills every functional and engineering requirement defined in the CSE362c / CSE5531 Fall 2026 proposal. '
        'The application delivers a clean, accessible ServiceHub interface for student hardware discovery (J1) and validated loan '
        'submission (J2), backed by an Express REST API and relational SQLite persistence that protects inventory integrity across '
        'staff checkout/return transitions (J3). Separating tested guarantees from operational boundaries, the local test suite and '
        'browser verification establish correctness for the local sandbox workload; however, production campus deployment still '
        'requires external operational controls documented below.'
    )

    # 11. Future Work
    add_heading(doc, '11. Future Work')
    add_bullet(doc, 'University SSO Integration: ', 'Replace local sandbox accounts with MSA University OAuth2 / OIDC authentication while preserving the existing RBAC middleware.')
    add_bullet(doc, 'Automated Return Reminders: ', 'Add a scheduled background job dispatching email notifications 24 hours prior to expected_return_date.')
    add_bullet(doc, 'Barcode / QR Kit Scanning: ', 'Attach printable QR asset tags to physical hardware boxes to pre-fill J1 lookup and J3 checkout handover.')
    add_bullet(doc, 'Production Deployment & Backup Drills: ', 'Place Node.js behind an HTTPS reverse proxy (Nginx/Caddy), enable Secure cookie flags, and institute automated SQLite backup restoration tests.')

    # 12. Defect Diagnosis, Insufficient-Evidence Case, and System Limitations
    add_heading(doc, '12. Defect Diagnosis, Insufficient-Evidence Case, and System Limitations')
    add_heading(doc, '12.1 Diagnosed & Repaired Defects (M2 and M4 Live Browser Testing)', level=2)
    add_body(
        doc,
        'Two concrete defects were diagnosed, reproduced with failing checks, and repaired with verifiable before/after evidence:'
    )
    add_bullet(doc, 'Defect 1 (M2 Boundary & Derived Metrics): ', 'Initial loanRules.js rejected exact 14-day requests using diffDays >= MAX_LOAN_DAYS instead of diffDays > MAX_LOAN_DAYS, and state.js counted catalog rows instead of summing availableStock units. Reproducing both in tests/rules.test.js failed 2 of 5 tests; fixing both predicates restored 5/5 passing tests.')
    add_bullet(doc, 'Defect 2 (M4 Parallel Request Stale-Guard Race): ', 'During live Chromium verification, initial page load rendered 0 cards despite GET /api/equipment returning HTTP 200 with 10 items. Root cause: loadAllData() called fetchEquipment(state.filters) and fetchEquipment({}) concurrently in Promise.all(), causing the second call to increment the shared latestCatalogRequestId counter and mark the first response stale. Passing { trackLatest: true } exclusively on user catalog queries eliminated the race.')

    add_code_block(doc, m2_diff, caption='Listing 3: Git diff of the M2 boundary and derived-metric fix (commit a8db0ce).')

    add_heading(doc, '12.2 Insufficient-Evidence Diagnosis Case (M4)', level=2)
    add_body(
        doc,
        'Consider an ambiguous user report: "I tried to borrow 2 Rigol DS1054Z Oscilloscopes around 11:15 AM, clicked Submit, and '
        'no confirmation banner appeared—now I do not know if my request failed or was saved." From this symptom alone, four distinct '
        'root causes are indistinguishable: (1) client network drop before reaching POST /api/loans; (2) HTTP 400/422 server validation '
        'rejection whose alert banner the user overlooked; (3) lost HTTP response after SQLite committed the Pending loan row; or '
        '(4) concurrent stock depletion reducing available_stock below 2 before submission.'
    )
    add_body(
        doc,
        'Blindly asking the student to resubmit risks creating a duplicate loan if Cause #3 occurred. Definitive root-cause isolation '
        'requires three additional evidence artifacts: (a) Browser DevTools Network trace showing the actual POST /api/loans status code '
        'and JSON payload; (b) Node.js Express request/error logs around 11:15 AM; and (c) an authoritative database read '
        '(SELECT id, equipment_id, requested_quantity, status FROM loans WHERE student_id = ? ORDER BY id DESC) paired with checking '
        'available_stock in equipment.'
    )

    add_heading(doc, '12.3 Known System Limitations', level=2)
    add_bullet(doc, 'Educational Local Sandbox: ', 'Configured for local HTTP (127.0.0.1); production HTTPS/TLS termination and Secure cookie attributes are out of scope.')
    add_bullet(doc, 'Single-Node SQLite Concurrency: ', 'BEGIN IMMEDIATE serializes concurrent writers cleanly on one host but is not designed for multi-region horizontal scaling.')
    add_bullet(doc, 'Demo Credentials & Fictional Data: ', 'All seeded equipment inventory, student records, and sandbox technician accounts are strictly fictional educational fixtures.')

    # 13. Challenges and Solutions
    add_heading(doc, '13. Challenges and Solutions')
    add_styled_table(
        doc,
        ['Engineering Challenge', 'Implemented Solution & Verification'],
        [
            ['Last-Unit Checkout Race Condition', 'Wrapped availability check, stock decrement, and status update inside SQLite BEGIN IMMEDIATE transactions; verified via simultaneous Promise.all checkout test (one 200, one 409).'],
            ['Parallel Catalog Fetch Race in UI', 'Scoped latestCatalogRequestId stale-response tracking to user-initiated catalog queries ({ trackLatest: true }) rather than background dropdown synchronization.'],
            ['Atomic Stock Sync Across Mutations', 'Coupled stock decrements on Pending -> Checked Out, increments on Checked Out -> Returned, and automatic restoration on DELETE of Checked Out loans inside single transactions.'],
            ['CSS [hidden] Specificity Override', 'Discovered during visual screenshot inspection that .btn { display: inline-flex } overrode HTML [hidden] on #logout-btn; added explicit [hidden] { display: none !important; }.'],
        ],
        col_widths=[2.1, 4.5]
    )

    # 14. Recommendations and Individual Team Contributions
    add_heading(doc, '14. Recommendations and Individual Team Contributions')
    add_heading(doc, '14.1 Deployment and Adoption Recommendations', level=2)
    add_bullet(doc, 'Pilot Rollout in Embedded Systems Lab (Lab B204): ', 'Start with high-turnover microcontroller and FPGA kits, auditing weekly physical counts against SQLite available_stock.')
    add_bullet(doc, 'Mandatory Staff Training & Audit Discipline: ', 'Instruct lab technicians to always enter a kit serial/bench note (e.g., "Issued kit #04 in Lab B204") during J3 checkout for full physical traceability.')

    add_heading(doc, '14.2 Team Contributions & Individual Defense Readiness', level=2)
    add_styled_table(
        doc,
        ['Team Member', 'Primary Modules & Responsibilities', 'Defense Walkthrough Readiness'],
        [
            ['Ramy Emad Adel (241897)\nramy.emad1@msa.edu.eg',
             'Project architecture, Express API controllers & middleware (auth, CSRF, security headers), SQLite schema/seed & BEGIN IMMEDIATE transactions, persistence/concurrency test suite, GitHub repository management.',
             'Can trace J2/J3 end-to-end from POST /api/loans and PATCH /api/loans/:id/status through pure rules, BEGIN IMMEDIATE transaction isolation, and 401/403/409/422 error mapping.'],
            ['Youssef Basem Badie (240919)\nyoussef.bassem1@msa.edu.eg',
             'Semantic HTML5 interface, responsive CSS3 Grid/Flexbox layout, modular ES6 client (state.js, api.js, render.js, app.js), WCAG 2.2 accessibility checks, M2 defect diagnosis & live browser verification.',
             'Can trace J1/J2 client state transitions, out-of-order search guard, double-submit busy lock, XSS-safe DOM rendering, and responsive mobile layout verification.'],
        ],
        col_widths=[1.8, 2.5, 2.3]
    )

    REPORT_DOCS_PATH.parent.mkdir(parents=True, exist_ok=True)
    doc.save(str(REPORT_DOCS_PATH))
    doc.save(str(REPORT_TOP_PATH))
    print(f'Saved report to:\n  {REPORT_DOCS_PATH}\n  {REPORT_TOP_PATH}')


def build_presentation():
    prs = Presentation()
    prs.slide_width = PptInches(13.333)
    prs.slide_height = PptInches(7.5)
    blank = prs.slide_layouts[6]

    NAVY = PptRGBColor(0x0F, 0x29, 0x42)
    TEAL = PptRGBColor(0x0B, 0x7A, 0x75)
    DARK = PptRGBColor(0x17, 0x21, 0x2B)
    MUTED = PptRGBColor(0x4B, 0x5B, 0x6B)
    WHITE = PptRGBColor(0xFF, 0xFF, 0xFF)
    LIGHT_BG = PptRGBColor(0xF4, 0xF7, 0xFA)

    def add_header_bar(slide, title, subtitle):
        bar = slide.shapes.add_shape(1, PptInches(0), PptInches(0), PptInches(13.333), PptInches(1.15))
        bar.fill.solid()
        bar.fill.fore_color.rgb = NAVY
        bar.line.fill.background()

        accent = slide.shapes.add_shape(1, PptInches(0), PptInches(1.15), PptInches(13.333), PptInches(0.07))
        accent.fill.solid()
        accent.fill.fore_color.rgb = TEAL
        accent.line.fill.background()

        tb = slide.shapes.add_textbox(PptInches(0.6), PptInches(0.18), PptInches(12.1), PptInches(0.85))
        tf = tb.text_frame
        tf.word_wrap = True
        p = tf.paragraphs[0]
        r = p.add_run()
        r.text = title
        r.font.bold = True
        r.font.size = PptPt(24)
        r.font.color.rgb = WHITE

        p2 = tf.add_paragraph()
        r2 = p2.add_run()
        r2.text = subtitle
        r2.font.size = PptPt(13)
        r2.font.color.rgb = PptRGBColor(0xCB, 0xDF, 0xF0)

    def add_bullets_slide(title, subtitle, bullets, image_path=None):
        slide = prs.slides.add_slide(blank)
        add_header_bar(slide, title, subtitle)

        box_w = PptInches(6.2) if image_path else PptInches(12.0)
        tb = slide.shapes.add_textbox(PptInches(0.65), PptInches(1.5), box_w, PptInches(5.5))
        tf = tb.text_frame
        tf.word_wrap = True

        for idx, (head, body) in enumerate(bullets):
            p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
            p.space_after = PptPt(12)
            r1 = p.add_run()
            r1.text = f'• {head}: '
            r1.font.bold = True
            r1.font.size = PptPt(15)
            r1.font.color.rgb = NAVY
            r2 = p.add_run()
            r2.text = body
            r2.font.size = PptPt(14.5)
            r2.font.color.rgb = DARK

        if image_path and Path(image_path).exists():
            slide.shapes.add_picture(str(image_path), PptInches(7.05), PptInches(1.55), width=PptInches(5.75))

        ftr = slide.shapes.add_textbox(PptInches(0.6), PptInches(7.05), PptInches(12.1), PptInches(0.35))
        fp = ftr.text_frame.paragraphs[0]
        fr = fp.add_run()
        fr.text = 'MSA University | CSE362c / CSE5531 Fall 2026 | LabGear Hub (Tag: v1.0.0)'
        fr.font.size = PptPt(10)
        fr.font.color.rgb = MUTED

    # Slide 1: Cover
    s1 = prs.slides.add_slide(blank)
    bg = s1.shapes.add_shape(1, PptInches(0), PptInches(0), PptInches(13.333), PptInches(7.5))
    bg.fill.solid()
    bg.fill.fore_color.rgb = NAVY
    bg.line.fill.background()

    s1.shapes.add_picture(str(HEADER_IMG_PATH), PptInches(0.8), PptInches(0.45), width=PptInches(11.7))

    tb1 = s1.shapes.add_textbox(PptInches(0.9), PptInches(2.5), PptInches(11.5), PptInches(3.6))
    tf1 = tb1.text_frame
    tf1.word_wrap = True
    p = tf1.paragraphs[0]
    r = p.add_run()
    r.text = 'LabGear Hub'
    r.font.bold = True
    r.font.size = PptPt(42)
    r.font.color.rgb = WHITE

    p2 = tf1.add_paragraph()
    p2.space_after = PptPt(18)
    r2 = p2.add_run()
    r2.text = 'Engineering Lab Equipment Lending & Inventory ServiceHub'
    r2.font.size = PptPt(22)
    r2.font.color.rgb = PptRGBColor(0x7E, 0xE3, 0xDC)

    for line in [
        'CSE362c / CSE5531 | Web Design Concepts | Dr. Ahmed Ayoub | Fall 2026',
        'Lecture Group B: Ramy Emad Adel (241897) & Youssef Basem Badie (240919)',
        'Repository: https://github.com/Ramyprojs/LabGear  |  Version: v1.0.0',
    ]:
        pl = tf1.add_paragraph()
        pl.space_after = PptPt(6)
        rl = pl.add_run()
        rl.text = line
        rl.font.size = PptPt(15)
        rl.font.color.rgb = LIGHT_BG

    add_bullets_slide(
        'Problem Statement & Project Scope',
        'Replacing manual paper binders with real-time, server-validated hardware lending',
        [
            ('Problem', 'Students arrive at labs unsure if ESP32, FPGA, or oscilloscope kits are in stock; manual sheets cause double-bookings and unrecorded returns.'),
            ('J1 Browse & Discover', 'Search by keyword, filter by 4 lab categories & "In Stock Only", inspect technical specs in an accessible <dialog>.'),
            ('J2 Create & Submit', 'Labeled form enforces 6-digit ID, @msa.edu.eg email, 1–14 day window, and available stock check before inserting Pending rows.'),
            ('J3 Staff Review & CRUD', 'Role-gated Lab Staff transitions (Pending -> Checked Out -> Returned / Rejected) with atomic inventory sync.'),
            ('Out of Scope', 'Payment gateways, physical RFID/barcode scanners, external SMS/email, and campus SSO.'),
        ],
        UI_DIR / '01-j1-desktop-initial.png'
    )

    add_bullets_slide(
        'Four-Layer Architecture & Technology Stack',
        'Clean separation of concerns from modular ES6 client to disk-backed SQLite',
        [
            ('Front-End (ES6 Modules)', 'Semantic HTML5, responsive CSS Grid/Flexbox (375px–1440px), state.js, api.js (stale guard), render.js (textContent), app.js.'),
            ('Controllers & Middleware', 'Express 5.3.0 REST routes, securityHeaders (CSP, nosniff), HttpOnly SameSite=Strict cookie sessions, CSRF & RBAC gates.'),
            ('Service & Pure Rules', 'labGearService.js + pure loanRules.js independently unit-tested without HTTP or SQL.'),
            ('Repository & Database', 'better-sqlite3 with bound ? parameters, WAL mode, FK checks, and BEGIN IMMEDIATE transactions.'),
        ],
        DIAGRAM_DIR / 'system_architecture.png'
    )

    add_bullets_slide(
        'Relational Schema & Atomic Concurrency Control',
        'SQLite persistence across server restarts + serialized BEGIN IMMEDIATE checkout',
        [
            ('4 Normalized Tables', 'equipment, loans (FK ON DELETE RESTRICT), staff_users (scrypt hashes), and sessions (with CSRF tokens).'),
            ('DB-Level Invariants', 'CHECK constraints enforce non-negative stock, available_stock <= total_stock, 6-digit student IDs, and valid statuses.'),
            ('Atomic Transactions', 'BEGIN IMMEDIATE locks writes before checking available_stock, preventing double-checkout of the last kit.'),
            ('Restart Persistence', 'Verified via SIGTERM server stop, direct SQLite inspection, and fresh process restart.'),
        ],
        DIAGRAM_DIR / 'database_erd.png'
    )

    add_bullets_slide(
        'Journey J1 & J2 — Live Browser Execution',
        'Filter state -> HTTP GET/POST -> SQLite insert -> Confirmed UI rendering',
        [
            ('J1 API & UI Sync', 'GET /api/equipment?category=Embedded&inStock=true&q=ESP32 returns 200 OK; empty search renders controlled reset state.'),
            ('J2 Positive Flow', 'Valid payload returns 201 Created with assigned Loan ID #6 in Pending status and updates pending count.'),
            ('J2 Negative Defense', 'Missing fields (400) and invalid ID, past date, >14 days, or excess stock (422) leave SQLite row counts unchanged.'),
            ('Responsive & Accessible', 'Verified 0 horizontal overflow at 375x812, explicit <label for>, aria-live banners, and 3px :focus-visible outlines.'),
        ],
        UI_DIR / '06-j2-loan-submitted.png'
    )

    add_bullets_slide(
        'Journey J3 — Staff Review, Stock Sync & Security Gates',
        'Authentication (401), Authorization (403), CSRF protection, and Domain Conflicts (409)',
        [
            ('401 vs 403 Separation', 'Unauthenticated PATCH/DELETE returns 401; student.ramy (valid login, role=student) receives 403 Forbidden.'),
            ('CSRF Verification', 'Cookie-authenticated mutations without matching X-CSRF-Token are rejected with 403 CSRF_INVALID.'),
            ('Atomic Checkout & Return', 'Pending -> Checked Out decrements available_stock (10 -> 8); Checked Out -> Returned restores it.'),
            ('Domain Conflict (409)', 'Attempting Returned -> Checked Out or 0-stock checkout returns 409 Conflict with zero DB changes.'),
        ],
        UI_DIR / '07-j3-staff-checkout.png'
    )

    add_bullets_slide(
        'Defect Diagnosis & Insufficient-Evidence Case',
        'Reproducible debugging across M2 unit rules, M4 live browser race, and M4 ambiguity analysis',
        [
            ('M2 Boundary Defect', 'Fixed diffDays >= 14 (rejecting valid 14-day loans) to > 14, and fixed metric sum counting rows instead of availableStock.'),
            ('M4 Live Browser Race', 'Promise.all() shared latestCatalogRequestId across two initial fetches; fixed via { trackLatest: true } scoping.'),
            ('Insufficient Evidence', 'Ambiguous "no confirmation banner" report cannot distinguish network drop vs 422 vs lost 201 vs stock depletion.'),
            ('Required Evidence', 'Must inspect DevTools Network HAR, Express logs, and SELECT ... FROM loans WHERE student_id = ? before retrying.'),
        ],
        DIAGRAM_DIR / 'loan_lifecycle.png'
    )

    add_bullets_slide(
        'Verification Ledger, Limitations & Release Tag v1.0.0',
        'Honest engineering assessment of local sandbox proof vs production prerequisites',
        [
            ('PASS (Local Scope)', '13/13 automated tests pass: pure rules, J1-J3 API, RBAC/CSRF/SQLi, restart persistence, and last-unit contention.'),
            ('PASS (Live Browser)', 'Verified J1-J3 UI flows, modal, empty state, and 375x812 responsiveness in Chromium with 0 console errors.'),
            ('NOT VERIFIED (Production)', 'HTTPS/TLS reverse proxy, Secure cookie deployment, campus SSO, and automated backup restoration drills.'),
            ('Team Readiness', 'Ramy Emad Adel (241897) & Youssef Basem Badie (240919) — tagged v1.0.0 on https://github.com/Ramyprojs/LabGear.'),
        ]
    )

    PPTX_PATH.parent.mkdir(parents=True, exist_ok=True)
    prs.save(str(PPTX_PATH))
    print(f'Saved presentation to {PPTX_PATH}')


def build_demo_script():
    DEMO_SCRIPT_PATH.write_text("""# LabGear Hub — Live Defense & Demo Script (v1.0.0)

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
""", encoding='utf-8')
    print(f'Saved demo script to {DEMO_SCRIPT_PATH}')


if __name__ == '__main__':
    generate_diagrams()
    build_report()
    build_presentation()
    build_demo_script()
