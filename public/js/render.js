import { getFilteredLoans, getSummaryMetrics, getTrackerLoans } from './state.js';

const STAPLE_CODES = new Set(['EMB-101', 'EMB-104', 'EMB-105', 'ELC-204', 'ELC-207']);

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function statusBadgeClass(status) {
  switch (status) {
    case 'Pending':
      return 'badge badge-pending';
    case 'Checked Out':
      return 'badge badge-checked-out';
    case 'Returned':
      return 'badge badge-returned';
    case 'Rejected':
      return 'badge badge-rejected';
    default:
      return 'badge badge-neutral';
  }
}

export function renderMetrics(currentState) {
  const metrics = getSummaryMetrics(currentState);
  document.getElementById('metric-items').textContent = String(metrics.matchingItems);
  document.getElementById('metric-units').textContent = String(metrics.totalAvailableUnits);
  document.getElementById('metric-out-of-stock').textContent = String(metrics.outOfStockItems);
  document.getElementById('metric-pending').textContent = String(metrics.pendingRequests);
  const loanedUnitsEl = document.getElementById('metric-loaned-units');
  if (loanedUnitsEl) {
    loanedUnitsEl.textContent = String(metrics.currentlyLoanedUnits);
  }
  const catAllBadge = document.getElementById('cat-all-badge');
  if (catAllBadge && Array.isArray(currentState.allEquipment)) {
    catAllBadge.textContent = `${currentState.allEquipment.length} KITS`;
  }
}

export function renderAuth(currentState) {
  const badge = document.getElementById('auth-badge');
  const openAuthBtn = document.getElementById('open-auth-btn');
  const staffOpenAuthBtn = document.getElementById('staff-open-auth-btn');
  const logoutBtn = document.getElementById('logout-btn');
  const staffBanner = document.getElementById('staff-access-banner');

  if (currentState.user) {
    badge.textContent = `${currentState.user.displayName} (${currentState.user.role})`;
    badge.hidden = false;
    if (openAuthBtn) openAuthBtn.hidden = true;
    if (staffOpenAuthBtn) staffOpenAuthBtn.hidden = currentState.user.role === 'staff';
    logoutBtn.hidden = false;

    if (currentState.user.role === 'staff') {
      staffBanner.className = 'notice notice-success';
      staffBanner.textContent = `Staff authorization active (${currentState.user.username}). You can approve checkouts, reject requests, record returns, and manage inventory.`;
    } else {
      staffBanner.className = 'notice notice-info';
      staffBanner.textContent = `Signed in as student (${currentState.user.username}). Staff actions remain protected by server-side RBAC (HTTP 403 Forbidden).`;
    }
  } else {
    badge.textContent = '';
    badge.hidden = true;
    if (openAuthBtn) openAuthBtn.hidden = false;
    if (staffOpenAuthBtn) staffOpenAuthBtn.hidden = false;
    logoutBtn.hidden = true;
    staffBanner.className = 'notice notice-info';
    staffBanner.textContent =
      'Viewing in read-only mode. Sign in with a Lab Staff account (e.g., tech.ahmed) to approve checkouts, record returns, or edit inventory.';
  }
}

