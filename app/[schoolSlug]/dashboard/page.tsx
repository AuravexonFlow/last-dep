import { redirect } from 'next/navigation';

export default async function DashboardPage({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const resolvedParams = await params;
  const { schoolSlug } = resolvedParams;
  redirect(`/${schoolSlug}`);
}