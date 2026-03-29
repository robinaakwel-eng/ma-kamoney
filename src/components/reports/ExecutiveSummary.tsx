
'use client';

import type { Gig, Income, Expense } from '@/types';
import { useSettings } from '@/contexts/SettingsContext';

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


interface ReportMetrics {
    periodIncome: number;
    tier1Spend: number;
    tier2Spend: number;
    tier3Spend: number;
    tier4Spend: number;
    periodNet: number;
    pendingReceivables: number;
    fixedLoadPct: number;
    deltaAmount: number;
    hasIncome: boolean;
}

interface ExecutiveSummaryProps {
  metrics: ReportMetrics;
  periodLabel: string;
}

export function ExecutiveSummary({ metrics, periodLabel }: ExecutiveSummaryProps) {
  const { settings } = useSettings();
  const fixedTarget = settings.mbmTargets.fixed;

  const formatUGX = (val: number) => `${settings.currency} ${val.toLocaleString('en-UG')}`;

  const getFixedLoadStatus = () => {
    if (!metrics.hasIncome) return { color: "text-slate-400", icon: "—", sub: "No income logged for period" };
    if (metrics.fixedLoadPct <= (fixedTarget - 5)) return { color: "text-emerald-400", icon: "✓", sub: `${fixedTarget - metrics.fixedLoadPct}% headroom (${formatUGX(metrics.deltaAmount)} buffer)` };
    if (metrics.fixedLoadPct <= fixedTarget) return { color: "text-emerald-400", icon: "✓", sub: `MBM Compliant (${fixedTarget - metrics.fixedLoadPct}% headroom)` };
    if (metrics.fixedLoadPct <= (fixedTarget + 10)) return { color: "text-amber-400", icon: "⚠️", sub: `${metrics.fixedLoadPct - fixedTarget}% over — ${formatUGX(metrics.deltaAmount)} reduction needed` };
    return { color: "text-red-400", icon: "🚨", sub: `${metrics.fixedLoadPct - fixedTarget}% over — ${formatUGX(metrics.deltaAmount)} reduction needed` };
  };
  const loadStatus = getFixedLoadStatus();

  return (
    <div className="p-6 bg-slate-800/50 border border-slate-700 rounded-xl mb-6">
      <h3 className="font-bold text-lg mb-2">Executive Summary</h3>
      <p className="text-slate-400 text-sm mb-4">Period: {periodLabel}</p>
      
      {/* ROW 1 */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mt-4">
        <MetricCard title="Period Income" value={formatUGX(metrics.periodIncome)} valueColor="text-emerald-400" />
        <MetricCard title="Fixed (Tier 1)" value={formatUGX(metrics.tier1Spend)} valueColor="text-blue-400" />
        <MetricCard title="Discretionary (Tier 2)" value={formatUGX(metrics.tier2Spend)} valueColor="text-amber-400" />
        <MetricCard title="Investments (Tier 3)" value={formatUGX(metrics.tier3Spend)} valueColor="text-purple-400" />
        <MetricCard title="Savings (Tier 4)" value={formatUGX(metrics.tier4Spend)} valueColor="text-emerald-400" />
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
