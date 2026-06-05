"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Props = {
  roles: string[];
};

export default function RoleAssignmentForm({ roles }: Props) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [role, setRole] = useState(roles[0] || 'PRINCIPAL');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setMessage(null);
    setError(null);

    const payload = { userId: identifier.trim(), role };

    const response = await fetch('/api/admin/users/role', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await response.json().catch(() => null);

    setLoading(false);

    if (!response.ok) {
      setError(data?.error || 'Failed to update role');
      return;
    }

    setMessage(`Updated ${data?.data?.email || identifier} to ${role}`);
    setIdentifier('');
    router.refresh();
  };

  return (
    <div className="rounded-3xl border border-white/70 bg-white/80 p-6 shadow-sm">
      <h2 className="text-xl font-bold text-slate-800">Assign Role</h2>
      <p className="mt-1 text-sm text-slate-500">Updates `user_profiles.role` and Supabase `app_metadata.role`.</p>

      <form onSubmit={submit} className="mt-5 space-y-4">
        <label className="block">
          <span className="text-sm font-semibold text-slate-700">User ID</span>
          <input
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            type="text"
            placeholder="paste user UUID from the admin profile panel"
            className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-blue-400"
            required
          />
        </label>

        <label className="block">
          <span className="text-sm font-semibold text-slate-700">Role</span>
          <select
            value={role}
            onChange={(event) => setRole(event.target.value)}
            className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-blue-400"
          >
            {roles.map((roleName) => (
              <option key={roleName} value={roleName}>
                {roleName}
              </option>
            ))}
          </select>
        </label>

        {error && <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {message && <p className="rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-700">{message}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-2xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? 'Updating...' : 'Update Role'}
        </button>
      </form>
    </div>
  );
}
