import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

const ADMIN_ROLES = ['GOD_ADMIN', 'ADMIN', 'PRINCIPAL', 'VP_ADMIN', 'VP_ACADEMIC'];

export async function GET(request: Request) {
  const authClient = await createClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) return NextResponse.json({ isAdmin: false }, { status: 200 });

  // Check app metadata first
  const appRoles = (user.app_metadata as any)?.roles || (user.user_metadata as any)?.roles;
  if (Array.isArray(appRoles) && appRoles.some((r: string) => ADMIN_ROLES.includes(r))) {
    return NextResponse.json({ isAdmin: true }, { status: 200 });
  }

  // Fallback to checking profile roles in the DB
  const { data: profile, error } = await authClient
    .from('user_profiles')
    .select('roles')
    .eq('id', user.id)
    .maybeSingle();

  if (error) return NextResponse.json({ isAdmin: false }, { status: 200 });

  const roles = Array.isArray(profile?.roles) ? profile.roles : [];
  const isAdmin = roles.some((r: string) => ADMIN_ROLES.includes(r));
  return NextResponse.json({ isAdmin }, { status: 200 });
}
