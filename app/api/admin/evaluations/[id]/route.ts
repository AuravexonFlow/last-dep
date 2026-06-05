import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { canApprove, canFinalize, canReject, canCreateOrEdit, getUserRoles, validateStatusTransition, STATUS, type Status } from '@/utils/authorization';
import { recordRejection } from '@/utils/rejection';
import { seededRoleMap } from '@/utils/submitter';
import { calculateIndicatorScore } from '@/lib/gradingEngine';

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

function buildSelectList(baseColumns: string[], optionalColumns: string[], supported: Set<string>) {
  return baseColumns.concat(optionalColumns.filter((column) => supported.has(column))).join(', ');
}

type PatchBody = {
  newStatus?: string;
  rejectionReason?: string;
  title?: string | null;
  description?: string | null;
  percentage?: number | null;
  score?: number | null;
  hosted_from?: string | null;
  hosted_to?: string | null;
  files?: Array<{ name?: string; url?: string; type?: string } | string> | null;
  indicator_code?: string | null;
  form_data?: Record<string, unknown> | null;
};

function getEditorRoleLabel(roles: string[]) {
  if (roles.includes('PRINCIPAL')) return 'Principal';
  if (roles.includes('VP_ACADEMIC')) return 'Vice Principal 01';
  if (roles.includes('VP_ADMIN')) return 'Vice Principal 02';
  const lead = roles.find((role) => role.startsWith('LEAD_PERSPECTIVE_'));
  if (lead) {
    return `Perspective Lead ${lead.slice(-2)}`;
  }
  return 'Admin';
}

async function getProfilesById(admin: ReturnType<typeof createAdminClient>, ids: string[]) {
  if (!ids.length) {
    return new Map<string, { full_name: string | null; email: string | null; roles: string[] | null }>();
  }

  const { data: profiles } = await admin.from('user_profiles').select('id, full_name, email, roles').in('id', ids);
  const profilesById = new Map<string, { full_name: string | null; email: string | null; roles: string[] | null }>();

  (profiles || []).forEach((profile: any) => {
    profilesById.set(profile.id, {
      full_name: profile.full_name,
      email: profile.email,
      roles: Array.isArray(profile.roles) ? profile.roles : null,
    });
  });

  const missingIds = ids.filter((id) => {
    const profile = profilesById.get(id);
    return !profile || !profile.full_name;
  });

  if (missingIds.length) {
    try {
      const { data: authUsers } = await admin.from('auth.users').select('id, email, raw_user_meta_data, user_metadata').in('id', missingIds);
      (authUsers || []).forEach((userRow: any) => {
        const raw = userRow.raw_user_meta_data || {};
        const meta = userRow.user_metadata || {};
        const fullName = raw.full_name || raw.fullName || raw.name || meta.full_name || meta.fullName || meta.name || null;
        const existing = profilesById.get(userRow.id);
        if (!existing || !existing.full_name) {
          profilesById.set(userRow.id, {
            full_name: fullName,
            email: userRow.email || null,
            roles: existing?.roles ?? null,
          });
        }
      });
    } catch {
      // ignore profile enrichment failures; the response will still include the raw row
    }
  }

  return profilesById;
}

async function enrichSubmitterFields(admin: ReturnType<typeof createAdminClient>, row: Record<string, any> | null) {
  if (!row?.submitter_id) return row;

  const submitterId = String(row.submitter_id);
  const seededById = Object.entries(seededRoleMap).find(([_email, info]) => String(info.id) === submitterId);
  if (seededById) {
    const [email, info] = seededById;
    return {
      ...row,
      submitter_name: email,
      submitter_email: email,
      submitter_role: info.role,
    };
  }

  const profilesById = await getProfilesById(admin, [submitterId]);
  const profile = profilesById.get(submitterId);
  return {
    ...row,
    submitter_name: profile?.full_name || profile?.email || null,
    submitter_email: profile?.email || null,
    submitter_role: Array.isArray(profile?.roles) && profile?.roles.length ? String(profile.roles[0]) : null,
  };
}

