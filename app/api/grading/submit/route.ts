import { NextResponse } from 'next/server';
import { canApprove } from '@/utils/authorization';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { canonicalSubmitterRole } from '@/utils/submitter';
import { canonicalSubmitterId } from '@/utils/submitter';
import { calculateIndicatorScore } from '@/lib/gradingEngine';

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const perspective = Number(body.perspective_number || body.perspective || body.standard_id || body.perspectiveId);
  if (!Number.isFinite(perspective)) {
    return NextResponse.json({ error: 'Perspective number is required' }, { status: 400 });
  }

  const allowed = await canApprove(supabase, user.id, perspective);
  if (!allowed) {
    return NextResponse.json({ error: 'Forbidden: insufficient role' }, { status: 403 });
  }

  const nextStatus = (body.status || 'VP_APPROVED').toUpperCase();
  if (!['VP_APPROVED', 'FINALIZED', 'PENDING'].includes(nextStatus)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }

  const indicatorCode = body.indicator_code ? String(body.indicator_code) : null;
  const formData = body.form_data || null;

  // Compute score from structured form data when indicator_code is present
  let computedScore: number | null = null;
  if (indicatorCode && formData) {
    computedScore = calculateIndicatorScore(indicatorCode, formData);
  }

  const record = {
    ...body,
    perspective_number: perspective,
    status: nextStatus === 'PENDING' ? 'PENDING' : 'VP_APPROVED',
    evaluator_id: user.id,
    submitter_id: body.submitter_id ?? canonicalSubmitterId(user),
  } as Record<string, unknown>;

  // Remove fields that may not exist as DB columns — re-add conditionally below
  delete record.indicator_code;
  delete record.form_data;
  delete record.submitter_role;

  // Only include indicator_code and form_data when the DB supports those columns
  const admin = createAdminClient();
  const supported = new Set<string>();
  for (const col of ['submitter_role', 'indicator_code', 'form_data']) {
    try {
      const { error } = await admin
        .from('evaluations')
        .select(col)
        .limit(1)
        .maybeSingle();
      if (!error) supported.add(col);
    } catch {
      // Column doesn't exist — skip
    }
  }
  try {
    if (supported.has('submitter_role')) {
      record.submitter_role = canonicalSubmitterRole(user) || null;
    }
    if (supported.has('indicator_code') && indicatorCode) {
      record.indicator_code = indicatorCode;
    }
    if (supported.has('form_data') && formData) {
      record.form_data = formData;
    }
  } catch (e) {
    // ignore column probe errors
  }

  if (computedScore != null) record.score = computedScore;

  const { data: inserted, error } = await supabase.from('evaluations').insert([record]);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ success: true, data: inserted }, { status: 200 });
}
