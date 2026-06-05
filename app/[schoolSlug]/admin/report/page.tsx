import SchoolReportClient from '@/components/SchoolReportClient';

export default async function AdminReportPage({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const resolvedParams = await params;
  return <SchoolReportClient slug={resolvedParams.schoolSlug} />;
}