export async function GET(request: NextRequest, context: any) {
  const params = context?.params;
  let idParam = String(params?.id || '').trim();
  if (!idParam) {
    try {
      const url = new URL(request.url);
      const parts = url.pathname.split('/').filter(Boolean);
      idParam = parts[parts.length - 1] || '';
    } catch {
      // ignore
    }
  }

  if (!idParam) {
    return NextResponse.json({ error: 'Invalid evaluation id' }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const admin = createAdminClient();
  const supported = await getSupportedColumns(admin, [
    'hosted_from',
    'hosted_to',
    'score',
    'completion',
    'rejection_reason',
    'rejected_by',
    'rejected_at',
    'submitted_by',
    'submitter_role',
    'indicator_code',
    'form_data',
  ]);

  const coreCols = new Set(['rejection_reason', 'rejected_by', 'rejected_at']);
  const selectColumns = buildSelectList(
    ['id', 'perspective_number', 'status', 'school_id', 'submitter_id', 'title', 'description', 'files'],
    ['hosted_from', 'hosted_to', 'score', 'completion', 'rejection_reason', 'rejected_by', 'rejected_at', 'indicator_code', 'form_data'],
    new Set([...supported, ...coreCols]),
  );

  const { data: evalRow, error: fetchError } = await admin
    .from('evaluations')
    .select(selectColumns)
    .eq('id', idParam)
    .single();

  if (fetchError || !evalRow) return NextResponse.json({ error: 'Evaluation not found' }, { status: 404 });

  const roles = await getUserRoles(supabase, user.id);
  const canView = roles.includes('PRINCIPAL') || roles.includes('VP_ACADEMIC') || roles.includes('VP_ADMIN') || String((evalRow as Record<string, any>).submitter_id) === String(user.id);
  if (!canView) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const enriched = await enrichSubmitterFields(admin, evalRow as Record<string, any>);
  return NextResponse.json({ evaluation: enriched }, { status: 200 });
}

export async function PATCH(request: NextRequest, context: any) {
  const params = context?.params;
  let idParam = String(params?.id || '').trim();
  if (!idParam) {
    try {
      const url = new URL(request.url);
      const parts = url.pathname.split('/').filter(Boolean);
      idParam = parts[parts.length - 1] || '';
    } catch {
      // ignore
    }
  }

  if (!idParam) {
    return NextResponse.json({ error: 'Invalid evaluation id' }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as PatchBody | null;
  if (!body) {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const hasEditFields = (
    body.title !== undefined ||
    body.description !== undefined ||
    body.percentage !== undefined ||
    body.score !== undefined ||
    body.hosted_from !== undefined ||
    body.hosted_to !== undefined ||
    body.files !== undefined ||
    body.indicator_code !== undefined ||
    body.form_data !== undefined
  );

  const newStatus = body.newStatus ? String(body.newStatus).toUpperCase() as Status : undefined;
  if (newStatus && ![STATUS.PENDING, STATUS.VP_APPROVED, STATUS.FINALIZED, STATUS.REJECTED].includes(newStatus)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const admin = createAdminClient();
  const supported = await getSupportedColumns(admin, [
    'hosted_from',
    'hosted_to',
    'score',
    'completion',
    'rejection_reason',
    'rejected_by',
    'rejected_at',
    'previous_snapshot',
    'edited_by',
    'edited_at',
    'submitter_role',
    'indicator_code',
    'form_data',
  ]);

  const { data: evalRow, error: fetchError } = await admin
    .from('evaluations')
    .select(buildSelectList(
      ['id', 'perspective_number', 'status', 'school_id', 'submitter_id', 'title', 'description', 'files'],
      ['hosted_from', 'hosted_to', 'score', 'completion', 'rejection_reason', 'rejected_by', 'rejected_at'],
      supported,
    ))
    .eq('id', idParam)
    .single();

  if (fetchError || !evalRow) return NextResponse.json({ error: 'Evaluation not found' }, { status: 404 });

  const row = evalRow as Record<string, any>;
  const currentStatus = String(row.status || STATUS.PENDING) as Status;
  const perspective = Number(row.perspective_number || 0);

  if (newStatus && newStatus !== STATUS.REJECTED && !hasEditFields) {
    if (!validateStatusTransition(currentStatus, newStatus)) {
      return NextResponse.json({ error: 'Invalid status transition' }, { status: 400 });
    }
  }

  // Authorization: VPs can move PENDING -> VP_APPROVED for their perspectives
  // Principals can move VP_APPROVED -> FINALIZED
  if (newStatus === STATUS.VP_APPROVED) {
    const allowed = await canApprove(supabase, user.id, perspective);
    if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (newStatus === STATUS.FINALIZED) {
    const allowed = await canFinalize(supabase, user.id, currentStatus);
    if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (newStatus === STATUS.REJECTED) {
    const reason = String(body.rejectionReason || '').trim();
    if (!reason) {
      return NextResponse.json({ error: 'Rejection reason is required' }, { status: 400 });
    }

    const allowed = await canReject(supabase, user.id, perspective);
    if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    if (currentStatus === STATUS.FINALIZED) {
      return NextResponse.json({ error: 'Finalized entries cannot be rejected' }, { status: 409 });
    }
  }

  // If edit fields are present, authorize the editor (principals or perspective lead)
  if (hasEditFields) {
    const allowed = await canCreateOrEdit(supabase, user.id, perspective);
    if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const editPayload: Record<string, unknown> = {};
    const supported = await getSupportedColumns(admin, ['completion', 'percentage', 'score', 'files', 'hosted_from', 'hosted_to', 'previous_snapshot', 'edited_by', 'edited_at', 'indicator_code', 'form_data']);
    if (body.title !== undefined) editPayload.title = body.title;
    if (body.description !== undefined) editPayload.description = body.description;
    if (body.files !== undefined && supported.has('files')) editPayload.files = body.files;
    if (body.indicator_code !== undefined && supported.has('indicator_code')) editPayload.indicator_code = body.indicator_code;
    if (body.form_data !== undefined && supported.has('form_data')) editPayload.form_data = body.form_data;

    // If structured evaluation data is present, recalculate score via grading engine
    const indicatorCode = body.indicator_code !== undefined ? body.indicator_code : (row.indicator_code || null);
    const formData = body.form_data !== undefined ? body.form_data : (row.form_data || null);
    if (indicatorCode && formData && supported.has('score')) {
      const computedScore = calculateIndicatorScore(indicatorCode, formData);
      if (computedScore != null) {
        editPayload.score = computedScore;
      }
    } else {
      const percentage = body.percentage != null ? Number(body.percentage) : (body.score != null ? Number(body.score) : null);
      if (Number.isFinite(percentage as number)) {
        if (supported.has('completion')) editPayload.completion = percentage;
        if (supported.has('percentage')) editPayload.percentage = percentage;
        if (supported.has('score')) {
          let mapped = 1;
          if ((percentage as number) >= 90) mapped = 6;
          else if ((percentage as number) >= 75) mapped = 5;
          else if ((percentage as number) >= 60) mapped = 4;
          else if ((percentage as number) >= 45) mapped = 3;
          else if ((percentage as number) >= 25) mapped = 2;
          else mapped = 1;
          editPayload.score = mapped;
        }
      }
    }

    if (body.hosted_from !== undefined && supported.has('hosted_from')) editPayload.hosted_from = body.hosted_from;
    if (body.hosted_to !== undefined && supported.has('hosted_to')) editPayload.hosted_to = body.hosted_to;

    if (supported.has('previous_snapshot')) {
      editPayload.previous_snapshot = {
        title: row.title,
        description: row.description,
        files: row.files,
        hosted_from: row.hosted_from ?? null,
        hosted_to: row.hosted_to ?? null,
        score: row.score ?? null,
        completion: row.completion ?? null,
        rejection_reason: row.rejection_reason ?? null,
        rejected_by: row.rejected_by ?? null,
        rejected_at: row.rejected_at ?? null,
        status: row.status ?? null,
      };
    }

    if (supported.has('edited_by')) {
      editPayload.edited_by = user.id;
    }
    if (supported.has('edited_at')) {
      editPayload.edited_at = new Date().toISOString();
    }

    // When editing, reset approval flow: set status to PENDING and clear rejection metadata
    Object.assign(editPayload, {
      status: STATUS.PENDING,
      rejection_reason: null,
      rejected_by: null,
      rejected_at: null,
    });

    const { data: updatedEdit, error: editError } = await admin
      .from('evaluations')
      .update(editPayload)
      .eq('id', idParam)
      .select('*')
      .single();

    if (editError) return NextResponse.json({ error: editError.message }, { status: 500 });

    const roles = await getUserRoles(supabase, user.id);
    const { data: editorProfile } = await admin
      .from('user_profiles')
      .select('id, full_name, email')
      .eq('id', user.id)
      .maybeSingle();

    if (updatedEdit) {
      (updatedEdit as any).edited_by_name = (editorProfile as any)?.full_name || (editorProfile as any)?.email || user.email || null;
      (updatedEdit as any).edited_by_role = getEditorRoleLabel(roles);
    }

    return NextResponse.json({ evaluation: updatedEdit }, { status: 200 });
  }

  // Handle status-only transitions (existing behavior)
  if (!newStatus) {
    return NextResponse.json({ error: 'newStatus is required for status transitions' }, { status: 400 });
  }

  const updatePayload: Record<string, unknown> = { status: newStatus };
  if (newStatus === STATUS.REJECTED) {
    const reason = String(body.rejectionReason || '').trim();
    Object.assign(updatePayload, {
      rejection_reason: reason,
      rejected_by: user.id,
      rejected_at: new Date().toISOString(),
    });
  }

  const { data: updated, error: updateError } = await admin
    .from('evaluations')
    .update(updatePayload)
    .eq('id', idParam)
    .select('id, status, rejection_reason, rejected_by, rejected_at')
    .single();

  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 });

  if (newStatus === STATUS.REJECTED) {
    await recordRejection(admin, {
      id: row.id,
      school_id: row.school_id,
      title: row.title,
      submitter_id: row.submitter_id,
      perspective_number: perspective,
    }, user.id, String(body.rejectionReason || ''));
  }

  return NextResponse.json({ evaluation: updated }, { status: 200 });
}
