const STORAGE_TOKEN_KEY = 'labgear_session_token';

export function getSavedToken() {
  try {
    return window.localStorage.getItem(STORAGE_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(STORAGE_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(STORAGE_TOKEN_KEY);
    }
  } catch {
    // Ignore storage unavailability in restricted contexts
  }
}

export function buildEquipmentQueryPath({ q = '', category = '', inStock = false } = {}) {
  const params = new URLSearchParams();
  if (category && category !== 'all') {
    params.set('category', category);
  }
  if (inStock) {
    params.set('inStock', 'true');
  }
  if (q && q.trim()) {
    params.set('q', q.trim());
  }
  const qs = params.toString();
  return qs ? `/api/equipment?${qs}` : '/api/equipment';
}

export function buildLoansQueryPath({ status = '', q = '', studentId = '' } = {}) {
  const params = new URLSearchParams();
  if (status && status !== 'all') {
    params.set('status', status);
  }
  if (studentId && studentId.trim()) {
    params.set('studentId', studentId.trim());
  }
  if (q && q.trim()) {
    params.set('q', q.trim());
  }
  const qs = params.toString();
  return qs ? `/api/loans?${qs}` : '/api/loans';
}

async function requestJson(url, { method = 'GET', body, token } = {}) {
  const headers = {
    Accept: 'application/json'
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const err = new Error((payload && payload.message) || `Request failed with HTTP ${response.status}`);
    err.status = response.status;
    err.code = payload && payload.code;
    err.details = (payload && payload.details) || [];
    err.payload = payload;
    throw err;
  }

  return { status: response.status, data: payload };
}

export const api = {
  fetchHealth() {
    return requestJson('/api/health');
  },
  fetchEquipment(filters = {}) {
    const path = buildEquipmentQueryPath(filters);
    return requestJson(path).then((res) => ({ ...res, path }));
  },
  fetchEquipmentById(id) {
    return requestJson(`/api/equipment/${encodeURIComponent(id)}`);
  },
  createEquipment(payload, token) {
    return requestJson('/api/equipment', { method: 'POST', body: payload, token });
  },
  updateEquipment(id, payload, token) {
    return requestJson(`/api/equipment/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: payload,
      token
    });
  },
  deleteEquipment(id, token) {
    return requestJson(`/api/equipment/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      token
    });
  },
  fetchLoans(filters = {}) {
    const path = buildLoansQueryPath(filters);
    return requestJson(path).then((res) => ({ ...res, path }));
  },
  submitLoan(payload) {
    return requestJson('/api/loans', { method: 'POST', body: payload });
  },
  updateLoanStatus(id, payload, token) {
    return requestJson(`/api/loans/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: payload,
      token
    });
  },
  deleteLoan(id, token) {
    return requestJson(`/api/loans/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      token
    });
  },
  login(credentials) {
    return requestJson('/api/auth/login', { method: 'POST', body: credentials });
  },
  fetchCurrentUser(token) {
    return requestJson('/api/auth/me', { token });
  },
  logout(token) {
    return requestJson('/api/auth/logout', { method: 'POST', token });
  }
};
