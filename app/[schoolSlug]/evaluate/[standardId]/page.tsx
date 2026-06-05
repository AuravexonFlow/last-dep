import { createClient } from '@/utils/supabase/server';
import Link from 'next/link';
import { cookies } from 'next/headers';
import translations from '@/lib/i18n/translations';

type EvaluatePageProps = {
  params: Promise<{ schoolSlug: string; standardId: string }>;
};

type School = {
  id: string;
  name: string;
  slug: string;
};

type Standard = {
  id: string;
  name_en: string;
  name_si: string;
};

type Evaluation = {
  id: string;
  school_id: string;
  status: string | null;
  created_at: string;
  term: string | null;
  evaluator_id: string | null;
};

type Score = {
  id: string;
  evaluation_id: string;
  updated_at: string;
  notes: string | null;
};

function normalizeStatus(status: string | null) {
  const value = (status || 'pending').toLowerCase();
  if (value === 'completed') {
    return { labelKey: 'completed', className: 'bg-emerald-100 text-emerald-700' };
  }

  if (value === 'in_progress') {
    return { labelKey: 'inProgress', className: 'bg-amber-100 text-amber-700' };
  }

  return { labelKey: 'pending', className: 'bg-slate-100 text-slate-600' };
}

export default async function EvaluateStandardPage({ params }: EvaluatePageProps) {
  const resolvedParams = await params;
  const { schoolSlug, standardId } = resolvedParams;

  const supabase = await createClient();

  const [{ data: school }, { data: standard }, { data: evaluations }] = await Promise.all([
    supabase.from('schools').select('id, name, slug').eq('slug', schoolSlug).single<School>(),
    supabase
      .from('standards')
      .select('id, name_en, name_si')
      .eq('id', standardId)
      .single<Standard>(),
    supabase
      .from('evaluations')
      .select('id, school_id, status, created_at, term, evaluator_id')
      .order('created_at', { ascending: false })
      .returns<Evaluation[]>(),
  ]);

  const schoolEvaluations = (evaluations || []).filter((evaluation) => {
    return school?.id ? evaluation.school_id === school.id : false;
  });

  const schoolEvaluationIds = schoolEvaluations.map((evaluation) => evaluation.id);

  const { data: scores } = schoolEvaluationIds.length
    ? await supabase
        .from('scores')
        .select('id, evaluation_id, updated_at, notes')
        .in('evaluation_id', schoolEvaluationIds)
        .order('updated_at', { ascending: false })
        .returns<Score[]>()
    : { data: [] as Score[] };

  const latestEvaluation = schoolEvaluations[0];
  const latestStatus = normalizeStatus(latestEvaluation?.status || null);
  const noteEntries = (scores || []).filter((score) => !!score.notes).slice(0, 5);

  const locale = (await cookies()).get('NEXT_LOCALE')?.value || 'en';

  return (
    <main className="min-h-screen p-6 md:p-12 bg-[radial-gradient(circle_at_top,_#1e293b_0%,_#0f172a_46%,_#020617_100%)] text-slate-100">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-sm backdrop-blur-md">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-sm font-semibold text-sky-300">{translations[locale]?.evaluationModule || 'Evaluation Module'}</p>
              <h1 className="mt-1 text-3xl font-black text-white">
                {standard?.name_en || `Standard ${standardId}`}
              </h1>
              <p className="mt-2 text-slate-300">{standard?.name_si || (translations[locale]?.noScoreNotesAvailable || 'Standard description not available.')}</p>
              <p className="mt-3 text-sm text-slate-300">{translations[locale]?.schoolLabel || 'School:'} {school?.name || schoolSlug}</p>
            </div>
            <div className="flex gap-3">
              <Link
                href={`/${schoolSlug}/dashboard`}
                className="rounded-xl border border-white/10 bg-white/6 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10"
              >
                {translations[locale]?.backToDashboard || 'Back to dashboard'}
              </Link>
              <Link
                href="/"
                className="rounded-xl border border-white/8 bg-white/6 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10"
              >
                {translations[locale]?.changeSchool || 'Change school'}
              </Link>
            </div>
          </div>
        </header>
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-300">{translations[locale]?.latestStatus || 'Latest status'}</p>
            <div className="mt-3">
              <span className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold ${latestStatus.className}`}>
                {translations[locale]?.[latestStatus.labelKey] || latestStatus.labelKey}
              </span>
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-300">{translations[locale]?.evaluationRecords || 'Evaluation records'}</p>
            <p className="mt-3 text-3xl font-black text-white">{schoolEvaluations.length}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-300">{translations[locale]?.scoreNotes || 'Score notes'}</p>
            <p className="mt-3 text-3xl font-black text-white">{noteEntries.length}</p>
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-sm">
          <h2 className="text-xl font-bold text-white">{translations[locale]?.recentEvaluationActivity || 'Recent evaluation activity'}</h2>

          {!schoolEvaluations.length && (
            <div className="mt-4 rounded-2xl border border-dashed border-white/10 bg-slate-800/40 p-4 text-sm text-slate-300">
              {translations[locale]?.noEvaluationsCreated || 'No evaluations have been created for this school yet. Start by creating an evaluation entry in the backend.'}
            </div>
          )}

          {!!schoolEvaluations.length && (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full border-separate border-spacing-y-2 text-sm">
                <thead>
                  <tr className="text-left text-slate-300">
                    <th className="px-3 py-2">{translations[locale]?.evaluationID || 'Evaluation ID'}</th>
                    <th className="px-3 py-2">{translations[locale]?.statusHeader || 'Status'}</th>
                    <th className="px-3 py-2">{translations[locale]?.termHeader || 'Term'}</th>
                    <th className="px-3 py-2">{translations[locale]?.createdHeader || 'Created'}</th>
                  </tr>
                </thead>
                <tbody>
                  {schoolEvaluations.map((evaluation) => {
                    const badge = normalizeStatus(evaluation.status);

                    return (
                      <tr key={evaluation.id} className="rounded-xl bg-slate-900/30 text-slate-100">
                        <td className="px-3 py-2 font-medium">{evaluation.id.slice(0, 8)}</td>
                        <td className="px-3 py-2">
                          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}>
                            {translations[locale]?.[badge.labelKey] || badge.labelKey}
                          </span>
                        </td>
                        <td className="px-3 py-2">{evaluation.term || (translations[locale]?.notSet || 'Not set')}</td>
                        <td className="px-3 py-2">
                          {new Date(evaluation.created_at).toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-sm">
          <h2 className="text-xl font-bold text-white">{translations[locale]?.latestEvaluatorNotes || 'Latest evaluator notes'}</h2>

          {!noteEntries.length && (
            <p className="mt-4 text-sm text-slate-300">{translations[locale]?.noScoreNotesAvailable || 'No score notes available yet for this school.'}</p>
          )}

          {!!noteEntries.length && (
            <ul className="mt-4 space-y-3">
              {noteEntries.map((score) => (
                <li key={score.id} className="rounded-2xl border border-white/8 bg-white/5 p-4">
                  <p className="text-sm text-slate-100">{score.notes}</p>
                  <p className="mt-2 text-xs text-slate-300">
                    {translations[locale]?.updatedLabel || 'Updated'}{' '}
                    {new Date(score.updated_at).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
