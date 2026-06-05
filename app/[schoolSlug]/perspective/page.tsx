import React from 'react'
import AllPerspectivesDashboard from '@/components/AllPerspectivesDashboard'

type Props = { params: Promise<{ schoolSlug: string }> }

export default async function PerspectivesIndexPage({ params }: Props) {
  const p = await params;
  return <AllPerspectivesDashboard schoolSlug={p.schoolSlug} />
}
