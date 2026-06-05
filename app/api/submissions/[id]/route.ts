import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { canCreateOrEdit } from '@/utils/authorization';
import { canonicalSubmitterId } from '@/utils/submitter';
import { normalizePerspectiveOneRows, parsePerspectiveOnePayload, serializePerspectiveOnePayload } from '@/utils/qualityPayload';

export async function GET(request: Request, context: any) {
  const params = context?.params ? await context.params : undefined;
  const id = String(params?.id || '').trim();
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const admin = createAdminClient();
  const { data, error } = await admin.from('evaluations').select('*').eq('id', id).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  // only allow owner or admins to read
  const effectiveSubmitterId = canonicalSubmitterId(user) || user.id;
  if (String(data.submitter_id) !== String(effectiveSubmitterId)) {
    // Admins may view — check role via server-side profile
    const { data: profile } = await admin.from('user_profiles').select('roles').eq('id', user.id).maybeSingle();
    const roles = profile?.roles || [];
    if (!roles.includes('PRINCIPAL') && !roles.includes('VP_ACADEMIC') && !roles.includes('VP_ADMIN')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  return NextResponse.json({ submission: data }, { status: 200 });
}

export async function PATCH(request: Request, context: any) {
  const params = context?.params ? await context.params : undefined;
  const id = String(params?.id || '').trim();
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const admin = createAdminClient();
  const { data: existing, error: exErr } = await admin.from('evaluations').select('id, submitter_id, status, perspective_number, description').eq('id', id).maybeSingle();
  if (exErr) return NextResponse.json({ error: exErr.message }, { status: 500 });
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const effectiveSubmitterId = canonicalSubmitterId(user) || user.id;
  if (String(existing.submitter_id) !== String(effectiveSubmitterId)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  if (existing.status === 'FINALIZED') return NextResponse.json({ error: 'Finalized entries cannot be edited' }, { status: 409 });

  // authorization: ensure user is allowed to edit this perspective
  const allowed = await canCreateOrEdit(supabase, user.id, Number(existing.perspective_number || 0));
  if (!allowed) return NextResponse.json({ error: 'Forbidden: insufficient role' }, { status: 403 });

  const updatePayload: Record<string, any> = {};
  if (typeof body.title === 'string') updatePayload.title = body.title;
  if (typeof body.description === 'string') {
    const nextDescription = body.description;
    if (Number(existing.perspective_number) === 1) {
      const incomingRows = normalizePerspectiveOneRows(body.quality_data?.rows || body.qualityData?.rows || []);
      const serialized = incomingRows.length
        ? serializePerspectiveOnePayload(incomingRows)
        : serializePerspectiveOnePayload(parsePerspectiveOnePayload(existing.description || '').payload?.rows || []);
      updatePayload.description = serialized
        ? `${nextDescription}${nextDescription ? '\n\n' : ''}${serialized}`
        : nextDescription;
    } else {
      updatePayload.description = nextDescription;
    }
  }
  if (Array.isArray(body.files)) updatePayload.files = body.files;

  // Reset rejection metadata when resubmitting
  updatePayload.status = 'PENDING';
  updatePayload.rejection_reason = null;
  updatePayload.rejected_by = null;
  updatePayload.rejected_at = null;

  const { data, error } = await admin.from('evaluations').update(updatePayload).eq('id', id).select('*').maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ success: true, submission: data }, { status: 200 });
}

export async function DELETE(request: Request, context: any) {
  const params = context?.params ? await context.params : undefined;
  const id = String(params?.id || '').trim();
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const admin = createAdminClient();
  const { data: existing, error: exErr } = await admin.from('evaluations').select('id, submitter_id, status').eq('id', id).maybeSingle();
  if (exErr) return NextResponse.json({ error: exErr.message }, { status: 500 });
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const effectiveSubmitterId = canonicalSubmitterId(user) || user.id;
  if (String(existing.submitter_id) !== String(effectiveSubmitterId)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  if (existing.status === 'FINALIZED') return NextResponse.json({ error: 'Finalized entries cannot be deleted' }, { status: 409 });

  const { error } = await admin.from('evaluations').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ success: true }, { status: 200 });
}