export function renderCatalog(currentState, handlers) {
  const grid = document.getElementById('equipment-grid');
  const empty = document.getElementById('equipment-empty');
  const statusLine = document.getElementById('catalog-status');

  grid.replaceChildren();

  const items = currentState.catalog;
  if (items.length === 0) {
    empty.hidden = false;
    statusLine.textContent = '0 kits matching current filters.';
    return;
  }

  empty.hidden = true;
  statusLine.textContent = `${items.length} hardware & component kit${items.length === 1 ? '' : 's'} shown.`;

  const isStaff = currentState.user?.role === 'staff';

  for (const item of items) {
    const isStaple = STAPLE_CODES.has(item.code);
    const card = el('article', isStaple ? 'equip-card equip-card-featured' : 'equip-card');

    const top = el('div', 'equip-card-top');
    top.appendChild(el('span', 'badge badge-category', item.category));
    if (isStaple) {
      top.appendChild(el('span', 'equip-staple-tag', 'MSA LAB STAPLE'));
    } else {
      top.appendChild(el('span', 'equip-code', item.code));
    }

    const body = el('div');
    body.appendChild(el('h3', '', item.name));
    body.appendChild(el('p', 'equip-specs', item.specs));

    const stockHero = el('div', 'equip-stock-hero');
    const bigNum = el('strong', item.availableStock > 0 ? 'stock-big-num' : 'stock-big-num is-zero', item.availableStock);
    const bigLabel = el(
      'span',
      'stock-big-label',
      item.availableStock > 0 ? `available / ${item.totalStock} total` : `of ${item.totalStock} (Out of stock)`
    );
    stockHero.append(bigNum, bigLabel);

    const innerStrip = el('div', 'equip-inner-strip');
    innerStrip.appendChild(el('span', '', `${item.labRoom} · ${item.code}`));
    const loanedOut = Math.max(0, Number(item.totalStock) - Number(item.availableStock));
    if (loanedOut > 0) {
      innerStrip.appendChild(el('span', 'stock-loaned-pill', `${loanedOut} on loan`));
    }

    const actions = el('div', 'equip-actions');
    const requestBtn = el('button', 'pill-btn pill-btn-violet pill-btn-sm', item.availableStock > 0 ? 'Reserve Kit' : 'Out of Stock');
    requestBtn.type = 'button';
    requestBtn.disabled = item.availableStock === 0;
    requestBtn.addEventListener('click', () => handlers.onSelectForLoan(item.id));
    actions.appendChild(requestBtn);

    const secondaryRow = el('div', 'equip-secondary-actions');
    const inspectBtn = el('button', 'pill-btn pill-btn-outline-dark pill-btn-sm', 'View Specs');
    inspectBtn.type = 'button';
    inspectBtn.addEventListener('click', () => handlers.onInspect(item.id));
    secondaryRow.appendChild(inspectBtn);

    if (isStaff) {
      const editBtn = el('button', 'pill-btn pill-btn-outline-dark pill-btn-sm', 'Edit');
      editBtn.type = 'button';
      editBtn.addEventListener('click', () => handlers.onEditEquipment(item));
      secondaryRow.appendChild(editBtn);

      const delBtn = el('button', 'pill-btn pill-btn-danger pill-btn-sm', 'Delete');
      delBtn.type = 'button';
      delBtn.addEventListener('click', () => handlers.onDeleteEquipment(item));
      secondaryRow.appendChild(delBtn);
    }

    actions.appendChild(secondaryRow);
    card.append(top, body, stockHero, innerStrip, actions);
    grid.appendChild(card);
  }
}

export function renderEquipmentSelect(currentState) {
  const select = document.getElementById('loan-equipment-id');
  const previous = select.value;
  select.replaceChildren();

  const placeholder = el('option', '', 'Select equipment kit...');
  placeholder.value = '';
  select.appendChild(placeholder);

  for (const item of currentState.allEquipment) {
    const opt = el(
      'option',
      '',
      `${item.name} (${item.labRoom}) — ${item.availableStock} available`
    );
    opt.value = String(item.id);
    if (item.availableStock === 0) {
      opt.disabled = true;
    }
    select.appendChild(opt);
  }

  if (previous && currentState.allEquipment.some((item) => String(item.id) === previous && item.availableStock > 0)) {
    select.value = previous;
  }
}

export function renderLoans(currentState, handlers) {
  const list = document.getElementById('loans-list');
  const empty = document.getElementById('loans-empty');
  list.replaceChildren();

  const loans = getFilteredLoans(currentState);
  if (loans.length === 0) {
    empty.hidden = false;
    return;
  }
  empty.hidden = true;

  const isStaff = currentState.user?.role === 'staff';

  for (const loan of loans) {
    const card = el('article', 'loan-card');
    card.dataset.loanId = String(loan.id);

    const header = el('div', 'loan-card-header');
    header.appendChild(
      el('h3', 'loan-title', `Loan #${loan.id} — ${loan.equipmentName} (×${loan.requestedQuantity})`)
    );
    header.appendChild(el('span', statusBadgeClass(loan.status), loan.status));

    const grid = el('div', 'loan-details-grid');
    const fields = [
      ['Student', `${loan.studentName} (${loan.studentId})`],
      ['Email', loan.studentEmail],
      ['Course', loan.courseCode],
      ['Expected Return', loan.expectedReturnDate],
      ['Purpose', loan.purpose || 'General lab coursework'],
      ['Staff Note', loan.staffNote || '—'],
    ];

    for (const [label, value] of fields) {
      const cell = el('div');
      cell.appendChild(el('span', '', label));
      cell.appendChild(document.createTextNode(value));
      grid.appendChild(cell);
    }

    card.append(header, grid);

    const controls = el('div', 'loan-staff-controls');
    const noteField = el('div', 'loan-note-field');
    const noteId = `staff-note-${loan.id}`;
    const noteLabel = el('label', '', 'Staff Handover / Review Note');
    noteLabel.htmlFor = noteId;
    const noteInput = el('input');
    noteInput.id = noteId;
    noteInput.type = 'text';
    noteInput.placeholder = 'e.g., Issued kit #04 in Lab B204';
    noteInput.value = loan.staffNote || '';
    noteInput.disabled = !isStaff;
    noteField.append(noteLabel, noteInput);

    const btns = el('div', 'loan-action-buttons');
    if (loan.status === 'Pending') {
      const approveBtn = el('button', 'pill-btn pill-btn-violet pill-btn-sm', 'Approve & Check Out');
      approveBtn.type = 'button';
      approveBtn.disabled = !isStaff;
      approveBtn.addEventListener('click', () =>
        handlers.onTransitionLoan(loan.id, 'Checked Out', noteInput.value)
      );

      const rejectBtn = el('button', 'pill-btn pill-btn-outline-dark pill-btn-sm', 'Reject');
      rejectBtn.type = 'button';
      rejectBtn.disabled = !isStaff;
      rejectBtn.addEventListener('click', () =>
        handlers.onTransitionLoan(loan.id, 'Rejected', noteInput.value)
      );
      btns.append(approveBtn, rejectBtn);
    } else if (loan.status === 'Checked Out') {
      const returnBtn = el('button', 'pill-btn pill-btn-dark pill-btn-sm', 'Record Return');
      returnBtn.type = 'button';
      returnBtn.disabled = !isStaff;
      returnBtn.addEventListener('click', () =>
        handlers.onTransitionLoan(loan.id, 'Returned', noteInput.value)
      );
      btns.append(returnBtn);
    }

    const delBtn = el('button', 'pill-btn pill-btn-danger pill-btn-sm', 'Delete');
    delBtn.type = 'button';
    delBtn.disabled = !isStaff;
    delBtn.addEventListener('click', () => handlers.onDeleteLoan(loan.id));
    btns.append(delBtn);

    controls.append(noteField, btns);
    card.appendChild(controls);
    list.appendChild(card);
  }
}

