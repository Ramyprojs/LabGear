import { selectKpiMetrics, selectBorrowableEquipment, selectCatalogResults } from './state.js';

export function escapeHtml(value) {
  if (value === null || value === undefined) {
    return '';
  }
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function statusBadgeClass(status) {
  switch (status) {
    case 'Pending':
      return 'badge badge-pending';
    case 'Checked Out':
      return 'badge badge-checkedout';
    case 'Returned':
      return 'badge badge-returned';
    case 'Rejected':
      return 'badge badge-rejected';
    default:
      return 'badge badge-category';
  }
}

export function renderHeaderAndNavigation(state) {
  const kpi = selectKpiMetrics(state);
  document.getElementById('kpi-total-items').textContent = String(kpi.totalItems);
  document.getElementById('kpi-available-units').textContent = `${kpi.availableUnits} / ${kpi.totalUnits}`;
  document.getElementById('kpi-pending-loans').textContent = String(kpi.pendingLoans);
  document.getElementById('kpi-checked-out').textContent = String(kpi.checkedOutLoans);

  const pendingBadge = document.getElementById('nav-pending-badge');
  if (kpi.pendingLoans > 0) {
    pendingBadge.textContent = String(kpi.pendingLoans);
    pendingBadge.hidden = false;
  } else {
    pendingBadge.hidden = true;
  }

  const tabs = document.querySelectorAll('.nav-tab[data-tab]');
  tabs.forEach((btn) => {
    const isActive = btn.dataset.tab === state.activeTab;
    btn.classList.toggle('is-active', isActive);
    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
  });

  const panelMap = {
    catalog: 'panel-catalog',
    request: 'panel-request',
    loans: 'panel-loans',
    staff: 'panel-staff'
  };

  Object.entries(panelMap).forEach(([tabName, panelId]) => {
    const panel = document.getElementById(panelId);
    if (panel) {
      panel.hidden = state.activeTab !== tabName;
    }
  });

  const authStatusEl = document.getElementById('header-auth-status');
  if (state.auth.user) {
    authStatusEl.innerHTML = `Signed in: <strong>${escapeHtml(state.auth.user.username)}</strong> (${escapeHtml(state.auth.user.role)})`;
  } else {
    authStatusEl.textContent = 'Guest Session (Student Mode)';
  }
}

export function renderGlobalBanner(state) {
  const bannerEl = document.getElementById('global-banner');
  if (!state.banner) {
    bannerEl.hidden = true;
    bannerEl.innerHTML = '';
    return;
  }

  const variantClass =
    state.banner.type === 'error'
      ? 'banner banner-error'
      : state.banner.type === 'success'
      ? 'banner banner-success'
      : 'banner banner-info';

  bannerEl.className = variantClass;
  bannerEl.hidden = false;
  bannerEl.innerHTML = `
    <span>${escapeHtml(state.banner.message)}</span>
    <button type="button" class="btn btn-secondary btn-sm" data-action="dismiss-banner">Dismiss</button>
  `;
}

export function renderCatalogView(state) {
  const items = selectCatalogResults(state);
  const allTotal = (state.allEquipment || state.equipment || []).length;

  const endpointEl = document.getElementById('catalog-endpoint-indicator');
  endpointEl.innerHTML = `<code>${escapeHtml(state.lastCatalogEndpoint)}</code>`;

  const summaryEl = document.getElementById('catalog-results-summary');
  summaryEl.textContent = `Showing ${items.length} of ${allTotal} laboratory hardware kit(s)`;

  const gridEl = document.getElementById('catalog-grid');
  const emptyEl = document.getElementById('catalog-empty-state');

  if (items.length === 0) {
    gridEl.innerHTML = '';
    gridEl.hidden = true;
    emptyEl.hidden = false;
    return;
  }

  emptyEl.hidden = true;
  gridEl.hidden = false;
  gridEl.innerHTML = items
    .map((item) => {
      const inStock = item.available_stock > 0;
      const stockClass = inStock ? 'badge badge-instock' : 'badge badge-outstock';
      const stockLabel = inStock ? `${item.available_stock} In Stock` : 'Out of Stock';

      return `
        <article class="equipment-card" data-equip-id="${item.id}">
          <div>
            <div class="card-top-meta">
              <span class="equip-code">${escapeHtml(item.code)}</span>
              <span class="badge badge-category">${escapeHtml(item.category)}</span>
            </div>
            <h3 class="equip-title">${escapeHtml(item.name)}</h3>
            <p class="equip-room">${escapeHtml(item.lab_room)} • ${escapeHtml(item.condition_status)}</p>
            <p class="equip-specs">${escapeHtml(item.specs)}</p>
          </div>

          <div>
            <div class="stock-box" style="margin-bottom: 0.7rem;">
              <span class="stock-numbers">Available: ${item.available_stock} / ${item.total_stock}</span>
              <span class="${stockClass}">${stockLabel}</span>
            </div>
            <div class="card-actions">
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                data-action="inspect-equipment"
                data-id="${item.id}"
              >
                Inspect Details
              </button>
              <button
                type="button"
                class="btn btn-primary btn-sm"
                data-action="borrow-equipment"
                data-id="${item.id}"
                ${inStock ? '' : 'disabled'}
              >
                ${inStock ? 'Request Loan' : 'Unavailable'}
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

export function renderEquipmentModal(state) {
  const backdrop = document.getElementById('equipment-modal-backdrop');
  const item = state.selectedModalEquipment;
  if (!item) {
    backdrop.hidden = true;
    return;
  }

  backdrop.hidden = false;
  const inStock = item.available_stock > 0;
  document.getElementById('modal-equip-badges').innerHTML = `
    <span class="equip-code">${escapeHtml(item.code)}</span>
    <span class="badge badge-category">${escapeHtml(item.category)}</span>
    <span class="${inStock ? 'badge badge-instock' : 'badge badge-outstock'}">
      ${inStock ? `${item.available_stock} Available` : '0 Available (Out of Stock)'}
    </span>
  `;
  document.getElementById('modal-equip-title').textContent = item.name;
  document.getElementById('modal-equip-body').innerHTML = `
    <p style="margin: 0; color: var(--slate-700);">${escapeHtml(item.description)}</p>
    <dl class="detail-dl">
      <div>
        <dt>Laboratory Location</dt>
        <dd>${escapeHtml(item.lab_room)}</dd>
      </div>
      <div>
        <dt>Condition Status</dt>
        <dd>${escapeHtml(item.condition_status)}</dd>
      </div>
      <div>
        <dt>Available / Total Stock</dt>
        <dd>${item.available_stock} of ${item.total_stock} units</dd>
      </div>
      <div>
        <dt>Active Checked-Out Units</dt>
        <dd>${item.checked_out_units !== undefined ? item.checked_out_units : item.total_stock - item.available_stock} units</dd>
      </div>
    </dl>
    <div>
      <strong style="font-size: 0.85rem; color: var(--navy-900);">Technical Specifications:</strong>
      <p style="margin: 0.3rem 0 0; font-size: 0.88rem; color: var(--slate-700);">${escapeHtml(item.specs)}</p>
    </div>
  `;

  const borrowBtn = document.getElementById('btn-modal-borrow');
  borrowBtn.dataset.id = String(item.id);
  borrowBtn.disabled = !inStock;
  borrowBtn.textContent = inStock ? 'Request Loan for This Item' : 'Currently Out of Stock';
}

export function renderLoanFormEquipmentOptions(state) {
  const selectEl = document.getElementById('loan-equipment-id');
  const currentValue = state.preselectedEquipmentId || selectEl.value;
  const items = selectBorrowableEquipment(state);

  const optionsHtml = [
    '<option value="">-- Select available lab equipment --</option>',
    ...items.map((item) => {
      const stockNote =
        item.available_stock > 0
          ? `${item.available_stock} available in ${item.lab_room}`
          : `0 available — Out of Stock (${item.lab_room})`;
      const selectedAttr = String(item.id) === String(currentValue) ? 'selected' : '';
      return `<option value="${item.id}" ${selectedAttr}>[${escapeHtml(item.code)}] ${escapeHtml(item.name)} — (${escapeHtml(stockNote)})</option>`;
    })
  ].join('');

  selectEl.innerHTML = optionsHtml;
  renderSelectedEquipmentPreview(state, selectEl.value);
}

export function renderSelectedEquipmentPreview(state, selectedId) {
  const previewEl = document.getElementById('selected-item-preview');
  const pool = selectBorrowableEquipment(state);
  const found = pool.find((e) => String(e.id) === String(selectedId));

  if (!found) {
    previewEl.innerHTML = '<p class="muted-text" style="margin:0;">Select a hardware item to inspect its real-time bench availability here.</p>';
    return;
  }

  previewEl.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.35rem;">
      <strong>${escapeHtml(found.code)}</strong>
      <span class="${found.available_stock > 0 ? 'badge badge-instock' : 'badge badge-outstock'}">
        ${found.available_stock} / ${found.total_stock} Available
      </span>
    </div>
    <div style="font-weight:700; color:var(--navy-900); margin-bottom:0.25rem;">${escapeHtml(found.name)}</div>
    <div style="color:var(--slate-600); font-size:0.82rem;">Location: ${escapeHtml(found.lab_room)} • ${escapeHtml(found.specs)}</div>
  `;
}

export function renderPublicLoansTable(state) {
  const endpointEl = document.getElementById('tracker-endpoint-indicator');
  endpointEl.innerHTML = `<code>${escapeHtml(state.lastTrackerEndpoint)}</code>`;

  const container = document.getElementById('public-loans-container');
  const loans = state.loans || [];

  if (loans.length === 0) {
    container.innerHTML = `
      <div style="padding: 2rem; text-align: center;">
        <strong>No loan records matched your filter criteria.</strong>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th>Loan ID</th>
          <th>Equipment Kit</th>
          <th>Student</th>
          <th>Course</th>
          <th>Qty</th>
          <th>Return By</th>
          <th>Status</th>
          <th>Technician Note</th>
        </tr>
      </thead>
      <tbody>
        ${loans
          .map(
            (loan) => `
          <tr>
            <td><strong>#${loan.id}</strong></td>
            <td>
              <span class="equip-code">${escapeHtml(loan.equipment_code)}</span><br />
              <strong>${escapeHtml(loan.equipment_name)}</strong>
            </td>
            <td>
              ${escapeHtml(loan.student_name)}<br />
              <small class="muted-text">ID: ${escapeHtml(loan.student_id)}</small>
            </td>
            <td><code>${escapeHtml(loan.course_code)}</code></td>
            <td><strong>${loan.quantity}</strong></td>
            <td>${escapeHtml(loan.expected_return_date)}</td>
            <td><span class="${statusBadgeClass(loan.status)}">${escapeHtml(loan.status)}</span></td>
            <td>${loan.staff_note ? escapeHtml(loan.staff_note) : '<span class="muted-text">—</span>'}</td>
          </tr>
        `
          )
          .join('')}
      </tbody>
    </table>
  `;
}

export function renderStaffView(state) {
  const loginPanel = document.getElementById('staff-login-panel');
  const forbiddenPanel = document.getElementById('staff-forbidden-panel');
  const workspace = document.getElementById('staff-workspace');

  if (!state.auth.user) {
    loginPanel.hidden = false;
    forbiddenPanel.hidden = true;
    workspace.hidden = true;
    return;
  }

  if (state.auth.user.role !== 'staff') {
    loginPanel.hidden = true;
    forbiddenPanel.hidden = false;
    workspace.hidden = true;
    return;
  }

  loginPanel.hidden = true;
  forbiddenPanel.hidden = true;
  workspace.hidden = false;

  document.getElementById('staff-active-user').textContent = `${state.auth.user.fullName} (${state.auth.user.username})`;
  document.getElementById('staff-status-filter').value = state.staffStatusFilter;

  const loansList = document.getElementById('staff-loans-list');
  const staffLoans = state.staffLoans || [];

  if (staffLoans.length === 0) {
    loansList.innerHTML = `
      <div class="card" style="grid-column: 1 / -1; text-align: center; padding: 2rem;">
        <strong>No loan requests currently in the "${escapeHtml(state.staffStatusFilter)}" queue.</strong>
      </div>
    `;
  } else {
    loansList.innerHTML = staffLoans
      .map((loan) => {
        const noteInputId = `staff-note-${loan.id}`;
        let actionButtons = '';

        if (loan.status === 'Pending') {
          actionButtons = `
            <button
              type="button"
              class="btn btn-success btn-sm"
              data-action="staff-transition"
              data-id="${loan.id}"
              data-next-status="Checked Out"
            >
              Approve Checkout
            </button>
            <button
              type="button"
              class="btn btn-outline-danger btn-sm"
              data-action="staff-transition"
              data-id="${loan.id}"
              data-next-status="Rejected"
            >
              Reject
            </button>
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              data-action="staff-delete-loan"
              data-id="${loan.id}"
            >
              Delete
            </button>
          `;
        } else if (loan.status === 'Checked Out') {
          actionButtons = `
            <button
              type="button"
              class="btn btn-primary btn-sm"
              data-action="staff-transition"
              data-id="${loan.id}"
              data-next-status="Returned"
            >
              Record Return (+Stock)
            </button>
          `;
        } else {
          actionButtons = `
            <button
              type="button"
              class="btn btn-outline-danger btn-sm"
              data-action="staff-delete-loan"
              data-id="${loan.id}"
            >
              Delete Archived Record
            </button>
          `;
        }

        return `
          <article class="loan-review-card" data-loan-id="${loan.id}">
            <div class="card-top-meta">
              <strong>Loan #${loan.id} • ${escapeHtml(loan.course_code)}</strong>
              <span class="${statusBadgeClass(loan.status)}">${escapeHtml(loan.status)}</span>
            </div>

            <div>
              <span class="equip-code">${escapeHtml(loan.equipment_code)}</span>
              <h4 style="margin: 0.3rem 0 0.15rem; color: var(--navy-900);">${escapeHtml(loan.equipment_name)}</h4>
              <small class="muted-text">${escapeHtml(loan.lab_room)} • Current Stock: ${loan.equipment_available_stock} / ${loan.equipment_total_stock}</small>
            </div>

            <div class="loan-meta-grid">
              <div>
                <strong>Student:</strong><br />
                ${escapeHtml(loan.student_name)} (${escapeHtml(loan.student_id)})
              </div>
              <div>
                <strong>Email:</strong><br />
                ${escapeHtml(loan.university_email)}
              </div>
              <div>
                <strong>Requested Qty:</strong><br />
                ${loan.quantity} unit(s)
              </div>
              <div>
                <strong>Expected Return:</strong><br />
                ${escapeHtml(loan.expected_return_date)}
              </div>
            </div>

            ${loan.purpose ? `<p style="margin:0; font-size:0.83rem; color:var(--slate-700);"><strong>Purpose:</strong> ${escapeHtml(loan.purpose)}</p>` : ''}

            <div class="form-field">
              <label for="${noteInputId}">Technician Handover / Review Note</label>
              <input
                type="text"
                id="${noteInputId}"
                value="${escapeHtml(loan.staff_note || '')}"
                placeholder="e.g., Issued kit #04 in Lab B204"
              />
            </div>

            <div class="loan-actions-row">
              ${actionButtons}
            </div>
          </article>
        `;
      })
      .join('');
  }

  renderStaffInventoryTable(state);
}

export function renderStaffInventoryTable(state) {
  const container = document.getElementById('staff-inventory-table');
  const items = selectBorrowableEquipment(state);

  container.innerHTML = `
    <table class="data-table">
      <thead>
        <tr>
          <th>Code</th>
          <th>Hardware Kit</th>
          <th>Category</th>
          <th>Room</th>
          <th>Condition</th>
          <th>Available / Total</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        ${items
          .map(
            (item) => `
          <tr>
            <td><span class="equip-code">${escapeHtml(item.code)}</span></td>
            <td><strong>${escapeHtml(item.name)}</strong></td>
            <td>${escapeHtml(item.category)}</td>
            <td>${escapeHtml(item.lab_room)}</td>
            <td>${escapeHtml(item.condition_status)}</td>
            <td><strong>${item.available_stock} / ${item.total_stock}</strong></td>
            <td style="white-space: nowrap;">
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                data-action="staff-edit-equipment"
                data-id="${item.id}"
              >
                Edit
              </button>
              <button
                type="button"
                class="btn btn-outline-danger btn-sm"
                data-action="staff-delete-equipment"
                data-id="${item.id}"
              >
                Delete
              </button>
            </td>
          </tr>
        `
          )
          .join('')}
      </tbody>
    </table>
  `;
}

export function renderApp(state) {
  renderHeaderAndNavigation(state);
  renderGlobalBanner(state);
  renderCatalogView(state);
  renderEquipmentModal(state);
  renderLoanFormEquipmentOptions(state);
  renderPublicLoansTable(state);
  renderStaffView(state);
}
