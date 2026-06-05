import ProcessReportClient from '@/components/ProcessReportClient';

export default async function SchoolReportPage({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const { schoolSlug } = await params;
  return <ProcessReportClient slug={schoolSlug} />;
}
