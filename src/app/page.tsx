'use client';

import { useMemo } from 'react';
import { useFinancials } from '@/contexts/FinancialContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { TrendingUp, TrendingDown, Clock, Wallet } from 'lucide-react';
import { useAuthContext } from '@/contexts/AuthContext';
import { DashboardCharts } from '@/components/DashboardCharts';

const formatUGX = (amount: number) => {
  if (typeof amount !== 'number') return `UGX 0`;
  return `UGX ${amount.toLocaleString('en-US')}`;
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
  const { user } = useAuthContext();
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
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard title="Net Cash (All-Time)" value={formatUGX(netCashFlow)} icon={Wallet} iconColor="text-purple-500" />
        <MetricCard title="Realized Income (This Month)" value={formatUGX(monthlyIncome)} icon={TrendingUp} iconColor="text-green-500" />
        <MetricCard title="Total Spend (This Month)" value={formatUGX(monthlyExpenses)} icon={TrendingDown} iconColor="text-red-500" />
        <MetricCard title="Pending Receivables" value={formatUGX(pendingReceivables)} icon={Clock} iconColor="text-orange-500" />
      </div>

      <DashboardCharts />
    </div>
  );
}
