import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { getUserRole } from '@/utils/authorization';

const ADMIN_ROLES = [
  'PRINCIPAL',
  'VP_ACADEMIC',
  'VP_ADMIN',
  'LEAD_PERSPECTIVE_01',
  'LEAD_PERSPECTIVE_02',
  'LEAD_PERSPECTIVE_03',
  'LEAD_PERSPECTIVE_04',
  'LEAD_PERSPECTIVE_05',
  'LEAD_PERSPECTIVE_06',
  'LEAD_PERSPECTIVE_07',
  'LEAD_PERSPECTIVE_08',
];

type RolePayload = {
  userId?: string;
  role?: string;
};

export async function PATCH(request: Request) {
  const body = (await request.json().catch(() => null)) as RolePayload | null;

  if (!body?.role || !ADMIN_ROLES.includes(body.role)) {
    return NextResponse.json({ error: 'Invalid role' }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const userRole = await getUserRole(supabase, user.id);
  if (userRole !== 'PRINCIPAL') {
    return NextResponse.json({ error: 'Only PRINCIPAL can manage roles' }, { status: 403 });
  }

  if (!body.userId) {
    return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
  }

  const { data: profile, error: lookupError } = await supabase
    .from('user_profiles')
    .select('id, full_name, nic_number, roles')
    .eq('id', body.userId)
    .single();

  if (lookupError || !profile?.id) {
    return NextResponse.json({ error: 'User profile not found' }, { status: 404 });
  }

  const roleUpdates = [
    supabase.from('user_profiles').update({ roles: [body.role] }).eq('id', profile.id),
  ];

  const results = await Promise.allSettled(roleUpdates);
  const success = results.some((result) => result.status === 'fulfilled');

  if (!success) {
    return NextResponse.json({ error: 'Failed to update role' }, { status: 500 });
  }

  const metadataResult = await supabase.auth.admin.updateUserById(profile.id, {
    app_metadata: { role: body.role, roles: [body.role] },
  });

  if (metadataResult.error) {
    return NextResponse.json({
      error: `Role table updated, but auth metadata update failed: ${metadataResult.error.message}`,
    }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    data: { id: profile.id, role: body.role },
  });
}
