import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { seededRoleMap } from '@/utils/submitter';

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

async function getProfilesById(admin: ReturnType<typeof createAdminClient>, ids: string[]) {
  if (!ids.length) {
    return new Map<string, { full_name: string | null; email: string | null; roles: string[] | null }>();
  }

  const { data: profiles } = await admin.from('user_profiles').select('id, full_name, email, roles').in('id', ids);
  const profilesById = new Map<string, { full_name: string | null; email: string | null; roles: string[] | null }>();

  (profiles || []).forEach((profile: any) => {
    profilesById.set(profile.id, { full_name: profile.full_name, email: profile.email, roles: Array.isArray(profile.roles) ? profile.roles : null });
  });

  // For any ids missing a full_name (or missing entirely from user_profiles),
  // fall back to querying auth.users (via the admin client) to pull email
  // and any available name from user metadata so approvers see full names.
  const missingIds = ids.filter((id) => {
    const p = profilesById.get(id);
    return !p || !p.full_name;
  });

  if (missingIds.length) {
    try {
      const { data: authUsers } = await admin.from('auth.users').select('id, email, raw_user_meta_data, user_metadata').in('id', missingIds);
      (authUsers || []).forEach((u: any) => {
        // Try common locations for a user's display name
        const raw = u.raw_user_meta_data || {};
        const meta = u.user_metadata || {};
        const nameFromRaw = raw.full_name || raw.fullName || raw.name;
        const nameFromMeta = meta.full_name || meta.fullName || meta.name;
        const fullName = nameFromRaw || nameFromMeta || null;

        // Only set/overwrite when we don't already have a full_name
        const existing = profilesById.get(u.id);
        if (!existing || !existing.full_name) {
          profilesById.set(u.id, { full_name: fullName, email: u.email || null, roles: existing?.roles ?? null });
        }
      });
    } catch (err) {
      // ignore; leave profilesById as-is if auth.users query fails
    }
  }

  return profilesById;
}

function roleLabelFromRoles(roles: string[] | null | undefined, email?: string | null) {
  if (roles?.includes('PRINCIPAL')) return 'PRINCIPAL';
  if (roles?.includes('VP_ACADEMIC')) return 'VP_ACADEMIC';
  if (roles?.includes('VP_ADMIN')) return 'VP_ADMIN';
  const lead = roles?.find((role) => role.startsWith('LEAD_PERSPECTIVE_'));
  if (lead) return lead;
  if (email?.includes('principal')) return 'PRINCIPAL';
  if (email?.includes('vp.academic')) return 'VP_ACADEMIC';
  if (email?.includes('vp.admin')) return 'VP_ADMIN';
  const leadMatch = email?.match(/lead\.p(\d)/i);
  if (leadMatch) return `LEAD_PERSPECTIVE_0${leadMatch[1]}`;
  return null;
}

type School = {
  id: string;
  slug: string;
};

