"use client";

import React, { useState } from 'react';
import FormInput from './FormInput';
import { createClient as createBrowserClient } from '@/utils/supabase/client';
import { useI18n } from './LanguageProvider';

type Props = {
  perspectiveId: number;
};

export default function SubmissionForm({ perspectiveId }: Props) {
  const [title, setTitle] = useState('');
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
        perspective_number: perspectiveId,
        files: uploadedUrls,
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
    <form onSubmit={onSubmit} className="space-y-4 bg-white/5 p-4 rounded-lg">
      <div>
        <label className="block text-sm text-white/80 mb-1">{t('eventTitle')}</label>
        <FormInput value={title} onChange={(e) => setTitle(e.target.value)} required />
      </div>

      <div>
        <label className="block text-sm text-white/80 mb-1">{t('evidence')}</label>
        <input type="file" multiple onChange={(e) => setFiles(e.target.files)} className="text-white" />
      </div>

      {message && <div className="text-sm text-white/80">{message}</div>}

      <div className="text-right">
        <button type="submit" disabled={loading} className="px-4 py-2 rounded bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-60">
          {loading ? t('submitting') : t('submitEvent')}
        </button>
      </div>
    </form>
  );
}
