"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';

export default function GodAdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      const user = data.user;
      if (!user) return;
      const role = user.app_metadata?.roles?.[0] || user.app_metadata?.role;
      if (role === 'GOD_ADMIN' || role === 'ADMIN') {
        router.replace('/god-admin');
      }
    }).catch(() => null);
  }, [router]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password });

      if (authError) {
        setError(authError.message);
        return;
      }

      const { data: { user } } = await supabase.auth.getUser();
      const role = user?.app_metadata?.roles?.[0] || user?.app_metadata?.role;

      if (role !== 'GOD_ADMIN' && role !== 'ADMIN') {
        setError('This account is not allowed to access user management.');
        await supabase.auth.signOut();
        return;
      }

      router.push('/god-admin');
    } catch {
      setError('Supabase is not configured for this environment.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-950 p-6 text-slate-100">
      <form onSubmit={submit} className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900/70 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.35)] backdrop-blur">
        <p className="text-xs uppercase tracking-[0.28em] text-sky-300/80">Confidential access</p>
        <h1 className="mt-2 text-2xl font-semibold text-white">God admin login</h1>
        <p className="mt-2 text-sm text-slate-300">Use a normal account with `GOD_ADMIN` or `ADMIN` role to access user management.</p>

        <label className="mt-5 block">
          <span className="text-sm font-medium text-slate-200">Email</span>
          <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" required className="mt-1 w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none transition focus:border-sky-400" />
        </label>

        <label className="mt-4 block">
          <span className="text-sm font-medium text-slate-200">Password</span>
          <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" required className="mt-1 w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-white outline-none transition focus:border-sky-400" />
        </label>

        {error ? <p className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">{error}</p> : null}

        <button disabled={loading} className="mt-5 w-full rounded-2xl bg-sky-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60">
          {loading ? 'Signing in…' : 'Sign in to user management'}
        </button>
      </form>
    </main>
  );
}