/**
 * Grading Engine
 * Calculates indicator scores, criteria totals, field percentages, and SEQI.
 * Aligned with the Sri Lankan Ministry of Education Process.pdf (2014)
 */

import { getSchemaForIndicator, getIndicatorsForField, type IndicatorSchema } from './evaluationSchemas';

// ---------------------------------------------------------------------------
// Percentage-to-band mapping (universal across Process.pdf)
// ---------------------------------------------------------------------------

export function percentageToBand(percentage: number | null | undefined): number | null {
  if (percentage == null || !Number.isFinite(percentage)) return null;
  const p = Math.max(0, Math.min(100, Math.round(percentage)));
  if (p >= 90) return 6;
  if (p >= 75) return 5;
  if (p >= 60) return 4;
  if (p >= 45) return 3;
  if (p >= 25) return 2;
  return 1;
}

export function bandToLabel(band: number | null): string {
  if (band == null) return '—';
  const labels: Record<number, string> = {
    6: 'Excellent',
    5: 'Very Good',
    4: 'Good',
    3: 'Satisfactory',
    2: 'Development Required',
    1: 'Immediate Development Required',
  };
  return labels[band] || '—';
}

// ---------------------------------------------------------------------------
// Form data extraction helpers
// ---------------------------------------------------------------------------

function getFormValue(formData: unknown, key: string): number | null {
  if (!formData || typeof formData !== 'object') return null;
  const val = (formData as Record<string, unknown>)[key];
  if (val == null) return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

function getFormObject(formData: unknown, key: string): Record<string, unknown> | null {
  if (!formData || typeof formData !== 'object') return null;
  const val = (formData as Record<string, unknown>)[key];
  if (val && typeof val === 'object' && !Array.isArray(val)) return val as Record<string, unknown>;
  return null;
}

/**
 * Flatten grade-column values, handling both flat (grade→number) and nested
 * (subSubject→{grade→number}) structures. For nested data, each sub-subject
 * is averaged across its grade columns first, then those averages are collected.
 */
function flattenGradeValues(gradesObj: Record<string, unknown>): number[] {
  const values: number[] = [];
  const METADATA_KEYS = new Set(['_names', 'average', 'mid', 'marks']);
  for (const [key, val] of Object.entries(gradesObj)) {
    if (METADATA_KEYS.has(key)) continue;
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      // Nested sub-subject: average its grade columns
      const subObj = val as Record<string, unknown>;
      const subValues = Object.values(subObj)
        .map((v) => Number(v))
        .filter((v) => Number.isFinite(v));
      if (subValues.length > 0) {
        values.push(subValues.reduce((sum, v) => sum + v, 0) / subValues.length);
      }
    } else {
      const num = Number(val);
      if (Number.isFinite(num)) values.push(num);
    }
  }
  return values;
}

// ---------------------------------------------------------------------------
// Custom calculators for complex indicators
// ---------------------------------------------------------------------------

/**
 * 1.2.2 – Progress of term test marks
 *
 * For core subjects (1.2.2.1–1.2.2.6):
 *   Average percentage = average of all grade columns
 *   Marks = band(average percentage)
 *
 * For other/aesthetic/optional (1.2.2.7–1.2.2.10):
 *   Average percentage per grade = average of subjects in that grade
 *   Mid percentage = average of all grade averages
 *   Marks = band(mid percentage)
 *
 * For streams (1.2.2.11–1.2.2.15):
 *   Average percentage = average of Grade 12 and Grade 13
 *   Marks = band(average percentage)
 */
function calculate1_2_2(formData: unknown, code: string): number | null {
  const gradesObj = getFormObject(formData, 'grades') || getFormObject(formData, 'subjects') || getFormObject(formData, 'stream');
  if (!gradesObj) return null;

  const values = flattenGradeValues(gradesObj);
  if (!values.length) return null;

  // For 1.2.2.7–1.2.2.10 we use mid-percentage logic which is just the average of grade/sub-subject averages
  const average = values.reduce((sum, v) => sum + v, 0) / values.length;
  return percentageToBand(average);
}

