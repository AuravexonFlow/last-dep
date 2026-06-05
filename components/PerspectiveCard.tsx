"use client";

import React from 'react';
import Image, { StaticImageData } from 'next/image';
import { BarChart } from 'lucide-react';
import { useRouter } from 'next/navigation';

type Props = {
  id: number;
  title: string;
  image?: string | StaticImageData;
  progress?: number;
  href?: string;
  code?: string;
};

export default function PerspectiveCard({ id, title, image, progress = 0, href, code }: Props) {
  const router = useRouter();

  function onActivateMouse(e: React.MouseEvent) {
    e.preventDefault();
    try {
      if (image) {
        const imgSrc = typeof image === 'string' ? image : (image as StaticImageData).src;
        sessionStorage.setItem('transitionImage', imgSrc);
      }
      sessionStorage.setItem('transitionTitle', title);
    } catch {}
    if (href) router.push(href);
  }

  function onActivateKeyboard(e: React.KeyboardEvent) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    try {
      if (image) {
        const imgSrc = typeof image === 'string' ? image : (image as StaticImageData).src;
        sessionStorage.setItem('transitionImage', imgSrc);
      }
      sessionStorage.setItem('transitionTitle', title);
    } catch {}
    if (href) router.push(href);
  }

  const fallbackImage = `/persp-${id}.svg`;

  return (
    <a
      href={href || '#'}
      onClick={onActivateMouse}
      role="button"
      aria-label={`Open ${title}`}
      className="group block rounded-2xl overflow-hidden shadow-[0_20px_60px_rgba(15,23,42,0.35)] ring-1 ring-white/10 relative focus:outline-none focus:ring-2 focus:ring-sky-400"
      tabIndex={0}
      onKeyDown={onActivateKeyboard}
    >
      <div className="relative h-40 w-full bg-slate-800/40">
        {image || fallbackImage ? (
          <Image src={image || fallbackImage} alt={title} fill className="object-cover" style={{ opacity: 'var(--card-img-opacity)' }} />
        ) : (
          <div className="h-full w-full flex items-center justify-center text-white/60 bg-gradient-to-br from-slate-700 to-slate-900">{title}</div>
        )}
        <div className="absolute inset-0" style={{ backgroundColor: 'var(--card-img-overlay)' }} />
      </div>

      <div className="p-4" style={{ backgroundColor: 'var(--card-bg)', color: 'var(--foreground)' }}>
        <div className="flex items-center justify-between">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold truncate" style={{ color: 'var(--foreground)' }}>{title}</h3>
            {code ? <div className="text-xs mt-1" style={{ color: 'var(--muted)' }}>{code}</div> : null}
          </div>
          <BarChart style={{ color: 'var(--muted)' }} aria-hidden />
        </div>

        <div className="mt-3 h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--nav-border)' }}>
          <div className="h-full" style={{ backgroundColor: 'var(--accent)', width: `${Math.min(100, Math.max(0, progress))}%` }} aria-hidden />
        </div>
      </div>
    </a>
  );
}