type Evaluation = {
  id: string;
  title: string | null;
  description: string | null;
  perspective_number: number | null;
  status: string | null;
  edited_by?: string | null;
  edited_at?: string | null;
  rejection_reason?: string | null;
  rejected_by?: string | null;
  rejected_at?: string | null;
  previous_snapshot?: {
    title?: string | null;
    description?: string | null;
    files?: Array<{ name?: string; url?: string; type?: string } | string> | null;
    hosted_from?: string | null;
    hosted_to?: string | null;
    score?: number | null;
    completion?: number | null;
    rejection_reason?: string | null;
    rejected_by?: string | null;
    rejected_at?: string | null;
    status?: string | null;
    rejected_by_name?: string | null;
  } | null;
  files: Array<{ name?: string; url?: string; type?: string } | string> | null;
  hosted_from?: string | null;
  hosted_to?: string | null;
  score?: number | null;
  completion?: number | null;
  evaluator_id?: string | null;
  indicator_code?: string | null;
  form_data?: unknown | null;
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const schoolSlug = searchParams.get('schoolSlug') || '';

  if (!schoolSlug) {
    return NextResponse.json({ error: 'schoolSlug is required' }, { status: 400 });
  }

  const authClient = await createClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: school, error: schoolError } = await admin
    .from('schools')
    .select('id, slug')
    .eq('slug', schoolSlug)
    .single<School>();

  if (schoolError || !school) {
    return NextResponse.json({ error: 'School not found' }, { status: 404 });
  }

  const optionalCols = ['hosted_from', 'hosted_to', 'score', 'completion', 'evaluator_id', 'rejection_reason', 'rejected_by', 'rejected_at', 'edited_by', 'edited_at', 'previous_snapshot', 'indicator_code', 'form_data'];
  // include submitter_id when available
  optionalCols.push('submitter_id');
  const supported = await getSupportedColumns(admin, optionalCols);

  const base = ['id', 'title', 'description', 'perspective_number', 'status', 'created_at', 'files'];
  // Always include submitter_id when building the select list so enrichment
  // can run even if information_schema probing fails in some Supabase setups.
  const coreCols = ['submitter_id', 'rejection_reason', 'rejected_by', 'rejected_at'];
  const selectList = base.concat(optionalCols.filter((c) => coreCols.includes(c) || supported.has(c)));
  const selectColumns = selectList.join(', ');

  const { data: activities, error } = await admin
    .from('evaluations')
    .select(selectColumns)
    .eq('school_id', school.id)
    .order('created_at', { ascending: false })
    .limit(10)
    .returns<Evaluation[]>();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // If the DB doesn't provide completion/score, try to extract a submitter percentage
  // from the description (we append "Submitter percentage: XX%" when creating submissions).
  const enriched = (activities || []).map((act: any) => ({ ...act }));

  // If we have submitter ids, fetch their profiles for display names
  if (supported.has('submitter_id')) {
    const submitterIds = Array.from(new Set(enriched.map((a: any) => a.submitter_id).filter(Boolean)));
    if (submitterIds.length) {
      const profilesById = await getProfilesById(admin, submitterIds);
      enriched.forEach((a: any) => {
        if (a.submitter_id) {
          const p = profilesById.get(String(a.submitter_id));
          // Prefer seeded mapping (explicit admin accounts) where submitter_id matches
          const seededById = Object.entries(seededRoleMap).find(([_email, info]) => String(info.id) === String(a.submitter_id));
          if (seededById) {
            const [email, info] = seededById;
            a.submitter_name = email;
            a.submitter_email = email;
            a.submitter_role = info.role;
          } else if (p) {
            a.submitter_name = p.full_name || p.email || null;
            a.submitter_email = p.email || null;
            a.submitter_role = roleLabelFromRoles(p.roles, p.email);
          } else {
            a.submitter_name = null;
            a.submitter_email = null;
            a.submitter_role = null;
          }
        }
      });
    }
  }

  const actorIds = new Set<string>();
  enriched.forEach((item: any) => {
    if (item.edited_by) actorIds.add(String(item.edited_by));
    if (item.rejected_by) actorIds.add(String(item.rejected_by));
    const snapshot = item.previous_snapshot;
    if (snapshot && typeof snapshot === 'object' && snapshot.rejected_by) {
      actorIds.add(String(snapshot.rejected_by));
    }
  });

  if (actorIds.size > 0) {
    const profilesById = await getProfilesById(admin, Array.from(actorIds));

    enriched.forEach((item: any) => {
      if (item.edited_by) {
        const editor = profilesById.get(String(item.edited_by));
        item.edited_by_name = editor?.full_name || editor?.email || null;
      }
      if (item.rejected_by) {
        const rejectedBy = profilesById.get(String(item.rejected_by));
        item.rejected_by_name = rejectedBy?.full_name || rejectedBy?.email || null;
      }
      if (item.previous_snapshot && typeof item.previous_snapshot === 'object' && item.previous_snapshot.rejected_by) {
        const previousRejectedBy = profilesById.get(String(item.previous_snapshot.rejected_by));
        item.previous_snapshot.rejected_by_name = previousRejectedBy?.full_name || previousRejectedBy?.email || null;
      }
    });
  }
  // enrich each activity with completion/score parsed from description when needed
  enriched.forEach((copy: any) => {
    if (copy.completion == null) {
      const desc = String(copy.description || '');
      const m = desc.match(/Submitter percentage:\s*(\d{1,3})%/i);
      if (m) {
        const pct = Number(m[1]);
        if (Number.isFinite(pct)) {
          copy.completion = pct;
        }
      }
    }

    if ((copy.score == null || copy.score === 0) && copy.completion != null) {
      const pct = Number(copy.completion || 0);
      let mapped = 1;
      if (pct >= 90) mapped = 6;
      else if (pct >= 75) mapped = 5;
      else if (pct >= 60) mapped = 4;
      else if (pct >= 45) mapped = 3;
      else if (pct >= 25) mapped = 2;
      else mapped = 1;
      copy.score = mapped;
    }

    if (!copy.submitter_name && copy.submitter_id) {
      copy.submitter_name = null;
    }
  });

  return NextResponse.json({ activities: enriched }, { status: 200 });
}