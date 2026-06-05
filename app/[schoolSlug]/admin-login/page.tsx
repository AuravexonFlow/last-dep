"use client";

import { useEffect, useState } from 'react';
import { createClient } from '@/utils/supabase/client';
import { useI18n } from '../../../components/LanguageProvider';
import { useRouter } from 'next/navigation';

export default function AdminLogin({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const { t } = useI18n();
  const router = useRouter();
  const [schoolSlug, setSchoolSlug] = useState<string>('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    params.then((p) => setSchoolSlug(p.schoolSlug)).catch(() => setSchoolSlug(''));
  }, [params]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError) {
        setError(authError.message);
        return;
      }

      // On success, redirect to admin root for the school
      router.push(`/${schoolSlug}/admin`);
    } catch {
      setError('Supabase is not configured for this environment.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-slate-950 text-slate-100">
      <form onSubmit={submit} className="w-full max-w-md bg-slate-900/60 backdrop-blur p-6 rounded-2xl shadow-lg border border-white/8">
        <h2 className="text-xl font-bold mb-2 text-white">{t('adminSignIn')}</h2>
        <p className="mb-4 text-sm text-slate-300">{t('adminSignInParagraph')}</p>

        <label className="block mb-3">
          <span className="text-sm font-medium text-slate-200">{t('email')}</span>
          <input value={email} onChange={e => setEmail(e.target.value)} type="email" required className="w-full mt-1 p-2 rounded bg-slate-800/40 text-slate-100 placeholder:text-slate-400 border border-white/6" />
        </label>

        <label className="block mb-4">
          <span className="text-sm font-medium text-slate-200">{t('password')}</span>
          <input value={password} onChange={e => setPassword(e.target.value)} type="password" required className="w-full mt-1 p-2 rounded bg-slate-800/40 text-slate-100 placeholder:text-slate-400 border border-white/6" />
        </label>

        {error && <p className="text-sm text-rose-400 mb-3">{error}</p>}

        <button disabled={loading} className="w-full py-2 bg-sky-500 hover:bg-sky-400 text-white rounded">{loading ? t('signingIn') : t('signIn')}</button>
      </form>
    </main>
  );
}
