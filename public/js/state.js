// Initial M2 State Store (contains M2 state-conflation defect resolved in M2-fix)

export function createInitialState() {
  return {
    activeTab: 'catalog',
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

// Derived Selectors (event -> state -> derived data -> rendered interface)
export function selectKpiMetrics(state) {
  // M2 DEFECT: computes global KPI totals from `state.equipment`, which gets overwritten
  // when filtered search results are loaded into `state.equipment`.
  const source = state.equipment || [];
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
  // M2 DEFECT: reads from `state.equipment`, losing unselected categories when J1 is filtered
  return (state.equipment || []).slice().sort((a, b) => a.code.localeCompare(b.code));
}

export function selectCatalogResults(state) {
  return state.equipment || [];
}
