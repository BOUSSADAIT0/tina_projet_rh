import { getAuthToken } from './context/AuthContext';

const API_BASE = '';

const MIME_BY_EXT = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

function guessMimeFromUrl(url) {
  try {
    const pathname = new URL(url, window.location.origin).pathname;
    const name = decodeURIComponent(pathname.split('/').pop() || '');
    const dot = name.lastIndexOf('.');
    const ext = dot >= 0 ? name.slice(dot).toLowerCase() : '';
    return MIME_BY_EXT[ext] || 'application/octet-stream';
  } catch {
    return 'application/octet-stream';
  }
}

function blobFromResponse(res, url) {
  const headerType = res.headers.get('content-type')?.split(';')[0]?.trim();
  const mime = (headerType && headerType !== 'application/octet-stream')
    ? headerType
    : guessMimeFromUrl(url);
  return res.arrayBuffer().then((buffer) => new Blob([buffer], { type: mime }));
}

async function parseError(res) {
  const text = await res.text();
  try {
    const j = JSON.parse(text);
    if (j?.error) return j.error;
  } catch { /* ignore */ }
  return text || `Erreur HTTP ${res.status}`;
}

async function request(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  const token = getAuthToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${url}`, { ...options, headers });
  if (res.status === 401 && !url.includes('/auth/login')) {
    sessionStorage.removeItem('rh_auth_token');
    if (!window.location.hash.includes('/login')) {
      window.location.hash = '#/login';
    }
    throw new Error('Session expirée — reconnectez-vous');
  }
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

export async function deleteTitulaire(id) {
  return request(`/api/titulaires/${id}`, { method: 'DELETE' });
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
  const token = getAuthToken();
  const res = await fetch(`${API_BASE}/api/employees/${id}/documents/${etape}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export function documentUrl(id, etape, filename) {
  return `${API_BASE}/api/employees/${id}/documents/${etape}/${encodeURIComponent(filename)}`;
}

export async function downloadRelance(id, etape) {
  const token = getAuthToken();
  const res = await fetch(`${API_BASE}/api/employees/${id}/relance/${etape}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error(await parseError(res));
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'relance_AT.eml';
  a.click();
  URL.revokeObjectURL(url);
}

/** Ouvre un fichier API protégé par JWT dans un nouvel onglet (les liens <a> ne peuvent pas envoyer Authorization). */
export async function openAuthenticatedFile(url) {
  const token = getAuthToken();
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error(await parseError(res));
  const blob = await blobFromResponse(res, url);
  const objectUrl = URL.createObjectURL(blob);
  window.open(objectUrl, '_blank', 'noopener,noreferrer');
  setTimeout(() => URL.revokeObjectURL(objectUrl), 120_000);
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

export async function fetchTitulairePortalAccount(id) {
  return request(`/api/titulaires/${id}/portal-account`);
}

export async function regenerateTitulairePortalPassword(id) {
  return request(`/api/titulaires/${id}/portal-account/regenerate`, { method: 'POST' });
}

export async function fetchMe() {
  const data = await request('/api/me');
  return { ...data, parcours: 'titulaire' };
}

export async function updateMyProfile({ email, telephone }) {
  return request('/api/me/profile', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, telephone }),
  });
}

export async function changeMyPassword({ currentPassword, newPassword }) {
  return request('/api/me/password', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function updateMyDocument(key, data) {
  return request(`/api/me/documents/${key}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function moveMyDocumentFile({ fromDocKey, toDocKey, filename }) {
  return request('/api/me/documents/move', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fromDocKey, toDocKey, filename }),
  });
}

export async function uploadMyDocument(key, files) {
  const form = new FormData();
  for (const f of files) form.append('files', f);
  const token = getAuthToken();
  const res = await fetch(`${API_BASE}/api/me/documents/${key}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function analyzeMyDocument(key, { overwrite = true } = {}) {
  return request(`/api/me/documents/${key}/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ overwrite }),
  });
}

export async function uploadMyPhoto(file) {
  const form = new FormData();
  form.append('photo', file);
  const token = getAuthToken();
  const res = await fetch(`${API_BASE}/api/me/photo`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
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

export async function moveTitulaireDocumentFile(id, { fromDocKey, toDocKey, filename }) {
  return request(`/api/titulaires/${id}/documents/move`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fromDocKey, toDocKey, filename }),
  });
}

