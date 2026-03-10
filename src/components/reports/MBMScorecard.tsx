'use client';

import type { Expense, Income } from '@/types';

interface MBMScorecardProps {
  expenses: Expense[];
  income: Income[];
  periodLabel: string;
}

export function MBMScorecard({ expenses, income, periodLabel }: MBMScorecardProps) {
  return (
    <div className="p-6 bg-slate-800/50 border border-slate-700 rounded-xl mb-6">
      <h3 className="font-bold text-lg mb-2">MBM Scorecard</h3>
      <p className="text-slate-400 text-sm mb-4">Period: {periodLabel}</p>
      <p>Coming Soon</p>
    </div>
  );
}
