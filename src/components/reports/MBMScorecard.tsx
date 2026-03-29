
'use client';

import { useMemo } from 'react';
import type { Expense, Income } from '@/types';
import { useSettings } from '@/contexts/SettingsContext';

export function MBMScorecard({ expenses = [], income = [], periodLabel }: { expenses: Expense[], income: Income[], periodLabel: string }) {
  const { settings } = useSettings();
  const { fixed: fixedTarget, expendable: discTarget, investments: invTarget, buffer: bufferTarget } = settings.mbmTargets;

  const stats = useMemo(() => {
    const totalInc = income.reduce((s, i) => s + Number(i.amount), 0);
    const fixed = expenses.filter(e => e.tier === 'Tier 1 (Fixed)').reduce((s, e) => s + Number(e.amount), 0);
    const disc = expenses.filter(e => e.tier === 'Tier 2 (Discretionary)').reduce((s, e) => s + Number(e.amount), 0);
    const inv = expenses.filter(e => e.tier === 'Tier 3 (Investment/One-time)').reduce((s, e) => s + Number(e.amount), 0);
    const tier4 = expenses.filter(e => e.tier === 'Tier 4 (Buffer/Savings)').reduce((s, e) => s + Number(e.amount), 0);
    const rawBuffer = totalInc - (fixed + disc + inv + tier4);

    if (totalInc === 0) {
      return { totalInc: 0, fixedPct: 0, discPct: 0, invPct: 0, bufferPct: 0, fixed, disc, inv, tier4, buffer: 0, isOverspent: false, targetsHit: 0, invGap: 0, fixedHit: false, discHit: false, invHit: false, bufferHit: false };
    }

    const fixedPct = Math.round((fixed / totalInc) * 100);
    const discPct = Math.round((disc / totalInc) * 100);
    const invPct = Math.round((inv / totalInc) * 100);
    const bufferPct = Math.max(0, 100 - fixedPct - discPct - invPct);

    const fixedHit = fixedPct <= fixedTarget;
    const discHit = discPct <= discTarget;
    const invHit = invPct >= invTarget;
    const bufferHit = bufferPct >= bufferTarget && rawBuffer >= 0;
    const targetsHit = [fixedHit, discHit, invHit, bufferHit].filter(Boolean).length;
    const invGap = Math.max(0, Math.round(totalInc * (invTarget / 100)) - inv);

    return { totalInc, fixed, disc, inv, tier4, buffer: rawBuffer, isOverspent: rawBuffer < 0, fixedPct, discPct, invPct, bufferPct, fixedHit, discHit, invHit, bufferHit, targetsHit, invGap };
  }, [expenses, income, fixedTarget, discTarget, invTarget, bufferTarget]);

  const formatUGX = (val: number) => `${settings.currency} ${val.toLocaleString('en-UG')}`;

  const discretionaryStatus = () => {
    if(stats.discPct > discTarget) return { text: '✗ Over Budget', color: 'text-red-400'};
    if(stats.discPct < (discTarget - 5)) return { text: '⚠️ Suspiciously Low', color: 'text-amber-400'};
    return { text: '✓ On Track', color: 'text-emerald-400'};
  };
  const discStatus = discretionaryStatus();

  return (
    <div className="p-6 bg-slate-800/50 border border-slate-700 rounded-xl mb-6">
      <h3 className="font-bold text-lg mb-2">MBM Scorecard</h3>
      <p className="text-slate-400 text-sm mb-4">Period: {periodLabel}</p>
      
      {stats.totalInc === 0 ? (
        <p className="text-slate-500 text-sm mt-4">No income data to calculate MBM score for this period.</p>
      ) : (
        <>
          <div className="flex justify-between items-center mt-6 mb-2">
            <span className="text-slate-400 text-sm font-medium">MBM Target Compliance</span>
            <span className={`font-bold text-lg ${stats.targetsHit === 4 ? 'text-emerald-400' : stats.targetsHit >= 2 ? 'text-amber-400' : 'text-red-400'}`}>{stats.targetsHit}/4 Targets Hit</span>
          </div>

          <div className="w-full h-6 flex rounded-full overflow-hidden bg-slate-800 my-4">
            {stats.fixedPct > 0 && <div title={`Fixed: ${stats.fixedPct}%`} style={{ width: `${stats.fixedPct}%` }} className="bg-blue-500 hover:brightness-110 transition-all"></div>}
            {stats.discPct > 0 && <div title={`Discretionary: ${stats.discPct}%`} style={{ width: `${stats.discPct}%` }} className="bg-amber-500 hover:brightness-110 transition-all"></div>}
            {stats.invPct > 0 && <div title={`Investments: ${stats.invPct}%`} style={{ width: `${stats.invPct}%` }} className="bg-purple-500 hover:brightness-110 transition-all"></div>}
            {stats.bufferPct > 0 && <div title={`Buffer: ${stats.bufferPct}%`} style={{ width: `${stats.bufferPct}%` }} className="bg-emerald-500 hover:brightness-110 transition-all"></div>}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
            <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-4">
              <div className="flex justify-between items-start">
                <h4 className="font-semibold text-slate-200">Fixed (Body)</h4>
                <span className="text-xs font-mono bg-blue-500/20 text-blue-300 px-2 py-1 rounded-full">≤{fixedTarget}%</span>
              </div>
              <div className="mt-2">
                <p className={`font-bold text-xl ${stats.fixedHit ? 'text-emerald-400' : 'text-red-400'}`}>{stats.fixedHit ? '✓' : '✗'} {stats.fixedHit ? "On Track" : "Over Budget"}</p>
                <p className="text-sm text-slate-400 mt-1">{formatUGX(stats.fixed)}</p>
              </div>
            </div>

            <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-4">
              <div className="flex justify-between items-start">
                <h4 className="font-semibold text-slate-200">Discretionary</h4>
                <span className="text-xs font-mono bg-amber-500/20 text-amber-300 px-2 py-1 rounded-full">~{discTarget}%</span>
              </div>
              <div className="mt-2">
                <p className={`font-bold text-xl ${discStatus.color}`}>{discStatus.text}</p>
                <p className="text-sm text-slate-400 mt-1">{formatUGX(stats.disc)}</p>
              </div>
            </div>

            <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-4">
              <div className="flex justify-between items-start">
                <h4 className="font-semibold text-slate-200">Investments (Future)</h4>
                <span className="text-xs font-mono bg-purple-500/20 text-purple-300 px-2 py-1 rounded-full">≥{invTarget}%</span>
              </div>
              <div className="mt-2">
                <p className={`font-bold text-xl ${stats.invHit ? 'text-emerald-400' : 'text-red-400'}`}>{stats.invHit ? '✓' : '✗'} {stats.invHit ? "On Track" : "Target Missed"}</p>
                <p className="text-sm text-slate-400 mt-1">{stats.invHit ? formatUGX(stats.inv) : `Gap: ${formatUGX(stats.invGap)} needed`}</p>
              </div>
            </div>

            <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-4">
              <div className="flex justify-between items-start">
                <h4 className="font-semibold text-slate-200">Buffer/Savings (Mind)</h4>
                <span className="text-xs font-mono bg-emerald-500/20 text-emerald-300 px-2 py-1 rounded-full">≥{bufferTarget}%</span>
              </div>
              <div className="mt-2">
                <p className={`font-bold text-xl ${stats.bufferHit ? 'text-emerald-400' : 'text-red-400'}`}>{stats.bufferHit ? '✓' : '✗'} {stats.bufferHit ? "On Track" : "Target Missed"}</p>
                <p className="text-sm text-slate-400 mt-1">{stats.isOverspent ? `⚠️ Overspent by ${formatUGX(Math.abs(stats.buffer))}` : formatUGX(stats.buffer)}</p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
