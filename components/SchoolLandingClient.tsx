"use client";
import React, { useEffect, useState } from 'react';
import { useI18n } from './LanguageProvider';
import Image, { StaticImageData } from 'next/image';
import PerspectiveCard from './PerspectiveCard';
import Modal from './Modal';
import { mockSchool, mockPerspectives } from './MockData';
import { Bell, GraduationCap } from 'lucide-react';
import ginthotaMainPlaceholder from '../scr/ginthota-mv-mainplaceholder.jpg';
import coCurricularImage from '../scr/perspective image/main 8/co curricular activities.jpeg';
import formalCurricularImage from '../scr/perspective image/main 8/fomal curicular management.jpg';
import leadershipImage from '../scr/perspective image/main 8/leadership and management.png';
import physicalResourceImage from '../scr/perspective image/main 8/physical resource management.jpg';
import schoolAndCommunityImage from '../scr/perspective image/main 8/school and community.jpg';
import stdAchievementsImage from '../scr/perspective image/main 8/std achievements.jpeg';
import studentWelfareImage from '../scr/perspective image/main 8/student welfare.jpg';
import teachingLearningImage from '../scr/perspective image/main 8/Teaching Learning and its Evaluation.jpg';

const main8Map: Record<number, string | StaticImageData> = {
  1: stdAchievementsImage,
  13: teachingLearningImage,
  27: formalCurricularImage,
  36: coCurricularImage,
  43: studentWelfareImage,
  53: leadershipImage,
  63: physicalResourceImage,
  72: schoolAndCommunityImage,
};

