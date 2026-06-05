import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { getUserRole } from '@/utils/authorization';

const ADMIN_ROLES = ['GOD_ADMIN', 'ADMIN'];

type UserUpdateBody = {
  userId?: string;
  email?: string;
  displayName?: string;
  password?: string;
};

function isAdminRole(role: string | null) {
  return !!role && ADMIN_ROLES.includes(role);
}

async function requireGodAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { error: NextResponse.json({ error: 'Not authenticated' }, { status: 401 }) } as const;
  }

  const role = await getUserRole(supabase, user.id);
  if (!isAdminRole(role)) {
    return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) } as const;
  }

  return { supabase, user } as const;
}

export async function GET() {
  const access = await requireGodAdmin();
  if ('error' in access) return access.error;

  const admin = createAdminClient();
  const [{ data: usersResponse, error: usersError }, { data: profilesResponse, error: profilesError }] = await Promise.all([
    admin.auth.admin.listUsers({ page: 1, perPage: 200 }),
    admin.from('user_profiles').select('id, full_name, roles, school_id'),
  ]);

  if (usersError) {
    return NextResponse.json({ error: usersError.message }, { status: 500 });
  }

  if (profilesError) {
    return NextResponse.json({ error: profilesError.message }, { status: 500 });
  }

  const profilesById = new Map<string, { full_name: string | null; roles: string[] | null; school_id: string | null }>();
  for (const profile of profilesResponse || []) {
    profilesById.set(profile.id, profile);
  }

  const users = (usersResponse?.users || []).map((user) => {
    const profile = profilesById.get(user.id);
    const roles = Array.isArray(profile?.roles) && profile?.roles.length ? profile.roles : (Array.isArray(user.app_metadata?.roles) ? user.app_metadata.roles : []);

    return {
      id: user.id,
      email: user.email,
      displayName: profile?.full_name || (user.user_metadata?.full_name as string | undefined) || '',
      roles,
      schoolId: profile?.school_id || null,
      createdAt: user.created_at,
      lastSignInAt: user.last_sign_in_at,
    };
  });

  return NextResponse.json({ users });
}

export async function PATCH(request: Request) {
  const access = await requireGodAdmin();
  if ('error' in access) return access.error;

  const admin = createAdminClient();
  const body = (await request.json().catch(() => null)) as UserUpdateBody | null;

  if (!body?.userId) {
    return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  const profileUpdates: Record<string, unknown> = {};

  if (body.email) {
    updates.email = body.email.trim();
  }

  if (body.displayName !== undefined) {
    const displayName = body.displayName.trim();
    updates.user_metadata = { full_name: displayName };
    profileUpdates.full_name = displayName;
  }

  if (body.password) {
    if (body.password.length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 });
    }
    updates.password = body.password;
  }

  if (Object.keys(updates).length === 0 && Object.keys(profileUpdates).length === 0) {
    return NextResponse.json({ error: 'No updates provided' }, { status: 400 });
  }

  if (Object.keys(profileUpdates).length > 0) {
    const { error: profileError } = await admin
      .from('user_profiles')
      .update(profileUpdates)
      .eq('id', body.userId);

    if (profileError) {
      return NextResponse.json({ error: profileError.message }, { status: 500 });
    }

    // Audit: record profile updates
    try {
      await admin.from('admin_user_audit').insert({
        performed_by: access.user.id,
        target_user_id: body.userId,
        action: 'update_profile',
        details: profileUpdates,
        created_at: new Date().toISOString(),
      });
    } catch (auditErr) {
      // don't block main flow on audit failures
       
      console.warn('Failed to write admin audit (profile update):', auditErr);
    }
  }

  if (Object.keys(updates).length > 0) {
    const { data, error } = await admin.auth.admin.updateUserById(body.userId, updates);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Audit: record user updates (including password resets)
    try {
      const action = body.password ? 'password_reset' : 'update_user';
      const details = { ...updates };
      await admin.from('admin_user_audit').insert({
        performed_by: access.user.id,
        target_user_id: body.userId,
        action,
        details,
        created_at: new Date().toISOString(),
      });
    } catch (auditErr) {
       
      console.warn('Failed to write admin audit (user update):', auditErr);
    }

    return NextResponse.json({
      success: true,
      user: {
        id: data.user.id,
        email: data.user.email,
        displayName: (data.user.user_metadata?.full_name as string | undefined) || '',
      },
    });
  }

  return NextResponse.json({ success: true });
}