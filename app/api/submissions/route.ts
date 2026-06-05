import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { canonicalSubmitterId } from '@/utils/submitter';
import { createAdminClient } from '@/utils/supabase/admin';
import { canCreateOrEdit } from '@/utils/authorization';
import { canonicalSubmitterRole } from '@/utils/submitter';
import { normalizePerspectiveOneRows, serializePerspectiveOnePayload } from '@/utils/qualityPayload';
import { calculateIndicatorScore } from '@/lib/gradingEngine';

async function getHostedColumnSupport(admin: ReturnType<typeof createAdminClient>) {
  const { error } = await admin
    .from('evaluations')
    .select('hosted_from')
    .limit(1)
    .maybeSingle();

  // If no error, the column exists
  return !error;
}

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

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const perspective = Number(body.perspective_number || body.perspectiveId);
  if (!Number.isFinite(perspective)) return NextResponse.json({ error: 'Perspective number required' }, { status: 400 });

  const schoolSlug = String(body.schoolSlug || '').trim();
  if (!schoolSlug) return NextResponse.json({ error: 'School slug required' }, { status: 400 });

  const allowed = await canCreateOrEdit(supabase, user.id, perspective);
  if (!allowed) return NextResponse.json({ error: 'Forbidden: insufficient role' }, { status: 403 });

  const admin = createAdminClient();
  const { data: school, error: schoolError } = await admin
    .from('schools')
    .select('id, slug')
    .eq('slug', schoolSlug)
    .single();

  if (schoolError || !school) {
    return NextResponse.json({ error: 'School not found' }, { status: 404 });
  }

  const hostedColumnsSupported = await getHostedColumnSupport(admin);
  const hostedFrom = body.hostedFrom || body.hosted_from || null;
  const hostedTo = body.hostedTo || body.hosted_to || null;
  const description = String(body.description || '');
  const perspectiveOnePayload = perspective === 1
    ? serializePerspectiveOnePayload(normalizePerspectiveOneRows(body.quality_data?.rows || body.qualityData?.rows || []))
    : null;
  const descriptionWithStructuredPayload = perspectiveOnePayload
    ? `${description}${description ? '\n\n' : ''}${perspectiveOnePayload}`
    : description;
  const hostedNote = hostedColumnsSupported
    ? ''
    : [
        hostedFrom ? `Hosted on: ${hostedFrom}` : null,
        hostedTo && hostedTo !== hostedFrom ? `Hosted to: ${hostedTo}` : null,
      ].filter(Boolean).join(' | ');

  const indicatorCode = body.indicator_code ? String(body.indicator_code) : null;
  const formData = body.form_data || null;

  const record = {
    title: body.title || 'Untitled Event',
    description: hostedNote
      ? `${descriptionWithStructuredPayload}${descriptionWithStructuredPayload ? '\n\n' : ''}${hostedNote}`
      : descriptionWithStructuredPayload,
    perspective_number: perspective,
    files: Array.isArray(body.files) ? body.files : [],
    status: 'PENDING',
    academic_year: Number(body.academicYear || body.academic_year || new Date().getFullYear()),
    term: Number(body.term || 1),
    school_id: school.id,
    submitter_id: canonicalSubmitterId(user),
  } as unknown as Record<string, unknown>;

  // Compute score from form_data when indicator_code is present
  let computedScore: number | null = null;
  if (indicatorCode && formData) {
    computedScore = calculateIndicatorScore(indicatorCode, formData);
  }

  if (hostedColumnsSupported) {
    Object.assign(record, {
      hosted_from: hostedFrom,
      hosted_to: hostedTo,
    });
  }

  // Persist submitter percentage/score if the evaluations table supports it
  const optionalCols = ['completion', 'score', 'indicator_code', 'form_data'];
  const supported = await getSupportedColumns(admin, optionalCols);
  // include submitter_role if supported
  if ((await getSupportedColumns(admin, ['submitter_role'])).has('submitter_role')) {
    record.submitter_role = canonicalSubmitterRole(user) || null;
  }

  // Only include indicator_code and form_data when the DB has those columns
  if (supported.has('indicator_code') && indicatorCode) {
    record.indicator_code = indicatorCode;
  }
  if (supported.has('form_data') && formData) {
    record.form_data = formData;
  }

  const percentage = typeof body.percentage === 'number' ? body.percentage : Number(body.percentage || body.completion || 0);
  if (supported.has('completion')) {
    record.completion = Number.isFinite(percentage) ? percentage : null;
  }

  if (supported.has('score')) {
    if (computedScore != null) {
      record.score = computedScore;
    } else {
      // fallback: map percentage to 1-6 score
      let mapped = 1;
      if (percentage >= 90) mapped = 6;
      else if (percentage >= 75) mapped = 5;
      else if (percentage >= 60) mapped = 4;
      else if (percentage >= 45) mapped = 3;
      else if (percentage >= 25) mapped = 2;
      else mapped = 1;
      record.score = mapped;
    }
  }

  // If completion isn't supported by the DB, append a marker to the description
  // so downstream callers can still surface the submitter's percentage.
  if (!supported.has('completion')) {
    const pct = Number.isFinite(percentage) ? Math.round(percentage) : null;
    if (pct != null) {
      const marker = `Submitter percentage: ${pct}%`;
      record.description = `${String(record.description || '')}${String(record.description || '') ? '\n\n' : ''}${marker}`;
    }
  }

  const { data, error } = await admin.from('evaluations').insert([record]);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ success: true, data }, { status: 200 });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const schoolSlug = String(searchParams.get('schoolSlug') || '').trim();

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const admin = createAdminClient();
  let schoolId: string | null = null;
  if (schoolSlug) {
    const { data: school, error } = await admin.from('schools').select('id').eq('slug', schoolSlug).maybeSingle();
    if (error) return NextResponse.json({ error: 'Failed to load school' }, { status: 500 });
    schoolId = school?.id ?? null;
  }

  const query = admin.from('evaluations').select('id, title, description, perspective_number, status, created_at, files, rejection_reason, rejected_at').eq('submitter_id', user.id);
  if (schoolId) query.eq('school_id', schoolId);
  const { data, error } = await query.order('created_at', { ascending: false }).limit(50).returns<any[]>();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ submissions: data || [] }, { status: 200 });
}