/**
 * 1.2.3 – Progress of School Based Assessment
 * Percentage = completedClasses / totalClasses * 100
 * Marks = band(percentage)
 */
function calculate1_2_3(formData: unknown): number | null {
  const total = getFormValue(formData, 'totalClasses');
  const completed = getFormValue(formData, 'completedClasses');
  if (total == null || completed == null || total <= 0) return null;
  const percentage = (completed / total) * 100;
  return percentageToBand(percentage);
}

/**
 * Field 2 – Teacher evaluation average
 * Each teacher gets marks 1-6 per indicator.
 * Total per teacher = sum of marks for all indicators evaluated.
 * Percentage per teacher = total / (indicators * 6) * 100
 * School percentage = average of all teacher percentages.
 */
function calculateTeacherEvaluation(formData: unknown, _schema: IndicatorSchema): number | null {
  const marks = getFormValue(formData, 'teacherMarks');
  if (marks == null || !Number.isFinite(marks)) return null;
  // The form stores a pre-computed average or the UI sends the direct average
  // If it's already a 1-6 value, return it directly
  if (marks >= 1 && marks <= 6) return Math.round(marks);
  return null;
}

// ---------------------------------------------------------------------------
// Main score calculator
// ---------------------------------------------------------------------------

export function calculateIndicatorScore(code: string, formData: unknown): number | null {
  const schema = getSchemaForIndicator(code);
  if (!schema) return null;

  switch (schema.grading.type) {
    case 'percentage-band': {
      const pct = getFormValue(formData, 'percentage');
      return percentageToBand(pct);
    }
    case 'direct-rating': {
      const rating = getFormValue(formData, 'rating');
      if (rating == null || !Number.isFinite(rating)) return null;
      const r = Math.round(rating);
      return r >= 1 && r <= 6 ? r : null;
    }
    case 'custom-1_2_2':
      return calculate1_2_2(formData, code);
    case 'custom-1_2_3':
      return calculate1_2_3(formData);
    case 'teacher-evaluation-average':
      return calculateTeacherEvaluation(formData, schema);
    case 'average-of-values': {
      const field = schema.grading.valueField;
      const val = getFormValue(formData, field);
      if (val == null) return null;
      return percentageToBand(val);
    }
    default:
      return null;
  }
}

/**
 * Extracts the raw percentage value from form data for display/completion purposes.
 * Returns the original percentage entered by the user, not the converted band.
 */
