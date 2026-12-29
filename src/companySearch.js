import Fuse from "fuse.js";

export const MAX_QUERY_LENGTH = 120;

// Normalize punctuation, capitalization and abbreviations.
export function normalizeName(value = "") {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\bpvt\b/g, "private")
    .replace(/\bltd\b/g, "limited")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeNumber(value = "") {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function compact(value) {
  return value.replace(/\s+/g, "");
}

function removeLegalSuffix(value) {
  return value.replace(/\s+(private limited|limited|llp)$/, "");
}

// Supports insertion, deletion, substitution and adjacent swaps.
export function editDistance(a, b) {
  const matrix = Array.from(
    { length: a.length + 1 },
    () => Array(b.length + 1).fill(0)
  );

  for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;

      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );

      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        matrix[i][j] = Math.min(
          matrix[i][j],
          matrix[i - 2][j - 2] + 1
        );
      }
    }
  }

  return matrix[a.length][b.length];
}

export function createSearchIndex(companies) {
  const entries = companies.map((company) => ({
    company,
    current: normalizeName(company.name),
    previous: normalizeName(company.old_name),
    number: normalizeNumber(company.company_number),
  }));

  const fuse = new Fuse(entries, {
    keys: ["current", "previous"],
    includeScore: true,
    threshold: 0.3,
    ignoreLocation: true,
    minMatchCharLength: 3,
  });

  return { entries, fuse };
}

function tokenScore(queryWord, targetWord) {
  if (queryWord === targetWord) return 0;

  if (
    queryWord.length >= 2 &&
    targetWord.startsWith(queryWord)
  ) {
    return 1;
  }

  if (
    queryWord.length >= 4 &&
    targetWord.includes(queryWord)
  ) {
    return 2;
  }

  const allowed =
    queryWord.length >= 7 ? 2 :
    queryWord.length >= 4 ? 1 : 0;

  if (
    allowed > 0 &&
    Math.abs(queryWord.length - targetWord.length) <= allowed
  ) {
    const distance = editDistance(queryWord, targetWord);

    if (distance <= allowed) return 6 + distance;
  }

  return Infinity;
}

function matchName(query, target) {
  if (!target) return null;

  if (query === target) {
    return { score: 0, kind: "exact" };
  }

  if (compact(query) === compact(target)) {
    return { score: 3, kind: "exact" };
  }

  const baseName = removeLegalSuffix(target);

  if (query === baseName || compact(query) === compact(baseName)) {
    return { score: 5, kind: "name" };
  }

  if (query.length >= 2 && target.startsWith(query)) {
    return { score: 8, kind: "partial" };
  }

  if (query.length >= 3 && target.includes(query)) {
    return { score: 12, kind: "partial" };
  }

  const queryWords = query.split(" ");
  const targetWords = target.split(" ");

  const scores = queryWords.map((word) =>
    Math.min(
      ...targetWords.map((targetWord) =>
        tokenScore(word, targetWord)
      )
    )
  );

  if (scores.every(Number.isFinite)) {
    const fuzzy = scores.some((score) => score >= 6);
    const total = scores.reduce((sum, score) => sum + score, 0);

    return {
      score: (fuzzy ? 35 : 18) + total,
      kind: fuzzy ? "fuzzy" : "partial",
    };
  }

  // Allow typos in names typed without spaces.
  const compactQuery = compact(query);

  if (compactQuery.length >= 6) {
    const candidates = [compact(target), compact(baseName)];

    const distance = Math.min(
      ...candidates.map((candidate) =>
        Math.abs(compactQuery.length - candidate.length) <= 2
          ? editDistance(compactQuery, candidate)
          : Infinity
      )
    );

    if (distance <= 2) {
      return { score: 45 + distance, kind: "fuzzy" };
    }
  }

  return null;
}

function matchNumber(query, number) {
  if (query === number) {
    return { score: 0, field: "company_number", kind: "exact" };
  }

  if (query.length >= 3 && number.includes(query)) {
    return { score: 10, field: "company_number", kind: "partial" };
  }

  if (query.length >= 18) {
    const distance = editDistance(query, number);

    if (distance <= 2) {
      return {
        score: 30 + distance,
        field: "company_number",
        kind: "fuzzy",
      };
    }
  }

  return null;
}

export function searchCompanies(
  index,
  {
    query = "",
    state = "all",
    status = "all",
    sort = "relevance",
  } = {}
) {
  const rawQuery = query.trim();

  if (query.length > MAX_QUERY_LENGTH) return [];

  const nameQuery = normalizeName(rawQuery);
  const numberQuery = normalizeNumber(rawQuery);

  if (rawQuery && !nameQuery) return [];

  const isNumberQuery = /\d{3,}/.test(numberQuery);
  // An exact company number must identify one unique record.
if (isNumberQuery) {
  const exact = index.entries.find(
    (entry) => entry.number === numberQuery
  );

  if (exact) {
    const company = exact.company;

    if (state !== "all" && company.state !== state) return [];
    if (status !== "all" && company.status !== status) return [];

    return [
      {
        company,
        match: {
          field: "company_number",
          kind: "exact",
          score: 0,
        },
      },
    ];
  }
}

  const fuseScores = new Map();

  if (nameQuery && !isNumberQuery && nameQuery.length >= 3) {
    for (const result of index.fuse.search(nameQuery)) {
      fuseScores.set(
        result.item.number,
        result.score ?? 1
      );
    }
  }

  const results = [];

  for (const entry of index.entries) {
    const company = entry.company;

    if (state !== "all" && company.state !== state) continue;
    if (status !== "all" && company.status !== status) continue;

    if (!rawQuery) {
      results.push({ company, match: null });
      continue;
    }

    let match = null;

    if (isNumberQuery) {
      match = matchNumber(numberQuery, entry.number);
    } else {
      const current = matchName(nameQuery, entry.current);
      const previous = matchName(nameQuery, entry.previous);

      const candidates = [];

      if (current) {
        candidates.push({
          ...current,
          field: "name",
        });
      }

      if (previous) {
        candidates.push({
          ...previous,
          score: previous.score + 2,
          field: "old_name",
        });
      }

      candidates.sort((a, b) => a.score - b.score);

      match = candidates[0] ?? null;

      if (match) {
        match.score += fuseScores.get(entry.number) ?? 1;
      }
    }

    if (match) results.push({ company, match });
  }

  return results.sort((a, b) => {
    if (sort === "newest") {
      const difference = b.company.incorporated.localeCompare(
        a.company.incorporated
      );

      if (difference) return difference;
    }

    if (sort === "capital") {
      const difference =
        b.company.paid_up_capital_inr -
        a.company.paid_up_capital_inr;

      if (difference) return difference;
    }

    if (sort === "relevance" && rawQuery) {
      const difference =
        (a.match?.score ?? 0) - (b.match?.score ?? 0);

      if (difference) return difference;
    }

    return (
      a.company.name.localeCompare(b.company.name) ||
      a.company.company_number.localeCompare(b.company.company_number)
    );
  });
}