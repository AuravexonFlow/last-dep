/**
 * Bulk-submit test evaluation data for every indicator type.
 * Uses Supabase service-role key (admin client) to insert directly.
 *
 * Usage: node scripts/bulkSubmitTestData.mjs
 */

import { createClient } from '@supabase/supabase-js';

// ── Config ──────────────────────────────────────────────────────────────────
const SUPABASE_URL = 'https://fubumrxnljppyqaajcva.supabase.co';
const SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ1YnVtcnhubGpwcHlxYWFqY3ZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NjM0MTE0MiwiZXhwIjoyMDkxOTE3MTQyfQ.3dAo0yx3JuwG_k-w_hxOijJJwbALmCTc8zv09uyWw3U';

const SCHOOL_SLUG = 'ginthota-mv';
const ACADEMIC_YEAR = 2025;
const TERM = 1;

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// ── Percentage-to-band helper ───────────────────────────────────────────────
function percentageToBand(p) {
  if (p == null || !Number.isFinite(p)) return null;
  const r = Math.round(Math.max(0, Math.min(100, p)));
  if (r >= 90) return 6;
  if (r >= 75) return 5;
  if (r >= 60) return 4;
  if (r >= 45) return 3;
  if (r >= 25) return 2;
  return 1;
}

// ── Form-data generators per schema type ────────────────────────────────────
function genPercentageBand(totalStudents, pct) {
  const fd = { percentage: Math.round(pct) };
  if (totalStudents != null) fd.totalStudents = totalStudents;
  return { form_data: fd, score: percentageToBand(pct), completion: Math.round(pct) };
}

function genGradeColumns(columns, gradesPerCol) {
  // columns: e.g. ['6','7','8','9','10','11']
  // gradesPerCol: either a single number (each column gets same avg) or array
  const grades = {};
  for (let i = 0; i < columns.length; i++) {
    grades[columns[i]] = Array.isArray(gradesPerCol)
      ? gradesPerCol[i]
      : gradesPerCol;
  }
  const allVals = Object.values(grades).filter(v => Number.isFinite(v));
  const avg = allVals.length
    ? Math.round(allVals.reduce((s, v) => s + v, 0) / allVals.length)
    : 0;
  const fd = { grades };
  return { form_data: fd, score: percentageToBand(avg), completion: avg };
}

function genGradeColumnsSubSubjects(columns, subSubjects, gradesMatrix) {
  // gradesMatrix: { 'SubjectName': { '6': 80, '7': 82, ... } }
  const subjects = {};
  for (const subj of subSubjects) {
    subjects[subj] = gradesMatrix[subj] || {};
    // auto-fill missing columns
    for (const col of columns) {
      if (subjects[subj][col] == null) {
        subjects[subj][col] = gradesMatrix._default?.[col] || 70;
      }
    }
  }
  const allVals = [];
  for (const subj of Object.values(subjects)) {
    for (const v of Object.values(subj)) {
      if (Number.isFinite(v)) allVals.push(v);
    }
  }
  const avg = allVals.length
    ? Math.round(allVals.reduce((s, v) => s + v, 0) / allVals.length)
    : 0;
  const fd = { subjects };
  return { form_data: fd, score: percentageToBand(avg), completion: avg };
}

function genGradeColumnsStream(columns, vals) {
  const stream = {};
  for (let i = 0; i < columns.length; i++) {
    stream[columns[i]] = vals[i];
  }
  const avg = Math.round(vals.reduce((s, v) => s + v, 0) / vals.length);
  const fd = { stream };
  return { form_data: fd, score: percentageToBand(avg), completion: avg };
}

function genSBA(totalClasses, completedClasses) {
  const pct = totalClasses > 0 ? Math.round((completedClasses / totalClasses) * 100) : 0;
  const fd = { totalClasses, completedClasses };
  return { form_data: fd, score: percentageToBand(pct), completion: pct };
}

function genDirectRating(rating) {
  const fd = { rating };
  const bandPcts = { 1: 15, 2: 35, 3: 52, 4: 67, 5: 82, 6: 95 };
  return { form_data: fd, score: rating, completion: bandPcts[rating] || 50 };
}

function genTeacherEval(averageMarks) {
  const fd = { teacherMarks: averageMarks };
  const bandPcts = { 1: 15, 2: 35, 3: 52, 4: 67, 5: 82, 6: 95 };
  return { form_data: fd, score: Math.round(averageMarks), completion: bandPcts[Math.round(averageMarks)] || 50 };
}

