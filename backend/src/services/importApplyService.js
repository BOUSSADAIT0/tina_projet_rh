import { getEmployeeById, updateEmployee, updateEtape, setEtapeCourante } from './employeeService.js';
import { updateTitulaire, applyDocumentExtraction, initTitulaire } from './titulaireService.js';
import { updateDossierStatus, moveDossierFileRecord } from './dossierRhService.js';
import { getImportJob, getSuggestions, insertReview, countPendingSuggestions, updateImportJob } from '../db/importJobRepository.js';

function parseFieldValue(fieldPath, raw) {
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return raw;
}

export function getCurrentFieldValue(emp, fieldPath) {
  if (!emp) return null;
  const parts = fieldPath.split('.');

  if (parts[0] === 'employee') {
    const map = {
      prenom: emp.prenom,
      nom: emp.nom,
      poste: emp.poste,
      nationalite: emp.nationalite,
      dateNaissance: emp.dateNaissance,
      hireDate: emp.hireDate,
      departmentId: emp.departmentId,
      dossierStatus: emp.dossierStatus,
    };
    return map[parts[1]] ?? null;
  }

  if (parts[0] === 'titulaire' && emp.titulaire) {
    if (parts[1] === 'dateEmbauche') return emp.titulaire.dateEmbauche;
    if (parts[1] === 'typeContrat') return emp.titulaire.typeContrat;
    if (parts[1] === 'permisRequis') return emp.titulaire.permisRequis;
    if (parts[1] === 'typePieceIdentite') return emp.titulaire.typePieceIdentite;
  }

  if (parts[0] === 'documents' && emp.titulaire) {
    const doc = emp.titulaire.documents?.find((d) => d.key === parts[1]);
    if (doc && parts[2]) return doc[parts[2]] ?? null;
  }

  if (parts[0] === 'workflow') {
    if (parts[1] === 'suggestedEtapeCourante') return emp.etapeCourante;
    if (parts[2] === 'done') return emp.etapes?.[parts[1]]?.done ?? null;
  }

  return null;
}

async function applySingleField(employeeId, fieldPath, value) {
  const emp = await getEmployeeById(employeeId);
  if (!emp) throw new Error('Employé introuvable');

  const parts = fieldPath.split('.');

  if (parts[0] === 'employee') {
    const payload = {};
    if (parts[1] === 'dossierStatus') {
      await updateDossierStatus(employeeId, value);
      return;
    }
    payload[parts[1]] = value;
    if (parts[1] === 'departmentId') payload.departmentId = value;
    if (parts[1] === 'dateNaissance') payload.dateNaissance = value;
    if (parts[1] === 'hireDate') payload.hireDate = value;
    await updateEmployee(employeeId, payload);
    return;
  }

  if (parts[0] === 'titulaire') {
    const fresh = await getEmployeeById(employeeId);
    if (!fresh.titulaire) await initTitulaire(fresh);
    const data = {};
    if (parts[1] === 'dateEmbauche') data.dateEmbauche = value;
    if (parts[1] === 'typeContrat') data.typeContrat = value;
    if (parts[1] === 'permisRequis') data.permisRequis = value === true || value === 'true';
    if (parts[1] === 'typePieceIdentite') data.typePieceIdentite = value;
    await updateTitulaire(employeeId, data);
    return;
  }

  if (parts[0] === 'documents') {
    const docKey = parts[1];
    const dateField = parts[2];
    const fresh = await getEmployeeById(employeeId);
    if (!fresh.titulaire) await initTitulaire(fresh);
    const extraction = {};
    if (dateField === 'dateDelivrance') extraction.dateDelivrance = value;
    if (dateField === 'dateExpiration') extraction.dateExpiration = value;
    await applyDocumentExtraction(employeeId, docKey, extraction, { overwrite: true });
    return;
  }

  if (parts[0] === 'workflow') {
    if (parts[1] === 'suggestedEtapeCourante') {
      await setEtapeCourante(employeeId, value);
      return;
    }
    if (parts[2] === 'done') {
      const done = value === true || value === 'true';
      await updateEtape(employeeId, parts[1], { done });
    }
  }
}

export async function applyAcceptedSuggestions(jobId, employeeId, reviews, reviewedBy = null) {
  const job = await getImportJob(jobId);
  if (!job) return { error: 'Job introuvable', status: 404 };
  if (job.dry_run) return { error: 'Job dry-run — application impossible', status: 400 };

  const suggestions = await getSuggestions(jobId, employeeId);
  const byId = Object.fromEntries(suggestions.map((s) => [s.id, s]));
  const applied = [];
  const errors = [];

  for (const review of reviews) {
    const suggestion = byId[review.suggestionId];
    if (!suggestion) {
      errors.push({ suggestionId: review.suggestionId, error: 'Suggestion introuvable' });
      continue;
    }

    const decision = review.decision || (review.accepted === false ? 'REJECTED' : 'ACCEPTED');
    if (decision === 'REJECTED') {
      await insertReview({
        suggestionId: suggestion.id,
        decision: 'REJECTED',
        finalValue: null,
        reviewedBy,
      });
      continue;
    }

    const finalValue = review.finalValue != null
      ? review.finalValue
      : suggestion.suggested_value;
    const parsed = parseFieldValue(suggestion.field_path, finalValue);

    try {
      if (suggestion.field_path === 'dossier.fileCategory') {
        const toCategory = String(finalValue);
        const fromCategory = suggestion.current_value;
        if (fromCategory !== toCategory) {
          await moveDossierFileRecord(employeeId, {
            filename: suggestion.source_file,
            fromCategoryKey: fromCategory,
            toCategoryKey: toCategory,
          });
        }
      } else {
        await applySingleField(employeeId, suggestion.field_path, parsed);
      }
      await insertReview({
        suggestionId: suggestion.id,
        decision: review.finalValue != null && review.finalValue !== suggestion.suggested_value
          ? 'EDITED'
          : 'ACCEPTED',
        finalValue: String(finalValue),
        reviewedBy,
      });
      applied.push({ fieldPath: suggestion.field_path, value: finalValue });
    } catch (err) {
      errors.push({ suggestionId: suggestion.id, fieldPath: suggestion.field_path, error: err.message });
    }
  }

  const pending = await countPendingSuggestions(jobId);
  if (pending === 0) {
    await updateImportJob(jobId, { status: 'APPLIED' });
  }

  return { applied, errors, pendingRemaining: pending };
}
