'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthContext } from '@/contexts/AuthContext';
import { DataEntryTabs } from '@/components/forms/DataEntryTabs';
import { FullScreenLoader } from '@/components/shared/FullScreenLoader';

export default function CashFlowPage() {
  const { user, isLoading } = useAuthContext();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/');
    }
  }, [isLoading, user, router]);

  if (isLoading || !user) {
    return <FullScreenLoader />;
  }

  return (
    <main className="p-4 sm:p-6 space-y-8">
      <DataEntryTabs />
    </main>
  );
}
