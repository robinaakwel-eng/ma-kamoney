'use client';

import { useMemo } from 'react';
import type { Gig } from '@/types';

// --- HELPER FUNCTIONS (Outside Component) ---

/**
 * Checks if a given due date string is in the past.
 * @param dueDate - Optional ISO date string.
 * @returns {boolean} - True if the date is before today.
 */
const isOverdue = (dueDate?: string): boolean => {
  if (!dueDate) return false;
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Normalize today to the start of the day
    return new Date(dueDate) < today;
  } catch {
    return false; // Invalid date string
  }
};

/**
 * Formats a number as a UGX currency string.
 * @param value - The number to format.
 * @returns {string} - The formatted currency string.
 */
const formatUGX = (value: number): string => `UGX ${value.toLocaleString('en-UG')}`;


// --- METRIC CARD SUBCOMPONENT ---
interface MetricCardProps {
  title: string;
  value: string;
  valueColor?: string;
}

const MetricCard = ({ title, value, valueColor = 'text-white' }: MetricCardProps) => (
  <div className="bg-slate-900/50 border border-slate-700 rounded-lg p-4 flex flex-col">
    <span className="text-slate-400 text-xs uppercase tracking-wider mb-2">{title}</span>
    <span className={`text-2xl font-bold ${valueColor}`}>{value}</span>
  </div>
);


// --- MAIN COMPONENT ---

interface GigPipelineProps {
  gigs: Gig[];
  periodLabel: string; // Kept for consistency with other report components, though this one is all-time.
}

export function GigPipeline({ gigs, periodLabel }: GigPipelineProps) {
  const pipeline = useMemo(() => {
    const safeGigs = gigs || [];
    
    const totalBilled = safeGigs.reduce((sum, g) => sum + g.totalFee, 0);
    const totalRealized = safeGigs.reduce((sum, g) => sum + g.amountPaid, 0);
    const totalPending = safeGigs
      .filter(g => !g.isFaulted && g.status !== 'paid')
      .reduce((sum, g) => sum + g.remainingBalance, 0);
    const totalFaulted = safeGigs
      .filter(g => g.isFaulted)
      .reduce((sum, g) => sum + g.totalFee, 0);

    // Calculate Collection Rate
    const collectionRate = totalBilled > 0 ? Math.round((totalRealized / totalBilled) * 100) : 0;

    // Filter and sort active receivables (pushing null dates to the bottom)
    const activeReceivables = safeGigs
      .filter(g => !g.isFaulted && g.remainingBalance > 0)
      .sort((a, b) => {
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      });

    return { totalBilled, totalRealized, totalPending, totalFaulted, collectionRate, activeReceivables };
  }, [gigs]);

  return (
    <div className="p-6 bg-slate-800/50 border border-slate-700 rounded-xl mb-6">
      <h3 className="font-bold text-lg mb-2">Gig Pipeline Analysis</h3>
      <p className="text-slate-400 text-sm mb-4">All-Time Snapshot (Pipeline is not filtered by date)</p>
      
      {/* Collection Rate */}
      <div className="mt-3 flex items-center gap-2 bg-slate-900/50 inline-flex px-3 py-1.5 rounded-md border border-slate-700/50">
        <span className="text-slate-400 text-sm">Lifetime Collection Rate:</span>
        <span className={`font-bold ${pipeline.collectionRate >= 80 ? 'text-emerald-400' : pipeline.collectionRate >= 60 ? 'text-amber-400' : 'text-red-400'}`}>{pipeline.collectionRate}%</span>
        <span className="text-slate-500 text-xs">({pipeline.collectionRate >= 80 ? 'Healthy' : pipeline.collectionRate >= 60 ? 'Monitor' : 'Critical'})</span>
      </div>

      {/* 4-Card Grid */}
       <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
        <MetricCard title="Total Billed" value={formatUGX(pipeline.totalBilled)} valueColor="text-slate-300" />
        <MetricCard title="Total Realized" value={formatUGX(pipeline.totalRealized)} valueColor="text-emerald-400" />
        <MetricCard title="Pending Receivables" value={formatUGX(pipeline.totalPending)} valueColor="text-amber-400" />
        <MetricCard title="Faulted & Lost" value={formatUGX(pipeline.totalFaulted)} valueColor="text-red-400" />
      </div>

      {/* Active Receivables List */}
      <h3 className="text-slate-300 font-semibold mt-8 mb-4 border-b border-slate-700 pb-2">Active Receivables Hit List</h3>
      
      {pipeline.activeReceivables.length === 0 ? (
        <p className="text-sm text-slate-500 italic">No active receivables. All gigs are paid up!</p>
      ) : (
        <div className="space-y-3">
          {pipeline.activeReceivables.map(gig => {
            const overdue = isOverdue(gig.dueDate);
            const progressPct = gig.totalFee > 0 ? Math.round((gig.amountPaid / gig.totalFee) * 100) : 0;
            return (
              <div key={gig.id} className={`flex flex-col bg-slate-900/30 p-3 rounded-lg border ${overdue ? 'border-red-800/50 border-l-4 border-l-red-500' : 'border-slate-800'}`}>
                <div className="flex justify-between items-start">
                  <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-200">{gig.clientName}</span>
                      {overdue && <span className="text-[10px] font-bold bg-red-500/20 text-red-400 px-1.5 py-0.5 rounded uppercase">Overdue</span>}
                    </div>
                    {gig.description && <span className="text-xs text-slate-400 mt-0.5">{gig.description}</span>}
                    <span className="text-xs text-slate-500 mt-1">Due: {gig.dueDate ? new Date(gig.dueDate).toLocaleDateString('en-UG', { day: 'numeric', month: 'short', year: 'numeric' }) : 'No strict deadline'}</span>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-sm font-bold text-amber-400">UGX {gig.remainingBalance.toLocaleString('en-UG')}</span>
                    <span className="text-xs text-slate-500">Owed of UGX {gig.totalFee.toLocaleString('en-UG')}</span>
                  </div>
                </div>
                {gig.amountPaid > 0 && (
                  <div className="w-full h-1 bg-slate-800 rounded-full mt-3 overflow-hidden">
                    <div className="h-full bg-emerald-500 transition-all" style={{ width: `${progressPct}%` }} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
