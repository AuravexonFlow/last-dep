import { NextRequest, NextResponse } from 'next/server';
import { canApprove, canFinalize, canReject, validateStatusTransition, STATUS } from '@/utils/authorization';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { recordRejection } from '@/utils/rejection';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });

  const perspective = Number(body.perspective_number || body.perspective || body.perspectiveId);
  const nextStatus = String(body.status || '').toUpperCase();
  const rejectionReason = String(body.rejectionReason || '').trim();

  if (!Number.isFinite(perspective)) {
    return NextResponse.json({ error: 'Perspective number is required' }, { status: 400 });
  }

  const allowedNext = [STATUS.VP_APPROVED, STATUS.FINALIZED, STATUS.REJECTED] as string[];
  if (!allowedNext.includes(nextStatus)) {
    return NextResponse.json({ error: 'Invalid transition status' }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const admin = createAdminClient();

  const { data: evaluation, error: fetchError } = await admin
    .from('evaluations')
    .select('id, status, evaluator_id, school_id, title, submitter_id, perspective_number')
    .eq('id', id)
    .single();

  if (fetchError || !evaluation) {
    return NextResponse.json({ error: 'Evaluation not found' }, { status: 404 });
  }

  const currentStatus = String(evaluation.status || 'PENDING').toUpperCase();

  if (nextStatus === STATUS.VP_APPROVED) {
    if (currentStatus !== STATUS.PENDING) {
      return NextResponse.json({ error: 'Only PENDING submissions can be VP approved' }, { status: 409 });
    }

    const allowed = await canApprove(supabase, user.id, perspective);
    if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    if (!validateStatusTransition(STATUS.PENDING, STATUS.VP_APPROVED)) {
      return NextResponse.json({ error: 'Invalid status transition' }, { status: 400 });
    }
  }

  if (nextStatus === STATUS.FINALIZED) {
    if (currentStatus !== STATUS.VP_APPROVED) {
      return NextResponse.json({ error: 'Only VP_APPROVED entries can be finalized' }, { status: 409 });
    }

    const allowed = await canFinalize(supabase, user.id, STATUS.VP_APPROVED);
    if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    if (!validateStatusTransition(STATUS.VP_APPROVED, STATUS.FINALIZED)) {
      return NextResponse.json({ error: 'Invalid status transition' }, { status: 400 });
    }
  }

  if (nextStatus === STATUS.REJECTED) {
    if (!rejectionReason) {
      return NextResponse.json({ error: 'Rejection reason is required' }, { status: 400 });
    }

    const allowed = await canReject(supabase, user.id, perspective);
    if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    if (currentStatus === STATUS.FINALIZED) {
      return NextResponse.json({ error: 'Only non-finalized entries can be rejected' }, { status: 409 });
    }
  }

  const updatePayload: Record<string, unknown> = {
    status: nextStatus,
    evaluator_id: user.id,
    updated_at: new Date().toISOString(),
  };

  if (nextStatus === STATUS.REJECTED) {
    updatePayload.rejection_reason = rejectionReason;
    updatePayload.rejected_by = user.id;
    updatePayload.rejected_at = new Date().toISOString();
  }

  const { data, error } = await admin
    .from('evaluations')
    .update(updatePayload)
    .eq('id', id)
    .select('id, status, evaluator_id, rejection_reason, rejected_by, rejected_at')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (nextStatus === STATUS.REJECTED) {
    await recordRejection(admin, {
      id: evaluation.id,
      school_id: evaluation.school_id,
      title: evaluation.title,
      submitter_id: evaluation.submitter_id,
      perspective_number: evaluation.perspective_number,
    }, user.id, rejectionReason);
  }

  return NextResponse.json({ success: true, data }, { status: 200 });
}
