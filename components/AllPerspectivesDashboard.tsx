"use client";

import React from 'react';
import SectionMetricsPanel from './SectionMetricsPanel';
import { getPerspective } from './MockData';
import { ResponsiveContainer, BarChart, CartesianGrid, XAxis, YAxis, Tooltip, Bar, ReferenceLine, Cell } from 'recharts'

const TOP_LEVEL_IDS = [1, 13, 27, 36, 43, 53, 63, 72];

export default function AllPerspectivesDashboard({ schoolSlug }: { schoolSlug?: string }) {
  return (
    <main className="min-h-screen p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="flex items-start justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-sky-300/80">All perspectives</p>
            <h1 className="mt-1 text-2xl font-semibold text-white">Section analytics — main perspectives</h1>
            <p className="mt-2 text-sm text-slate-300">Graphs are rendered per the evaluation metrics (see book reference in the repo).</p>
          </div>
        </header>

        {/* Aggregated 8-perspective growth chart */}
        <div className="rounded-2xl border border-white/8 bg-white/4 p-4">
          <h3 className="text-lg font-semibold text-white mb-3">8-Perspective Growth Overview</h3>
          <div style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={TOP_LEVEL_IDS.map(id => ({ code: getPerspective(id)?.code || String(id), title: getPerspective(id)?.title || `P${id}`, value: getPerspective(id)?.progress || 0 }))} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="4 4" stroke="rgba(148, 163, 184, 0.12)" />
                <XAxis dataKey="code" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                <YAxis tick={{ fill: '#cbd5e1', fontSize: 12 }} domain={[0, 100]} />
                <Tooltip />
                <ReferenceLine y={Math.round(TOP_LEVEL_IDS.reduce((s,id)=>s + (getPerspective(id)?.progress||0),0) / TOP_LEVEL_IDS.length)} stroke="#f59e0b" strokeDasharray="6 6" />
                <Bar dataKey="value" name="Progress %" radius={[8,8,0,0]}>
                  {TOP_LEVEL_IDS.map(id => (
                    <Cell key={id} fill={getPerspective(id) && getPerspective(id)!.progress >= 75 ? '#38bdf8' : getPerspective(id)!.progress >= 60 ? '#60a5fa' : getPerspective(id)!.progress >=45 ? '#f59e0b' : '#f97316'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {TOP_LEVEL_IDS.map((pid) => {
            const p = getPerspective(pid) || { id: pid, title: `Perspective ${pid}` };
            return (
              <div key={pid} className="rounded-2xl border border-white/8 bg-white/4 p-4">
                <h2 className="text-lg font-semibold text-white mb-3">{p.title}</h2>
                <SectionMetricsPanel perspectiveId={pid} schoolSlug={schoolSlug} />
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}
