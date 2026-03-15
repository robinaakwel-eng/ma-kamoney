'use client';

import { cn } from "@/lib/utils";
import { useSettings } from "@/contexts/SettingsContext";
import { Skeleton } from "./ui/skeleton";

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
    const { settings, isLoading } = useSettings();
    const safeAmount = isFinite(amount) && amount > 0 ? Math.round(amount) : 0;

    if (isLoading) {
        return (
            <div className="space-y-3 pt-4">
                <Skeleton className="h-6 w-1/2" />
                <Skeleton className="h-4 w-3/4" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Skeleton className="h-20" />
                    <Skeleton className="h-20" />
                    <Skeleton className="h-20" />
                    <Skeleton className="h-20" />
                </div>
            </div>
        )
    }
    
    if (safeAmount <= 0) {
        return null;
    }

    const mbmRatios = {
        fixed: (settings.mbmTargets.fixed || 50) / 100,
        investments: (settings.mbmTargets.investments || 20) / 100,
        buffer: (settings.mbmTargets.buffer || 15) / 100,
    };
    
    const fixedAlloc = Math.round(safeAmount * mbmRatios.fixed);
    const investAlloc = Math.round(safeAmount * mbmRatios.investments);
    const bufferAlloc = Math.round(safeAmount * mbmRatios.buffer);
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
                        <span className="font-semibold text-slate-300">Fixed ({settings.mbmTargets.fixed}%)</span>
                        <span className="font-mono text-chart-1">{settings.currency} {fixedAlloc.toLocaleString()}</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 text-ellipsis overflow-hidden">Rent, utilities, groceries. Fuel your Body.</p>
                </div>
                <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-3 overflow-hidden">
                    <div className="flex flex-col items-start">
                        <span className="font-semibold text-slate-300">Investments ({settings.mbmTargets.investments}%)</span>
                        <span className="font-mono text-chart-2">{settings.currency} {investAlloc.toLocaleString()}</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 text-ellipsis overflow-hidden">Land fund & markets. Owe your future self.</p>
                </div>
                <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-3 overflow-hidden">
                    <div className="flex flex-col items-start">
                        <span className="font-semibold text-slate-300">Savings/Buffer ({settings.mbmTargets.buffer}%)</span>
                        <span className="font-mono text-chart-4">{settings.currency} {bufferAlloc.toLocaleString()}</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 text-ellipsis overflow-hidden">Emergency & gig-smoothing. Protect your Mind.</p>
                </div>
                <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-3 overflow-hidden">
                    <div className="flex flex-col items-start">
                        <span className="font-semibold text-slate-300">Expendable ({settings.mbmTargets.expendable}%)</span>
                        <span className="font-mono text-chart-3">{settings.currency} {expendAlloc.toLocaleString()}</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 text-ellipsis overflow-hidden">Guilt-free spending & networking.</p>
                </div>
            </div>
            <div className="flex justify-between mt-3 pt-3 border-t border-slate-700">
                <span className="text-slate-400 text-sm">Total Allocated</span>
                <span className="text-sm font-bold text-chart-2">{settings.currency} {(safeAmount).toLocaleString()} ✓</span>
            </div>
        </div>
    );
}
