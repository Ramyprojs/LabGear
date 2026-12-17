export const state = {
  user: null,
  csrfToken: null,
  catalog: [],
  allEquipment: [],
  loans: [],
  allLoans: [],
  filters: {
    q: '',
    category: '',
    inStock: false,
  },
  loanFilters: {
    status: '',
    search: '',
  },
  tracker: {
    mode: 'checked-out',
    studentId: '',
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
  const loanSource =
    Array.isArray(currentState.allLoans) && currentState.allLoans.length > 0
      ? currentState.allLoans
      : Array.isArray(currentState.loans)
        ? currentState.loans
        : [];

  const matchingItems = catalog.length;
  const totalAvailableUnits = catalog.reduce((sum, item) => sum + Number(item.availableStock || 0), 0);
  const outOfStockItems = allEquipment.filter((item) => item.availableStock === 0).length;
  const pendingRequests = loanSource.filter((loan) => loan.status === 'Pending').length;
  const currentlyLoanedUnits = loanSource
    .filter((loan) => loan.status === 'Checked Out')
    .reduce((sum, loan) => sum + Number(loan.requestedQuantity || 0), 0);

  return {
    matchingItems,
    totalAvailableUnits,
    outOfStockItems,
    pendingRequests,
    currentlyLoanedUnits,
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

/**
 * Filters borrower/lab active loan tracker items by view mode and optional Student ID.
 */
export function getTrackerLoans(currentState = state) {
  const allLoans = Array.isArray(currentState.allLoans) ? currentState.allLoans : [];
  const mode = currentState.tracker?.mode || 'checked-out';
  const sid = String(currentState.tracker?.studentId || '').trim();

  return allLoans.filter((loan) => {
    if (sid && String(loan.studentId || '') !== sid) {
      return false;
    }
    if (mode === 'checked-out') {
      return loan.status === 'Checked Out';
    }
    if (mode === 'mine') {
      return sid ? true : loan.status === 'Checked Out';
    }
    return true;
  });
}
