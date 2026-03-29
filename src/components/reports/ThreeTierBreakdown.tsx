
'use client';

import { useMemo } from 'react';
import type { Expense } from '@/types';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';

// --- Interfaces & Pure Helpers (Defined Outside Component) ---

interface CategoryTotal {
  name: string;
  value: number;
}

/**
 * Groups expenses by category and returns a sorted array of totals.
 * This is a pure function, defined outside the component to prevent re-creation.
 */
const groupByCategory = (tierExpenses: Expense[]): CategoryTotal[] => {
  if (!tierExpenses) return [];
  const grouped = tierExpenses.reduce((acc, exp) => {
    const category = exp.category || "Uncategorized";
    acc[category] = (acc[category] || 0) + exp.amount;
    return acc;
  }, {} as Record<string, number>);

  return Object.entries(grouped)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
};

const TIER2_COLORS = ['#f59e0b', '#d97706', '#b45309', '#78350f', '#fbbf24', '#fcd34d'];

const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
        return (
            <div className="rounded-lg border bg-background/80 p-2 shadow-sm backdrop-blur-sm">
                <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col">
                        <span className="text-xs uppercase text-muted-foreground">
                            {payload[0].name}
                        </span>
                        <span className="font-bold text-foreground">
                            UGX {payload[0].value.toLocaleString('en-UG')}
                        </span>
                    </div>
                </div>
            </div>
        );
    }
    return null;
};

const ExpenseList = ({ data, emptyMsg, colors }: { data: CategoryTotal[], emptyMsg: string, colors?: string[] }) => {
  if (data.length === 0) {
    return <p className="text-sm text-slate-500 italic mt-4">{emptyMsg}</p>;
  }

  return (
    <div className="mt-4 space-y-3">
      {data.map((item, i) => (
        <div key={i} className="flex justify-between items-center text-sm border-b border-slate-800 pb-2 last:border-b-0">
          <span className="text-slate-300 flex items-center gap-2 truncate">
            {colors && <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: colors[i % colors.length] }} />}
            <span className="truncate">{item.name}</span>
          </span>
          <span className="font-medium text-white font-mono whitespace-nowrap ml-2">UGX {item.value.toLocaleString('en-UG')}</span>
        </div>
      ))}
    </div>
  );
};


// --- Main Component ---

interface ThreeTierBreakdownProps {
  expenses: Expense[];
  periodLabel: string;
}

export function ThreeTierBreakdown({ expenses, periodLabel }: ThreeTierBreakdownProps) {
  const { tier1, tier2, tier3, tier4 } = useMemo(() => {
    const safeExpenses = expenses || [];
    return {
      tier1: groupByCategory(safeExpenses.filter(e => e.tier === 'Tier 1 (Fixed)')),
      tier2: groupByCategory(safeExpenses.filter(e => e.tier === 'Tier 2 (Discretionary)')),
      tier3: groupByCategory(safeExpenses.filter(e => e.tier === 'Tier 3 (Investment/One-time)')),
      tier4: groupByCategory(safeExpenses.filter(e => e.tier === 'Tier 4 (Buffer/Savings)')),
    };
  }, [expenses]);

  const t1Total = useMemo(() => tier1.reduce((s, i) => s + i.value, 0), [tier1]);
  const t2Total = useMemo(() => tier2.reduce((s, i) => s + i.value, 0), [tier2]);
  const t3Total = useMemo(() => tier3.reduce((s, i) => s + i.value, 0), [tier3]);
  const t4Total = useMemo(() => tier4.reduce((s, i) => s + i.value, 0), [tier4]);

  return (
    <div className="p-6 bg-slate-800/50 border border-slate-700 rounded-xl mb-6">
      <h3 className="font-bold text-lg mb-2">Tier Breakdown</h3>
      <p className="text-slate-400 text-sm mb-4">Period: {periodLabel}</p>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 mt-6">
        {/* Column 1: Tier 1 */}
        <div className="bg-slate-900/50 p-5 rounded-xl border border-slate-700/50 flex flex-col">
          <div className="flex-shrink-0">
            <h4 className="font-bold text-blue-400">Tier 1: Fixed & Essential</h4>
            <p className="text-xs text-slate-400 mt-1">Core expenses for living and obligations.</p>
          </div>
          <div className="flex-grow">
            <ExpenseList data={tier1} emptyMsg="No fixed expenses recorded for this period." />
          </div>
          <div className="mt-auto pt-4 border-t border-slate-800 flex justify-between font-mono">
            <span className="text-xs text-slate-500 uppercase">Total Tier 1</span>
            <span className="font-bold text-blue-400">UGX {t1Total.toLocaleString('en-UG')}</span>
          </div>
        </div>

        {/* Column 2: Tier 2 */}
        <div className="bg-slate-900/50 p-5 rounded-xl border border-slate-700/50 flex flex-col">
          <div className="flex-shrink-0">
            <h4 className="font-bold text-amber-400">Tier 2: Discretionary & Lifestyle</h4>
            <p className="text-xs text-slate-400 mt-1">Wants, entertainment, and non-essentials.</p>
          </div>
          {tier2.length > 0 && (
            <div className="h-48 my-4">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip content={<CustomTooltip />} />
                  <Pie data={tier2} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={40} outerRadius={60} paddingAngle={2}>
                    {tier2.map((_entry, index) => (
                      <Cell key={`cell-${index}`} fill={TIER2_COLORS[index % TIER2_COLORS.length]} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="flex-grow lg:max-h-48 lg:overflow-y-auto pr-2">
             <ExpenseList data={tier2} emptyMsg="No discretionary expenses recorded for this period." colors={TIER2_COLORS} />
          </div>
          <div className="mt-auto pt-4 border-t border-slate-800 flex justify-between font-mono">
            <span className="text-xs text-slate-500 uppercase">Total Tier 2</span>
            <span className="font-bold text-amber-400">UGX {t2Total.toLocaleString('en-UG')}</span>
          </div>
        </div>
        
        {/* Column 3: Tier 3 */}
        <div className="bg-slate-900/50 p-5 rounded-xl border border-slate-700/50 flex flex-col">
          <div className="flex-shrink-0">
            <h4 className="font-bold text-purple-400">Tier 3: Investments & Growth</h4>
            <p className="text-xs text-slate-400 mt-1">Expenses that build future value.</p>
          </div>
          <div className="flex-grow">
            <ExpenseList data={tier3} emptyMsg="No investments or growth expenses recorded." />
          </div>
          <div className="mt-auto pt-4 border-t border-slate-800 flex justify-between font-mono">
            <span className="text-xs text-slate-500 uppercase">Total Tier 3</span>
            <span className="font-bold text-purple-400">UGX {t3Total.toLocaleString('en-UG')}</span>
          </div>
        </div>

        {/* Column 4: Tier 4 */}
        <div className="bg-slate-900/50 p-5 rounded-xl border border-slate-700/50 flex flex-col">
            <div className="flex-shrink-0">
                <h4 className="font-bold text-emerald-400">Tier 4: Buffer & Savings</h4>
                <p className="text-xs text-slate-400 mt-1">Transfers to savings accounts.</p>
            </div>
            <div className="flex-grow">
                <ExpenseList data={tier4} emptyMsg="No savings transfers recorded for this period." />
            </div>
            <div className="mt-auto pt-4 border-t border-slate-800 flex justify-between font-mono">
                <span className="text-xs text-slate-500 uppercase">Total Tier 4</span>
                <span className="font-bold text-emerald-400">UGX {t4Total.toLocaleString('en-UG')}</span>
            </div>
        </div>
      </div>
    </div>
  );
}
