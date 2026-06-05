'use client';

import React, { useEffect, useState } from 'react';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Tooltip } from 'recharts';
import { bandForValue } from './utils/qualityBands'

// In a real scenario, these 'score' values will be calculated from your Supabase 'scores' table
export type RadarDatum = { subject: string; score: number; fullMark?: number };

const mockPerformanceData: RadarDatum[] = [
  { subject: 'Student Achievement', score: 85, fullMark: 100 },
  { subject: 'Teaching & Eval', score: 65, fullMark: 100 },
  { subject: 'Curriculum', score: 90, fullMark: 100 },
  { subject: 'Co-curricular', score: 45, fullMark: 100 },
  { subject: 'Student Welfare', score: 70, fullMark: 100 },
  { subject: 'Leadership', score: 80, fullMark: 100 },
  { subject: 'Physical Resources', score: 55, fullMark: 100 },
  { subject: 'School & Community', score: 75, fullMark: 100 },
];

export default function PerformanceRadar({ data, compact }: { data?: RadarDatum[]; compact?: boolean }) {
  const chartData = data && data.length ? data : mockPerformanceData;
  const containerClass = compact ? 'w-full h-44' : 'w-full h-80';
  const [mounted, setMounted] = useState(false);
  useEffect(() => { requestAnimationFrame(() => setMounted(true)); }, []);

  if (!mounted) {
    return <div className={`${containerClass} rounded-3xl bg-white/6`} />;
  }

  const avg = Math.round(chartData.reduce((s, d) => s + (d.score || 0), 0) / chartData.length || 0)
  const band = bandForValue(avg)

  return (
    <div className={`${containerClass} bg-white/40 backdrop-blur-md rounded-3xl p-4 border border-white/80 shadow-sm`}>
      {!compact && <h3 className="text-slate-700 font-bold mb-2 ml-4">Overall Performance Profile</h3>}
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="70%" data={chartData}>
          <PolarGrid strokeOpacity={0.2} />
          <PolarAngleAxis 
            dataKey="subject" 
            tick={{ fill: '#475569', fontSize: 11, fontWeight: 600 }} 
          />
          <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
          <Tooltip 
            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
          />
          <Radar 
            name="School Score" 
            dataKey="score" 
            stroke={band.color} 
            strokeWidth={2}
            fill={band.color} 
            fillOpacity={0.28} 
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
