"use client";

import React, { Fragment } from 'react';
import { X } from 'lucide-react';

type ModalProps = {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  hideHeader?: boolean;
  className?: string;
};
export default function Modal({ isOpen, onClose, title, children, hideHeader, className }: ModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto bg-black/60 px-4 pt-24 pb-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`relative w-full max-w-lg max-h-[calc(100vh-7rem)] overflow-y-auto rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-xl ${className || ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        {!hideHeader ? (
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold text-white">{title}</h3>
            <button
              onClick={onClose}
              className="rounded-full p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <X size={20} />
            </button>
          </div>
        ) : null}

        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}
