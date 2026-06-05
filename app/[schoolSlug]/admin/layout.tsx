import { getUserRole } from '@/utils/authorization';
import { createClient } from '@/utils/supabase/server';
import { redirect } from 'next/navigation';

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

export default async function AdminLayout({ children, params }: { children: React.ReactNode, params: Promise<{ schoolSlug: string }> }) {
  const resolvedParams = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${resolvedParams.schoolSlug}/admin-login`);
  }

  const userRole = await getUserRole(supabase, user.id);

  if (!userRole || !ADMIN_ROLES.includes(userRole)) {
    redirect(`/${resolvedParams.schoolSlug}/dashboard`);
  }

  return (
    <div className="min-h-screen">
      {children}
    </div>
  );
}
