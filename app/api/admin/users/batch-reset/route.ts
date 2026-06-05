import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { getUserRole } from '@/utils/authorization';

const ADMIN_ROLES = ['GOD_ADMIN', 'ADMIN'];

type ResetItem = { email: string; password: string };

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

export async function POST(request: Request) {
  const access = await requireGodAdmin();
  if ('error' in access) return access.error;

  const admin = createAdminClient();
  const body = (await request.json().catch(() => null)) as ResetItem[] | null;
  if (!Array.isArray(body) || !body.length) {
    return NextResponse.json({ error: 'Request must be an array of {email,password}' }, { status: 400 });
  }

  try {
    const list = await admin.auth.admin.listUsers({ perPage: 500 });
    if (list.error) throw list.error;
    const users = list.data?.users || [];
    const map = new Map(users.map((u) => [String(u.email).toLowerCase(), u]));

    const results: Array<{ email: string; success: boolean; error?: string }> = [];
    for (const item of body) {
      const key = String(item.email).toLowerCase();
      const user = map.get(key);
      if (!user) {
        results.push({ email: item.email, success: false, error: 'User not found' });
        continue;
      }
      if (!item.password || item.password.length < 8) {
        results.push({ email: item.email, success: false, error: 'Invalid password (min 8 chars)' });
        continue;
      }

      const { data, error } = await admin.auth.admin.updateUserById(user.id, { password: item.password });
      if (error) {
        results.push({ email: item.email, success: false, error: error.message || String(error) });
        continue;
      }

      // audit
      try {
        await admin.from('admin_user_audit').insert({
          performed_by: access.user.id,
          target_user_id: user.id,
          action: 'password_reset',
          details: { email: item.email },
          created_at: new Date().toISOString(),
        });
      } catch (e) {
        console.warn('audit failed', e);
      }

      results.push({ email: item.email, success: true });
    }

    return NextResponse.json({ results });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || String(err) }, { status: 500 });
  }
}
