
'use client';

import { useMemo } from 'react';
import { useFinancials } from '@/contexts/FinancialContext';
import { useSettings } from '@/contexts/SettingsContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { PieChart as PieIcon, BarChart3 } from 'lucide-react';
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
    const { gigs, income, expenses, monthlyCategoryTotals } = useFinancials();
    const { settings, isLoading: isLoadingSettings } = useSettings();
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const isCurrentMonth = useMemo(() => createMonthFilter(currentMonth, currentYear), [currentMonth, currentYear]);
    const monthName = useMemo(() => getCurrentMonthName(), []);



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
            <Card className="rounded-xl shadow-sm bg-slate-800/50 border border-slate-700 p-6">
                <CardHeader className="p-0 mb-6">
                    <CardTitle>Monthly Budget Health ({monthName})</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                    <div className="space-y-4">
                        {settings?.spendingCategories?.map(category => {
                            const limit = settings.categoryBudgets?.[category] || 0;
                            const spent = monthlyCategoryTotals[category] || 0;
                            const pct = limit > 0 ? (spent / limit) * 100 : 0;
                            
                            // Color logic: Green < 80%, Yellow 80-100%, Red > 100%
                            let barColor = 'bg-emerald-500';
                            if (pct >= 80 && pct <= 100) barColor = 'bg-amber-500';
                            else if (pct > 100) barColor = 'bg-rose-500';
                            
                            // Cap width at 100% for the progress bar visual
                            const visualPct = Math.min(pct, 100);

                            return (
                                <div key={category} className="space-y-1">
                                    <div className="flex justify-between text-sm">
                                        <span className="font-medium">{category}</span>
                                        <span className="text-slate-400">
                                            {formatUGX(spent)} / {formatUGX(limit)}
                                        </span>
                                    </div>
                                    <div className="h-2 w-full bg-slate-700 rounded-full overflow-hidden">
                                        <div 
                                            className={`h-full transition-all duration-500 ${barColor}`} 
                                            style={{ width: `${visualPct}%` }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                        {(!settings?.spendingCategories || settings.spendingCategories.length === 0) && (
                            <div className="text-sm text-slate-400 italic">No budget categories configured.</div>
                        )}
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
        </div>
    );
}

    