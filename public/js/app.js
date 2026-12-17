import {
  createEquipment,
  createLoan,
  deleteEquipment,
  deleteLoan,
  fetchEquipment,
  fetchEquipmentById,
  fetchLoans,
  fetchSession,
  login,
  logout,
  updateEquipment,
  updateLoanStatus,
} from './api.js';
import {
  renderAuth,
  renderCatalog,
  renderDetailDialog,
  renderEquipmentSelect,
  renderLoans,
  renderLoanTracker,
  renderMetrics,
} from './render.js';
import { state } from './state.js';

function showBanner(elementId, kindClass, message) {
  const box = document.getElementById(elementId);
  box.className = `banner ${kindClass}`;
  box.textContent = message;
  box.hidden = false;
}

function hideBanner(elementId) {
  const box = document.getElementById(elementId);
  box.hidden = true;
  box.textContent = '';
}

function setDefaultReturnDate() {
  const input = document.getElementById('loan-return-date');
  if (input.value) return;
  const dt = new Date(Date.now() + 7 * 86_400_000);
  input.value = dt.toISOString().slice(0, 10);
}

function syncTrackerControls() {
  const modeSelect = document.getElementById('tracker-view-mode');
  const sidInput = document.getElementById('tracker-student-id');
  if (modeSelect) modeSelect.value = state.tracker.mode;
  if (sidInput) sidInput.value = state.tracker.studentId;
}

function applyAuthenticatedStudentDefaults(user) {
  if (user?.role === 'student' && user.studentId) {
    state.tracker.mode = 'mine';
    state.tracker.studentId = user.studentId;
    syncTrackerControls();

    const nameInput = document.getElementById('loan-student-name');
    const idInput = document.getElementById('loan-student-id');
    const emailInput = document.getElementById('loan-student-email');
    if (nameInput && !nameInput.value.trim()) {
      nameInput.value = String(user.displayName || '').replace(/\s*\(Student\)\s*$/i, '').trim();
    }
    if (idInput && !idInput.value.trim()) {
      idInput.value = user.studentId;
    }
    if (emailInput && !emailInput.value.trim() && user.email) {
      emailInput.value = user.email;
    }
  }
}

async function loadAllData() {
  const [filteredCatalog, fullCatalog, filteredLoans, allLoans] = await Promise.all([
    fetchEquipment(state.filters, { trackLatest: true }),
    fetchEquipment({}, { trackLatest: false }),
    fetchLoans(state.loanFilters.status),
    state.loanFilters.status ? fetchLoans('') : Promise.resolve(null),
  ]);

  if (!filteredCatalog.stale) {
    state.catalog = filteredCatalog.items;
  }
  state.allEquipment = fullCatalog.items;
  state.loans = filteredLoans;
  state.allLoans = allLoans || filteredLoans;

  renderMetrics(state);
  renderCatalog(state, catalogHandlers);
  renderEquipmentSelect(state);
  renderLoanTracker(state);
  renderLoans(state, loanHandlers);
}

async function refreshCatalogOnly() {
  const res = await fetchEquipment(state.filters, { trackLatest: true });
  if (res.stale) return;
  state.catalog = res.items;
  renderMetrics(state);
  renderCatalog(state, catalogHandlers);
}

const catalogHandlers = {
  async onInspect(id) {
    try {
      const data = await fetchEquipmentById(id);
      renderDetailDialog(data.item);
      document.getElementById('detail-dialog').showModal();
    } catch (err) {
      showBanner('staff-feedback', 'banner-error', err.message);
    }
  },

  onSelectForLoan(id) {
    const select = document.getElementById('loan-equipment-id');
    select.value = String(id);
    document.getElementById('section-loan-form').scrollIntoView({ behavior: 'smooth' });
    select.focus();
  },

  onEditEquipment(item) {
    const panel = document.getElementById('inventory-crud-panel');
    panel.open = true;
    document.getElementById('equip-edit-id').value = String(item.id);
    document.getElementById('equip-code').value = item.code;
    document.getElementById('equip-name').value = item.name;
    document.getElementById('equip-category').value = item.category;
    document.getElementById('equip-room').value = item.labRoom;
    document.getElementById('equip-stock').value = String(item.totalStock);
    document.getElementById('equip-specs').value = item.specs;
    document.getElementById('equip-save-btn').textContent = `Update Item #${item.id}`;
    document.getElementById('equip-cancel-edit-btn').hidden = false;
    panel.scrollIntoView({ behavior: 'smooth' });
  },

  async onDeleteEquipment(item) {
    hideBanner('inventory-crud-feedback');
    try {
      await deleteEquipment(item.id, state.csrfToken);
      showBanner('inventory-crud-feedback', 'banner-success', `Deleted equipment "${item.name}".`);
      await loadAllData();
    } catch (err) {
      showBanner('inventory-crud-feedback', 'banner-error', err.message);
    }
  },
};

