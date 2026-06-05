"use client"

import React from 'react'

type Props = React.InputHTMLAttributes<HTMLInputElement> & { className?: string }

export default function FormInput({ className = '', ...rest }: Props) {
  return (
    <input
      {...rest}
      className={`w-full px-4 py-3 rounded-xl bg-slate-800/40 border border-white/6 text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400 transition-all ${className}`}
    />
  )
}
