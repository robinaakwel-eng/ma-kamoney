'use client';

import { useMemo } from 'react';
import { useFinancials } from '@/contexts/FinancialContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { TrendingUp, TrendingDown, Clock, Wallet, LogIn, Loader2, User as UserIcon } from 'lucide-react';
import { useAuthContext } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { DashboardCharts } from '@/components/DashboardCharts';

const formatUGX = (amount: number) => {
  if (typeof amount !== 'number') return `UGX 0`;
  return `UGX ${amount.toLocaleString('en-US')}`;
};

const formatDate = (iso: string) => {
  if (!iso || typeof iso !== 'string') return '';
  try {
    return new Date(iso).toLocaleDateString("en-UG", { day: "numeric", month: "short", year: "numeric" });
  } catch (e) {
    return '';
  }
};

interface MetricCardProps {
  title: string;
  value: string;
  icon: React.ElementType;
  iconColor: string;
}

const MetricCard = ({ title, value, icon: Icon, iconColor }: MetricCardProps) => (
  <Card className="rounded-2xl shadow-sm">
    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
      <CardTitle className="text-sm font-medium">{title}</CardTitle>
      <Icon className={`h-4 w-4 ${iconColor}`} />
    </CardHeader>
    <CardContent>
      <div className="text-2xl font-bold">{value}</div>
    </CardContent>
  </Card>
);

export default function DashboardPage() {
  const { user, signInWithGoogle, signInAnonymously, isSigningIn } = useAuthContext();
  const { expenses, income, gigs, pendingReceivables } = useFinancials();

  const totalIncome = useMemo(() => income?.reduce((sum, item) => sum + item.amount, 0) ?? 0, [income]);
  const totalExpenses = useMemo(() => expenses?.reduce((sum, item) => sum + item.amount, 0) ?? 0, [expenses]);
  const netCashFlow = useMemo(() => totalIncome - totalExpenses, [totalIncome, totalExpenses]);

  const unpaidGigs = useMemo(() => gigs?.filter(g => !g.isFaulted && g.status !== 'paid' && g.remainingBalance > 0) ?? [], [gigs]);
  
  const recentExpenses = useMemo(() => expenses?.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 5) ?? [], [expenses]);

  if (!user) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center p-4 sm:p-8 md:p-24">
        <Card className="w-full max-w-sm text-center">
          <CardHeader>
            <CardTitle className="text-2xl">Tight Budget 2.0</CardTitle>
            <CardDescription>Your comprehensive cash flow and gig manager.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-muted-foreground">Please sign in to continue.</p>
            <Button onClick={signInWithGoogle} disabled={isSigningIn} className="w-full">
              {isSigningIn ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Please wait...
                </>
              ) : (
                <>
                  <LogIn className="mr-2 h-4 w-4" />
                  Sign In With Google
                </>
              )}
            </Button>
            <Button variant="outline" onClick={signInAnonymously} disabled={isSigningIn} className="w-full">
              {isSigningIn ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Please wait...
                </>
              ) : (
                <>
                  <UserIcon className="mr-2 h-4 w-4" />
                  Continue as Guest
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard title="Net Cash" value={formatUGX(netCashFlow)} icon={Wallet} iconColor="text-purple-500" />
        <MetricCard title="Realized Income" value={formatUGX(totalIncome)} icon={TrendingUp} iconColor="text-green-500" />
        <MetricCard title="Total Spend" value={formatUGX(totalExpenses)} icon={TrendingDown} iconColor="text-red-500" />
        <MetricCard title="Pending Receivables" value={formatUGX(pendingReceivables)} icon={Clock} iconColor="text-orange-500" />
      </div>

      <DashboardCharts />

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle>Action Required: Unpaid Gigs</CardTitle>
          </CardHeader>
          <CardContent>
            {unpaidGigs.length > 0 ? (
              <ul className="space-y-4">
                {unpaidGigs.map(gig => (
                  <li key={gig.id} className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold">{gig.clientName}</p>
                      <p className="text-sm text-muted-foreground">
                        {gig.description && `${gig.description} • `}Due: {formatDate(gig.dueDate)}
                      </p>
                    </div>
                    <p className="font-semibold">{formatUGX(gig.remainingBalance)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm italic text-muted-foreground">All gigs paid up. Go hunt!</p>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle>Recent Outflows</CardTitle>
          </CardHeader>
          <CardContent>
            {recentExpenses.length > 0 ? (
            <ul className="space-y-4">
              {recentExpenses.map(expense => (
                <li key={expense.id} className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold">{expense.category}</p>
                    <p className="text-sm text-muted-foreground">{format(new Date(expense.date), 'PPP')}</p>
                  </div>
                  <p className="font-semibold">{formatUGX(expense.amount)}</p>
                </li>
              ))}
            </ul>
             ) : (
              <p className="text-sm italic text-muted-foreground">No recent expenses recorded.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
