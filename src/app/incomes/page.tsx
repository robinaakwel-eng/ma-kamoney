'use client';

import { useAuthContext } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FullScreenLoader } from '@/components/shared/FullScreenLoader';
import { Wallet } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function IncomesPage() {
  const { user, isLoading } = useAuthContext();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/'); // Redirect to login if not authenticated
    }
  }, [user, isLoading, router]);

  if (isLoading || !user) {
    return <FullScreenLoader />;
  }

  return (
    <main className="p-4 sm:p-6 flex justify-center items-start pt-16">
      <Card className="max-w-xl w-full text-center shadow-lg">
        <CardHeader className="items-center">
          <div className="mx-auto bg-primary text-primary-foreground rounded-full h-16 w-16 flex items-center justify-center mb-4">
              <Wallet className="h-8 w-8" />
          </div>
          <CardTitle className="text-2xl">Income Streams</CardTitle>
          <CardDescription>
            A dedicated space to track all your income sources is coming soon.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            This section will provide detailed analytics and management tools for your various income streams, from gig payouts to salaries and more. Stay tuned!
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
