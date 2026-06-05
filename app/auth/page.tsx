import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getUserRole } from '@/utils/authorization';

export default async function AuthGateway() {
  const supabase = await createClient();
  const role = await getUserRole(supabase);

  // Basic routing based on a user's primary role
  if (!role) {
    // Not signed in — send to public hub
    redirect('/');
  }

  if (role === 'GOD_ADMIN' || role === 'ADMIN') {
    redirect('/god-admin');
  }

  // School-level roles (principal, staff, lead roles) go to a simple school dashboard root
  redirect('/');
}
