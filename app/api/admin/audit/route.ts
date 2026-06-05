import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { getUserRole } from '@/utils/authorization';

const ADMIN_ROLES = ['GOD_ADMIN', 'ADMIN'];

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

function masterValid(masterEmail?: string, masterPassword?: string) {
  const expectedEmail = process.env.MASTER_ADMIN_EMAIL || '';
  const expectedPassword = process.env.MASTER_ADMIN_PASSWORD || '';
  return (masterEmail || '') === expectedEmail && (masterPassword || '') === expectedPassword;
}

export async function GET() {
  const access = await requireGodAdmin();
  if ('error' in access) return access.error;

  const admin = createAdminClient();
  const { data, error } = await admin.from('admin_user_audit').select('*').order('created_at', { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ audits: data });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { masterEmail?: string; masterPassword?: string } | null;
  if (!body || !masterValid(body.masterEmail, body.masterPassword)) {
    return NextResponse.json({ error: 'Invalid master credentials' }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin.from('admin_user_audit').select('*').order('created_at', { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ audits: data });
}
