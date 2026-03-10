'use client';

import { useMemo } from 'react';
import type { Expense, Income, Gig } from '@/types';

// 1. DEFINE MetricCard SUBCOMPONENT
interface MetricCardProps {
  title: string;
  value: string;
  valueColor: string;
  subtitle?: string;
  icon?: string;
}

const MetricCard = ({ title, value, valueColor, subtitle, icon }: MetricCardProps) => (
  <div className="bg-slate-900/50 border border-slate-700 rounded-lg p-4 flex flex-col justify-center">
    <span className="text-slate-400 text-xs uppercase tracking-wider mb-2">{title}</span>
    <span className={`text-2xl font-bold ${valueColor}`}>{icon && <span className="mr-2">{icon}</span>}{value}</span>
    {subtitle && <span className="text-xs text-slate-500 mt-2">{subtitle}</span>}
  </div>
);


interface ExecutiveSummaryProps {
  expenses: Expense[];
  income: Income[];
  gigs: Gig[]; // Gigs are needed for pending receivables
  periodLabel: string;
}

export function ExecutiveSummary({ expenses, income, gigs, periodLabel }: ExecutiveSummaryProps) {

  // 2. MEMOIZE ALL CALCULATIONS (The Engine)
  const metrics = useMemo(() => {
    const safeExpenses = expenses || [];
    const safeIncome = income || [];
    const safeGigs = gigs || [];

    const periodIncome = safeIncome.reduce((s, i) => s + Number(i.amount), 0);
    const tier1Spend = safeExpenses.filter(e => e.tier === 'Tier 1 (Fixed)').reduce((s, e) => s + Number(e.amount), 0);
    const tier2Spend = safeExpenses.filter(e => e.tier === 'Tier 2 (Discretionary)').reduce((s, e) => s + Number(e.amount), 0);
    const tier3Spend = safeExpenses.filter(e => e.tier === 'Tier 3 (Investment/One-time)').reduce((s, e) => s + Number(e.amount), 0);
    
    const totalSpend = tier1Spend + tier2Spend + tier3Spend;
    const periodNet = periodIncome - totalSpend;
    
    const pendingReceivables = safeGigs.filter(g => !g.isFaulted && g.status !== 'paid').reduce((s, g) => s + Number(g.remainingBalance), 0);
    
    const fixedLoadPct = periodIncome > 0 ? Math.round((tier1Spend / periodIncome) * 100) : 0;
    const deltaAmount = periodIncome > 0 ? Math.round(Math.abs(((fixedLoadPct - 50) / 100) * periodIncome)) : 0;
    
    return { 
      periodIncome, 
      tier1Spend, 
      tier2Spend, 
      tier3Spend, 
      periodNet, 
      pendingReceivables, 
      fixedLoadPct, 
      deltaAmount, 
      hasIncome: periodIncome > 0 
    };
  }, [expenses, income, gigs]);

  // 3. DEFINE FIXED LOAD STATUS LOGIC
  const getFixedLoadStatus = () => {
    if (!metrics.hasIncome) return { color: "text-slate-400", icon: "—", sub: "No income logged for period" };
    if (metrics.fixedLoadPct <= 45) return { color: "text-emerald-400", icon: "✓", sub: `${50 - metrics.fixedLoadPct}% headroom (UGX ${metrics.deltaAmount.toLocaleString('en-UG')} buffer)` };
    if (metrics.fixedLoadPct <= 50) return { color: "text-emerald-400", icon: "✓", sub: `MBM Compliant (${50 - metrics.fixedLoadPct}% headroom)` };
    if (metrics.fixedLoadPct <= 60) return { color: "text-amber-400", icon: "⚠️", sub: `${metrics.fixedLoadPct - 50}% over — UGX ${metrics.deltaAmount.toLocaleString('en-UG')} reduction needed` };
    return { color: "text-red-400", icon: "🚨", sub: `${metrics.fixedLoadPct - 50}% over — UGX ${metrics.deltaAmount.toLocaleString('en-UG')} reduction needed` };
  };
  const loadStatus = getFixedLoadStatus();

  const formatUGX = (val: number) => `UGX ${val.toLocaleString('en-UG')}`;

  return (
    <div className="p-6 bg-slate-800/50 border border-slate-700 rounded-xl mb-6">
      <h3 className="font-bold text-lg mb-2">Executive Summary</h3>
      <p className="text-slate-400 text-sm mb-4">Period: {periodLabel}</p>
      
      {/* 4. BUILD THE 2-ROW UI GRID */}
      {/* ROW 1 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
        <MetricCard title="Period Income" value={formatUGX(metrics.periodIncome)} valueColor="text-emerald-400" />
        <MetricCard title="Fixed (Tier 1)" value={formatUGX(metrics.tier1Spend)} valueColor="text-blue-400" />
        <MetricCard title="Discretionary (Tier 2)" value={formatUGX(metrics.tier2Spend)} valueColor="text-amber-400" />
        <MetricCard title="Investments (Tier 3)" value={formatUGX(metrics.tier3Spend)} valueColor="text-purple-400" />
      </div>

      {/* ROW 2 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
        <MetricCard 
          title="Period Net Cash" 
          value={formatUGX(metrics.periodNet)} 
          valueColor={metrics.periodNet >= 0 ? "text-emerald-400" : "text-red-400"} 
        />
        <MetricCard 
          title="Pending Receivables" 
          value={formatUGX(metrics.pendingReceivables)} 
          valueColor="text-slate-300"
          subtitle="All-time outstanding balance"
        />
        <MetricCard 
          title="Fixed Load Score"
          value={`${metrics.fixedLoadPct}%`}
          valueColor={loadStatus.color}
          icon={loadStatus.icon}
          subtitle={loadStatus.sub}
        />
      </div>
    </div>
  );
}