const loanHandlers = {
  async onTransitionLoan(loanId, nextStatus, staffNote) {
    hideBanner('staff-feedback');
    try {
      const res = await updateLoanStatus(loanId, nextStatus, staffNote, state.csrfToken);
      showBanner(
        'staff-feedback',
        'banner-success',
        `Loan #${res.loan.id} updated to "${res.loan.status}". Available stock for ${res.equipment.name}: ${res.equipment.availableStock}.`
      );
      await loadAllData();
    } catch (err) {
      showBanner('staff-feedback', 'banner-error', err.message);
    }
  },

  async onDeleteLoan(loanId) {
    hideBanner('staff-feedback');
    try {
      await deleteLoan(loanId, state.csrfToken);
      showBanner('staff-feedback', 'banner-success', `Loan #${loanId} deleted.`);
      await loadAllData();
    } catch (err) {
      showBanner('staff-feedback', 'banner-error', err.message);
    }
  },
};

function resetEquipmentForm() {
  document.getElementById('equipment-crud-form').reset();
  document.getElementById('equip-edit-id').value = '';
  document.getElementById('equip-save-btn').textContent = 'Add Equipment Item';
  document.getElementById('equip-cancel-edit-btn').hidden = true;
}

function wireEvents() {
  // Auth events
  document.getElementById('fill-staff-btn').addEventListener('click', () => {
    document.getElementById('login-username').value = 'tech.ahmed';
    document.getElementById('login-password').value = 'LabStaff2026!';
  });

  document.getElementById('fill-student-btn').addEventListener('click', () => {
    document.getElementById('login-username').value = 'student.ramy';
    document.getElementById('login-password').value = 'Student2026!';
  });

  document.getElementById('login-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const errEl = document.getElementById('auth-error');
    errEl.hidden = true;
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;

    try {
      const session = await login(username, password);
      state.user = session.user;
      state.csrfToken = session.csrfToken;
      applyAuthenticatedStudentDefaults(state.user);
      renderAuth(state);
      renderCatalog(state, catalogHandlers);
      renderLoanTracker(state);
      renderLoans(state, loanHandlers);
    } catch (err) {
      errEl.textContent = err.message;
      errEl.hidden = false;
    }
  });

  document.getElementById('logout-btn').addEventListener('click', async () => {
    try {
      await logout(state.csrfToken);
    } finally {
      state.user = null;
      state.csrfToken = null;
      state.tracker = { mode: 'checked-out', studentId: '' };
      syncTrackerControls();
      renderAuth(state);
      renderCatalog(state, catalogHandlers);
      renderLoanTracker(state);
      renderLoans(state, loanHandlers);
    }
  });

  // J1 Filter events
  document.getElementById('filter-q').addEventListener('input', (event) => {
    state.filters.q = event.target.value;
    refreshCatalogOnly();
  });

  document.getElementById('filter-category').addEventListener('change', (event) => {
    state.filters.category = event.target.value;
    refreshCatalogOnly();
  });

  document.getElementById('filter-instock').addEventListener('change', (event) => {
    state.filters.inStock = event.target.checked;
    refreshCatalogOnly();
  });

  const resetCatalogFilters = () => {
    state.filters = { q: '', category: '', inStock: false };
    document.getElementById('filter-q').value = '';
    document.getElementById('filter-category').value = '';
    document.getElementById('filter-instock').checked = false;
    refreshCatalogOnly();
  };

  document.getElementById('reset-filters-btn').addEventListener('click', resetCatalogFilters);
  document.getElementById('empty-reset-btn').addEventListener('click', resetCatalogFilters);

  // Detail modal
  const dialog = document.getElementById('detail-dialog');
  document.getElementById('detail-close-btn').addEventListener('click', () => dialog.close());
  document.getElementById('detail-borrow-btn').addEventListener('click', (event) => {
    const equipmentId = event.currentTarget.dataset.equipmentId;
    dialog.close();
    if (equipmentId) catalogHandlers.onSelectForLoan(equipmentId);
  });

  // J2 Loan submission with double-submit guard
  document.getElementById('loan-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (state.submittingLoan) return;

    hideBanner('loan-error');
    hideBanner('loan-confirmation');

    const submitBtn = document.getElementById('loan-submit-btn');
    state.submittingLoan = true;
    submitBtn.disabled = true;

    const payload = {
      studentName: document.getElementById('loan-student-name').value.trim(),
      studentId: document.getElementById('loan-student-id').value.trim(),
      studentEmail: document.getElementById('loan-student-email').value.trim(),
      equipmentId: document.getElementById('loan-equipment-id').value,
      requestedQuantity: Number(document.getElementById('loan-quantity').value),
      courseCode: document.getElementById('loan-course-code').value.trim(),
      expectedReturnDate: document.getElementById('loan-return-date').value,
      purpose: document.getElementById('loan-purpose').value.trim(),
    };

    try {
      const res = await createLoan(payload);
      const loan = res.loan;
      showBanner(
        'loan-confirmation',
        'banner-success',
        `Loan Request Confirmed — Assigned Loan ID #${loan.id} | Status: ${loan.status} | Item: ${loan.equipmentName} (×${loan.requestedQuantity}) | Expected Return: ${loan.expectedReturnDate}`
      );
      state.tracker.mode = 'mine';
      state.tracker.studentId = loan.studentId;
      syncTrackerControls();
      document.getElementById('loan-form').reset();
      setDefaultReturnDate();
      await loadAllData();
    } catch (err) {
      const details = Array.isArray(err.details) && err.details.length > 0
        ? ` ${err.details.map((d) => d.message || d).join(' ')}`
        : '';
      showBanner('loan-error', 'banner-error', `${err.message}${details}`);
    } finally {
      state.submittingLoan = false;
      submitBtn.disabled = false;
    }
  });

  // Tracker controls
  const trackerMode = document.getElementById('tracker-view-mode');
  const trackerSid = document.getElementById('tracker-student-id');
  const trackerClear = document.getElementById('tracker-clear-btn');

  if (trackerMode) {
    trackerMode.addEventListener('change', (event) => {
      state.tracker.mode = event.target.value;
      renderLoanTracker(state);
    });
  }
  if (trackerSid) {
    trackerSid.addEventListener('input', (event) => {
      state.tracker.studentId = event.target.value.trim();
      if (state.tracker.studentId && state.tracker.mode === 'checked-out') {
        state.tracker.mode = 'mine';
        syncTrackerControls();
      }
      renderLoanTracker(state);
    });
  }
  if (trackerClear) {
    trackerClear.addEventListener('click', () => {
      state.tracker = { mode: 'checked-out', studentId: '' };
      syncTrackerControls();
      renderLoanTracker(state);
    });
  }

  // J3 Loan filters
  document.getElementById('loan-status-filter').addEventListener('change', async (event) => {
    state.loanFilters.status = event.target.value;
    state.loans = await fetchLoans(state.loanFilters.status);
    renderMetrics(state);
    renderLoans(state, loanHandlers);
  });

  document.getElementById('loan-search-filter').addEventListener('input', (event) => {
    state.loanFilters.search = event.target.value;
    renderLoans(state, loanHandlers);
  });

  document.getElementById('refresh-loans-btn').addEventListener('click', () => loadAllData());

  // Equipment CRUD form
  document.getElementById('equip-cancel-edit-btn').addEventListener('click', resetEquipmentForm);
  document.getElementById('equipment-crud-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    hideBanner('inventory-crud-feedback');

    const editId = document.getElementById('equip-edit-id').value;
    const payload = {
      code: document.getElementById('equip-code').value.trim(),
      name: document.getElementById('equip-name').value.trim(),
      category: document.getElementById('equip-category').value,
      labRoom: document.getElementById('equip-room').value.trim(),
      totalStock: Number(document.getElementById('equip-stock').value),
      specs: document.getElementById('equip-specs').value.trim(),
    };

    try {
      if (editId) {
        const res = await updateEquipment(editId, payload, state.csrfToken);
        showBanner('inventory-crud-feedback', 'banner-success', `Updated "${res.item.name}" successfully.`);
      } else {
        const res = await createEquipment(payload, state.csrfToken);
        showBanner('inventory-crud-feedback', 'banner-success', `Created "${res.item.name}" (Code: ${res.item.code}).`);
      }
      resetEquipmentForm();
      await loadAllData();
    } catch (err) {
      showBanner('inventory-crud-feedback', 'banner-error', err.message);
    }
  });
}

async function init() {
  setDefaultReturnDate();
  wireEvents();

  try {
    const session = await fetchSession();
    state.user = session.user;
    state.csrfToken = session.csrfToken;
    applyAuthenticatedStudentDefaults(state.user);
  } catch {
    state.user = null;
    state.csrfToken = null;
  }
  renderAuth(state);

  try {
    await loadAllData();
  } catch (err) {
    document.getElementById('catalog-status').textContent = `Unable to load equipment catalog: ${err.message}`;
  }
}

init();
