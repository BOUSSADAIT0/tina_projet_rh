const PLACEHOLDER_TEXT = new Set(['INCONNU', '—', '-', '']);

function trimStr(value) {
  if (value == null) return '';
  return String(value).trim();
}

export function isPlaceholder(value) {
  const s = trimStr(value).toUpperCase();
  if (!s) return true;
  if (PLACEHOLDER_TEXT.has(trimStr(value))) return true;
  if (s === 'INCONNU') return true;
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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

/**
 * @param {object} data
 * @param {{ requireDateNaissance?: boolean, requireTelephone?: boolean }} options
 */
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

/** Validation profil titulaire (sans date de naissance dans le formulaire). */
export function validateTitulaireProfileUpdate(data) {
  return validateEmployeeProfile(data, { requireDateNaissance: false, requireTelephone: true });
}

/** Espace titulaire — coordonnées uniquement. */
export function validateSelfServiceProfile(data) {
  const errors = [];
  errors.push(...validateEmail(data?.email));
  errors.push(...validateTelephone(data?.telephone, { required: true }));
  return { ok: errors.length === 0, errors };
}

export function validateEmployeeProfileOrThrow(data, options) {
  const result = validateEmployeeProfile(data, options);
  if (!result.ok) {
    const err = new Error(result.errors[0] || 'Données employé invalides');
    err.errors = result.errors;
    err.status = 400;
    throw err;
  }
  return result;
}
