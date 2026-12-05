// Centralized Client State & Pure Selectors (event -> state -> derived data -> rendered interface)

export function createInitialState() {
  return {
    activeTab: 'catalog',
    allEquipment: [],
    equipment: [],
    loans: [],
    staffLoans: [],
    filters: {
      q: '',
      category: '',
      inStock: false
    },
    trackerFilters: {
      q: '',
      status: ''
    },
    staffStatusFilter: 'Pending',
    lastCatalogEndpoint: 'GET /api/equipment',
    lastTrackerEndpoint: 'GET /api/loans',
    selectedModalEquipment: null,
    preselectedEquipmentId: '',
    editingEquipmentId: null,
    auth: {
      token: null,
      user: null
    },
    banner: null
  };
}

export function createStore(initialState = createInitialState()) {
  let state = structuredClone(initialState);
  const listeners = new Set();

  function getState() {
    return state;
  }

  function setState(updater) {
    const patch = typeof updater === 'function' ? updater(state) : updater;
    state = { ...state, ...patch };
    for (const listener of listeners) {
      listener(state);
    }
    return state;
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return { getState, setState, subscribe };
}

function getCanonicalInventory(state) {
  if (Array.isArray(state.allEquipment) && state.allEquipment.length > 0) {
    return state.allEquipment;
  }
  return state.equipment || [];
}

// Derived Selectors
export function selectKpiMetrics(state) {
  const source = getCanonicalInventory(state);
  const totalItems = source.length;
  const totalUnits = source.reduce((sum, item) => sum + Number(item.total_stock || 0), 0);
  const availableUnits = source.reduce((sum, item) => sum + Number(item.available_stock || 0), 0);
  const loans = state.loans || [];
  const pendingLoans = loans.filter((l) => l.status === 'Pending').length;
  const checkedOutLoans = loans.filter((l) => l.status === 'Checked Out').length;

  return {
    totalItems,
    totalUnits,
    availableUnits,
    pendingLoans,
    checkedOutLoans
  };
}

export function selectBorrowableEquipment(state) {
  return getCanonicalInventory(state).slice().sort((a, b) => a.code.localeCompare(b.code));
}

export function selectCatalogResults(state) {
  return state.equipment || [];
}
