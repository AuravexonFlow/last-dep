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
  const perspectiveId = searchParams.get('perspectiveId') || '';
  const indicatorPrefix = searchParams.get('indicatorPrefix') || '';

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

  // Probe which optional columns exist
  const supported = await getSupportedColumns(admin, [
    'indicator_code',
    'form_data',
    'score',
    'completion',
    'description',
    'files',
    'academic_year',
    'term',
    'submitter_id',
    'submitter_role',
    'hosted_from',
    'hosted_to',
  ]);

  // Build select list dynamically
  const baseColumns = ['id', 'status', 'title', 'perspective_number', 'created_at'];
  const optionalMap: Record<string, string> = {
    indicator_code: 'indicator_code',
    form_data: 'form_data',
    score: 'score',
    completion: 'completion',
    description: 'description',
    files: 'files',
    academic_year: 'academic_year',
    term: 'term',
    submitter_id: 'submitter_id',
    submitter_role: 'submitter_role',
    hosted_from: 'hosted_from',
    hosted_to: 'hosted_to',
  };

  const selectList = baseColumns
    .concat(Object.entries(optionalMap).filter(([key]) => supported.has(key)).map(([, val]) => val))
    .join(', ');

  let query = admin
    .from('evaluations')
    .select(selectList)
    .eq('school_id', school.id)
    .order('created_at', { ascending: false });

  // Filter by perspective_number if provided
  if (perspectiveId) {
    const pid = Number(perspectiveId);
    if (Number.isFinite(pid)) {
      query = query.eq('perspective_number', pid);
    }
  }

  const { data: evaluations, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Normalize the response
  const normalized = (evaluations || []).map((e: any) => {
    // Extract indicator_code from title if not in DB
    let code = e.indicator_code ?? null;
    if (!code && e.title) {
      const match = String(e.title).match(/^(\d+\.\d+(?:\.\d+)*)\s*-/);
      if (match) code = match[1];
    }

    // Filter by indicator prefix if requested
    if (indicatorPrefix && code && !code.startsWith(indicatorPrefix)) {
      return null;
    }

    return {
      id: e.id,
      title: e.title ?? null,
      description: e.description ?? null,
      files: e.files ?? [],
      status: e.status ?? null,
      indicator_code: code,
      form_data: e.form_data ?? null,
      score: e.score ?? null,
      completion: e.completion ?? null,
      perspective_number: e.perspective_number ?? null,
      created_at: e.created_at ?? null,
      academic_year: e.academic_year ?? null,
      term: e.term ?? null,
      submitter_id: e.submitter_id ?? null,
      submitter_role: e.submitter_role ?? null,
      hosted_from: e.hosted_from ?? null,
      hosted_to: e.hosted_to ?? null,
    };
  }).filter(Boolean);

  return NextResponse.json(
    {
      school: {
        id: school.id,
        name: school.name || school.slug,
        slug: school.slug,
      },
      evaluations: normalized,
    },
    { status: 200 }
  );
}
