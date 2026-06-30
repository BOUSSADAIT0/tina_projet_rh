/** Nationalité française (liste fermée + variantes sans accent). */
export function isFrenchNationality(nationalite) {
  const n = String(nationalite || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
  return n === 'francaise';
}
