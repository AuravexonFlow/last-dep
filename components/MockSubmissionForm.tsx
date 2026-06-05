"use client";
import React, { useState } from 'react';
import FormInput from './FormInput';
import { useI18n } from './LanguageProvider';

export default function MockSubmissionForm({ perspectiveId }: { perspectiveId: number }) {
  const [title, setTitle] = useState('');
  const [files, setFiles] = useState<FileList | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const { t } = useI18n();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(`(mock) ${t('submittedSuccess')} ${title} for perspective ${perspectiveId} with ${files?.length || 0} files`);
    setTitle('');
    setFiles(null);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 bg-white/5 p-4 rounded-lg">
      <div>
        <label className="block text-sm text-white/80 mb-1">{t('eventTitle')}</label>
      <FormInput value={title} onChange={(e) => setTitle(e.target.value)} required />
      </div>

      <div>
        <label className="block text-sm text-white/80 mb-1">{t('evidence')}</label>
        <input type="file" multiple onChange={(e)=>setFiles(e.target.files)} className="text-white" />
      </div>

      {message && <div className="text-sm text-white/80">{message}</div>}

      <div className="text-right">
        <button type="submit" className="px-4 py-2 rounded bg-blue-600 hover:bg-blue-500 text-white">{t('submitEventMock')}</button>
      </div>
    </form>
  );
}
