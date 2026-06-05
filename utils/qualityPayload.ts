export const QUALITY_PAYLOAD_START = '[[QS_P1_DATA]]';
export const QUALITY_PAYLOAD_END = '[[/QS_P1_DATA]]';

export type PerspectiveOneQualityRow = {
  sectionCode: string;
  metric: string;
  percentage: number | null;
  score: number | null;
  notes: string;
};

export type PerspectiveOneQualityPayload = {
  version: 1;
  rows: PerspectiveOneQualityRow[];
};

function clampPercentage(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function percentageToScore(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return null;
  const percentage = clampPercentage(Number(value));
  if (percentage >= 90) return 6;
  if (percentage >= 75) return 5;
  if (percentage >= 60) return 4;
  if (percentage >= 45) return 3;
  if (percentage >= 25) return 2;
  return 1;
}

export function normalizePerspectiveOneRows(rows: unknown): PerspectiveOneQualityRow[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) => {
      const source = row as Record<string, unknown>;
      const sectionCode = String(source.sectionCode || '').trim();
      const metric = String(source.metric || '').trim();
      const notes = String(source.notes || '').trim();
      const rawPercentage = source.percentage;
      const parsedPercentage = rawPercentage == null || rawPercentage === ''
        ? null
        : Number(rawPercentage);
      const percentage = Number.isFinite(parsedPercentage as number)
        ? clampPercentage(Number(parsedPercentage))
        : null;
      const score = source.score == null || source.score === ''
        ? percentageToScore(percentage)
        : Number(source.score);
      const normalizedScore = Number.isFinite(score as number) ? Number(score) : percentageToScore(percentage);
      if (!sectionCode && !metric && !notes && percentage == null && normalizedScore == null) return null;
      return {
        sectionCode,
        metric,
        percentage,
        score: normalizedScore,
        notes,
      };
    })
    .filter((row): row is PerspectiveOneQualityRow => Boolean(row));
}

export function serializePerspectiveOnePayload(rows: PerspectiveOneQualityRow[]) {
  const normalizedRows = normalizePerspectiveOneRows(rows);
  if (!normalizedRows.length) return null;
  const payload: PerspectiveOneQualityPayload = {
    version: 1,
    rows: normalizedRows,
  };
  return `${QUALITY_PAYLOAD_START}${JSON.stringify(payload)}${QUALITY_PAYLOAD_END}`;
}

export function parsePerspectiveOnePayload(text: string | null | undefined) {
  const source = String(text || '');
  const start = source.indexOf(QUALITY_PAYLOAD_START);
  const end = source.indexOf(QUALITY_PAYLOAD_END);
  if (start < 0 || end < 0 || end <= start) {
    return { payload: null as PerspectiveOneQualityPayload | null, cleanDescription: source.trim() };
  }

  const before = source.slice(0, start).trimEnd();
  const after = source.slice(end + QUALITY_PAYLOAD_END.length).trimStart();
  const cleanDescription = `${before}${before && after ? '\n\n' : ''}${after}`.trim();
  const raw = source.slice(start + QUALITY_PAYLOAD_START.length, end);

  try {
    const parsed = JSON.parse(raw) as PerspectiveOneQualityPayload;
    return {
      payload: {
        version: 1,
        rows: normalizePerspectiveOneRows(parsed?.rows || []),
      },
      cleanDescription,
    };
  } catch {
    return { payload: null as PerspectiveOneQualityPayload | null, cleanDescription: source.trim() };
  }
}
