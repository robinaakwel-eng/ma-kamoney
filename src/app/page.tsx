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
  
  // Time-aware factory and filter setup
  const createMonthFilter = (month: number, year: number) => (isoDate: string) => {
    const d = new Date(isoDate);
    return d.getMonth() === month && d.getFullYear() === year;
  };
  
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const isCurrentMonth = useMemo(() => createMonthFilter(currentMonth, currentYear), [currentMonth, currentYear]);
  const monthName = now.toLocaleString('en-UG', { month: 'long' });

  // Monthly Metrics for Cards
  const monthlyIncome = useMemo(() => income?.filter(item => isCurrentMonth(item.date)).reduce((sum, item) => sum + item.amount, 0) ?? 0, [income, isCurrentMonth]);
  const monthlyExpenses = useMemo(() => expenses?.filter(item => isCurrentMonth(item.date)).reduce((sum, item) => sum + item.amount, 0) ?? 0, [expenses, isCurrentMonth]);

  // All-time Metrics for Net Cash Flow (as per instructions)
  const allTimeIncome = useMemo(() => income?.reduce((sum, item) => sum + item.amount, 0) ?? 0, [income]);
  const allTimeExpenses = useMemo(() => expenses?.reduce((sum, item) => sum + item.amount, 0) ?? 0, [expenses]);
  const netCashFlow = useMemo(() => allTimeIncome - allTimeExpenses, [allTimeIncome, allTimeExpenses]);
  
  // Time-aware list of recent expenses
  const recentExpenses = useMemo(() => expenses?.filter(e => isCurrentMonth(e.date)).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 5) ?? [], [expenses, isCurrentMonth]);
  
  // All-time list of unpaid gigs
  const unpaidGigs = useMemo(() => gigs?.filter(g => !g.isFaulted && g.status !== 'paid' && g.remainingBalance > 0) ?? [], [gigs]);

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
      <h1 className="text-3xl font-bold tracking-tight">
        Dashboard
        <span className="text-sm text-slate-400 font-normal ml-2">({monthName} {currentYear})</span>
      </h1>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard title="Net Cash (All-Time)" value={formatUGX(netCashFlow)} icon={Wallet} iconColor="text-purple-500" />
        <MetricCard title="Realized Income (This Month)" value={formatUGX(monthlyIncome)} icon={TrendingUp} iconColor="text-green-500" />
        <MetricCard title="Total Spend (This Month)" value={formatUGX(monthlyExpenses)} icon={TrendingDown} iconColor="text-red-500" />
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
            <CardTitle>Recent Outflows (This Month)</CardTitle>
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
              <p className="text-sm italic text-muted-foreground">No recent expenses recorded in {monthName}.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
