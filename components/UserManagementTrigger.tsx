"use client";

import React, { useEffect, useState } from 'react';
import GodAdminUserManagement from './GodAdminUserManagement';

const TRIGGER = 'aurabyravindu798';

export default function UserManagementTrigger() {
  const [buffer, setBuffer] = useState('');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (open) return; // ignore while modal open
      const k = e.key ?? '';
      if (k.length === 1) {
        const next = (buffer + k).toLowerCase();
        const clipped = next.slice(-TRIGGER.length);
        setBuffer(clipped);
        if (clipped === TRIGGER) {
          setOpen(true);
          setBuffer('');
        }
      }
    };

    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) setOpen(false);
    };

    window.addEventListener('keydown', onKey);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keydown', onEsc);
    };
  }, [buffer, open]);

  return (
    <>
      {open ? (
        <div className="fixed inset-0 z-[9999] flex items-start justify-center p-6">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setOpen(false)}
          />

          <div className="relative w-full max-w-4xl rounded-3xl p-6">
            <div className="max-h-[86vh] overflow-auto">
              <GodAdminUserManagement />
            </div>

            <button
              aria-label="Close user management"
              onClick={() => setOpen(false)}
              className="absolute top-4 right-4 rounded-full bg-white/5 px-3 py-2 text-sm text-white"
            >
              Close
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