export function getRawPercentage(code: string, formData: unknown): number | null {
  const schema = getSchemaForIndicator(code);
  if (!schema || !formData || typeof formData !== 'object') return null;

  switch (schema.grading.type) {
    case 'percentage-band':
      return getFormValue(formData, 'percentage');
    case 'average-of-values': {
      const field = schema.grading.valueField;
      return getFormValue(formData, field);
    }
    case 'custom-1_2_3': {
      const total = getFormValue(formData, 'totalClasses');
      const completed = getFormValue(formData, 'completedClasses');
      if (total != null && completed != null && total > 0) {
        return Math.round((completed / total) * 100);
      }
      return null;
    }
    case 'custom-1_2_2': {
      // Average of grade/sub-subject column percentages
      const gradesObj = getFormObject(formData, 'grades') || getFormObject(formData, 'subjects') || getFormObject(formData, 'stream');
      if (!gradesObj) return null;
      const values = flattenGradeValues(gradesObj);
      if (!values.length) return null;
      return Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
    }
    case 'direct-rating':
    case 'teacher-evaluation-average': {
      // Rating 1-6: map to representative percentage for display
      const rating = getFormValue(formData, 'rating') ?? getFormValue(formData, 'teacherMarks');
      if (rating == null || !Number.isFinite(rating) || rating < 1 || rating > 6) return null;
      const bandPercentages: Record<number, number> = { 1: 15, 2: 35, 3: 52, 4: 67, 5: 82, 6: 95 };
      return bandPercentages[Math.round(rating)] ?? null;
    }
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Criteria / Field / SEQI calculations
// ---------------------------------------------------------------------------

export type EvaluationRecord = {
  indicator_code: string | null;
  form_data: unknown | null;
  score: number | null;
  completion: number | null;
};

export function calculateCriteriaTotal(
  criteriaCode: string,
  evaluations: EvaluationRecord[]
): { total: number; max: number; percentage: number | null } {
  const relevant = evaluations.filter((e) => {
    if (!e.indicator_code) return false;
    // Criteria code is the prefix without the last segment, e.g. "1.2.1" from "1.2.1.1"
    const indCriteria = e.indicator_code.slice(0, e.indicator_code.lastIndexOf('.'));
    return indCriteria === criteriaCode;
  });

  const schemas = relevant
    .map((e) => (e.indicator_code ? getSchemaForIndicator(e.indicator_code) : null))
    .filter(Boolean) as IndicatorSchema[];

  const maxMarks = schemas.reduce((sum, s) => sum + s.maxMarks, 0);

  const totalScore = relevant.reduce((sum, e) => {
    let score = e.score;
    if (score == null && e.form_data && e.indicator_code) {
      score = calculateIndicatorScore(e.indicator_code, e.form_data);
    }
    return sum + (score ?? 0);
  }, 0);

  const percentage = maxMarks > 0 ? Math.round((totalScore / maxMarks) * 100) : null;

  return { total: totalScore, max: maxMarks, percentage };
}

export function calculateFieldPercentage(
  fieldNumber: number,
  evaluations: EvaluationRecord[]
): number | null {
  const indicators = getIndicatorsForField(fieldNumber);
  if (!indicators.length) return null;

  const maxMarks = indicators.reduce((sum, ind) => sum + ind.maxMarks, 0);

  const relevant = evaluations.filter((e) => {
    if (!e.indicator_code) return false;
    const schema = getSchemaForIndicator(e.indicator_code);
    return schema?.fieldNumber === fieldNumber;
  });

  const totalScore = relevant.reduce((sum, e) => {
    let score = e.score;
    if (score == null && e.form_data && e.indicator_code) {
      score = calculateIndicatorScore(e.indicator_code, e.form_data);
    }
    return sum + (score ?? 0);
  }, 0);

  if (maxMarks <= 0) return null;
  return Math.round((totalScore / maxMarks) * 100);
}

export function calculateSEQI(fieldPercentages: (number | null)[]): number | null {
  const valid = fieldPercentages.filter((p): p is number => p != null && Number.isFinite(p));
  if (!valid.length) return null;
  const sum = valid.reduce((s, v) => s + v, 0);
  return Math.round(sum / valid.length);
}

export function seqiToOverallBand(seqi: number | null): string {
  if (seqi == null) return '—';
  if (seqi >= 80) return 'Excellent';
  if (seqi >= 77) return 'Very Good';
  if (seqi >= 60) return 'Good';
  if (seqi >= 50) return 'Satisfactory';
  if (seqi >= 40) return 'Development Required';
  return 'Immediate Development Required';
}

// ---------------------------------------------------------------------------
// Report helpers
// ---------------------------------------------------------------------------

export function groupEvaluationsByCriteria(evaluations: EvaluationRecord[]): Map<string, EvaluationRecord[]> {
  const map = new Map<string, EvaluationRecord[]>();
  for (const e of evaluations) {
    if (!e.indicator_code) continue;
    const criteria = e.indicator_code.slice(0, e.indicator_code.lastIndexOf('.'));
    if (!map.has(criteria)) map.set(criteria, []);
    map.get(criteria)!.push(e);
  }
  return map;
}

export function groupEvaluationsByField(evaluations: EvaluationRecord[]): Map<number, EvaluationRecord[]> {
  const map = new Map<number, EvaluationRecord[]>();
  for (const e of evaluations) {
    if (!e.indicator_code) continue;
    const schema = getSchemaForIndicator(e.indicator_code);
    if (!schema) continue;
    if (!map.has(schema.fieldNumber)) map.set(schema.fieldNumber, []);
    map.get(schema.fieldNumber)!.push(e);
  }
  return map;
}
