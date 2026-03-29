
'use client';

import { useMemo } from 'react';
import { useFinancials } from '@/contexts/FinancialContext';
import { useSettings } from '@/contexts/SettingsContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { PieChart as PieIcon, BarChart3, GitCommit } from 'lucide-react';
import {
    PieChart,
    Pie,
    Cell,
    Tooltip,
    Legend,
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    ReferenceLine,
} from 'recharts';
import {
    ChartContainer,
} from "@/components/ui/chart";
import { createMonthFilter, getCurrentMonthName } from '@/lib/dateUtils';
import { cn } from '@/lib/utils';

const formatUGX = (value: number) => {
    if (typeof value !== 'number') return `UGX 0`;
    return `UGX ${value.toLocaleString('en-US')}`;
};

const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
        return (
            <div className="rounded-lg border bg-background p-2 shadow-sm">
                <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col">
                        <span className="text-[0.70rem] uppercase text-muted-foreground">
                            {payload[0].name}
                        </span>
                        <span className="font-bold text-muted-foreground">
                            {formatUGX(payload[0].value)}
                        </span>
                    </div>
                </div>
            </div>
        );
    }
    return null;
};

const EmptyChartState = ({ title, icon: Icon, message }: { title: string, icon: React.ElementType, message?: string }) => (
    <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground p-8 min-h-[250px]">
        <Icon className="h-12 w-12 mb-4" />
        <p className="font-semibold">{title}</p>
        <p className="text-sm">{message || 'No data available to display.'}</p>
    </div>
);

