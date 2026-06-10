const MOIS_FR = {
  janvier: 1, janv: 1,
  fevrier: 2, février: 2, fev: 2, fév: 2,
  mars: 3, mar: 3,
  avril: 4, avr: 4,
  mai: 5,
  juin: 6,
  juillet: 7, juil: 7,
  aout: 8, août: 8,
  septembre: 9, sept: 9,
  octobre: 10, oct: 10,
  novembre: 11, nov: 11,
  decembre: 12, décembre: 12, dec: 12, déc: 12,
};

const KEYWORDS_DELIVRANCE = [
  'delivre le', 'délivré le', 'délivrée le', 'delivree le',
  'date de delivrance', 'date de délivrance', 'delivrance', 'délivrance',
  'delivre a', 'délivré à', 'issued on', 'date d emission', "date d'émission",
  'du ', 'depuis le', 'a partir du', 'à partir du',
];

const KEYWORDS_EXPIRATION = [
  'expire le', 'expiration', 'valable jusqu', 'jusqu au', "jusqu'au",
  'echeance', 'échéance', 'fin de validite', 'fin de validité',
  'date d expiration', "date d'expiration", 'valid until', 'au ',
  'renouveler avant', 'a renouveler',
];

function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[''`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toIsoDate(year, month, day) {
  if (!year || !month || !day) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const y = year < 100 ? 2000 + year : year;
  const d = new Date(Date.UTC(y, month - 1, day));
  if (d.getUTCFullYear() !== y || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    return null;
  }
  return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseNumericDate(match, order = 'dmy') {
  let a = parseInt(match[1], 10);
  let b = parseInt(match[2], 10);
  let c = parseInt(match[3], 10);
  let day; let month; let year;

  if (c < 100) c += 2000;

  if (order === 'ymd' || (a > 31 && a > 1900)) {
    year = a; month = b; day = c;
  } else if (a > 12 && b <= 12) {
    day = a; month = b; year = c;
  } else if (b > 12 && a <= 12) {
    day = b; month = a; year = c;
  } else {
    day = a; month = b; year = c;
  }

  return toIsoDate(year, month, day);
}

function extractAllDates(text) {
  const normalized = normalizeText(text);
  const found = [];
  const seen = new Set();

  const add = (iso, index, raw) => {
    if (!iso || seen.has(iso)) return;
    seen.add(iso);
    found.push({ iso, index, raw });
  };

  const numericPatterns = [
    /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/g,
    /\b(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})\b/g,
  ];

  for (const re of numericPatterns) {
    let m;
    while ((m = re.exec(normalized)) !== null) {
      const order = m[1].length === 4 ? 'ymd' : 'dmy';
      const iso = parseNumericDate(m, order);
      add(iso, m.index, m[0]);
    }
  }

  const textMonthRe = /\b(\d{1,2})\s+(janvier|fevrier|février|mars|avril|mai|juin|juillet|aout|août|septembre|octobre|novembre|decembre|décembre|janv|fev|fév|avr|juil|sept|oct|nov|dec|déc)\s+(\d{2,4})\b/gi;
  let tm;
  while ((tm = textMonthRe.exec(normalized)) !== null) {
    const day = parseInt(tm[1], 10);
    const monthKey = tm[2].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const month = MOIS_FR[monthKey];
    let year = parseInt(tm[3], 10);
    if (year < 100) year += 2000;
    add(toIsoDate(year, month, day), tm.index, tm[0]);
  }

  const rangeRe = /du\s+(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\s+au\s+(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/gi;
  let rm;
  while ((rm = rangeRe.exec(normalized)) !== null) {
    const delivrance = parseNumericDate([rm[0], rm[1], rm[2], rm[3]]);
    const expiration = parseNumericDate([rm[0], rm[4], rm[5], rm[6]]);
    add(delivrance, rm.index, `du ${rm[1]}/${rm[2]}/${rm[3]}`);
    add(expiration, rm.index + 10, `au ${rm[4]}/${rm[5]}/${rm[6]}`);
  }

  return found.sort((a, b) => a.index - b.index);
}

function scoreDate(context, keywords) {
  let score = 0;
  for (const kw of keywords) {
    if (context.includes(kw)) score += 10;
  }
  return score;
}

export function parseDatesFromText(text) {
  if (!text || text.trim().length < 5) {
    return {
      dateDelivrance: null,
      dateExpiration: null,
      confidence: 'none',
      rawDates: [],
    };
  }

  const normalized = normalizeText(text);
  const dates = extractAllDates(text);

  if (dates.length === 0) {
    return {
      dateDelivrance: null,
      dateExpiration: null,
      confidence: 'none',
      rawDates: [],
    };
  }

  let bestDelivrance = null;
  let bestExpiration = null;
  let scoreDelivrance = 0;
  let scoreExpiration = 0;

  for (const d of dates) {
    const start = Math.max(0, d.index - 60);
    const end = Math.min(normalized.length, d.index + d.raw.length + 60);
    const context = normalized.slice(start, end);

    const sDel = scoreDate(context, KEYWORDS_DELIVRANCE);
    const sExp = scoreDate(context, KEYWORDS_EXPIRATION);

    if (sDel > scoreDelivrance) {
      scoreDelivrance = sDel;
      bestDelivrance = d.iso;
    }
    if (sExp > scoreExpiration) {
      scoreExpiration = sExp;
      bestExpiration = d.iso;
    }
  }

  if (!bestDelivrance && !bestExpiration && dates.length >= 2) {
    const sorted = [...dates].sort((a, b) => a.iso.localeCompare(b.iso));
    bestDelivrance = sorted[0].iso;
    bestExpiration = sorted[sorted.length - 1].iso;
    if (bestDelivrance === bestExpiration && sorted.length > 1) {
      bestExpiration = sorted[sorted.length - 1].iso;
    }
    scoreDelivrance = 3;
    scoreExpiration = 3;
  } else if (!bestExpiration && dates.length === 1 && scoreDelivrance === 0) {
    bestExpiration = dates[0].iso;
    scoreExpiration = 2;
  }

  if (bestDelivrance && bestExpiration && bestDelivrance > bestExpiration) {
    [bestDelivrance, bestExpiration] = [bestExpiration, bestDelivrance];
  }

  if (bestDelivrance && (!bestExpiration || bestExpiration === bestDelivrance) && dates.length >= 2) {
    const others = dates
      .map((d) => d.iso)
      .filter((iso) => iso !== bestDelivrance)
      .sort();
    if (others.length) bestExpiration = others[others.length - 1];
  }

  if (!bestDelivrance && bestExpiration && dates.length >= 2) {
    const others = dates
      .map((d) => d.iso)
      .filter((iso) => iso !== bestExpiration)
      .sort();
    if (others.length) bestDelivrance = others[0];
  }

  const maxScore = Math.max(scoreDelivrance, scoreExpiration);
  let confidence = 'low';
  if (maxScore >= 10) confidence = 'high';
  else if (maxScore >= 3) confidence = 'medium';

  return {
    dateDelivrance: bestDelivrance,
    dateExpiration: bestExpiration,
    confidence,
    rawDates: dates.map((d) => d.iso),
  };
}
