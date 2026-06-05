"use client";

import React from 'react';
import { CheckCircle, AlertTriangle, Clock } from 'lucide-react';

type Status = 'APPROVED' | 'PENDING' | 'NEEDS_REVISION';

type StatusBadgeProps = {
  status: Status;
};

const statusConfig = {
  APPROVED: {
    text: 'Approved',
    icon: CheckCircle,
    className: 'bg-green-500/10 text-green-400 border-green-500/20',
  },
  PENDING: {
    text: 'Pending',
    icon: Clock,
    className: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  },
  NEEDS_REVISION: {
    text: 'Needs Revision',
    icon: AlertTriangle,
    className: 'bg-red-500/10 text-red-400 border-red-500/20',
  },
};

export default function StatusBadge({ status }: StatusBadgeProps) {
  const config = statusConfig[status] || statusConfig.PENDING;
  const Icon = config.icon;

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${config.className}`}
    >
      <Icon size={14} />
      <span>{config.text}</span>
    </div>
  );
}
