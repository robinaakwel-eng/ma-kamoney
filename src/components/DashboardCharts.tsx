
'use client';

import { useMemo } from 'react';
import { useFinancials } from '@/contexts/FinancialContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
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

const formatUGX = (value: number) => {
    if (typeof value !== 'number') return `UGX 0`;
    return `UGX ${value.toLocaleString('en-US')}`;
};

const formatYAxis = (value: number) => {
    if (value >= 1000000) return (value / 1000000).toFixed(1) + 'M';
    if (value >= 1000) return (value / 1000).toFixed(0) + 'K';
    return String(value);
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

const MBMTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
        const total = payload.reduce((sum: number, entry: any) => sum + entry.value, 0);
        return (
            <div className="rounded-lg border bg-background p-2 shadow-sm text-sm">
                <p className="font-bold mb-2">Spend Allocation: {total.toFixed(2)}% of Income</p>
                {payload.slice().reverse().map((entry: any) => (
                     <div key={entry.dataKey} style={{ color: entry.color }} className="flex justify-between">
                         <span>{entry.name}:</span>
                         <span>{entry.value.toFixed(2)}%</span>
                     </div>
                ))}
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

function MBMHealthChart({ monthFilter, monthName }: { monthFilter: (isoDate: string) => boolean, monthName: string }) {
    const { income, expenses } = useFinancials();

    const { monthlyIncomeTotal, tier1Total, tier2Total, tier3Total } = useMemo(() => {
        const monthlyIncomeTotal = income
            .filter(i => monthFilter(i.date))
            .reduce((sum, item) => sum + item.amount, 0);

        const monthlyExpenses = expenses.filter(e => monthFilter(e.date));
        
        let t1 = 0, t2 = 0, t3 = 0;
        for (const expense of monthlyExpenses) {
            if (expense.tier === 'Tier 1 (Fixed)') t1 += expense.amount;
            else if (expense.tier === 'Tier 2 (Discretionary)') t2 += expense.amount;
            else if (expense.tier === 'Tier 3 (Investment/One-time)') t3 += expense.amount;
        }

        return { monthlyIncomeTotal, tier1Total: t1, tier2Total: t2, tier3Total: t3 };
    }, [income, expenses, monthFilter]);

    const data = useMemo(() => {
        if (monthlyIncomeTotal === 0) return [];

        const fixed = (tier1Total / monthlyIncomeTotal) * 100;
        const discretionary = (tier2Total / monthlyIncomeTotal) * 100;
        const investment = (tier3Total / monthlyIncomeTotal) * 100;
        const unspent = Math.max(0, 100 - fixed - discretionary - investment);
        
        return [{
            name: 'Income Allocation',
            "Fixed (Body)": fixed,
            "Expendable": discretionary,
            "Investment (Future)": investment,
            "Buffer (Mind)": unspent,
        }];
    }, [monthlyIncomeTotal, tier1Total, tier2Total, tier3Total]);
    
    if (monthlyIncomeTotal === 0) {
        return <EmptyChartState title="MBM Health Score" icon={BarChart3} message={`No income recorded in ${monthName} to calculate score.`} />;
    }

    return (
         <ResponsiveContainer width="100%" height={150}>
            <BarChart layout="vertical" data={data} stackOffset="expand">
                <XAxis type="number" hide domain={[0, 100]} />
                <YAxis type="category" dataKey="name" hide />
                <Tooltip content={<MBMTooltip />} cursor={{ fill: 'rgba(255, 255, 255, 0.1)' }} />
                <Bar dataKey="Fixed (Body)" stackId="a" fill="hsl(var(--chart-1))" />
                <Bar dataKey="Expendable" stackId="a" fill="hsl(var(--chart-3))" />
                <Bar dataKey="Investment (Future)" stackId="a" fill="hsl(var(--chart-2))" />
                <Bar dataKey="Buffer (Mind)" stackId="a" fill="hsl(var(--muted))" />
                <ReferenceLine x={50} stroke="hsl(var(--primary))" strokeOpacity={0.5} strokeDasharray="3 3" />
                <ReferenceLine x={70} stroke="hsl(var(--primary))" strokeOpacity={0.5} strokeDasharray="3 3" />
                <ReferenceLine x={85} stroke="hsl(var(--primary))" strokeOpacity={0.5} strokeDasharray="3 3" />
            </BarChart>
        </ResponsiveContainer>
    )
}

export function DashboardCharts() {
    const { gigs, income, expenses } = useFinancials();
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
                        Your spend allocation vs. MBM targets (50% Fixed, 20% Invest, 15% Buffer, 15% Expendable).
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <MBMHealthChart monthFilter={isCurrentMonth} monthName={monthName} />
                </CardContent>
            </Card>
        </div>
    );
}
