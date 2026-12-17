export const state = {
  user: null,
  csrfToken: null,
  catalog: [],
  allEquipment: [],
  loans: [],
  filters: {
    q: '',
    category: '',
    inStock: false,
  },
  loanFilters: {
    status: '',
    search: '',
  },
  selectedEquipmentId: null,
  submittingLoan: false,
};

/**
 * Computes derived summary metrics from current catalog and loan state.
 */
export function getSummaryMetrics(currentState = state) {
  const catalog = Array.isArray(currentState.catalog) ? currentState.catalog : [];
  const allEquipment = Array.isArray(currentState.allEquipment) ? currentState.allEquipment : [];
  const loans = Array.isArray(currentState.loans) ? currentState.loans : [];

  const matchingItems = catalog.length;
  // M2 defect: counts catalog entries instead of summing each item's availableStock units
  const totalAvailableUnits = catalog.reduce((sum) => sum + 1, 0);
  const outOfStockItems = allEquipment.filter((item) => item.availableStock === 0).length;
  const pendingRequests = loans.filter((loan) => loan.status === 'Pending').length;

  return {
    matchingItems,
    totalAvailableUnits,
    outOfStockItems,
    pendingRequests,
  };
}

/**
 * Filters loans client-side by student name, 6-digit ID, or course code.
 */
export function getFilteredLoans(currentState = state) {
  const search = currentState.loanFilters.search.trim().toLowerCase();
  return currentState.loans.filter((loan) => {
    if (!search) return true;
    return (
      String(loan.studentName || '').toLowerCase().includes(search) ||
      String(loan.studentId || '').toLowerCase().includes(search) ||
      String(loan.courseCode || '').toLowerCase().includes(search) ||
      String(loan.equipmentName || '').toLowerCase().includes(search)
    );
  });
}
