import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { getUserRole } from '@/utils/authorization';
import { getDefaultSidebarItems, normalizeSidebarItems } from '@/utils/sidebarPermissions';
import { seededRoleMap } from '@/utils/submitter';

type SidebarAssignmentBody = {
  email?: string;
  userId?: string;
  items?: string[];
};

function isPrincipal(role: string | null) {
  return role === 'PRINCIPAL';
}

function resolveAccountByEmail(email?: string | null) {
  if (!email) return null;
  const entry = Object.entries(seededRoleMap).find(([seededEmail]) => seededEmail === email);
  return entry ? { email: entry[0], userId: entry[1].id, role: entry[1].role } : null;
}

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const role = await getUserRole(supabase, user.id);
  const admin = createAdminClient();

  const { data: currentProfile } = await admin
    .from('user_profiles')
    .select('assigned_sidebar_items')
    .eq('id', user.id)
    .maybeSingle();

  const currentUserItems = Array.isArray(currentProfile?.assigned_sidebar_items) && currentProfile.assigned_sidebar_items.length
    ? normalizeSidebarItems(currentProfile.assigned_sidebar_items)
    : getDefaultSidebarItems(role || '');

  if (!isPrincipal(role)) {
    return NextResponse.json({
      currentUser: {
        userId: user.id,
        email: user.email || null,
        role,
        items: currentUserItems,
      },
    });
  }

  const accounts = Object.entries(seededRoleMap);
  const accountIds = accounts.map(([, info]) => info.id);
  const { data: profiles } = await admin
    .from('user_profiles')
    .select('id, assigned_sidebar_items')
    .in('id', accountIds);

  const profilesById = new Map<string, string[]>();
  (profiles || []).forEach((profile: any) => {
    profilesById.set(
      String(profile.id),
      Array.isArray(profile.assigned_sidebar_items) && profile.assigned_sidebar_items.length
        ? normalizeSidebarItems(profile.assigned_sidebar_items)
        : [],
    );
  });

  const assignmentMap: Record<string, string[]> = {};
  const accountSummaries = accounts.map(([email, info]) => {
    const items = profilesById.get(info.id);
    const effectiveItems = items && items.length ? items : getDefaultSidebarItems(info.role);
    assignmentMap[email] = effectiveItems;

    return {
      email,
      userId: info.id,
      role: info.role,
      items: effectiveItems,
    };
  });

  return NextResponse.json({
    currentUser: {
      userId: user.id,
      email: user.email || null,
      role,
      items: currentUserItems,
    },
    accounts: accountSummaries,
    assignments: assignmentMap,
  });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

  const role = await getUserRole(supabase, user.id);
  if (!isPrincipal(role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as SidebarAssignmentBody | null;
  if (!body) return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });

  const fallbackEntry = body.userId ? Object.values(seededRoleMap).find((entry) => entry.id === body.userId) : undefined;
  const target = resolveAccountByEmail(body.email) || (fallbackEntry ? { email: '', userId: fallbackEntry.id, role: fallbackEntry.role } : null);
  if (!target) {
    return NextResponse.json({ error: 'Unknown account' }, { status: 404 });
  }

  const admin = createAdminClient();
  const items = normalizeSidebarItems(body.items);

  const { error } = await admin
    .from('user_profiles')
    .update({ assigned_sidebar_items: items.length ? items : null })
    .eq('id', target.userId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  try {
    await admin.from('admin_user_audit').insert({
      performed_by: user.id,
      target_user_id: target.userId,
      action: 'update_sidebar_permissions',
      details: { email: target.email, role: target.role, items },
      created_at: new Date().toISOString(),
    });
  } catch {
    // audit should not block permission changes
  }

  return NextResponse.json({
    success: true,
    account: {
      email: target.email,
      userId: target.userId,
      role: target.role,
      items,
    },
  });
}
