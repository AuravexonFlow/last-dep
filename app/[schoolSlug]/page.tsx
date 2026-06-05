import React from 'react';
import SchoolLandingClient from '@/components/SchoolLandingClient';

type Props = { params: Promise<{ schoolSlug: string }> };

export default async function SchoolLanding({ params }: Props) {
  const p = await params;
  return <SchoolLandingClient slug={p.schoolSlug} />;
}
