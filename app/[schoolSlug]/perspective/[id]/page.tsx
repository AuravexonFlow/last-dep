import React from 'react';
import PerspectivePageClient from '@/components/PerspectivePageClient';

type Props = { params: Promise<{ schoolSlug: string; id: string }> };

export default async function PerspectivePage({ params }: Props) {
  const p = await params;
  const id = Number(p.id);
  return <PerspectivePageClient id={id} schoolSlug={p.schoolSlug} />;
}
