// app/page.tsx
import { createClient } from '@/utils/supabase/server';
import { redirect } from 'next/navigation';

export default async function Home(props: { searchParams?: Promise<{ error?: string }> }) {
  const searchParams = await props.searchParams;
  const errorMsg = searchParams?.error;

  // This Server Action runs securely on your backend
  async function verifySchool(formData: FormData) {
    'use server';
    const slug = formData.get('schoolSlug') as string;
    let targetUrl = '';
    
    // Next.js throws a magic error when redirect() is called.
    // We cannot place redirect() inside a try-catch block, so we figure out the URL first.
    try {
      const supabase = await createClient();

      const { data: school, error } = await supabase
        .from('schools')
        .select('slug')
        .eq('slug', slug.toLowerCase())
        .single();

      if (error) {
        console.error('Schools query error:', error);
        targetUrl = '/?error=db-error';
      } else if (!school) {
        targetUrl = '/?error=not-registered';
      } else {
        targetUrl = `/${school.slug}/dashboard`;
      }
    } catch (e) {
      console.error('Supabase client error:', e);
      targetUrl = '/?error=config-error';
    }

    // Call redirect outside the try/catch block
    redirect(targetUrl);
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-[radial-gradient(circle_at_top,_#0f172a_0%,_#020617_60%)] text-slate-100">

      <div className="w-full max-w-md bg-slate-900/60 backdrop-blur-xl border border-white/10 shadow-2xl rounded-3xl p-8">
        <div className="text-left mb-6">
          <h1 className="text-3xl font-bold tracking-tight text-white mb-1">
            EduScore
          </h1>
          <p className="text-slate-300 text-sm">
            Public information about the grading framework. Enter a school identifier below to open the school&apos;s landing page.
          </p>
        </div>

        {errorMsg === 'not-registered' && (
          <div className="mb-6 p-4 bg-red-500/20 border border-red-500/50 rounded-xl text-red-200 text-sm text-center">
            This school is not registered in the system. Please check the identifier and try again.
          </div>
        )}

        {errorMsg === 'db-error' && (
          <div className="mb-6 p-4 bg-red-500/20 border border-red-500/50 rounded-xl text-red-200 text-sm text-center">
            Database error occurred. Please try again later.
          </div>
        )}

        {errorMsg === 'config-error' && (
          <div className="mb-6 p-4 bg-red-500/20 border border-red-500/50 rounded-xl text-red-200 text-sm text-center">
            System configuration error. Contact support if this persists.
          </div>
        )}

        <div className="mb-6 rounded-2xl border border-white/8 bg-slate-800/40 p-4 text-sm text-slate-300">
          EduScore is a school grading and evidence review system. Public users can learn about the framework here, then sign in to a specific school to view its live landing page and grading modules.
        </div>

        <form action={verifySchool} className="space-y-6">
          <div>
            <label htmlFor="school-slug" className="block text-sm font-medium text-slate-200 mb-2">
              School Identifier
            </label>
            <input
              id="school-slug"
              name="schoolSlug"
              type="text"
              placeholder="e.g., colombo-royal"
              className="w-full px-4 py-3 rounded-xl bg-slate-800/40 border border-white/6 text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400 transition-all"
              required
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 px-4 bg-sky-500 hover:bg-sky-400 text-white font-semibold rounded-xl shadow-md transition-colors"
          >
            Open School Page
          </button>
          <p className="text-center text-xs text-slate-300/80 mt-2">
            This opens <span className="font-semibold text-white">/&lt;schoolSlug&gt;</span>
          </p>
        </form>
      </div>
      
    </main>
  );
}