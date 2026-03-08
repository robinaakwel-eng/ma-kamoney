'use client';

import { cn } from "@/lib/utils";

const MBM_RATIOS = {
    fixed: 0.50,
    investments: 0.20,
    buffer: 0.15,
} as const;

export function MBMAllocator({
    amount,
    title = "MBM Distribution Plan",
    subtitle,
    compact = false
}: {
    amount: number,
    title?: string,
    subtitle?: string,
    compact?: boolean
}) {
    const safeAmount = isFinite(amount) && amount > 0 ? Math.round(amount) : 0;

    if (safeAmount <= 0) {
        return null;
    }

    const fixedAlloc = Math.round(safeAmount * MBM_RATIOS.fixed);
    const investAlloc = Math.round(safeAmount * MBM_RATIOS.investments);
    const bufferAlloc = Math.round(safeAmount * MBM_RATIOS.buffer);
    const expendAlloc = safeAmount - fixedAlloc - investAlloc - bufferAlloc;

    return (
        <div className="space-y-3 pt-4">
            <h3 className="font-semibold text-lg">{title}</h3>
            {subtitle && <p className="text-sm text-muted-foreground -mt-2 mb-3">{subtitle}</p>}
            <div className={cn(
                "grid gap-3 mb-4",
                compact ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"
            )}>
                <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-3 overflow-hidden">
                    <div className="flex flex-col items-start">
                        <span className="font-semibold text-slate-300">Fixed (50%)</span>
                        <span className="font-mono text-chart-1">UGX {fixedAlloc.toLocaleString()}</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 text-ellipsis overflow-hidden">Rent, utilities, groceries. Fuel your Body.</p>
                </div>
                <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-3 overflow-hidden">
                    <div className="flex flex-col items-start">
                        <span className="font-semibold text-slate-300">Investments (20%)</span>
                        <span className="font-mono text-chart-2">UGX {investAlloc.toLocaleString()}</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 text-ellipsis overflow-hidden">Land fund & markets. Owe your future self.</p>
                </div>
                <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-3 overflow-hidden">
                    <div className="flex flex-col items-start">
                        <span className="font-semibold text-slate-300">Savings/Buffer (15%)</span>
                        <span className="font-mono text-chart-4">UGX {bufferAlloc.toLocaleString()}</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 text-ellipsis overflow-hidden">Emergency & gig-smoothing. Protect your Mind.</p>
                </div>
                <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-3 overflow-hidden">
                    <div className="flex flex-col items-start">
                        <span className="font-semibold text-slate-300">Expendable (15%)</span>
                        <span className="font-mono text-chart-3">UGX {expendAlloc.toLocaleString()}</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 text-ellipsis overflow-hidden">Guilt-free spending & networking.</p>
                </div>
            </div>
            <div className="flex justify-between mt-3 pt-3 border-t border-slate-700">
                <span className="text-slate-400 text-sm">Total Allocated</span>
                <span className="text-sm font-bold text-chart-2">UGX {(safeAmount).toLocaleString()} ✓</span>
            </div>
        </div>
    );
}
