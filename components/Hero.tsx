import React from 'react';
import Image, { StaticImageData } from 'next/image';

type Props = {
  title: string;
  subtitle?: string;
  image?: string | StaticImageData;
};

export default function Hero({ title, subtitle, image }: Props) {
  return (
    <header className="relative rounded-2xl overflow-hidden shadow-lg w-full">
      <div className="relative h-64 w-full" style={{ backgroundColor: 'var(--card-bg)' }}>
        {image ? (
          <Image src={image} alt={title} fill className="object-cover" style={{ opacity: 'var(--hero-img-opacity)' }} />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-indigo-700 to-slate-900" />
        )}
        <div className="absolute inset-0" style={{ backgroundColor: 'var(--hero-overlay)' }} />
        <div className="absolute inset-0 bg-gradient-to-tr from-slate-950/20 via-transparent to-white/5" />
        <div className="absolute inset-x-0 bottom-0 p-6" style={{ background: 'var(--hero-text-protection)', color: 'var(--foreground)' }}>
          <h1 className="text-2xl font-bold dark:drop-shadow-md">{title}</h1>
          {subtitle && <p className="text-sm mt-1 opacity-90">{subtitle}</p>}
        </div>
      </div>
    </header>
  );
}
