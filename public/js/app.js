import { api, getSavedToken, saveToken } from './api.js';
import { createStore, createInitialState } from './state.js';
import { renderApp, renderSelectedEquipmentPreview } from './render.js';

const store = createStore(createInitialState());
store.subscribe(renderApp);

let lastFocusedElementBeforeModal = null;

function defaultReturnDateIso(daysAhead = 7) {
  const target = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  const yyyy = target.getFullYear();
  const mm = String(target.getMonth() + 1).padStart(2, '0');
  const dd = String(target.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function configureReturnDateInputBounds() {
  const dateInput = document.getElementById('loan-return-date');
  if (!dateInput) return;
  const minIso = defaultReturnDateIso(1);
  const maxIso = defaultReturnDateIso(14);
  dateInput.min = minIso;
  dateInput.max = maxIso;
  if (!dateInput.value) {
    dateInput.value = defaultReturnDateIso(7);
  }
}

function clearLoanFormErrors() {
  const feedbackEl = document.getElementById('loan-form-feedback');
  feedbackEl.hidden = true;
  feedbackEl.textContent = '';
  feedbackEl.className = 'form-feedback';

  for (const field of [
    'studentName',
    'studentId',
    'universityEmail',
    'courseCode',
    'equipmentId',
    'quantity',
    'expectedReturnDate'
  ]) {
    const errEl = document.getElementById(`err-${field}`);
    if (errEl) {
      errEl.hidden = true;
      errEl.textContent = '';
    }
  }

  document.querySelectorAll('#loan-request-form [aria-invalid="true"]').forEach((el) => {
    el.removeAttribute('aria-invalid');
  });
}

function showLoanFormErrors(error) {
  const feedbackEl = document.getElementById('loan-form-feedback');
  feedbackEl.hidden = false;
  feedbackEl.className = 'form-feedback is-error';
  feedbackEl.textContent = error.message || 'Please resolve the highlighted validation errors.';

  const fieldInputMap = {
    studentName: 'loan-student-name',
    studentId: 'loan-student-id',
    universityEmail: 'loan-email',
    courseCode: 'loan-course-code',
    equipmentId: 'loan-equipment-id',
    quantity: 'loan-quantity',
    expectedReturnDate: 'loan-return-date'
  };

  if (Array.isArray(error.details)) {
    error.details.forEach((detail) => {
      const errEl = document.getElementById(`err-${detail.field}`);
      if (errEl) {
        errEl.hidden = false;
        errEl.textContent = detail.message;
      }
      const inputId = fieldInputMap[detail.field];
      if (inputId) {
        const inputEl = document.getElementById(inputId);
        if (inputEl) {
          inputEl.setAttribute('aria-invalid', 'true');
        }
      }
    });
  }
}

async function refreshAllData() {
  const state = store.getState();
  const [fullCatalogRes, filteredCatalogRes, loansRes] = await Promise.all([
    api.fetchEquipment({}),
    api.fetchEquipment(state.filters),
    api.fetchLoans(state.trackerFilters)
  ]);

  let staffLoans = state.staffLoans;
  if (state.auth.user && state.auth.user.role === 'staff') {
    const staffRes = await api.fetchLoans({ status: state.staffStatusFilter });
    staffLoans = staffRes.data;
  }

  store.setState({
    allEquipment: fullCatalogRes.data,
    equipment: filteredCatalogRes.data,
    loans: loansRes.data,
    staffLoans,
    lastCatalogEndpoint: `GET ${filteredCatalogRes.path}`,
    lastTrackerEndpoint: `GET ${loansRes.path}`
  });
}

async function applyCatalogFilters(filters) {
  const res = await api.fetchEquipment(filters);
  store.setState({
    filters,
    equipment: res.data,
    lastCatalogEndpoint: `GET ${res.path}`
  });
}

async function restoreSessionIfPresent() {
  const savedToken = getSavedToken();
  if (!savedToken) return;

  try {
    const res = await api.fetchCurrentUser(savedToken);
    store.setState({
      auth: { token: savedToken, user: res.data.user }
    });
  } catch {
    saveToken(null);
    store.setState({ auth: { token: null, user: null } });
  }
}

function bindEvents() {
  // Tab Navigation
  document.querySelectorAll('.nav-tab[data-tab]').forEach((tabBtn) => {
    tabBtn.addEventListener('click', async () => {
      const targetTab = tabBtn.dataset.tab;
      store.setState({ activeTab: targetTab });
      if (targetTab === 'staff') {
        const st = store.getState();
        if (st.auth.user && st.auth.user.role === 'staff') {
          const staffRes = await api.fetchLoans({ status: st.staffStatusFilter });
          store.setState({ staffLoans: staffRes.data });
        }
      }
    });
  });

  // Global Banner Dismiss
  document.getElementById('global-banner').addEventListener('click', (e) => {
    if (e.target.closest('[data-action="dismiss-banner"]')) {
      store.setState({ banner: null });
    }
  });

  // J1 Catalog Filter Submit & Live Controls
  const catalogForm = document.getElementById('catalog-filter-form');
  const qInput = document.getElementById('filter-q');
  const catSelect = document.getElementById('filter-category');
  const inStockCheck = document.getElementById('filter-instock');

  const triggerFilterSync = async () => {
    const nextFilters = {
      q: qInput.value,
      category: catSelect.value,
      inStock: inStockCheck.checked
    };
    await applyCatalogFilters(nextFilters);
  };

  catalogForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    await triggerFilterSync();
  });

  catSelect.addEventListener('change', triggerFilterSync);
  inStockCheck.addEventListener('change', triggerFilterSync);

  const resetFilters = async () => {
    qInput.value = '';
    catSelect.value = '';
    inStockCheck.checked = false;
    await applyCatalogFilters({ q: '', category: '', inStock: false });
  };

  document.getElementById('btn-reset-filters').addEventListener('click', resetFilters);
  document.getElementById('btn-empty-clear').addEventListener('click', resetFilters);

  // Catalog Card Actions (Inspect Modal & Request Loan)
  document.getElementById('catalog-grid').addEventListener('click', async (e) => {
    const inspectBtn = e.target.closest('[data-action="inspect-equipment"]');
    if (inspectBtn) {
      lastFocusedElementBeforeModal = inspectBtn;
      const id = inspectBtn.dataset.id;
      const res = await api.fetchEquipmentById(id);
      store.setState({ selectedModalEquipment: res.data });
      document.getElementById('equipment-modal-dialog').focus();
      return;
    }

    const borrowBtn = e.target.closest('[data-action="borrow-equipment"]');
    if (borrowBtn) {
      const id = borrowBtn.dataset.id;
      store.setState({
        activeTab: 'request',
        preselectedEquipmentId: String(id)
      });
      document.getElementById('loan-student-name').focus();
    }
  });

  // Modal Close & Borrow Actions
  const closeModal = () => {
    store.setState({ selectedModalEquipment: null });
    if (lastFocusedElementBeforeModal) {
      lastFocusedElementBeforeModal.focus();
    }
  };

  document.getElementById('btn-close-modal').addEventListener('click', closeModal);
  document.getElementById('btn-modal-dismiss').addEventListener('click', closeModal);
  document.getElementById('equipment-modal-backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'equipment-modal-backdrop') {
      closeModal();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && store.getState().selectedModalEquipment) {
      closeModal();
    }
  });

  document.getElementById('btn-modal-borrow').addEventListener('click', (e) => {
    const id = e.currentTarget.dataset.id;
    store.setState({
      selectedModalEquipment: null,
      activeTab: 'request',
      preselectedEquipmentId: String(id)
    });
    document.getElementById('loan-student-name').focus();
  });

  // J2 Equipment Selection Preview & Loan Submission
  const equipSelect = document.getElementById('loan-equipment-id');
  equipSelect.addEventListener('change', () => {
    store.setState({ preselectedEquipmentId: equipSelect.value });
    renderSelectedEquipmentPreview(store.getState(), equipSelect.value);
  });

  const loanForm = document.getElementById('loan-request-form');
  loanForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearLoanFormErrors();

    const payload = {
      studentName: document.getElementById('loan-student-name').value,
      studentId: document.getElementById('loan-student-id').value,
      universityEmail: document.getElementById('loan-email').value,
      courseCode: document.getElementById('loan-course-code').value,
      equipmentId: document.getElementById('loan-equipment-id').value,
      quantity: document.getElementById('loan-quantity').value,
      expectedReturnDate: document.getElementById('loan-return-date').value,
      purpose: document.getElementById('loan-purpose').value
    };

    try {
      const res = await api.submitLoan(payload);
      const created = res.data;

      loanForm.reset();
      configureReturnDateInputBounds();
      store.setState({
        preselectedEquipmentId: '',
        banner: {
          type: 'success',
          message: `Loan Request #${created.id} submitted successfully for ${created.quantity}x ${created.equipment_name} (Status: ${created.status}).`
        }
      });

      const feedbackEl = document.getElementById('loan-form-feedback');
      feedbackEl.hidden = false;
      feedbackEl.className = 'form-feedback is-success';
      feedbackEl.textContent = `Confirmed! Assigned Loan ID #${created.id} (${created.status}) — Return due ${created.expected_return_date}.`;

      await refreshAllData();
    } catch (err) {
      showLoanFormErrors(err);
    }
  });

  document.getElementById('btn-clear-loan-form').addEventListener('click', () => {
    clearLoanFormErrors();
    store.setState({ preselectedEquipmentId: '' });
    setTimeout(configureReturnDateInputBounds, 0);
  });

  // Public Loan Tracker Filter
  const trackerForm = document.getElementById('tracker-filter-form');
  trackerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nextTrackerFilters = {
      q: document.getElementById('tracker-q').value,
      status: document.getElementById('tracker-status').value
    };
    const res = await api.fetchLoans(nextTrackerFilters);
    store.setState({
      trackerFilters: nextTrackerFilters,
      loans: res.data,
      lastTrackerEndpoint: `GET ${res.path}`
    });
  });

  document.getElementById('btn-reset-tracker').addEventListener('click', async () => {
    document.getElementById('tracker-q').value = '';
    document.getElementById('tracker-status').value = '';
    const res = await api.fetchLoans({});
    store.setState({
      trackerFilters: { q: '', status: '' },
      loans: res.data,
      lastTrackerEndpoint: `GET ${res.path}`
    });
  });

  // J3 Staff Login & Logout
  const loginForm = document.getElementById('staff-login-form');
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const loginErr = document.getElementById('login-error-box');
    loginErr.hidden = true;

    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;

    try {
      const res = await api.login({ username, password });
      saveToken(res.data.token);
      loginForm.reset();

      let staffLoans = [];
      if (res.data.user.role === 'staff') {
        const queueRes = await api.fetchLoans({ status: store.getState().staffStatusFilter });
        staffLoans = queueRes.data;
      }

      store.setState({
        auth: { token: res.data.token, user: res.data.user },
        staffLoans,
        banner: {
          type: 'info',
          message: `Authenticated as ${res.data.user.fullName} (role: ${res.data.user.role}).`
        }
      });
    } catch (err) {
      loginErr.hidden = false;
      loginErr.className = 'form-feedback is-error';
      loginErr.textContent = err.message || 'Authentication failed.';
    }
  });

  const handleLogout = async () => {
    const token = store.getState().auth.token;
    if (token) {
      try {
        await api.logout(token);
      } catch {
        // Ignore already expired token
      }
    }
    saveToken(null);
    store.setState({
      auth: { token: null, user: null },
      staffLoans: [],
      banner: { type: 'info', message: 'Signed out of account session.' }
    });
  };

  document.getElementById('btn-staff-logout').addEventListener('click', handleLogout);
  document.getElementById('btn-switch-to-staff').addEventListener('click', handleLogout);

  // Staff Queue Filter & Refresh
  const staffFilterSelect = document.getElementById('staff-status-filter');
  staffFilterSelect.addEventListener('change', async () => {
    const status = staffFilterSelect.value;
    const res = await api.fetchLoans({ status });
    store.setState({ staffStatusFilter: status, staffLoans: res.data });
  });

  document.getElementById('btn-refresh-staff').addEventListener('click', refreshAllData);

  // Staff Loan Status Transitions & Loan Delete
  document.getElementById('staff-loans-list').addEventListener('click', async (e) => {
    const transitionBtn = e.target.closest('[data-action="staff-transition"]');
    if (transitionBtn) {
      const id = transitionBtn.dataset.id;
      const nextStatus = transitionBtn.dataset.nextStatus;
      const noteInput = document.getElementById(`staff-note-${id}`);
      const staffNote = noteInput ? noteInput.value : '';

      try {
        const res = await api.updateLoanStatus(
          id,
          { status: nextStatus, staffNote },
          store.getState().auth.token
        );
        store.setState({
          banner: {
            type: 'success',
            message: `Loan #${id} transitioned to "${res.data.loan.status}". Equipment "${res.data.equipment.name}" available stock is now ${res.data.equipment.available_stock}/${res.data.equipment.total_stock}.`
          }
        });
        await refreshAllData();
      } catch (err) {
        store.setState({
          banner: { type: 'error', message: err.message || 'Status transition failed.' }
        });
      }
      return;
    }

    const deleteBtn = e.target.closest('[data-action="staff-delete-loan"]');
    if (deleteBtn) {
      const id = deleteBtn.dataset.id;
      try {
        await api.deleteLoan(id, store.getState().auth.token);
        store.setState({
          banner: { type: 'info', message: `Loan record #${id} deleted.` }
        });
        await refreshAllData();
      } catch (err) {
        store.setState({
          banner: { type: 'error', message: err.message || 'Could not delete loan record.' }
        });
      }
    }
  });

  // Staff Equipment Inventory CRUD
  const equipForm = document.getElementById('new-equipment-form');
  const toggleEquipBtn = document.getElementById('btn-toggle-new-equipment');

  const resetEquipmentCrudForm = () => {
    equipForm.reset();
    document.getElementById('equip-edit-id').value = '';
    document.getElementById('equipment-form-heading').textContent = 'Add New Hardware Kit';
    document.getElementById('equip-form-feedback').hidden = true;
    equipForm.hidden = true;
    toggleEquipBtn.setAttribute('aria-expanded', 'false');
  };

  toggleEquipBtn.addEventListener('click', () => {
    const willOpen = equipForm.hidden;
    if (willOpen) {
      equipForm.reset();
      document.getElementById('equip-edit-id').value = '';
      document.getElementById('equipment-form-heading').textContent = 'Add New Hardware Kit';
      document.getElementById('equip-form-feedback').hidden = true;
      equipForm.hidden = false;
      toggleEquipBtn.setAttribute('aria-expanded', 'true');
      document.getElementById('equip-code').focus();
    } else {
      resetEquipmentCrudForm();
    }
  });

  document.getElementById('btn-cancel-equipment').addEventListener('click', resetEquipmentCrudForm);

  equipForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const feedback = document.getElementById('equip-form-feedback');
    feedback.hidden = true;

    const editId = document.getElementById('equip-edit-id').value;
    const payload = {
      code: document.getElementById('equip-code').value,
      name: document.getElementById('equip-name').value,
      category: document.getElementById('equip-category').value,
      labRoom: document.getElementById('equip-room').value,
      totalStock: Number(document.getElementById('equip-total-stock').value),
      conditionStatus: document.getElementById('equip-condition').value,
      specs: document.getElementById('equip-specs').value,
      description: document.getElementById('equip-description').value
    };

    try {
      const token = store.getState().auth.token;
      if (editId) {
        await api.updateEquipment(editId, payload, token);
        store.setState({
          banner: { type: 'success', message: `Updated equipment "${payload.name}" (${payload.code}).` }
        });
      } else {
        await api.createEquipment(payload, token);
        store.setState({
          banner: { type: 'success', message: `Added new equipment "${payload.name}" (${payload.code}) to inventory.` }
        });
      }
      resetEquipmentCrudForm();
      await refreshAllData();
    } catch (err) {
      feedback.hidden = false;
      feedback.className = 'form-feedback is-error';
      feedback.textContent = err.message || 'Unable to save equipment record.';
    }
  });

  document.getElementById('staff-inventory-table').addEventListener('click', async (e) => {
    const editBtn = e.target.closest('[data-action="staff-edit-equipment"]');
    if (editBtn) {
      const id = editBtn.dataset.id;
      const pool = store.getState().allEquipment || store.getState().equipment || [];
      const found = pool.find((item) => String(item.id) === String(id));
      if (!found) return;

      document.getElementById('equip-edit-id').value = String(found.id);
      document.getElementById('equipment-form-heading').textContent = `Edit Hardware Kit: ${found.code}`;
      document.getElementById('equip-code').value = found.code;
      document.getElementById('equip-name').value = found.name;
      document.getElementById('equip-category').value = found.category;
      document.getElementById('equip-room').value = found.lab_room;
      document.getElementById('equip-total-stock').value = String(found.total_stock);
      document.getElementById('equip-condition').value = found.condition_status;
      document.getElementById('equip-specs').value = found.specs;
      document.getElementById('equip-description').value = found.description;
      document.getElementById('equip-form-feedback').hidden = true;
      equipForm.hidden = false;
      toggleEquipBtn.setAttribute('aria-expanded', 'true');
      document.getElementById('equip-name').focus();
      return;
    }

    const delBtn = e.target.closest('[data-action="staff-delete-equipment"]');
    if (delBtn) {
      const id = delBtn.dataset.id;
      try {
        const res = await api.deleteEquipment(id, store.getState().auth.token);
        store.setState({
          banner: { type: 'info', message: res.data.message }
        });
        await refreshAllData();
      } catch (err) {
        store.setState({
          banner: { type: 'error', message: err.message || 'Cannot delete equipment item.' }
        });
      }
    }
  });
}

async function init() {
  configureReturnDateInputBounds();
  bindEvents();
  await restoreSessionIfPresent();
  await refreshAllData();
}

init().catch((err) => {
  store.setState({
    banner: {
      type: 'error',
      message: `Failed to connect to LabGear Hub API: ${err.message}`
    }
  });
});
