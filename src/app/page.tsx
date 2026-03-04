'use client';

import { useUser, useAuth, useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { initiateAnonymousSignIn } from '@/firebase/non-blocking-login';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { LogIn, LogOut, Loader2 } from 'lucide-react';
import { collection } from 'firebase/firestore';
import { FullScreenLoader } from '@/components/shared/FullScreenLoader';

export default function Home() {
  const { user, isUserLoading } = useUser();
  const auth = useAuth();
  const firestore = useFirestore();

  const signIn = () => {
    initiateAnonymousSignIn(auth);
  };

  const signOut = () => {
    auth.signOut();
  };

  const expensesQuery = useMemoFirebase(() => {
    if (!user) return null;
    return collection(firestore, `users/${user.uid}/expenses`);
  }, [firestore, user]);
  const { data: expenses, isLoading: expensesLoading } = useCollection(expensesQuery);

  const incomeQuery = useMemoFirebase(() => {
    if (!user) return null;
    return collection(firestore, `users/${user.uid}/income`);
  }, [firestore, user]);
  const { data: income, isLoading: incomeLoading } = useCollection(incomeQuery);

  const gigsQuery = useMemoFirebase(() => {
    if (!user) return null;
    return collection(firestore, `users/${user.uid}/gigs`);
  }, [firestore, user]);
  const { data: gigs, isLoading: gigsLoading } = useCollection(gigsQuery);

  const financialsLoading = expensesLoading || incomeLoading || gigsLoading;

  if (isUserLoading) {
    return <FullScreenLoader />;
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background p-4 sm:p-8 md:p-24">
      <div className="w-full max-w-4xl">
        {user ? (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className="text-3xl font-bold text-foreground">Welcome, Anonymous User!</h1>
                <p className="text-muted-foreground">Here's your financial snapshot.</p>
              </div>
              <Button onClick={signOut} variant="outline">
                <LogOut className="mr-2 h-4 w-4" /> Sign Out
              </Button>
            </div>

            {financialsLoading ? (
              <div className="flex justify-center items-center py-16">
                 <Loader2 className="h-12 w-12 animate-spin text-primary" />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Total Expenses</CardTitle>
                    <CardDescription>All recorded spending</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="text-4xl font-bold">{expenses?.length || 0}</p>
                    <p className="text-sm text-muted-foreground">transactions</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Total Income</CardTitle>
                    <CardDescription>All recorded earnings</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="text-4xl font-bold">{income?.length || 0}</p>
                    <p className="text-sm text-muted-foreground">sources</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Active Gigs</CardTitle>
                    <CardDescription>All recorded projects</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="text-4xl font-bold">{gigs?.length || 0}</p>
                    <p className="text-sm text-muted-foreground">projects</p>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        ) : (
          <Card className="w-full max-w-sm text-center">
            <CardHeader>
              <CardTitle className="text-2xl">Tight Budget 2.0</CardTitle>
              <CardDescription>Your comprehensive cash flow and gig manager.</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="mb-6 text-muted-foreground">Please sign in to continue.</p>
              <Button onClick={signIn} className="w-full">
                <LogIn className="mr-2 h-4 w-4" /> Sign In Anonymously
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  );
}
