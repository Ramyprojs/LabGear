#!/usr/bin/env python3
"""Generate publication-quality architecture, ER schema, and lifecycle diagrams for LabGear Hub."""

import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch

OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "docs", "diagrams")
os.makedirs(OUT_DIR, exist_ok=True)


def draw_box(ax, x, y, w, h, title, lines, header_color="#1F4E79", body_color="#F8FAFC", border_color="#1F4E79"):
    body = FancyBboxPatch(
        (x, y), w, h,
        boxstyle="round,pad=0.02,rounding_size=0.08",
        linewidth=1.8, edgecolor=border_color, facecolor=body_color
    )
    ax.add_patch(body)
    hh = min(0.42, h * 0.28)
    header = FancyBboxPatch(
        (x, y + h - hh), w, hh,
        boxstyle="round,pad=0.02,rounding_size=0.08",
        linewidth=1.5, edgecolor=border_color, facecolor=header_color
    )
    ax.add_patch(header)
    ax.text(x + w / 2, y + h - hh / 2, title, color="white", fontsize=10.5, fontweight="bold",
            ha="center", va="center")
    body_text = "\n".join(lines)
    ax.text(x + 0.14, y + (h - hh) / 2, body_text, color="#0F172A", fontsize=8.7,
            ha="left", va="center", linespacing=1.42)


def draw_arrow(ax, x1, y1, x2, y2, label="", color="#1D63B8", rad=0.0):
    arr = FancyArrowPatch(
        (x1, y1), (x2, y2),
        connectionstyle=f"arc3,rad={rad}",
        arrowstyle="-|>,head_length=7,head_width=4.5",
        linewidth=1.8, color=color
    )
    ax.add_patch(arr)
    if label:
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        ax.text(mx, my + 0.12, label, fontsize=8.2, fontweight="bold", color=color,
                ha="center", va="bottom",
                bbox=dict(boxstyle="round,pad=0.18", facecolor="white", edgecolor="#CBD5E1", lw=0.8))


def build_architecture_diagram():
    fig, ax = plt.subplots(figsize=(12, 5.6), dpi=220)
    ax.set_xlim(0, 12)
    ax.set_ylim(0, 5.6)
    ax.axis("off")

    ax.text(6, 5.28, "LabGear Hub — Cross-Layer System Architecture & End-to-End Request Flow",
            fontsize=13.5, fontweight="bold", color="#0C2340", ha="center")
    ax.text(6, 4.95, "Browser Action → HTTP REST Contract → Server Validation & RBAC → Atomic SQLite Persistence → Rendered State",
            fontsize=9.3, color="#475569", ha="center")

    draw_box(
        ax, 0.35, 1.05, 3.15, 3.55,
        "1. Client Presentation Layer",
        [
            "• Semantic HTML5 & Accessible Forms",
            "• Responsive CSS3 Grid & Flexbox",
            "• ES6 Modules:",
            "   - state.js (Immutable Store & Selectors)",
            "   - api.js (Fetch & Bearer Auth)",
            "   - render.js (Escaped DOM Rendering)",
            "   - app.js (Event Controller)",
            "• Journeys: J1 Catalog, J2 Form, J3 Console"
        ],
        header_color="#0C2340"
    )

    draw_box(
        ax, 4.42, 1.05, 3.25, 3.55,
        "2. Node.js / Express API Layer",
        [
            "• Security Headers (CSP, DENY, nosniff)",
            "• Input Sanitization & XSS Guard",
            "• RBAC Middleware (401 / 403 role='staff')",
            "• Domain Validation (validation.js):",
            "   - 6-digit ID, Email, 1–14d Window",
            "   - 1 <= quantity <= available_stock",
            "   - Lifecycle FSM (409 Conflict Guard)",
            "• REST Routes: /api/equipment, /api/loans"
        ],
        header_color="#1F4E79"
    )

    draw_box(
        ax, 8.6, 1.05, 3.05, 3.55,
        "3. SQLite Persistence (WAL)",
        [
            "• better-sqlite3 File Store (labgear.db)",
            "• Parameterized Prepared Statements",
            "• Atomic ACID Transactions:",
            "   - Checkout decrements available_stock",
            "   - Return increments available_stock",
            "• Relational Tables:",
            "   - equipment, loans",
            "   - staff_users (scrypt), sessions"
        ],
        header_color="#0F6B4A",
        border_color="#0F6B4A"
    )

    draw_arrow(ax, 3.52, 3.35, 4.40, 3.35, "HTTP JSON\nGET/POST/PATCH/DELETE", "#1D63B8")
    draw_arrow(ax, 4.40, 2.05, 3.52, 2.05, "200/201/400/401\n403/409/422 JSON", "#0F6B4A")

    draw_arrow(ax, 7.69, 3.35, 8.58, 3.35, "Prepared SQL &\nACID Transaction", "#1F4E79")
    draw_arrow(ax, 8.58, 2.05, 7.69, 2.05, "Persisted Rows &\nUpdated Stock", "#0F6B4A")

    ax.text(6, 0.42, "Reproducible Initialization: db/schema.sql + db/seed.sql  |  Survives Full Process Restart",
            fontsize=8.8, fontweight="bold", color="#1F4E79", ha="center",
            bbox=dict(boxstyle="round,pad=0.3", facecolor="#E2EEFC", edgecolor="#93C5FD"))

    plt.tight_layout()
    plt.savefig(os.path.join(OUT_DIR, "architecture-cross-layer.png"), dpi=220)
    plt.close(fig)


