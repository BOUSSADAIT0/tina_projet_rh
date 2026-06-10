const API_BASE = '';

async function parseError(res) {
  const text = await res.text();
  try {
    const j = JSON.parse(text);
    if (j?.error) return j.error;
  } catch { /* ignore */ }
  return text || `Erreur HTTP ${res.status}`;
}

async function request(url, options = {}) {
  const res = await fetch(`${API_BASE}${url}`, options);
  if (!res.ok) throw new Error(await parseError(res));
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) return res.json();
  return res;
}

export async function fetchEmployees(q = '', { parcours } = {}) {
  const search = new URLSearchParams();
  if (q) search.set('q', q);
  if (parcours) search.set('parcours', parcours);
  const qs = search.toString();
  return request(`/api/employees${qs ? `?${qs}` : ''}`);
}

export async function fetchEmployee(id) {
  return request(`/api/employees/${id}`);
}

export async function createEmployee(data) {
  return request('/api/employees', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function updateEmployee(id, data) {
  return request(`/api/employees/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function deleteEmployee(id) {
  return request(`/api/employees/${id}`, { method: 'DELETE' });
}

export async function setEtapeCourante(id, etape) {
  return request(`/api/employees/${id}/etape-courante`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ etape }),
  });
}

export async function updateEtape(id, key, payload) {
  return request(`/api/employees/${id}/etapes/${key}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function fetchDocuments(id, etape) {
  return request(`/api/employees/${id}/documents/${etape}`);
}

export async function uploadDocuments(id, etape, files) {
  const form = new FormData();
  for (const f of files) form.append('files', f);
  const res = await fetch(`${API_BASE}/api/employees/${id}/documents/${etape}`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export function documentUrl(id, etape, filename) {
  return `${API_BASE}/api/employees/${id}/documents/${etape}/${encodeURIComponent(filename)}`;
}

export async function downloadRelance(id, etape) {
  const res = await fetch(`${API_BASE}/api/employees/${id}/relance/${etape}`, { method: 'POST' });
  if (!res.ok) throw new Error(await parseError(res));
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'relance_AT.eml';
  a.click();
  URL.revokeObjectURL(url);
}

export async function fetchEtapes() {
  return request('/api/etapes');
}

export async function fetchTitulaires(q = '', filtre = '') {
  const search = new URLSearchParams();
  if (q) search.set('q', q);
  if (filtre) search.set('filtre', filtre);
  const qs = search.toString();
  return request(`/api/titulaires${qs ? `?${qs}` : ''}`);
}

export async function fetchTitulaireStats() {
  return request('/api/titulaires/stats');
}

export async function fetchTitulaire(id) {
  return request(`/api/titulaires/${id}`);
}

export async function updateTitulaire(id, data) {
  return request(`/api/titulaires/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function updateTitulaireDocument(id, key, data) {
  return request(`/api/titulaires/${id}/documents/${key}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function uploadTitulaireDocument(id, key, files) {
  const form = new FormData();
  for (const f of files) form.append('files', f);
  const res = await fetch(`${API_BASE}/api/titulaires/${id}/documents/${key}`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function analyzeTitulaireDocument(id, key, { overwrite = true } = {}) {
  return request(`/api/titulaires/${id}/documents/${key}/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ overwrite }),
  });
}

export function titulaireDocumentUrl(id, key, filename) {
  return `${API_BASE}/api/titulaires/${id}/documents/${key}/${encodeURIComponent(filename)}`;
}

export async function uploadTitulairePhoto(id, file) {
  const form = new FormData();
  form.append('photo', file);
  const res = await fetch(`${API_BASE}/api/titulaires/${id}/photo`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export function titulairePhotoUrl(id) {
  return `${API_BASE}/api/titulaires/${id}/photo`;
}

export async function addCustomDocument(id, label) {
  return request(`/api/titulaires/${id}/documents-custom`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ label }),
  });
}

export async function removeCustomDocument(id, key) {
  return request(`/api/titulaires/${id}/documents-custom/${key}`, {
    method: 'DELETE',
  });
}