function ExpenseBreakdownChart({ monthFilter, monthName }: { monthFilter: (isoDate: string) => boolean, monthName: string }) {
    const { expenses } = useFinancials();

    const expenseData = useMemo(() => {
        if (!expenses || expenses.length === 0) return [];
        const monthlyExpenses = expenses.filter(e => monthFilter(e.date));

        const breakdown = monthlyExpenses.reduce((acc, { category, amount }) => {
            acc[category] = (acc[category] || 0) + amount;
            return acc;
        }, {} as Record<string, number>);

        const colors = ["hsl(var(--chart-1))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))"];
        return Object.entries(breakdown).map(([name, value], i) => ({
            name,
            value,
            fill: colors[i % colors.length],
        })).filter(d => d.value > 0);
    }, [expenses, monthFilter]);
    
    if (expenseData.length === 0) {
        return <EmptyChartState title="Expense Breakdown" icon={PieIcon} message={`No expenses recorded in ${monthName}.`} />;
    }

    return (
        <div className="flex flex-col sm:flex-row items-center gap-6 mt-4">
            <div className="w-full sm:w-[200px] flex-shrink-0">
                <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                        <Tooltip content={<CustomTooltip />} />
                        <Pie
                            data={expenseData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                        >
                            {expenseData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.fill} />
                            ))}
                        </Pie>
                    </PieChart>
                </ResponsiveContainer>
            </div>
            <div className="flex flex-col gap-3 w-full flex-1">
                {expenseData.map((entry) => (
                    <div key={entry.name} className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div
                                className="w-3 h-3 rounded-full flex-shrink-0"
                                style={{ backgroundColor: entry.fill }}
                            />
                            <span className="text-slate-300 text-sm truncate">{entry.name}</span>
                        </div>
                        <span className="text-white text-sm font-medium whitespace-nowrap">
                            {entry.value >= 1000000
                                ? (entry.value / 1000000).toFixed(1) + 'M'
                                : entry.value >= 1000
                                ? (entry.value / 1000).toFixed(0) + 'K'
                                : entry.value}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}

const formatYAxis = (value: number) => {
    if (value >= 1000000) return (value / 1000000).toFixed(1) + 'M';
    if (value >= 1000) return (value / 1000).toFixed(0) + 'K';
    return String(value);
};

export function DashboardCharts() {
    const { gigs, income, expenses } = useFinancials();
    const { settings, isLoading: isLoadingSettings } = useSettings();
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const isCurrentMonth = useMemo(() => createMonthFilter(currentMonth, currentYear), [currentMonth, currentYear]);
    const monthName = useMemo(() => getCurrentMonthName(), []);

    const {
        totalRealized,
        totalPending,
        totalFaulted,
        collectionRate,
        hasGigData,
        activeReceivables,
    } = useMemo(() => {
        if (!gigs || gigs.length === 0) {
            return {
                totalRealized: 0,
                totalPending: 0,
                totalFaulted: 0,
                collectionRate: 0,
                hasGigData: false,
                activeReceivables: [],
            };
        }

        const totalRealized = gigs.reduce((sum, gig) => sum + gig.amountPaid, 0);
        const totalPending = gigs.filter(g => !g.isFaulted && g.status !== 'paid').reduce((sum, g) => sum + g.remainingBalance, 0);
        const totalFaulted = gigs.filter(g => g.isFaulted).reduce((sum, g) => sum + g.totalFee, 0);
        const totalBilled = totalRealized + totalPending + totalFaulted;
        const collectionRate = totalBilled > 0 ? Math.round((totalRealized / totalBilled) * 100) : 0;
        const hasGigData = totalBilled > 0;

        const activeReceivables = gigs
            .filter(g => !g.isFaulted && g.remainingBalance > 0)
            .sort((a, b) => {
                const dateA = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
                const dateB = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
                return dateA - dateB;
            })
            .slice(0, 4);

        return {
            totalRealized,
            totalPending,
            totalFaulted,
            collectionRate,
            hasGigData,
            activeReceivables,
        };
    }, [gigs]);

    const collectionChartData = useMemo(() => [
        { name: 'Realized', value: totalRealized, color: '#10b981' },
        { name: 'Pending', value: totalPending, color: '#f59e0b' },
        { name: 'Written Off', value: totalFaulted, color: '#ef4444' }
    ].filter(d => d.value > 0), [totalRealized, totalPending, totalFaulted]);

    const trendData = useMemo(() => {
        if (!income || !expenses) return [];

        const data = [];
        const today = new Date();

        for (let i = 5; i >= 0; i--) {
            const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
            const monthName = d.toLocaleString('default', { month: 'short' });
            const year = d.getFullYear();
            const month = d.getMonth();

            const monthlyIncome = income
                .filter(item => {
                    const itemDate = new Date(item.date);
                    return itemDate.getFullYear() === year && itemDate.getMonth() === month;
                })
                .reduce((sum, item) => sum + item.amount, 0);

            const monthlyExpenses = expenses
                .filter(item => {
                    const itemDate = new Date(item.date);
                    return itemDate.getFullYear() === year && itemDate.getMonth() === month;
                })
                .reduce((sum, item) => sum + item.amount, 0);

            data.push({
                name: monthName,
                income: monthlyIncome,
                expenses: monthlyExpenses,
            });
        }

        return data;
    }, [income, expenses]);

    const mbmMetrics = useMemo(() => {
        if (isLoadingSettings || !settings) {
            return { monthIncome: 0, rows: [], targetsHit: 0 };
        }

        const targets = settings.mbmTargets ?? { fixed: 50, investments: 20, buffer: 15, expendable: 15 };

        const monthIncome = income
            .filter(i => isCurrentMonth(i.date))
            .reduce((sum, item) => sum + item.amount, 0);

        if (monthIncome === 0) {
             return { monthIncome: 0, rows: [], targetsHit: 0 };
        }

        const monthlyExpenses = expenses.filter(e => isCurrentMonth(e.date));

        const tier1Spent = monthlyExpenses.filter(e => e.tier === 'Tier 1 (Fixed)').reduce((s, e) => s + e.amount, 0);
        const tier2Spent = monthlyExpenses.filter(e => e.tier === 'Tier 2 (Discretionary)').reduce((s, e) => s + e.amount, 0);
        const tier3Spent = monthlyExpenses.filter(e => e.tier === 'Tier 3 (Investment/One-time)').reduce((s, e) => s + e.amount, 0);
        const tier4Spent = monthlyExpenses.filter(e => e.tier === 'Tier 4 (Buffer/Savings)').reduce((s, e) => s + e.amount, 0);

        const fixedTargetAmount = monthIncome * (targets.fixed / 100);
        const investTargetAmount = monthIncome * (targets.investments / 100);
        const bufferTargetAmount = monthIncome * (targets.buffer / 100);
        const expendTargetAmount = monthIncome * (targets.expendable / 100);

        const toFillPct = (spent: number, target: number) => {
            return target > 0 ? Math.min((spent / target) * 100, 100) : 0;
        };

        const toIncomePct = (amount: number) => {
            return monthIncome > 0 ? Math.round((amount / monthIncome) * 100) : 0;
        };
        
        const fmt = (n: number) => {
            if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
            if (n >= 1000) return (n / 1000).toFixed(0) + 'K';
            return n.toLocaleString('en-UG');
        };

        const rows = [
            {
                label: 'Fixed (Body)',
                spent: tier1Spent,
                target: fixedTargetAmount,
                targetPct: targets.fixed,
                actualPct: toIncomePct(tier1Spent),
                fillPct: toFillPct(tier1Spent, fixedTargetAmount),
                spentFmt: fmt(tier1Spent),
                targetFmt: fmt(fixedTargetAmount),
                isGood: tier1Spent <= fixedTargetAmount,
                rule: '≤',
                color: '#3b82f6',
            },
            {
                label: 'Investments (Future)',
                spent: tier3Spent,
                target: investTargetAmount,
                targetPct: targets.investments,
                actualPct: toIncomePct(tier3Spent),
                fillPct: toFillPct(tier3Spent, investTargetAmount),
                spentFmt: fmt(tier3Spent),
                targetFmt: fmt(investTargetAmount),
                isGood: tier3Spent >= investTargetAmount,
                rule: '≥',
                color: '#a855f7',
            },
            {
                label: 'Buffer/Savings (Mind)',
                spent: tier4Spent,
                target: bufferTargetAmount,
                targetPct: targets.buffer,
                actualPct: toIncomePct(tier4Spent),
                fillPct: toFillPct(tier4Spent, bufferTargetAmount),
                spentFmt: fmt(tier4Spent),
                targetFmt: fmt(bufferTargetAmount),
                isGood: tier4Spent >= bufferTargetAmount,
                rule: '≥',
                color: '#10b981',
            },
            {
                label: 'Expendable',
                spent: tier2Spent,
                target: expendTargetAmount,
                targetPct: targets.expendable,
                actualPct: toIncomePct(tier2Spent),
                fillPct: toFillPct(tier2Spent, expendTargetAmount),
                spentFmt: fmt(tier2Spent),
                targetFmt: fmt(expendTargetAmount),
                isGood: tier2Spent <= expendTargetAmount,
                rule: '≤',
                color: '#f59e0b',
            },
        ];
        
        const targetsHit = rows.filter(r => r.isGood).length;

        return { monthIncome, rows, targetsHit };
    }, [income, expenses, settings, isCurrentMonth, isLoadingSettings]);

    return (
        <div className="space-y-6 my-6">
            <Card className="rounded-xl shadow-sm bg-slate-800/50 border border-slate-700 p-4">
                <CardHeader>
                    <CardTitle>Gig Pipeline (All-Time)</CardTitle>
                </CardHeader>
                <CardContent>
                   <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
                        <div>
                            <h4 className="text-sm text-slate-400 mb-4">Collection Health</h4>
                            {!hasGigData ? (
                                <div className="h-[200px] flex flex-col items-center justify-center text-slate-500 text-sm">
                                    <GitCommit className="h-10 w-10 mb-2" />
                                    <p>No gig data yet.</p>
                                    <p>Log your first gig to see pipeline health.</p>
                                </div>
                            ) : (
                            <>
                                <div className="relative">
                                    <ResponsiveContainer width="100%" height={200}>
                                        <PieChart>
                                            <Pie
                                                data={collectionChartData}
                                                dataKey="value"
                                                nameKey="name"
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={60}
                                                outerRadius={80}
                                                paddingAngle={2}
                                            >
                                                {collectionChartData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={entry.color} stroke={entry.color} />
                                                ))}
                                            </Pie>
                                        </PieChart>
                                    </ResponsiveContainer>
                                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                        <span className="text-2xl font-bold text-white">{collectionRate}%</span>
                                        <span className="text-xs text-slate-400">collected</span>
                                    </div>
                                </div>
                                <div className="flex justify-center items-center gap-4 mt-4 text-xs">
                                {collectionChartData.map(item => (
                                    <div key={item.name} className="flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                                        <div>
                                            <p className="text-slate-400">{item.name}</p>
                                            <p className="font-semibold text-white">{formatUGX(item.value)}</p>
                                        </div>
                                    </div>
                                ))}
                                </div>
                            </>
                            )}
                        </div>
                        <div>
                            <h4 className="text-sm text-slate-400 mb-4">Active Receivables</h4>
                            {activeReceivables.length > 0 ? (
                                <div className="space-y-2">
                                    {activeReceivables.map(gig => {
                                        const isOverdue = gig.dueDate && new Date(gig.dueDate) < new Date();
                                        return (
                                            <div key={gig.id} className={`flex justify-between items-center py-2 border-b border-slate-800 last:border-0 ${isOverdue ? 'border-l-2 border-l-red-500 pl-2' : ''}`}>
                                            <div>
                                                <p className="text-white font-medium text-sm flex items-center">
                                                    {gig.clientName}
                                                    {isOverdue && <span className="ml-2 text-xs text-red-400 font-medium">OVERDUE</span>}
                                                </p>
                                                {gig.description && <p className="text-xs text-slate-500">{gig.description}</p>}
                                            </div>
                                            <p className="text-sm text-amber-400 font-medium whitespace-nowrap">{formatUGX(gig.remainingBalance)}</p>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="flex items-center justify-center h-full text-emerald-500 text-sm">
                                    All invoices settled ✓
                                </div>
                            )}
                        </div>
                    </div>
                </CardContent>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="rounded-xl shadow-sm bg-slate-800/50 border border-slate-700 p-6">
                    <CardHeader className="p-0 mb-6">
                        <CardTitle>Expense Breakdown ({monthName})</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <ExpenseBreakdownChart monthFilter={isCurrentMonth} monthName={monthName} />
                    </CardContent>
                </Card>
                <Card className="rounded-xl shadow-sm bg-slate-800/50 border border-slate-700 p-6">
                    <CardHeader className="p-0 mb-6">
                        <CardTitle>Income vs Expenses (6 Months)</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <ResponsiveContainer width="100%" height={250}>
                            <BarChart data={trendData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12 }} />
                                <YAxis tickFormatter={formatYAxis} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} width={45} />
                                <Tooltip formatter={(value: number) => `UGX ${value.toLocaleString('en-UG')}`} contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff' }} itemStyle={{ color: '#fff' }} />
                                <Legend align="right" verticalAlign="top" iconType="circle" wrapperStyle={{ paddingBottom: '20px' }} />
                                <Bar dataKey="income" name="Income" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                                <Bar dataKey="expenses" name="Expenses" fill="#ef4444" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>
            </div>
            
            <Card className="rounded-xl shadow-sm bg-slate-800/50 border border-slate-700 p-4">
                 <CardHeader>
                    <CardTitle>MBM Health Score ({monthName})</CardTitle>
                    <CardDescription>
                        Tracks your proactive money allocation. Log savings transfers as Tier 4 expenses to track your Buffer score.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {isLoadingSettings ? (
                        <p>Loading settings...</p>
                    ) : mbmMetrics.monthIncome === 0 ? (
                        <p className="text-slate-500 text-sm mt-4 italic">No income logged this month to calculate MBM score.</p>
                    ) : (
                        <div className="flex flex-col gap-5 mt-4">
                            {mbmMetrics.rows.map((row) => (
                                <div key={row.label} className="flex flex-col gap-2">
                                    {/* Header Row */}
                                    <div className="flex justify-between items-center text-xs">
                                        <div className="flex items-center gap-2">
                                            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: row.color }} />
                                            <span className="text-slate-200 text-sm font-medium">{row.label}</span>
                                            <span className={row.isGood ? 'text-emerald-400' : 'text-red-400'}>
                                                {row.isGood ? '✓' : '✗'}
                                            </span>
                                        </div>
                                        <div className="font-mono">
                                            <span className={row.isGood ? 'text-white' : 'text-red-400'}>
                                                UGX {row.spentFmt}
                                            </span>
                                            <span className="text-slate-500"> / {row.targetPct}% (UGX {row.targetFmt})</span>
                                        </div>
                                    </div>
                                    {/* Progress Bar */}
                                    <div className="relative w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                                        <div 
                                            className="h-full rounded-full transition-all duration-700 ease-out"
                                            style={{ 
                                                width: `${row.fillPct}%`, 
                                                background: row.isGood ? row.color : '#ef4444' 
                                            }} 
                                        />
                                    </div>
                                    {/* Footer Row */}
                                    <div className="flex justify-between items-center text-xs text-slate-600">
                                        <span>{row.actualPct}% of income</span>
                                        <span>Target: {row.rule}{row.targetPct}%</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
                {mbmMetrics.monthIncome > 0 && (
                    <CardFooter className="flex-col items-stretch pt-4 mt-4 border-t border-slate-800">
                        <div className="flex justify-between items-center">
                            <span className="text-sm text-slate-400">MBM Compliance &mdash; {monthName}</span>
                            <span className={cn(
                                "font-bold",
                                mbmMetrics.targetsHit === 4 ? 'text-emerald-400' : mbmMetrics.targetsHit >= 2 ? 'text-amber-400' : 'text-red-400'
                            )}>
                                {mbmMetrics.targetsHit}/4 Targets Hit
                            </span>
                        </div>
                    </CardFooter>
                )}
            </Card>
        </div>
    );
}

    