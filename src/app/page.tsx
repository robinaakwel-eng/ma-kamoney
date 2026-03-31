'use client';

import { useMemo } from 'react';
import { useFinancials } from '@/contexts/FinancialContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Wallet, Briefcase, Sparkles, Building2, TrendingDown } from 'lucide-react';
import { useAuthContext } from '@/contexts/AuthContext';
import { DashboardCharts } from '@/components/DashboardCharts';

const formatUGX = (amount: number) => {
  if (typeof amount !== 'number' || isNaN(amount)) return `UGX 0`;
  return `UGX ${amount.toLocaleString('en-US')}`;
};

interface MetricCardProps {
  title: string;
  value: string;
  icon: React.ElementType;
  iconColor: string;
  valueColor?: string;
  /** Optional small description line below value */
  sub?: string;
}

const MetricCard = ({ title, value, icon: Icon, iconColor, valueColor = 'text-foreground', sub }: MetricCardProps) => (
  <Card className="rounded-2xl shadow-sm">
    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
      <CardTitle className="text-sm font-medium text-slate-400">{title}</CardTitle>
      <div className={`flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 ${iconColor}`}>
        <Icon className="h-4 w-4" />
      </div>
    </CardHeader>
    <CardContent>
      <div className={`text-2xl font-bold font-mono ${valueColor}`}>{value}</div>
      {sub && <p className="text-xs text-slate-500 mt-1">{sub}</p>}
    </CardContent>
  </Card>
);

export default function DashboardPage() {
  const { user } = useAuthContext();
  const {
    totalSalary,
    totalTips,
    totalBusinessRevenue,
    totalExpenses,
  } = useFinancials();

  const now = new Date();
  const monthName = now.toLocaleString('en-UG', { month: 'long' });
  const currentYear = now.getFullYear();

  // Total income = all three income streams combined (all-time)
  const totalIncome = useMemo(
    () => totalSalary + totalTips + totalBusinessRevenue,
    [totalSalary, totalTips, totalBusinessRevenue]
  );

  // Net Cash = All-time income minus all-time expenses
  const netCash = useMemo(
    () => totalIncome - totalExpenses,
    [totalIncome, totalExpenses]
  );

  if (!user) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        background: '#0f0f1a'
      }}>
        <div style={{
          width: 40, height: 40,
          border: '3px solid #333',
          borderTop: '3px solid #f7c948',
          borderRadius: '50%',
          animation: 'spin 0.8s linear infinite'
        }} />
        <style>{
          '@keyframes spin { to { transform: rotate(360deg) }}'
        }</style>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">
        Dashboard
        <span className="text-sm text-slate-400 font-normal ml-2">({monthName} {currentYear})</span>
      </h1>

      {/* 5-card income stream grid */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">

        {/* Card 1 — Net Cash (all-time income minus all-time expenses) */}
        <MetricCard
          title="Net Cash (All-Time)"
          value={formatUGX(netCash)}
          icon={Wallet}
          iconColor={netCash >= 0 ? 'text-emerald-400' : 'text-red-400'}
          valueColor={netCash >= 0 ? 'text-emerald-400' : 'text-red-400'}
          sub={`Income: ${formatUGX(totalIncome)}`}
        />

        {/* Card 2 — Salary */}
        <MetricCard
          title="Salary"
          value={formatUGX(totalSalary)}
          icon={Briefcase}
          iconColor="text-blue-400"
          sub="From salary income entries"
        />

        {/* Card 3 — Tips & Gigs */}
        <MetricCard
          title="Tips & Gigs"
          value={formatUGX(totalTips)}
          icon={Sparkles}
          iconColor="text-amber-400"
          sub="From tips & gig payouts"
        />

        {/* Card 4 — Business Revenue */}
        <MetricCard
          title="Business Revenue"
          value={formatUGX(totalBusinessRevenue)}
          icon={Building2}
          iconColor="text-purple-400"
          sub="From business income entries"
        />

        {/* Card 5 — Total Expenses */}
        <MetricCard
          title="Total Expenses"
          value={formatUGX(totalExpenses)}
          icon={TrendingDown}
          iconColor="text-rose-400"
          valueColor="text-rose-400"
          sub="All-time spending logged"
        />

      </div>

      {/* Charts — untouched */}
      <DashboardCharts />
    </div>
  );
}
