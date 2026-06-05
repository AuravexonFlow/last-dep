import SchoolAdminClient from '@/components/SchoolAdminClient';

export default async function AdminPage({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const p = await params;
  return <SchoolAdminClient slug={p.schoolSlug} />;
}
