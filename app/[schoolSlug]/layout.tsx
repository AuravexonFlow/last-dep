import Image from 'next/image';
import Navbar from '@/components/Navbar';
import React from 'react';
import ginthotaMainPlaceholder from '../../scr/ginthota-mv-mainplaceholder.jpg';

export default async function SchoolLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ schoolSlug: string }>;
}) {
  const { schoolSlug } = await params;
  const normalizedSlug = schoolSlug.toLowerCase().replace(/[^a-z0-9]/g, '');
  const schoolBackground = normalizedSlug.includes('ginthota') ? ginthotaMainPlaceholder : null;

  return (
    <div className="relative min-h-screen flex flex-col" style={{ backgroundColor: 'var(--background)', color: 'var(--foreground)' }}>
      {schoolBackground ? (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <Image
            src={schoolBackground}
            alt=""
            fill
            aria-hidden
            className="object-cover"
            style={{ opacity: 'var(--hero-img-opacity)' }}
          />
          <div className="absolute inset-0 backdrop-blur-md bg-white/60 dark:bg-black/40" />
        </div>
      ) : null}
      <Navbar schoolSlug={schoolSlug} />
      <main className="relative z-10 flex-grow p-6 md:p-8">
        <div className="mx-auto max-w-7xl">
            {children}
        </div>
      </main>
    </div>
  );
}
