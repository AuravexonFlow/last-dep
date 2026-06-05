"use client";

import React from 'react';

const CircularProgress = ({ progress = 0, size = 40, strokeWidth = 4 }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (progress / 100) * circumference;

  const progressColor = progress < 30 ? 'stroke-red-400' : progress < 70 ? 'stroke-yellow-400' : 'stroke-green-400';

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
      {/* Background Circle */}
      <circle
        className="stroke-slate-700"
        strokeWidth={strokeWidth}
        fill="transparent"
        r={radius}
        cx={size / 2}
        cy={size / 2}
      />
      {/* Progress Circle */}
      <circle
        className={`transition-all duration-500 ease-in-out ${progressColor}`}
        strokeWidth={strokeWidth}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        fill="transparent"
        r={radius}
        cx={size / 2}
        cy={size / 2}
      />
      {/* Text */}
      <text
        className="fill-slate-300 text-xs font-semibold"
        x="50%"
        y="50%"
        dy=".3em"
        textAnchor="middle"
        transform={`rotate(90 ${size/2} ${size/2})`}
      >
        {`${Math.round(progress)}%`}
      </text>
    </svg>
  );
};

export default CircularProgress;