export async function uploadTitulaireDocument(id, key, files) {
  const form = new FormData();
  for (const f of files) form.append('files', f);
  const token = getAuthToken();
  const res = await fetch(`${API_BASE}/api/titulaires/${id}/documents/${key}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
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
  const token = getAuthToken();
  const res = await fetch(`${API_BASE}/api/titulaires/${id}/photo`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export function titulairePhotoUrl(id) {
  return `${API_BASE}/api/titulaires/${id}/photo`;
}

/** Charge la photo titulaire avec le JWT (les balises img ne peuvent pas envoyer Authorization). */
export async function fetchTitulairePhotoObjectUrl(id) {
  const token = getAuthToken();
  const res = await fetch(titulairePhotoUrl(id), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) return null;
  const blob = await blobFromResponse(res, titulairePhotoUrl(id));
  return URL.createObjectURL(blob);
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

export async function fetchAnalyticsOverview() {
  return request('/api/analytics/overview');
}

export async function fetchDossierRhCategories() {
  return request('/api/dossier-rh/categories');
}

export async function fetchDossierRh(employeeId) {
  return request(`/api/dossier-rh/employee/${employeeId}`);
}

export async function updateDossierRhStatus(employeeId, status) {
  return request(`/api/dossier-rh/employee/${employeeId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
}

export async function uploadDossierRhFiles(employeeId, categoryKey, files) {
  const form = new FormData();
  for (const f of files) form.append('files', f);
  const token = getAuthToken();
  const res = await fetch(`${API_BASE}/api/dossier-rh/employee/${employeeId}/${categoryKey}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function deleteDossierRhFile(employeeId, categoryKey, filename) {
  return request(
    `/api/dossier-rh/employee/${employeeId}/${categoryKey}/${encodeURIComponent(filename)}`,
    { method: 'DELETE' },
  );
}

export async function moveDossierRhFile(employeeId, { filename, fromCategoryKey, toCategoryKey }) {
  return request(`/api/dossier-rh/employee/${employeeId}/files/move`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename, fromCategoryKey, toCategoryKey }),
  });
}

export function dossierRhFileUrl(employeeId, categoryKey, filename) {
  return `${API_BASE}/api/dossier-rh/employee/${employeeId}/${categoryKey}/${encodeURIComponent(filename)}`;
}

export async function fetchDepartments() {
  return request('/api/ref/departments');
}

export async function deleteTitulaireDocumentFile(id, key, filename) {
  return request(`/api/titulaires/${id}/documents/${key}/${encodeURIComponent(filename)}`, {
    method: 'DELETE',
  });
}

export async function fetchImportJobs() {
  return request('/api/admin/import/jobs');
}

export async function fetchImportJob(id) {
  return request(`/api/admin/import/jobs/${id}`);
}

export async function deleteImportJob(id) {
  return request(`/api/admin/import/jobs/${id}`, { method: 'DELETE' });
}

export async function fetchImportJobStatus(jobId) {
  return request(`/api/admin/import/jobs/${jobId}/status`);
}

export async function fetchImportJobDebug(jobId) {
  return request(`/api/admin/import/jobs/${jobId}/debug`);
}

export async function fetchImportSuggestions(jobId, employeeId) {
  return request(`/api/admin/import/jobs/${jobId}/employees/${employeeId}/suggestions`);
}

export async function applyImportReviews(jobId, employeeId, reviews) {
  return request(`/api/admin/import/jobs/${jobId}/employees/${employeeId}/apply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reviews }),
  });
}

export function uploadImportFolder({ files, employeeId, onUploadProgress } = {}) {
  const form = new FormData();
  for (const f of files) {
    form.append('files', f);
    form.append('paths', f.webkitRelativePath || f.name);
  }
  if (employeeId) form.append('employeeId', String(employeeId));

  const token = getAuthToken();

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/api/admin/import/upload`);
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onUploadProgress) {
        const uploadPct = Math.round((event.loaded / event.total) * 30);
        onUploadProgress(uploadPct, 'Envoi des fichiers…');
      }
    };

    xhr.onload = () => {
      if (xhr.status === 401) {
        sessionStorage.removeItem('rh_auth_token');
        if (!window.location.hash.includes('/login')) {
          window.location.hash = '#/login';
        }
        reject(new Error('Session expirée — reconnectez-vous'));
        return;
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        try {
          const j = JSON.parse(xhr.responseText);
          reject(new Error(j.error || `Erreur HTTP ${xhr.status}`));
        } catch {
          reject(new Error(xhr.responseText || `Erreur HTTP ${xhr.status}`));
        }
        return;
      }
      try {
        resolve(JSON.parse(xhr.responseText));
      } catch {
        reject(new Error('Réponse serveur invalide'));
      }
    };

    xhr.onerror = () => reject(new Error('Erreur réseau lors de l\'upload'));
    xhr.send(form);
  });
}