def build_er_diagram():
    fig, ax = plt.subplots(figsize=(11.5, 5.4), dpi=220)
    ax.set_xlim(0, 11.5)
    ax.set_ylim(0, 5.4)
    ax.axis("off")

    ax.text(5.75, 5.05, "LabGear Hub — Relational SQLite Database Schema (ERD)",
            fontsize=13.5, fontweight="bold", color="#0C2340", ha="center")

    draw_box(
        ax, 0.35, 0.95, 3.2, 3.75,
        "equipment",
        [
            "PK  id : INTEGER",
            "UQ  code : TEXT (e.g., EMB-001)",
            "    name : TEXT NOT NULL",
            "    category : TEXT CHECK(...)",
            "    lab_room : TEXT NOT NULL",
            "    specs : TEXT NOT NULL",
            "    condition_status : TEXT",
            "    total_stock : INT >= 0",
            "    available_stock : INT <= total"
        ],
        header_color="#1F4E79"
    )

    draw_box(
        ax, 4.25, 0.65, 3.35, 4.05,
        "loans",
        [
            "PK  id : INTEGER",
            "FK  equipment_id -> equipment(id)",
            "    student_name : TEXT NOT NULL",
            "    student_id : TEXT (6 digits)",
            "    university_email : TEXT",
            "    course_code : TEXT",
            "    quantity : INT >= 1",
            "    expected_return_date : TEXT",
            "    status : Pending|Checked Out|...",
            "    staff_note, reviewed_by : TEXT"
        ],
        header_color="#0C2340"
    )

    draw_box(
        ax, 8.25, 2.75, 2.9, 1.95,
        "staff_users",
        [
            "PK  id : INTEGER",
            "UQ  username, email : TEXT",
            "    role : 'staff' | 'student'",
            "    password_salt : TEXT (32h)",
            "    password_hash : TEXT (scrypt)"
        ],
        header_color="#0F6B4A",
        border_color="#0F6B4A"
    )

    draw_box(
        ax, 8.25, 0.65, 2.9, 1.65,
        "sessions",
        [
            "PK  token_hash : TEXT (SHA-256)",
            "FK  user_id -> staff_users(id)",
            "    created_at : TEXT",
            "    expires_at : TEXT (8h TTL)"
        ],
        header_color="#475569",
        border_color="#475569"
    )

    draw_arrow(ax, 3.57, 2.85, 4.23, 2.85, "1 : N\nON DELETE RESTRICT", "#1D63B8")
    draw_arrow(ax, 9.7, 2.73, 9.7, 2.32, "1 : N", "#0F6B4A")
    draw_arrow(ax, 8.23, 3.55, 7.62, 2.25, "reviewed_by\n(staff audit)", "#854D0E")

    plt.tight_layout()
    plt.savefig(os.path.join(OUT_DIR, "er-schema-diagram.png"), dpi=220)
    plt.close(fig)


def build_lifecycle_diagram():
    fig, ax = plt.subplots(figsize=(11, 4.4), dpi=220)
    ax.set_xlim(0, 11)
    ax.set_ylim(0, 4.4)
    ax.axis("off")

    ax.text(5.5, 4.05, "Journey J3 — Loan Status State Machine & Atomic Stock Rules",
            fontsize=13, fontweight="bold", color="#0C2340", ha="center")

    draw_box(
        ax, 0.4, 1.55, 2.3, 1.6,
        "Pending",
        [
            "Created via POST /api/loans",
            "Validated: 1 <= qty <= stock",
            "Stock not yet decremented"
        ],
        header_color="#B45309", border_color="#B45309"
    )

    draw_box(
        ax, 4.2, 2.15, 2.65, 1.5,
        "Checked Out",
        [
            "Staff PATCH /status",
            "Atomic SQLite Transaction:",
            "available_stock -= quantity"
        ],
        header_color="#1F4E79", border_color="#1F4E79"
    )

    draw_box(
        ax, 8.2, 2.15, 2.4, 1.5,
        "Returned (Terminal)",
        [
            "Staff PATCH /status",
            "Atomic SQLite Transaction:",
            "available_stock += quantity"
        ],
        header_color="#0F6B4A", border_color="#0F6B4A"
    )

    draw_box(
        ax, 4.2, 0.3, 2.65, 1.35,
        "Rejected (Terminal)",
        [
            "Staff PATCH /status",
            "Reason stored in staff_note",
            "available_stock unchanged"
        ],
        header_color="#B42318", border_color="#B42318"
    )

    draw_arrow(ax, 2.72, 2.65, 4.18, 2.85, "Approve Checkout\n(if stock >= qty)", "#1F4E79")
    draw_arrow(ax, 2.72, 1.85, 4.18, 1.05, "Reject Request", "#B42318")
    draw_arrow(ax, 6.87, 2.9, 8.18, 2.9, "Record Return", "#0F6B4A")

    # Blocked reverse transition
    draw_arrow(ax, 8.2, 2.3, 6.87, 2.3, "Blocked: HTTP 409 Conflict", "#B42318", rad=0.22)

    plt.tight_layout()
    plt.savefig(os.path.join(OUT_DIR, "loan-lifecycle-fsm.png"), dpi=220)
    plt.close(fig)


if __name__ == "__main__":
    build_architecture_diagram()
    build_er_diagram()
    build_lifecycle_diagram()
    print("[diagrams] Generated 3 diagrams in", OUT_DIR)