// ── Main ────────────────────────────────────────────────────────────────────
async function main() {
  console.log('🔍 Fetching school...');
  const { data: school, error: schoolErr } = await admin
    .from('schools')
    .select('id, slug')
    .eq('slug', SCHOOL_SLUG)
    .single();

  if (schoolErr || !school) {
    console.error('❌ School not found:', schoolErr?.message);
    process.exit(1);
  }
  console.log(`✅ School: ${school.slug} (${school.id})`);

  // Principal submitter ID (hardcoded from seededRoleMap in utils/submitter.ts)
  const submitterId = '1fdf3eeb-0e8b-498f-8014-6a60aa570e31';
  console.log(`✅ Submitter: principal@ginthota.edu (${submitterId})`);

  const records = [];

  // ── 1.1.1.x – Percentage-band + totalStudents ──────────────────────────
  const pctBandIndicators = [
    { code: '1.1.1.1', title: 'First Key Stage (40 comps)', totalStudents: 120, pct: 85 },
    { code: '1.1.1.2', title: 'Second Key Stage (52 comps)', totalStudents: 110, pct: 78 },
    { code: '1.1.1.3', title: 'Third Key Stage (55 comps)', totalStudents: 95, pct: 72 },
    { code: '1.1.2.1', title: 'Grade 5 Scholarship >70 marks', totalStudents: 45, pct: 65 },
  ];
  for (const ind of pctBandIndicators) {
    const g = genPercentageBand(ind.totalStudents, ind.pct);
    records.push({
      title: `[Test] ${ind.title}`,
      description: `Bulk test for ${ind.code}`,
      perspective_number: 1,
      files: [],
      status: 'PENDING',
      academic_year: ACADEMIC_YEAR,
      term: TERM,
      school_id: school.id,
      submitter_id: submitterId,
      indicator_code: ind.code,
      form_data: g.form_data,
    });
  }

  // ── 1.2.1.x – Percentage-band (no totalStudents) ───────────────────────
  const nationalExamIndicators = [
    { code: '1.2.1.1', title: 'Qualified for AL from OL', pct: 88 },
    { code: '1.2.1.2', title: 'Uni entrance - Arts', pct: 72 },
    { code: '1.2.1.3', title: 'Uni entrance - Commerce', pct: 68 },
    { code: '1.2.1.4', title: 'Uni entrance - Science', pct: 80 },
    { code: '1.2.1.5', title: 'Uni entrance - Mathematics', pct: 75 },
    { code: '1.2.1.6', title: 'Uni entrance - Technology', pct: 63 },
  ];
  for (const ind of nationalExamIndicators) {
    const g = genPercentageBand(null, ind.pct);
    records.push({
      title: `[Test] ${ind.title}`,
      description: `Bulk test for ${ind.code}`,
      perspective_number: 1,
      files: [],
      status: 'PENDING',
      academic_year: ACADEMIC_YEAR,
      term: TERM,
      school_id: school.id,
      submitter_id: submitterId,
      indicator_code: ind.code,
      form_data: g.form_data,
    });
  }

  // ── 1.2.2.1–1.2.2.6 – Grade columns core subjects ─────────────────────
  const coreSubjects = [
    { code: '1.2.2.1', title: 'Sinhala/Tamil (First Language)' },
    { code: '1.2.2.2', title: 'Mathematics' },
    { code: '1.2.2.3', title: 'Science' },
    { code: '1.2.2.4', title: 'English' },
    { code: '1.2.2.5', title: 'History' },
    { code: '1.2.2.6', title: 'Religion' },
  ];
  const coreGrades = [78, 82, 75, 71, 68, 85]; // 6 grades
  for (const subj of coreSubjects) {
    // Vary the grades slightly per subject
    const varGrades = coreGrades.map((g, i) => g + (coreSubjects.indexOf(subj) * 2 - i) % 7);
    const g = genGradeColumns(['6', '7', '8', '9', '10', '11'], varGrades);
    records.push({
      title: `[Test] ${subj.title}`,
      description: `Bulk test for ${subj.code}`,
      perspective_number: 1,
      files: [],
      status: 'PENDING',
      academic_year: ACADEMIC_YEAR,
      term: TERM,
      school_id: school.id,
      submitter_id: submitterId,
      indicator_code: subj.code,
      form_data: g.form_data,

    });
  }

  // ── 1.2.2.7 – Other Subjects (sub-subjects) ───────────────────────────
  const otherSubjects = ['Geography', 'Life Competencies and Citizenship Education', 'Second Language (Sinhala/Tamil)', 'Health and Physical Education', 'Practical and technical skills'];
  const otherGradesMatrix = {
    'Geography': { '6': 72, '7': 75, '8': 70, '9': 78 },
    'Life Competencies and Citizenship Education': { '6': 80, '7': 82, '8': 85, '9': 88 },
    'Second Language (Sinhala/Tamil)': { '6': 68, '7': 70, '8': 65, '9': 73 },
    'Health and Physical Education': { '6': 85, '7': 88, '8': 82, '9': 90 },
    'Practical and technical skills': { '6': 75, '7': 72, '8': 78, '9': 80 },
    _default: { '6': 70, '7': 72, '8': 75, '9': 78 },
  };
  {
    const g = genGradeColumnsSubSubjects(['6', '7', '8', '9'], otherSubjects, otherGradesMatrix);
    records.push({
      title: '[Test] Other Subjects of grade 6-9',
      description: 'Bulk test for 1.2.2.7',
      perspective_number: 1,
      files: [],
      status: 'PENDING',
      academic_year: ACADEMIC_YEAR,
      term: TERM,
      school_id: school.id,
      submitter_id: submitterId,
      indicator_code: '1.2.2.7',
      form_data: g.form_data,

    });
  }

  // ── 1.2.2.8 – Aesthetic Subjects ──────────────────────────────────────
  const aestheticSubjects = ['Arts', 'Dancing', 'Music', 'Drama and Theatre', 'Sinhala/English Literature'];
  const aestheticMatrix = {
    'Arts': { '6': 65, '7': 68, '8': 70, '9': 72, '10': 75, '11': 78 },
    'Dancing': { '6': 70, '7': 73, '8': 75, '9': 78, '10': 80, '11': 82 },
    'Music': { '6': 60, '7': 63, '8': 65, '9': 68, '10': 70, '11': 72 },
    'Drama and Theatre': { '6': 68, '7': 70, '8': 72, '9': 75, '10': 77, '11': 80 },
    'Sinhala/English Literature': { '6': 72, '7': 75, '8': 78, '9': 80, '10': 82, '11': 85 },
    _default: { '6': 65, '7': 68, '8': 70, '9': 72, '10': 75, '11': 78 },
  };
  {
    const g = genGradeColumnsSubSubjects(['6', '7', '8', '9', '10', '11'], aestheticSubjects, aestheticMatrix);
    records.push({
      title: '[Test] Aesthetic Subjects',
      description: 'Bulk test for 1.2.2.8',
      perspective_number: 1,
      files: [],
      status: 'PENDING',
      academic_year: ACADEMIC_YEAR,
      term: TERM,
      school_id: school.id,
      submitter_id: submitterId,
      indicator_code: '1.2.2.8',
      form_data: g.form_data,

    });
  }

  // ── 1.2.2.9 – Optional Category 1 ────────────────────────────────────
  {
    const opt1Matrix = {
      'Optional Subject 1': { '10': 75, '11': 80 },
      'Optional Subject 2': { '10': 68, '11': 72 },
      'Optional Subject 3': { '10': 82, '11': 85 },
      _default: { '10': 70, '11': 75 },
    };
    const g = genGradeColumnsSubSubjects(['10', '11'], ['Optional Subject 1', 'Optional Subject 2', 'Optional Subject 3'], opt1Matrix);
    records.push({
      title: '[Test] Optional Subjects (Category 1)',
      description: 'Bulk test for 1.2.2.9',
      perspective_number: 1,
      files: [],
      status: 'PENDING',
      academic_year: ACADEMIC_YEAR,
      term: TERM,
      school_id: school.id,
      submitter_id: submitterId,
      indicator_code: '1.2.2.9',
      form_data: g.form_data,

    });
  }

  // ── 1.2.2.10 – Optional Category III ─────────────────────────────────
  {
    const opt3Matrix = {
      'Optional Subject 1': { '10': 70, '11': 74 },
      'Optional Subject 2': { '10': 78, '11': 82 },
      _default: { '10': 72, '11': 76 },
    };
    const g = genGradeColumnsSubSubjects(['10', '11'], ['Optional Subject 1', 'Optional Subject 2'], opt3Matrix);
    records.push({
      title: '[Test] Optional Subjects (Category III)',
      description: 'Bulk test for 1.2.2.10',
      perspective_number: 1,
      files: [],
      status: 'PENDING',
      academic_year: ACADEMIC_YEAR,
      term: TERM,
      school_id: school.id,
      submitter_id: submitterId,
      indicator_code: '1.2.2.10',
      form_data: g.form_data,

    });
  }

  // ── 1.2.2.11–1.2.2.15 – Stream grades ─────────────────────────────────
  const streams = [
    { code: '1.2.2.11', title: 'Arts Stream' },
    { code: '1.2.2.12', title: 'Commerce Stream' },
    { code: '1.2.2.13', title: 'Science Stream' },
    { code: '1.2.2.14', title: 'Mathematics Stream' },
    { code: '1.2.2.15', title: 'Technology Stream' },
  ];
  const streamVals = [[72, 76], [80, 84], [85, 88], [78, 82], [70, 74]];
  for (let i = 0; i < streams.length; i++) {
    const g = genGradeColumnsStream(['Grade 12', 'Grade 13'], streamVals[i]);
    records.push({
      title: `[Test] ${streams[i].title}`,
      description: `Bulk test for ${streams[i].code}`,
      perspective_number: 1,
      files: [],
      status: 'PENDING',
      academic_year: ACADEMIC_YEAR,
      term: TERM,
      school_id: school.id,
      submitter_id: submitterId,
      indicator_code: streams[i].code,
      form_data: g.form_data,

    });
  }

  // ── 1.2.3.1–1.2.3.3 – SBA ────────────────────────────────────────────
  const sbaIndicators = [
    { code: '1.2.3.1', title: 'Grade 6-9 SBA', total: 40, completed: 35 },
    { code: '1.2.3.2', title: 'Grade 10-11 SBA', total: 30, completed: 25 },
    { code: '1.2.3.3', title: 'Grade 12-13 SBA', total: 20, completed: 18 },
  ];
  for (const ind of sbaIndicators) {
    const g = genSBA(ind.total, ind.completed);
    records.push({
      title: `[Test] ${ind.title}`,
      description: `Bulk test for ${ind.code}`,
      perspective_number: 1,
      files: [],
      status: 'PENDING',
      academic_year: ACADEMIC_YEAR,
      term: TERM,
      school_id: school.id,
      submitter_id: submitterId,
      indicator_code: ind.code,
      form_data: g.form_data,

    });
  }

  // ── 1.2.4.1–1.2.4.7 – Direct rating (Achievement analysis) ──────────
  const ratingVals = [5, 4, 6, 5, 3, 4, 5];
  for (let i = 1; i <= 7; i++) {
    const code = `1.2.4.${i}`;
    const g = genDirectRating(ratingVals[i - 1]);
    records.push({
      title: `[Test] Achievement analysis ${code}`,
      description: `Bulk test for ${code}`,
      perspective_number: 1,
      files: [],
      status: 'PENDING',
      academic_year: ACADEMIC_YEAR,
      term: TERM,
      school_id: school.id,
      submitter_id: submitterId,
      indicator_code: code,
      form_data: g.form_data,

    });
  }

  // ── Field 2 – Teacher evaluation (2.1.1 as sample) ─────────────────────
  {
    const g = genTeacherEval(4);
    records.push({
      title: '[Test] 2.1.1 Subject policy, term, week and daily notes',
      description: 'Bulk test for 2.1.1',
      perspective_number: 2,
      files: [],
      status: 'PENDING',
      academic_year: ACADEMIC_YEAR,
      term: TERM,
      school_id: school.id,
      submitter_id: submitterId,
      indicator_code: '2.1.1',
      form_data: g.form_data,

    });
  }

  // ── Fields 3-8 – Direct rating (sample one per field) ──────────────────
  const fieldSampleIndicators = [
    { code: '3.1.1', perspective: 3, title: 'Displaying national educational goals', rating: 5 },
    { code: '4.1.1', perspective: 4, title: 'Annual plan for co-curricular', rating: 4 },
    { code: '5.1.1', perspective: 5, title: 'Guidance and counselling', rating: 5 },
    { code: '6.1.1', perspective: 6, title: 'Vision and mission', rating: 6 },
    { code: '7.1.1', perspective: 7, title: 'Updated school map', rating: 4 },
    { code: '8.1.1', perspective: 8, title: 'Class circles', rating: 5 },
  ];
  for (const ind of fieldSampleIndicators) {
    const g = genDirectRating(ind.rating);
    records.push({
      title: `[Test] ${ind.title}`,
      description: `Bulk test for ${ind.code}`,
      perspective_number: ind.perspective,
      files: [],
      status: 'PENDING',
      academic_year: ACADEMIC_YEAR,
      term: TERM,
      school_id: school.id,
      submitter_id: submitterId,
      indicator_code: ind.code,
      form_data: g.form_data,

    });
  }

  // ── Insert all records ───────────────────────────────────────────────────
  console.log(`\n📤 Inserting ${records.length} evaluation records...`);

  // Insert in batches of 20
  const BATCH = 20;
  let inserted = 0;
  let errors = 0;
  for (let i = 0; i < records.length; i += BATCH) {
    const batch = records.slice(i, i + BATCH);
    const { error } = await admin.from('evaluations').insert(batch);
    if (error) {
      console.error(`❌ Batch ${i / BATCH + 1} failed:`, error.message);
      errors += batch.length;
    } else {
      inserted += batch.length;
      console.log(`✅ Batch ${i / BATCH + 1}: inserted ${batch.length} records`);
    }
  }

  console.log(`\n🎉 Done! Inserted: ${inserted}, Errors: ${errors}`);
  console.log(`🔗 Report: http://localhost:3000/${SCHOOL_SLUG}/report`);
}

main().catch((err) => {
  console.error('Fatal:', err);
  process.exit(1);
});
