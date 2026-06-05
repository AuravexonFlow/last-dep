import { NextResponse } from 'next/server';
import { createAdminClient } from '@/utils/supabase/admin';

async function getSupportedColumns(admin: ReturnType<typeof createAdminClient>, columns: string[]) {
  // Probe each column by trying to select it directly.
  // Supabase client rejects information_schema queries, so we use try-select instead.
  const result = new Set<string>();
  for (const col of columns) {
    try {
      const { error } = await admin
        .from('evaluations')
        .select(col)
        .limit(1)
        .maybeSingle();
      // If no error (even if no rows), the column exists
      if (!error) {
        result.add(col);
      }
    } catch {
      // Column doesn't exist — skip
    }
  }
  return result;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const schoolSlug = searchParams.get('schoolSlug') || '';

  if (!schoolSlug) {
    return NextResponse.json({ error: 'schoolSlug is required' }, { status: 400 });
  }

  const admin = createAdminClient();

  const { data: school, error: schoolError } = await admin
    .from('schools')
    .select('id, name, slug')
    .eq('slug', schoolSlug)
    .maybeSingle();

  if (schoolError || !school) {
    return NextResponse.json({ error: 'School not found' }, { status: 404 });
  }

  // Probe which optional columns exist in the evaluations table
  const supported = await getSupportedColumns(admin, [
    'indicator_code',
    'form_data',
    'score',
    'completion',
  ]);

  // Build select list dynamically based on available columns
  const baseColumns = ['id', 'status', 'title', 'perspective_number', 'created_at'];
  const optionalMap: Record<string, string> = {
    indicator_code: 'indicator_code',
    form_data: 'form_data',
    score: 'score',
    completion: 'completion',
  };

  const selectList = baseColumns
    .concat(Object.entries(optionalMap).filter(([key]) => supported.has(key)).map(([, val]) => val))
    .join(', ');

  // Build query — fetch only FINALIZED evaluations for the school
  // Evaluations must pass through the full approval pipeline before appearing in the report
  let query = admin
    .from('evaluations')
    .select(selectList)
    .eq('school_id', school.id)
    .eq('status', 'FINALIZED')
    .order('created_at', { ascending: false });

  const { data: evaluations, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Normalize the response to always include indicator_code and form_data fields
  // (even when the DB doesn't have those columns yet)
  const normalized = (evaluations || []).map((e: any) => ({
    id: e.id,
    indicator_code: e.indicator_code ?? null,
    form_data: e.form_data ?? null,
    score: e.score ?? null,
    completion: e.completion ?? null,
    status: e.status ?? null,
    title: e.title ?? null,
    perspective_number: e.perspective_number ?? null,
    created_at: e.created_at ?? null,
  }));

  // Deduplicate by indicator_code: keep the latest (first due to ordering)
  const seen = new Set<string>();
  const deduped = normalized.filter((e) => {
    if (!e.indicator_code) return true;
    if (seen.has(e.indicator_code)) return false;
    seen.add(e.indicator_code);
    return true;
  });

  return NextResponse.json(
    {
      school: {
        id: school.id,
        name: school.name || school.slug,
        slug: school.slug,
      },
      evaluations: deduped,
    },
    { status: 200 }
  );
}
