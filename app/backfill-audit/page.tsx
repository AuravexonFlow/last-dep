"use client";

import React, { useEffect, useState } from 'react';

type Row = Record<string, string>;

export default function BackfillAuditPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        // check admin privileges first
        const adminRes = await fetch('/api/admin/is-admin');
        const adminBody = await adminRes.json().catch(() => null);
        if (!adminRes.ok || !adminBody?.isAdmin) {
          if (mounted) setError('Forbidden: admin access required');
          return;
        }

        const res = await fetch('/api/admin/backfill-audit');
        const body = await res.json();
        if (!res.ok) throw new Error(body?.error || 'Failed to load audit');
        if (mounted) setRows(body.rows || []);
      } catch (err: any) {
        if (mounted) setError(String(err.message || err));
      }
    })();
    return () => { mounted = false; };
  }, []);

  if (error) return <div className="p-6">Error: {error}</div>;
  if (!rows) return <div className="p-6">Loading...</div>;

  if (rows.length === 0) return <div className="p-6">No audit rows found.</div>;

  const headers = Object.keys(rows[0]);

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Backfill Audit</h1>
      <p className="mb-4 text-sm text-slate-500">Rows updated by the backfill and audit export.</p>
      <div className="overflow-auto rounded border">
        <table className="min-w-full table-fixed text-sm">
          <thead className="bg-slate-100 text-left">
            <tr>
              {headers.map(h => (
                <th key={h} className="px-3 py-2 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => (
              <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                {headers.map(h => (
                  <td key={h} className="px-3 py-2 align-top break-words max-w-xs">{r[h]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
