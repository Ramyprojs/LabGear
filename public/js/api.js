let latestCatalogRequestId = 0;

function getCsrfHeader(csrfToken) {
  return csrfToken ? { 'X-CSRF-Token': csrfToken } : {};
}

async function parseJsonResponse(response) {
  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }
  if (!response.ok) {
    const err = new Error(data?.error || `Request failed with HTTP ${response.status}`);
    err.status = response.status;
    err.code = data?.code || 'HTTP_ERROR';
    err.details = data?.details || [];
    throw err;
  }
  return data;
}

export async function fetchSession() {
  const res = await fetch('/api/auth/session', { credentials: 'same-origin' });
  return parseJsonResponse(res);
}

export async function login(username, password) {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  return parseJsonResponse(res);
}

export async function logout(csrfToken) {
  const res = await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { ...getCsrfHeader(csrfToken) },
  });
  return parseJsonResponse(res);
}

export async function fetchEquipment(filters = {}, { trackLatest = false } = {}) {
  const reqId = trackLatest ? ++latestCatalogRequestId : null;
  const params = new URLSearchParams();
  if (filters.category) params.set('category', filters.category);
  if (filters.inStock) params.set('inStock', 'true');
  if (filters.q && filters.q.trim()) params.set('q', filters.q.trim());
  const query = params.toString();
  const url = query ? `/api/equipment?${query}` : '/api/equipment';

  const res = await fetch(url, { credentials: 'same-origin' });
  const data = await parseJsonResponse(res);
  return {
    stale: trackLatest ? reqId !== latestCatalogRequestId : false,
    items: data.items || [],
  };
}

export async function fetchEquipmentById(id) {
  const res = await fetch(`/api/equipment/${encodeURIComponent(id)}`, { credentials: 'same-origin' });
  return parseJsonResponse(res);
}

export async function createEquipment(payload, csrfToken) {
  const res = await fetch('/api/equipment', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...getCsrfHeader(csrfToken) },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res);
}

export async function updateEquipment(id, payload, csrfToken) {
  const res = await fetch(`/api/equipment/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...getCsrfHeader(csrfToken) },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res);
}

export async function deleteEquipment(id, csrfToken) {
  const res = await fetch(`/api/equipment/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'same-origin',
    headers: { ...getCsrfHeader(csrfToken) },
  });
  return parseJsonResponse(res);
}

export async function fetchLoans(status = '') {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  const query = params.toString();
  const res = await fetch(query ? `/api/loans?${query}` : '/api/loans', { credentials: 'same-origin' });
  const data = await parseJsonResponse(res);
  return data.loans || [];
}

export async function createLoan(payload) {
  const res = await fetch('/api/loans', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res);
}

export async function updateLoanStatus(id, status, staffNote, csrfToken) {
  const res = await fetch(`/api/loans/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...getCsrfHeader(csrfToken) },
    body: JSON.stringify({ status, staffNote }),
  });
  return parseJsonResponse(res);
}

export async function deleteLoan(id, csrfToken) {
  const res = await fetch(`/api/loans/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'same-origin',
    headers: { ...getCsrfHeader(csrfToken) },
  });
  return parseJsonResponse(res);
}
