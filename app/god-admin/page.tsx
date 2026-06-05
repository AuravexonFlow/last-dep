import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getUserRole } from '@/utils/authorization';
import GodAdminUserManagement from '@/components/GodAdminUserManagement';

export default async function GodAdminPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/god-admin/login');
  }

  const role = await getUserRole(supabase, user.id);
  if (role !== 'GOD_ADMIN' && role !== 'ADMIN') {
    redirect('/');
  }

  return (
    <main className="min-h-screen bg-slate-950 p-6 text-slate-100 md:p-10">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.28em] text-sky-300/80">GOD admin</p>
            <h1 className="mt-1 text-3xl font-semibold text-white">Confidential user management</h1>
            <p className="mt-2 max-w-3xl text-sm text-slate-300">Manage usernames, display names, and passwords for privileged accounts from one secure place. Passwords are reset only and never revealed.</p>
          </div>
          <Link href="/" className="inline-flex w-fit rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/10">
            Back to public hub
          </Link>
        </div>

        <GodAdminUserManagement />
      </div>
    </main>
  );
}
