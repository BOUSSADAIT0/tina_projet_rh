export function slugEtape(etape) {
  if (!etape || !String(etape).trim()) return 'ETAPE_INCONNUE';
  return String(etape).trim();
}

export function slug(s) {
  if (s == null) return 'INCONNU';
  let x = String(s).trim().toUpperCase();
  x = x.replace(/[^A-Z0-9]+/g, '_');
  x = x.replace(/^_+|_+$/g, '');
  if (!x) x = 'INCONNU';
  return x;
}

export function employeeFolderPrefix(empId) {
  return `DOSSIER_${String(empId).padStart(4, '0')}_`;
}

export function defaultEmployeeFolder(emp) {
  return `${employeeFolderPrefix(emp.id)}${slug(`${emp.prenom}_${emp.nom}`)}`;
}

export function safeFilename(name) {
  return String(name).replace(/[\\/:*?"<>|]/g, '_');
}

export function buildObjectKey(folder, segments) {
  const parts = ['dossiers', folder, ...segments.map((s) => String(s).trim())];
  return parts.join('/');
}

export function prefixForFolder(folder) {
  return `dossiers/${folder}/`;
}
