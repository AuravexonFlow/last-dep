/**
 * Bulk test all evaluation indicator submissions via Supabase REST API.
 * Usage: node scripts/testAllSubmissions.js
 */
const SUPABASE_URL = 'https://fubumrxnljppyqaajcva.supabase.co';
const SERVICE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ1YnVtcnhubGpwcHlxYWFqY3ZhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NjM0MTE0MiwiZXhwIjoyMDkxOTE3MTQyfQ.3dAo0yx3JuwG_k-w_hxOijJJwbALmCTc8zv09uyWw3U';

const headers = {
  'apikey': SERVICE_KEY,
  'Authorization': `Bearer ${SERVICE_KEY}`,
  'Content-Type': 'application/json',
  'Prefer': 'return=representation',
};

async function fetchAPI(path, options = {}) {
  const res = await fetch(`${SUPABASE_URL}${path}`, { headers, ...options });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status} ${res.statusText}: ${text}`);
  }
  return res.json();
}

(async () => {
  // Get school
  const schools = await fetchAPI('/rest/v1/schools?slug=eq.ginthota-mv&select=id');
  const schoolId = schools[0]?.id;
  if (!schoolId) throw new Error('School not found');
  console.log('School:', schoolId);

  // Get first user
  const users = await fetchAPI('/rest/v1/user_profiles?select=id&limit=1');
  const evaluatorId = users[0]?.id;
  if (!evaluatorId) throw new Error('No user found');
  console.log('Evaluator:', evaluatorId);

  let submitted = 0;
  let errors = 0;

  async function insert(payload) {
    try {
      const [result] = await fetchAPI('/rest/v1/evaluations', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      submitted++;
      console.log(`  OK  ${payload.indicator_code} (id=${result.id}, score=${payload.score ?? 'null'})`);
      return result;
    } catch (e) {
      errors++;
      console.error(`  FAIL ${payload.indicator_code}: ${e.message}`);
      return null;
    }
  }

  const base = { school_id: schoolId, evaluator_id: evaluatorId, status: 'PENDING', academic_year: 2026, term: 1 };

  console.log('\n=== Field 1: Student Achievement ===');
  console.log('\n--- 1.1.1 Primary competencies (percentage-band + totalStudents) ---');
  await insert({ ...base, indicator_code: '1.1.1.1', title: '1.1.1.1 - Percentage of students who achieved the 40 competencies', perspective_number: 1, form_data: { totalStudents: 120, percentage: 85 }, score: 5, completion: 85 });
  await insert({ ...base, indicator_code: '1.1.1.2', title: '1.1.1.2 - Percentage of students who achieved the 52 competencies', perspective_number: 1, form_data: { totalStudents: 100, percentage: 78 }, score: 5, completion: 78 });
  await insert({ ...base, indicator_code: '1.1.1.3', title: '1.1.1.3 - Percentage of students who reached the 55 competencies', perspective_number: 1, form_data: { totalStudents: 80, percentage: 92 }, score: 6, completion: 92 });

  console.log('\n--- 1.1.2 Scholarship (percentage-band + totalStudents) ---');
  await insert({ ...base, indicator_code: '1.1.2.1', title: '1.1.2.1 - Grade 5 Scholarship above 70 marks', perspective_number: 1, form_data: { totalStudents: 50, percentage: 45 }, score: 3, completion: 45 });

  console.log('\n--- 1.2.1 National exam results (percentage-band only) ---');
  await insert({ ...base, indicator_code: '1.2.1.1', title: '1.2.1.1 - Qualified for A/L from O/L', perspective_number: 1, form_data: { percentage: 88 }, score: 5, completion: 88 });
  await insert({ ...base, indicator_code: '1.2.1.2', title: '1.2.1.2 - Univ entrance Arts Stream', perspective_number: 1, form_data: { percentage: 72 }, score: 4, completion: 72 });
  await insert({ ...base, indicator_code: '1.2.1.3', title: '1.2.1.3 - Univ entrance Commerce Stream', perspective_number: 1, form_data: { percentage: 65 }, score: 4, completion: 65 });

  console.log('\n--- 1.2.2 Term test marks - Core subjects (grade-columns) ---');
  await insert({ ...base, indicator_code: '1.2.2.1', title: '1.2.2.1 - Sinhala/Tamil (First Language)', perspective_number: 1, form_data: { grades: { '6': 72, '7': 75, '8': 80, '9': 78, '10': 82, '11': 85, average: 79, marks: 5 } }, score: 5, completion: 79 });
  await insert({ ...base, indicator_code: '1.2.2.2', title: '1.2.2.2 - Mathematics', perspective_number: 1, form_data: { grades: { '6': 65, '7': 68, '8': 70, '9': 73, '10': 75, '11': 78, average: 72, marks: 4 } }, score: 4, completion: 72 });

  console.log('\n--- 1.2.2 Term test marks - Other subjects (grade-columns + subSubjects) ---');
  await insert({ ...base, indicator_code: '1.2.2.7', title: '1.2.2.7 - Other Subjects grade 6-9', perspective_number: 1, form_data: { subjects: { 'Geography': { '6': 70, '7': 73, '8': 76, '9': 80 }, 'Life Competencies': { '6': 75, '7': 78, '8': 80, '9': 82 }, 'Second Language': { '6': 68, '7': 70, '8': 74, '9': 77 }, 'Health & PE': { '6': 82, '7': 85, '8': 88, '9': 90 }, 'Practical Skills': { '6': 72, '7': 75, '8': 78, '9': 80 }, average: 78, mid: 78, marks: 5 } }, score: 5, completion: 78 });

  console.log('\n--- 1.2.2 Term test marks - A/L streams (grade-columns) ---');
  await insert({ ...base, indicator_code: '1.2.2.11', title: '1.2.2.11 - Arts Stream', perspective_number: 1, form_data: { stream: { 'Grade 12': 70, 'Grade 13': 75, average: 73, marks: 4 } }, score: 4, completion: 73 });

  console.log('\n--- 1.2.3 SBA (totalClasses + completedClasses) ---');
  await insert({ ...base, indicator_code: '1.2.3.1', title: '1.2.3.1 - Grade 6-9', perspective_number: 1, form_data: { totalClasses: 40, completedClasses: 35, percentage: 88, marks: 5 }, score: 5, completion: 88 });
  await insert({ ...base, indicator_code: '1.2.3.2', title: '1.2.3.2 - Grade 10-11', perspective_number: 1, form_data: { totalClasses: 24, completedClasses: 18, percentage: 75, marks: 5 }, score: 5, completion: 75 });

  console.log('\n--- 1.2.4 Achievement analysis (direct-rating) ---');
  await insert({ ...base, indicator_code: '1.2.4.1', title: '1.2.4.1 - Plan/implement/maintain records', perspective_number: 1, form_data: { rating: 4 }, score: 4 });
  await insert({ ...base, indicator_code: '1.2.4.2', title: '1.2.4.2 - Plan/implement/maintain records II', perspective_number: 1, form_data: { rating: 5 }, score: 5 });

  console.log('\n=== Field 2: Learning, Teaching & Assessment ===');
  console.log('\n--- Teacher evaluation (teacher-marks) ---');
  await insert({ ...base, indicator_code: '2.1.1', title: '2.1.1 - Subject policy, term, week and daily notes', perspective_number: 13, form_data: { teacherMarks: { 'T.1': 5, 'T.2': 4, 'T.3': 5, 'T.4': 4 } }, score: 5 });
  await insert({ ...base, indicator_code: '2.1.2', title: '2.1.2 - Lesson objectives clearly indicated', perspective_number: 13, form_data: { teacherMarks: { 'T.1': 4, 'T.2': 5, 'T.3': 4, 'T.4': 5 } }, score: 5 });
  await insert({ ...base, indicator_code: '2.2.1', title: '2.2.1 - Delivering lesson step by step', perspective_number: 13, form_data: { teacherMarks: { 'T.1': 3, 'T.2': 4, 'T.3': 4, 'T.4': 3 } }, score: 4 });
  await insert({ ...base, indicator_code: '2.3.1', title: '2.3.1 - Opportunities to present findings', perspective_number: 13, form_data: { teacherMarks: { 'T.1': 5, 'T.2': 5, 'T.3': 4, 'T.4': 5 } }, score: 5 });

  console.log('\n=== Fields 3-8: Direct Rating ===');
  const fields3to8 = [
    { code: '3.1.1', title: '3.1.1 - Displaying national educational goals', perspective: 27, rating: 5 },
    { code: '3.1.2', title: '3.1.2 - Annual curriculum plan', perspective: 27, rating: 4 },
    { code: '4.1.1', title: '4.1.1 - Co-curricular activities annual plan', perspective: 36, rating: 4 },
    { code: '4.1.2', title: '4.1.2 - Assigning co-curricular responsibilities', perspective: 36, rating: 5 },
    { code: '5.1.1', title: '5.1.1 - Guidance and counselling responsibilities', perspective: 43, rating: 5 },
    { code: '5.1.2', title: '5.1.2 - Identifying student problems methodology', perspective: 43, rating: 4 },
    { code: '6.1.1', title: '6.1.1 - Vision and mission prepared', perspective: 53, rating: 5 },
    { code: '6.1.2', title: '6.1.2 - School community aware of vision/mission', perspective: 53, rating: 4 },
    { code: '7.1.1', title: '7.1.1 - Updated school map displayed', perspective: 63, rating: 4 },
    { code: '7.1.2', title: '7.1.2 - School premises clean programme', perspective: 63, rating: 5 },
    { code: '8.1.1', title: '8.1.1 - Class circles established', perspective: 72, rating: 5 },
    { code: '8.1.2', title: '8.1.2 - Parents aware of curriculum', perspective: 72, rating: 4 },
  ];
  for (const ind of fields3to8) {
    await insert({ ...base, indicator_code: ind.code, title: ind.title, perspective_number: ind.perspective, form_data: { rating: ind.rating }, score: ind.rating });
  }

  console.log(`\n========================================`);
  console.log(`SUMMARY: ${submitted} submitted, ${errors} errors`);
  console.log(`========================================\n`);
})().catch(e => { console.error('FATAL:', e.message); process.exit(1); });