export default function SchoolLandingClient({ slug }: { slug: string }) {
  const { t } = useI18n();
  const school = mockSchool(slug);
  const perspectives = mockPerspectives.filter((p) => !p.parentId && p.code && /^\d+$/.test(String(p.code)));
  const overallCompletion = Math.round(perspectives.reduce((acc, p) => acc + p.progress, 0) / perspectives.length);
  const [notifications, setNotifications] = useState<Array<{ id: string; title: string; body: string; reason?: string | null; created_at: string; evaluation_id?: string | null }>>([]);
  const [mySubmissions, setMySubmissions] = useState<Array<any>>([]);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [submissionsRefreshTick, setSubmissionsRefreshTick] = useState(0);
  const [selectedSubmission, setSelectedSubmission] = useState<any | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editNotice, setEditNotice] = useState<string | null>(null);
  const normalizedSlug = slug.toLowerCase().replace(/[^a-z0-9]/g, '');
  const heroImage = normalizedSlug.includes('ginthota')
    ? ginthotaMainPlaceholder
    : school.hero_image_url || '/school-placeholder.svg';

  useEffect(() => {
    // Only fetch notifications for admin users. Wait until isAdmin is known.
    if (isAdmin === null) return;
    if (!isAdmin) {
      setNotifications([]);
      setNotificationsLoading(false);
      return;
    }

    const controller = new AbortController();
    (async () => {
      try {
        setNotificationsLoading(true);
        const response = await fetch(`/api/notifications?schoolSlug=${encodeURIComponent(slug)}`, { signal: controller.signal });
        const body = await response.json().catch(() => null);
        if (!response.ok) {
          setNotifications([]);
          return;
        }
        setNotifications(Array.isArray(body?.notifications) ? body.notifications : []);
      } catch {
        setNotifications([]);
      } finally {
        setNotificationsLoading(false);
      }
    })();

    return () => controller.abort();
  }, [slug]);

  useEffect(() => {
    // Only fetch submissions for admin users. Wait until isAdmin is known.
    if (isAdmin === null) return;
    if (!isAdmin) {
      setMySubmissions([]);
      setLoadingSubmissions(false);
      return;
    }

    const controller = new AbortController();
    (async () => {
      try {
        setLoadingSubmissions(true);
        const res = await fetch(`/api/submissions?schoolSlug=${encodeURIComponent(slug)}`, { signal: controller.signal });
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          setMySubmissions([]);
          return;
        }
        setMySubmissions(Array.isArray(body?.submissions) ? body.submissions : []);
      } catch {
        setMySubmissions([]);
      } finally {
        setLoadingSubmissions(false);
      }
    })();

    return () => controller.abort();
  }, [slug, submissionsRefreshTick]);

  // fetch admin flag once on mount
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await fetch('/api/admin/is-admin');
        const body = await res.json().catch(() => null);
        if (!mounted) return;
        setIsAdmin(Boolean(body?.isAdmin));
      } catch (e) {
        if (!mounted) return;
        setIsAdmin(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!selectedSubmission) {
      setEditTitle('');
      setEditDescription('');
      setEditNotice(null);
      return;
    }

    setEditTitle(String(selectedSubmission.title || ''));
    setEditDescription(String(selectedSubmission.description || ''));
    setEditNotice(null);
    try { console.log('[UI] selectedSubmission opened:', selectedSubmission.id, selectedSubmission.status, selectedSubmission.rejection_reason); } catch {}
  }, [selectedSubmission]);

  const openEditSubmission = (submission: any) => {
    if (!submission) return;
    setSelectedSubmission(submission);
  };

  const saveSubmissionEdit = async () => {
    if (!selectedSubmission) return;

    const title = editTitle.trim();
    const description = editDescription.trim();
    if (!title) {
      setEditNotice('Title is required.');
      return;
    }

    setEditSaving(true);
    setEditNotice(null);

    try {
      const response = await fetch(`/api/submissions/${selectedSubmission.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description }),
      });
      const body = await response.json().catch(() => null);

      if (!response.ok) {
        setEditNotice(body?.error || 'Failed to update submission.');
        return;
      }

      setMySubmissions((current) => current.map((item) => (
        String(item.id) === String(selectedSubmission.id)
          ? { ...item, title, description, status: 'PENDING', rejection_reason: null, rejected_by: null, rejected_at: null }
          : item
      )));
      setSubmissionsRefreshTick((value) => value + 1);
      setSelectedSubmission(null);
    } finally {
      setEditSaving(false);
    }
  };

  const deleteSubmission = async (submission: any) => {
    if (!submission) return;
    if (!window.confirm('Delete this submission?')) return;

    setEditSaving(true);
    setEditNotice(null);

    try {
      const response = await fetch(`/api/submissions/${submission.id}`, { method: 'DELETE' });
      const body = await response.json().catch(() => null);

      if (!response.ok) {
        setEditNotice(body?.error || 'Failed to delete submission.');
        return;
      }

      setMySubmissions((current) => current.filter((item) => String(item.id) !== String(submission.id)));
      setNotifications((current) => current.filter((item) => String(item.evaluation_id || '') !== String(submission.id)));
      setSubmissionsRefreshTick((value) => value + 1);
      if (selectedSubmission && String(selectedSubmission.id) === String(submission.id)) {
        setSelectedSubmission(null);
      }
    } finally {
      setEditSaving(false);
    }
  };

  return (
    <section className="space-y-8">
      <div className="relative overflow-hidden rounded-[2.5rem] border backdrop-blur-2xl shadow-[0_8px_60px_rgba(0,0,0,0.3),inset_0_1px_1px_rgba(255,255,255,0.2)] group" style={{ 
        borderColor: 'rgba(255,255,255,0.2)',
        backgroundColor: 'rgba(255,255,255,0.08)'
      }}>
        {/* Liquid glass gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-white/5 pointer-events-none" />
        
        <div className="grid gap-0 lg:grid-cols-[1.3fr_0.7fr] relative z-10">
          <div className="relative min-h-72 overflow-hidden">
            <Image src={heroImage} alt={`${school.name} campus`} fill priority className="object-cover" style={{ opacity: '1' }} />
            <div className="absolute inset-0 bg-gradient-to-tr from-slate-950/60 via-slate-900/20 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6 md:p-8 bg-gradient-to-t from-black/40 to-transparent">
              <div className="inline-flex items-center gap-2 rounded-full backdrop-blur-md border px-3 py-1 text-xs font-medium" style={{ 
                borderColor: 'rgba(255,255,255,0.3)',
                backgroundColor: 'rgba(0,0,0,0.3)',
                color: 'var(--foreground)' 
              }}>
                <GraduationCap className="h-4 w-4" />
                {t('schoolLabel')} {t('overallCompletion')}
              </div>
              <h1 className="mt-4 text-3xl font-bold md:text-4xl drop-shadow-lg" style={{ color: 'var(--foreground)' }}>{school.name}</h1>
              <p className="mt-2 max-w-2xl text-sm md:text-base drop-shadow" style={{ color: 'var(--card-text)' }}>
                {t('godAdmin') === 'God Admin' ? 'Welcome to the EduScore Dashboard' : 'Welcome to the EduScore Dashboard'}
              </p>
            </div>
          </div>
          <div className="relative flex items-center justify-between gap-6 overflow-hidden p-6 md:p-8 lg:flex-col lg:items-start lg:justify-center backdrop-blur-md" style={{ 
            backgroundColor: 'rgba(255,255,255,0.06)',
            color: 'var(--card-text)' 
          }}>
            <Image
              src={heroImage}
              alt=""
              fill
              aria-hidden
              className="object-cover"
              style={{ opacity: 'var(--hero-img-opacity)' }}
            />
            <div className="absolute inset-0 bg-gradient-to-br from-white/15 via-white/5 to-transparent" />
            <div className="relative z-10 space-y-1">
              <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>{t('overallCompletion')}</p>
              <p className="text-4xl font-bold lg:text-5xl drop-shadow-lg" style={{ color: 'var(--foreground)' }}>{overallCompletion}%</p>
            </div>
            <div className="relative z-10 rounded-2xl backdrop-blur-md border p-4" style={{ 
              borderColor: 'rgba(255,255,255,0.3)',
              backgroundColor: 'rgba(255,255,255,0.12)'
            }}>
              <p className="text-xs uppercase tracking-[0.22em] font-semibold" style={{ color: 'var(--muted)' }}>{t('currentSchool')}</p>
              <p className="mt-2 text-lg font-semibold drop-shadow" style={{ color: 'var(--foreground)' }}>{school.name}</p>
              <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>{t('themeSchoolImageActive')}</p>
            </div>
          </div>
        </div>

        {/* Perspectives Grid */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4 p-6 md:p-8 relative z-10">
          {perspectives.map((p) => (
            <PerspectiveCard 
              key={p.id} 
              id={p.id} 
              title={p.title} 
              image={main8Map[p.id]}
              progress={p.progress} 
              href={`/${slug}/perspective/${p.id}`} 
              code={String(p.code)} 
            />
          ))}
        </section>
      </div>

      {notifications.length > 0 ? (
        <section className="rounded-[2rem] border border-white/10 bg-white/10 p-5 backdrop-blur-xl shadow-[0_10px_60px_rgba(0,0,0,0.18)]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-sky-300">Notifications</p>
              <h2 className="mt-1 text-xl font-bold text-white">Recent updates</h2>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-1 text-sm text-white/80">
              <Bell className="h-4 w-4" />
              {notifications.length} new
            </div>
          </div>

          <div className="mt-4 grid gap-3">
            {notifications.map((notification) => (
              <button
                key={notification.id}
                type="button"
                onClick={() => {
                  const linked = notification.evaluation_id ? mySubmissions.find((item) => String(item.id) === String(notification.evaluation_id)) : null;
                  if (linked) {
                    setSelectedSubmission(linked);
                  }
                }}
                className="rounded-2xl border border-rose-400/20 bg-rose-400/10 p-4 text-left text-white transition hover:border-rose-300/40 hover:bg-rose-400/15"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">{notification.title}</p>
                    <p className="mt-1 text-sm text-white/80">{notification.body}</p>
                    {notification.reason ? <p className="mt-2 text-xs uppercase tracking-[0.22em] text-rose-200">Reason: {notification.reason}</p> : null}
                    {notification.evaluation_id ? <p className="mt-2 text-xs uppercase tracking-[0.22em] text-white/50">Click to review and edit</p> : null}
                  </div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-white/60">{new Date(notification.created_at).toLocaleDateString()}</p>
                </div>
              </button>
            ))}
          </div>
          {notificationsLoading ? <p className="mt-3 text-xs text-white/60">Loading notifications...</p> : null}
        </section>
      ) : notificationsLoading ? (
        <section className="rounded-[2rem] border border-white/10 bg-white/10 p-5 backdrop-blur-xl shadow-[0_10px_60px_rgba(0,0,0,0.18)]">
          <p className="text-sm text-white/70">Loading notifications...</p>
        </section>
      ) : null}

      {/* My submissions for the logged-in user (only visible to admins) */}
      {isAdmin ? (
        <section className="rounded-[2rem] border border-white/10 bg-white/10 p-5 backdrop-blur-xl shadow-[0_10px_60px_rgba(0,0,0,0.18)]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-sky-300">My submissions</p>
              <h2 className="mt-1 text-xl font-bold text-white">Your recent events</h2>
            </div>
          </div>

          <div className="mt-4 grid gap-3">
            {loadingSubmissions ? <p className="text-sm text-white/60">Loading...</p> : null}
            {mySubmissions.length === 0 && !loadingSubmissions ? (
              <div className="rounded-2xl border border-dashed border-white/10 bg-slate-950/50 p-4 text-sm text-slate-400">You have no submissions yet.</div>
            ) : null}

            {mySubmissions.map((s) => (
              <div key={s.id} className="rounded-2xl border border-white/10 bg-white/5 p-4 text-white flex items-start justify-between">
                <div>
                  <p className="text-sm font-semibold">{s.title}</p>
                  <p className="mt-1 text-xs text-white/80">{s.perspective_number ? `Perspective ${s.perspective_number}` : ''} · {s.status}</p>
                  {s.rejection_reason ? <p className="mt-2 text-xs text-rose-200">Rejection: {s.rejection_reason}</p> : null}
                </div>
                <div className="flex items-center gap-2">
                      {s.status === 'REJECTED' ? (
                    <>
                      <button onClick={() => openEditSubmission(s)} className="rounded-2xl bg-sky-500 px-3 py-1 text-sm font-semibold">Edit</button>
                      <button onClick={() => { void deleteSubmission(s); }} className="rounded-2xl bg-rose-500 px-3 py-1 text-sm font-semibold">Delete</button>
                    </>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}


      <Modal
        isOpen={!!selectedSubmission}
        onClose={() => setSelectedSubmission(null)}
        title={selectedSubmission ? `Edit submission: ${selectedSubmission.title || 'Untitled'}` : 'Edit submission'}
        className="max-w-2xl"
      >
        {selectedSubmission ? (
          <div className="space-y-4 text-white">
            {selectedSubmission.status === 'REJECTED' && selectedSubmission.rejection_reason ? (
              <div className="rounded-2xl border border-rose-400/30 bg-rose-400/12 p-3 text-rose-100">
                <div className="font-semibold">Rejection note</div>
                <div className="mt-1 whitespace-pre-wrap text-sm">{selectedSubmission.rejection_reason}</div>
              </div>
            ) : null}
            <div className="rounded-2xl border border-rose-400/20 bg-rose-400/10 p-4 text-sm text-rose-100">
              Rejected submissions can be updated, resubmitted, or deleted from here.
            </div>

            <label className="block">
              <span className="text-sm font-semibold">Title</span>
              <input
                value={editTitle}
                onChange={(event) => setEditTitle(event.target.value)}
                className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400"
                placeholder="Enter title"
              />
            </label>

            <label className="block">
              <span className="text-sm font-semibold">Description</span>
              <textarea
                value={editDescription}
                onChange={(event) => setEditDescription(event.target.value)}
                rows={7}
                className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400"
                placeholder="Update the submission details"
              />
            </label>

            <div className="rounded-2xl border border-white/10 bg-slate-950/50 p-4 text-sm text-slate-300">
              <p><span className="text-slate-400">Perspective:</span> {selectedSubmission.perspective_number || '—'}</p>
              <p className="mt-1"><span className="text-slate-400">Status:</span> {selectedSubmission.status}</p>
              {selectedSubmission.rejection_reason ? <p className="mt-1"><span className="text-slate-400">Rejection reason:</span> {selectedSubmission.rejection_reason}</p> : null}
            </div>

            {editNotice ? <p className="rounded-2xl border border-rose-400/30 bg-rose-400/10 p-3 text-sm text-rose-100">{editNotice}</p> : null}

            <div className="flex flex-wrap items-center justify-end gap-3">
              <button type="button" onClick={() => setSelectedSubmission(null)} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-white">
                Close
              </button>
              <button type="button" disabled={editSaving} onClick={() => { void deleteSubmission(selectedSubmission); }} className="rounded-2xl bg-rose-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                {editSaving ? 'Working...' : 'Delete'}
              </button>
              <button type="button" disabled={editSaving} onClick={() => { void saveSubmissionEdit(); }} className="rounded-2xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                {editSaving ? 'Saving...' : 'Save and resubmit'}
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </section>
  );
}
