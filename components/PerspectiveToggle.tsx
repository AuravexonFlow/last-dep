"use client";
import React from 'react';
import { ToggleLeft } from 'lucide-react';

type Props = {
  mode: 'events' | 'analysis';
  onToggle: () => void;
};

export default function PerspectiveToggle({ mode, onToggle }: Props) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-sm text-white/80">{mode === 'events' ? 'Event View' : 'Analytical Mode'}</span>
      <button onClick={onToggle} className="p-2 rounded-md bg-white/6 hover:bg-white/10">
        <ToggleLeft className="text-white/80" />
      </button>
    </div>
  );
}
