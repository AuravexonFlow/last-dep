import { NextResponse } from 'next/server';
import { createAdminClient } from '@/utils/supabase/admin';

type Body = {
  action: 'list' | 'update';
  masterEmail?: string;
  masterPassword?: string;
  userId?: string;
  email?: string;
  displayName?: string;
  password?: string;
};

function masterValid(masterEmail?: string, masterPassword?: string) {
  const expectedEmail = process.env.MASTER_ADMIN_EMAIL || '';
  const expectedPassword = process.env.MASTER_ADMIN_PASSWORD || '';
  return (masterEmail || '') === expectedEmail && (masterPassword || '') === expectedPassword;
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Body | null;
  if (!body || !body.action) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  if (!masterValid(body.masterEmail, body.masterPassword)) {
    return NextResponse.json({ error: 'Invalid master credentials' }, { status: 401 });
  }

  const admin = createAdminClient();

  if (body.action === 'list') {
    const [{ data: usersResponse, error: usersError }, { data: profilesResponse, error: profilesError }] = await Promise.all([
      admin.auth.admin.listUsers({ page: 1, perPage: 200 }),
      admin.from('user_profiles').select('id, full_name, roles, school_id'),
    ]);

    if (usersError) return NextResponse.json({ error: usersError.message }, { status: 500 });
    if (profilesError) return NextResponse.json({ error: profilesError.message }, { status: 500 });

    const profilesById = new Map<string, { full_name: string | null; roles: string[] | null; school_id: string | null }>();
    for (const profile of profilesResponse || []) profilesById.set(profile.id, profile);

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

  if (body.action === 'update') {
    if (!body.userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 });

    const updates: Record<string, unknown> = {};
    const profileUpdates: Record<string, unknown> = {};

    if (body.email) updates.email = body.email.trim();
    if (body.displayName !== undefined) {
      const displayName = (body.displayName || '').trim();
      updates.user_metadata = { full_name: displayName };
      profileUpdates.full_name = displayName;
    }
    if (body.password) {
      if (body.password.length < 8) return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 });
      updates.password = body.password;
    }

    if (Object.keys(profileUpdates).length > 0) {
      const { error: profileError } = await admin.from('user_profiles').update(profileUpdates).eq('id', body.userId);
      if (profileError) return NextResponse.json({ error: profileError.message }, { status: 500 });

      try {
        await admin.from('admin_user_audit').insert({
          performed_by: null,
          target_user_id: body.userId,
          action: 'update_profile',
          details: profileUpdates,
          created_at: new Date().toISOString(),
        });
      } catch (e) {
        // ignore
      }
    }

    if (Object.keys(updates).length > 0) {
      const { data, error } = await admin.auth.admin.updateUserById(body.userId, updates as unknown as Record<string, unknown>);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });

      try {
        const action = body.password ? 'password_reset' : 'update_user';
        await admin.from('admin_user_audit').insert({
          performed_by: null,
          target_user_id: body.userId,
          action,
          details: updates,
          created_at: new Date().toISOString(),
        });
      } catch (e) {
        // ignore
      }

      return NextResponse.json({ success: true, user: { id: data.user.id, email: data.user.email } });
    }

    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: 'Unhandled action' }, { status: 400 });
}
