const PLACEHOLDER_TEXT = new Set(['INCONNU', '—', '-', '']);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function trimStr(value) {
  if (value == null) return '';
  return String(value).trim();
}

export function isPlaceholder(value) {
  const raw = trimStr(value);
  if (!raw) return true;
  if (PLACEHOLDER_TEXT.has(raw)) return true;
  if (raw.toUpperCase() === 'INCONNU') return true;
  return false;
}

function isValidIsoDate(value) {
  const s = trimStr(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return false;
  return d.toISOString().slice(0, 10) === s;
}

function validateTextField(value, label, minLen = 2) {
  const errors = [];
  const s = trimStr(value);
  if (isPlaceholder(s)) {
    errors.push(`${label} est obligatoire`);
  } else if (s.length < minLen) {
    errors.push(`${label} doit contenir au moins ${minLen} caractères`);
  }
  return errors;
}

function validateEmail(value) {
  const errors = [];
  const s = trimStr(value);
  if (!s) {
    errors.push("L'e-mail est obligatoire");
  } else if (!EMAIL_RE.test(s)) {
    errors.push("L'e-mail est invalide");
  }
  return errors;
}

function phoneDigits(value) {
  return trimStr(value).replace(/\D/g, '');
}

function validateTelephone(value, { required = false } = {}) {
  const errors = [];
  const s = trimStr(value);
  if (!s) {
    if (required) errors.push('Le téléphone est obligatoire');
    return errors;
  }
  if (phoneDigits(s).length < 10) {
    errors.push('Le téléphone doit contenir au moins 10 chiffres');
  }
  return errors;
}

function validateDateField(value, label) {
  const errors = [];
  if (!trimStr(value)) {
    errors.push(`${label} est obligatoire`);
  } else if (!isValidIsoDate(value)) {
    errors.push(`${label} invalide`);
  }
  return errors;
}

export function validateEmployeeProfile(data, options = {}) {
  const { requireDateNaissance = true, requireTelephone = false } = options;
  const errors = [];

  errors.push(...validateTextField(data?.prenom, 'Le prénom'));
  errors.push(...validateTextField(data?.nom, 'Le nom'));
  errors.push(...validateTextField(data?.poste, 'Le poste'));
  errors.push(...validateTextField(data?.nationalite, 'La nationalité'));
  errors.push(...validateEmail(data?.email));
  errors.push(...validateTelephone(data?.telephone, { required: requireTelephone }));

  if (!trimStr(data?.departmentId)) {
    errors.push('Le département est obligatoire');
  }

  if (!trimStr(data?.dossierStatus)) {
    errors.push('Le statut dossier est obligatoire');
  }

  if (requireDateNaissance) {
    errors.push(...validateDateField(data?.dateNaissance, 'La date de naissance'));
  }

  errors.push(...validateDateField(data?.hireDate, "La date d'embauche"));

  return { ok: errors.length === 0, errors };
}

export function validateTitulaireProfileUpdate(data) {
  return validateEmployeeProfile(data, { requireDateNaissance: false, requireTelephone: true });
}
