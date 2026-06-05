"use client";

import React, { useEffect, useMemo, useState } from 'react';

type AdminUser = {
  id: string;
  email: string | null;
  displayName: string;
  roles: string[];
  schoolId: string | null;
  createdAt: string;
  lastSignInAt: string | null;
};

export default function GodAdminUserManagement() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [useMaster, setUseMaster] = useState(false);
  const [masterEmail, setMasterEmail] = useState(process.env.NEXT_PUBLIC_MASTER_ADMIN_EMAIL || 'auravexonflow@gmail.com');
  const [masterPassword, setMasterPassword] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  type Audit = { id: string; created_at: string; action: string; target_user_id: string; performed_by?: string | null; details?: unknown };
  const [audits, setAudits] = useState<Audit[]>([]);
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedUser = useMemo(() => users.find((user) => user.id === selectedUserId) || null, [users, selectedUserId]);

  useEffect(() => {
    if (!selectedUser) return;
    // Defer setting multiple form fields to avoid synchronous setState inside the load effect
    const t = setTimeout(() => {
      setEmail(selectedUser.email || '');
      setDisplayName(selectedUser.displayName || '');
      setPassword('');
      setConfirmPassword('');
      setMessage(null);
      setError(null);
    }, 0);

    return () => clearTimeout(t);
  }, [selectedUser]);

  const selectUser = (user: AdminUser) => {
    setSelectedUserId(user.id);
    setEmail(user.email || '');
    setDisplayName(user.displayName || '');
    setPassword('');
    setConfirmPassword('');
    setMessage(null);
    setError(null);
  };

  useEffect(() => {
    const controller = new AbortController();

    (async () => {
      setLoading(true);
      setError(null);
      try {
        if (!useMaster) {
          const response = await fetch('/api/admin/users', { signal: controller.signal });
          const payload = await response.json().catch(() => null);
          if (!response.ok) {
            // if not authorized, fall back to needing master login
            if (response.status === 401 || response.status === 403) {
              setUseMaster(true);
            } else {
              throw new Error(payload?.error || 'Failed to load users');
            }
          } else {
            const nextUsers = Array.isArray(payload?.users) ? payload.users : [];
            setUsers(nextUsers);

            if (!selectedUserId && nextUsers.length) setSelectedUserId(nextUsers[0].id);
          }

          // also try to load audits (admin session)
          try {
            const auditRes = await fetch('/api/admin/audit', { signal: controller.signal });
            const auditPayload = await auditRes.json().catch(() => null);
            if (auditRes.ok && Array.isArray(auditPayload?.audits)) setAudits(auditPayload.audits);
          } catch (e) {
            // ignore
          }
        } else {
          const response = await fetch('/api/admin/user-management', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'list', masterEmail, masterPassword }),
            signal: controller.signal,
          });
          const payload = await response.json().catch(() => null);
          if (!response.ok) throw new Error(payload?.error || 'Failed to load users via master login');
          const nextUsers = Array.isArray(payload?.users) ? payload.users : [];
          setUsers(nextUsers);
          if (!selectedUserId && nextUsers.length) setSelectedUserId(nextUsers[0].id);

          // fetch audits via master proxy
          try {
            const auditRes = await fetch('/api/admin/audit', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ masterEmail, masterPassword }),
              signal: controller.signal,
            });
            const auditPayload = await auditRes.json().catch(() => null);
            if (auditRes.ok && Array.isArray(auditPayload?.audits)) setAudits(auditPayload.audits);
          } catch (e) {
            // ignore
          }
        }
      } catch (fetchError) {
        setError(fetchError instanceof Error ? fetchError.message : 'Failed to load users');
      } finally {
        setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [selectedUserId, useMaster, masterEmail, masterPassword]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!selectedUser) {
      setError('Select a user first');
      return;
    }

    if (password && password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      let response: Response;
      if (!useMaster) {
        response = await fetch('/api/admin/users', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: selectedUser.id,
            email: email.trim(),
            displayName: displayName.trim(),
            password: password.trim() || undefined,
          }),
        });
      } else {
        response = await fetch('/api/admin/user-management', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'update',
            masterEmail,
            masterPassword,
            userId: selectedUser.id,
            email: email.trim(),
            displayName: displayName.trim(),
            password: password.trim() || undefined,
          }),
        });
      }

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error || 'Failed to save user');
      }

      setMessage('User details updated securely. Password is never displayed.');
      setPassword('');
      setConfirmPassword('');
      // refresh
      if (!useMaster) {
        const refresh = await fetch('/api/admin/users');
        const refreshPayload = await refresh.json().catch(() => null);
        if (refresh.ok && Array.isArray(refreshPayload?.users)) setUsers(refreshPayload.users);
      } else {
        const refresh = await fetch('/api/admin/user-management', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'list', masterEmail, masterPassword }),
        });
        const refreshPayload = await refresh.json().catch(() => null);
        if (refresh.ok && Array.isArray(refreshPayload?.users)) setUsers(refreshPayload.users);

        // refresh audits too
        try {
          const auditRes = await fetch('/api/admin/audit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ masterEmail, masterPassword }),
          });
          const auditPayload = await auditRes.json().catch(() => null);
          if (auditRes.ok && Array.isArray(auditPayload?.audits)) setAudits(auditPayload.audits);
        } catch (e) {
          // ignore
        }
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Failed to save user');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-3xl border border-white/10 bg-slate-950/60 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.35)] text-slate-100">
      <div className="mb-4 flex items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={useMaster} onChange={(e) => setUseMaster(e.target.checked)} className="h-4 w-4" />
          <span className="text-sm text-slate-300">Use master login</span>
        </label>

        {useMaster ? (
          <div className="flex items-center gap-2">
            <input value={masterEmail} onChange={(e) => setMasterEmail(e.target.value)} className="rounded px-2 py-1 text-sm text-black" />
            <input type="password" placeholder="Master password" value={masterPassword} onChange={(e) => setMasterPassword(e.target.value)} className="rounded px-2 py-1 text-sm text-black" />
            <button
              onClick={() => {
                // trigger a reload by toggling selectedUserId
                setLoading(true);
                setUsers([]);
                setSelectedUserId('');
                setTimeout(() => setLoading(false), 300);
              }}
              className="rounded bg-sky-500 px-3 py-1 text-sm text-white"
            >
              Unlock
            </button>
          </div>
        ) : null}
      </div>
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.28em] text-sky-300/80">Secret admin control room</p>
          <h2 className="mt-1 text-2xl font-semibold text-white">User management</h2>
          <p className="mt-2 text-sm text-slate-300">Update the username, display name, and password for privileged accounts. Passwords are reset only; they are never shown back.</p>
        </div>
        <div className="rounded-2xl border border-amber-400/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
          Current passwords cannot be retrieved from the database in a secure design.
        </div>
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-300">Accounts</h3>
            {loading ? <span className="text-xs text-slate-400">Loading…</span> : <span className="text-xs text-slate-400">{users.length} users</span>}
          </div>

          <div className="mt-4 max-h-[520px] space-y-2 overflow-auto pr-1">
            {users.map((user) => {
              const active = user.id === selectedUserId;
              return (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => selectUser(user)}
                  className={`w-full rounded-2xl border px-4 py-3 text-left transition ${active ? 'border-sky-400/50 bg-sky-500/10' : 'border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/10'}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{user.displayName || user.email || user.id}</p>
                      <p className="truncate text-xs text-slate-400">{user.email || 'No email set'}</p>
                    </div>
                    <span className="rounded-full border border-white/10 px-2 py-1 text-[10px] uppercase tracking-[0.2em] text-slate-300">
                      {user.roles[0] || 'NO_ROLE'}
                    </span>
                  </div>
                  <div className="mt-2 text-xs text-slate-400">
                    Last sign-in: {user.lastSignInAt ? new Date(user.lastSignInAt).toLocaleString() : 'never'}
                  </div>
                </button>
              );
            })}
            {!users.length && !loading ? <div className="rounded-2xl border border-dashed border-white/10 p-4 text-sm text-slate-400">No users found.</div> : null}
          </div>
        </div>

        <form onSubmit={submit} className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <h3 className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-300">Edit selected user</h3>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Username / email</span>
              <input
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                type="email"
                required
                className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Display name</span>
              <input
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                type="text"
                className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">New password</span>
              <input
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                type="password"
                placeholder="Leave blank to keep current password"
                className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Confirm password</span>
              <input
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                type="password"
                placeholder="Repeat new password"
                className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400"
              />
            </label>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-3">
              <p className="text-[10px] uppercase tracking-[0.22em] text-slate-500">Selected user</p>
              <p className="mt-1 text-sm font-semibold text-white">{selectedUser?.displayName || selectedUser?.email || 'None'}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-3">
              <p className="text-[10px] uppercase tracking-[0.22em] text-slate-500">Role</p>
              <p className="mt-1 text-sm font-semibold text-white">{selectedUser?.roles[0] || '—'}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-3">
              <p className="text-[10px] uppercase tracking-[0.22em] text-slate-500">Password</p>
              <p className="mt-1 text-sm font-semibold text-white">Reset only</p>
            </div>
          </div>

          {error ? <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">{error}</div> : null}
          {message ? <div className="mt-4 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">{message}</div> : null}

          <button
            type="submit"
            disabled={saving || !selectedUser}
            className="mt-5 w-full rounded-2xl bg-sky-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? 'Saving secure changes…' : 'Save username, display name, and password'}
          </button>
        </form>
      </div>

      <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-4">
        <h3 className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-300">Recent admin audit</h3>
        <div className="mt-3 max-h-48 overflow-auto text-sm text-slate-300">
          {audits.length ? (
            audits.map((a) => (
              <div key={a.id} className="mb-3 rounded-2xl border border-white/5 bg-slate-950/40 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs text-slate-400">{new Date(a.created_at).toLocaleString()}</div>
                    <div className="truncate text-sm text-white">{a.action} — target: {a.target_user_id}</div>
                  </div>
                  <div className="ml-2 text-xs text-slate-400">by: {a.performed_by || 'master'}</div>
                </div>
                <div className="mt-2 text-xs text-slate-400">{JSON.stringify(a.details)}</div>
              </div>
            ))
          ) : (
            <div className="text-sm text-slate-400">No recent admin activity found.</div>
          )}
        </div>
      </div>
    </div>
  );
}