export function renderLoanTracker(currentState) {
  const list = document.getElementById('tracker-loans-list');
  const empty = document.getElementById('tracker-loans-empty');
  const banner = document.getElementById('tracker-banner');
  if (!list || !empty || !banner) return;

  list.replaceChildren();
  const matching = getTrackerLoans(currentState);
  const sid = String(currentState.tracker?.studentId || '').trim();
  const checkedOutCount = matching.filter((l) => l.status === 'Checked Out').length;

  if (currentState.user?.role === 'student' && currentState.user.studentId && sid === currentState.user.studentId) {
    banner.className = 'notice notice-success';
    banner.textContent = `Showing loans for ${currentState.user.displayName} (Student ID: ${sid}) — ${checkedOutCount} currently Checked Out, ${matching.length} total record(s).`;
  } else if (sid) {
    banner.className = 'notice notice-info';
    banner.textContent = `Filtering loans for Student ID ${sid} — ${checkedOutCount} currently Checked Out, ${matching.length} matching record(s).`;
  } else {
    banner.className = 'notice notice-info';
    banner.textContent = `Showing ${matching.length} record(s) across the lab (${checkedOutCount} currently Checked Out). Sign in or enter your 6-digit Student ID to view your personal loans.`;
  }

  if (matching.length === 0) {
    empty.hidden = false;
    return;
  }
  empty.hidden = true;

  for (const loan of matching) {
    const cardClass = loan.status === 'Checked Out' ? 'loan-card tracker-card-highlight' : 'loan-card';
    const card = el('article', cardClass);

    const header = el('div', 'loan-card-header');
    header.appendChild(
      el('h3', 'loan-title', `Loan #${loan.id} — ${loan.equipmentName} (×${loan.requestedQuantity})`)
    );
    header.appendChild(el('span', statusBadgeClass(loan.status), loan.status));

    const grid = el('div', 'loan-details-grid');
    const fields = [
      ['Borrower', `${loan.studentName} (${loan.studentId})`],
      ['Asset / Lab Room', `${loan.equipmentCode || ''} · ${loan.labRoom || ''}`],
      ['Course', loan.courseCode],
      ['Expected Return', loan.expectedReturnDate],
      ['Purpose', loan.purpose || 'General lab coursework'],
      ['Staff Handover Note', loan.staffNote || (loan.status === 'Checked Out' ? 'Checked out by lab staff' : '—')],
    ];

    for (const [label, value] of fields) {
      const cell = el('div');
      cell.appendChild(el('span', '', label));
      cell.appendChild(document.createTextNode(value));
      grid.appendChild(cell);
    }

    card.append(header, grid);
    list.appendChild(card);
  }
}

export function renderDetailDialog(item) {
  document.getElementById('detail-category').textContent = item.category;
  document.getElementById('detail-title').textContent = item.name;
  document.getElementById('detail-code').textContent = item.code;
  document.getElementById('detail-room').textContent = item.labRoom;
  document.getElementById('detail-stock').textContent =
    item.availableStock > 0
      ? `${item.availableStock} of ${item.totalStock} units available`
      : `0 of ${item.totalStock} units available (Out of Stock)`;
  document.getElementById('detail-specs').textContent = item.specs;

  const borrowBtn = document.getElementById('detail-borrow-btn');
  borrowBtn.disabled = item.availableStock === 0;
  borrowBtn.dataset.equipmentId = String(item.id);
}
