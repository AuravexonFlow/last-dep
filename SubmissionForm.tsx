"use client";

import React, { useState } from 'react';
import FormInput from './FormInput';
import { createClient as createBrowserClient } from '@/utils/supabase/client';
import { useI18n } from './LanguageProvider';

type Props = {
  perspectiveId: number;
  schoolSlug?: string;
  defaultTitle?: string;
};

export default function SubmissionForm({ perspectiveId, schoolSlug, defaultTitle = '' }: Props) {
  const [title, setTitle] = useState(defaultTitle);
  const [description, setDescription] = useState('');
  const [hostedFrom, setHostedFrom] = useState('');
  const [hostedTo, setHostedTo] = useState('');
  const [academicYear, setAcademicYear] = useState(String(new Date().getFullYear()));
  const [term, setTerm] = useState('1');
  const [percentage, setPercentage] = useState('');
  const [files, setFiles] = useState<FileList | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { t } = useI18n();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setLoading(true);

    try {
      const supabase = createBrowserClient();
      const { data: { user } } = await supabase.auth.getUser();
      const userId = user?.id;

      const uploadedUrls: string[] = [];

      if (files && files.length) {
        for (const f of Array.from(files)) {
          const timestamp = Date.now();
          const path = `${userId || 'anonymous'}/${timestamp}_${f.name}`;
          const { error: uploadError } = await supabase.storage.from('evidence').upload(path, f as File, { cacheControl: '3600', upsert: false }).catch((e) => ({ error: e }));
          if (uploadError) {
            console.error('Upload error', uploadError);
            throw new Error('Upload failed');
          }
          const { data: publicData } = supabase.storage.from('evidence').getPublicUrl(path);
          uploadedUrls.push(publicData.publicUrl);
        }
      }

      const payload = {
        title,
        description,
        perspective_number: perspectiveId,
        files: uploadedUrls,
        schoolSlug,
        academicYear: academicYear ? Number(academicYear) : undefined,
        term: term ? Number(term) : undefined,
        hostedFrom: hostedFrom || undefined,
        hostedTo: hostedTo || undefined,
        percentage: percentage ? Number(percentage) : undefined,
      };

      const res = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || 'Submission failed');

      setMessage(t('submittedSuccess'));
      setTitle('');
      setFiles(null);
    } catch (err: unknown) {
      console.error(err);
      const msg = err instanceof Error ? err.message : String(err || 'Unknown error');
      setMessage(msg || t('errorOccurred'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5 rounded-3xl border border-white/10 bg-white/5 p-5 shadow-sm backdrop-blur-md">
      <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-sky-300/80">Submission</p>
          <h3 className="mt-1 text-xl font-bold text-white">Report-ready submission</h3>
          <p className="mt-1 text-sm text-slate-300">Capture the same fields that appear in the printable report.</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-slate-950/40 px-3 py-2 text-xs text-slate-300">
          Perspective {perspectiveId}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1 md:col-span-2">
          <label className="block text-sm font-medium text-white/80">Title</label>
          <FormInput value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Enter submission title" />
        </div>

        <div className="space-y-1 md:col-span-2">
          <label className="block text-sm font-medium text-white/80">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            className="w-full rounded-xl border border-white/10 bg-slate-950/40 px-3 py-2 text-white placeholder:text-slate-500 focus:border-sky-400/60 focus:outline-none"
            placeholder="Short summary for the report annex"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-sm font-medium text-white/80">Hosted from</label>
          <input
            type="date"
            value={hostedFrom}
            onChange={(e) => setHostedFrom(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-slate-950/40 px-3 py-2 text-white focus:border-sky-400/60 focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-sm font-medium text-white/80">Hosted to</label>
          <input
            type="date"
            value={hostedTo}
            onChange={(e) => setHostedTo(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-slate-950/40 px-3 py-2 text-white focus:border-sky-400/60 focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-sm font-medium text-white/80">Academic year</label>
          <input
            type="number"
            min="2000"
            max="2100"
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-slate-950/40 px-3 py-2 text-white focus:border-sky-400/60 focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-sm font-medium text-white/80">Term</label>
          <input
            type="number"
            min="1"
            max="3"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-slate-950/40 px-3 py-2 text-white focus:border-sky-400/60 focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-sm font-medium text-white/80">Completion %</label>
          <input
            type="number"
            min="0"
            max="100"
            value={percentage}
            onChange={(e) => setPercentage(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-slate-950/40 px-3 py-2 text-white focus:border-sky-400/60 focus:outline-none"
            placeholder="e.g. 78"
          />
        </div>

        <div className="space-y-1 md:col-span-2">
          <label className="block text-sm font-medium text-white/80">Evidence files</label>
          <input type="file" multiple onChange={(e) => setFiles(e.target.files)} className="w-full text-white file:mr-4 file:rounded-full file:border-0 file:bg-sky-500 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-sky-400" />
        </div>
      </div>

      {message && <div className="rounded-2xl border border-white/10 bg-slate-950/40 px-4 py-3 text-sm text-white/80">{message}</div>}

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-slate-400">The submission will appear in the printable report and annex export.</p>
        <button type="submit" disabled={loading} className="rounded-full bg-sky-500 px-5 py-2.5 font-semibold text-white transition hover:bg-sky-400 disabled:opacity-60">
          {loading ? t('submitting') : t('submitEvent')}
        </button>
      </div>
    </form>
  );
}
