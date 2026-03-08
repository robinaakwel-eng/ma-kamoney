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
    ReferenceLine,
} from 'recharts';
import {
    ChartContainer,
} from "@/components/ui/chart"

const formatUGX = (value: number) => `UGX ${value.toLocaleString('en-US')}`;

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

function GigPipelineChart() {
    const { gigs } = useFinancials();

    const gigPipelineData = useMemo(() => {
        if (!gigs || gigs.length === 0) return [];
        const realized = gigs.reduce((sum, gig) => sum + gig.amountPaid, 0);
        const pending = gigs.reduce((sum, gig) => (!gig.isFaulted && gig.status !== 'paid' ? sum + gig.remainingBalance : sum), 0);
        const faulted = gigs.reduce((sum, gig) => (gig.isFaulted ? sum + gig.totalFee : sum), 0);

        return [
            { name: 'Realized', value: realized, fill: 'hsl(var(--chart-2))' },
            { name: 'Pending', value: pending, fill: 'hsl(var(--chart-4))' },
            { name: 'Faulted', value: faulted, fill: 'hsl(var(--chart-5))' },
        ].filter(item => item.value > 0);
    }, [gigs]);

    const totalValue = useMemo(() => gigPipelineData.reduce((acc, curr) => acc + curr.value, 0), [gigPipelineData]);

    const chartConfig = {
        realized: { label: "Realized", color: "hsl(var(--chart-2))" },
        pending: { label: "Pending", color: "hsl(var(--chart-4))" },
        faulted: { label: "Faulted", color: "hsl(var(--chart-5))" },
    }

    if (gigPipelineData.length === 0) {
        return <EmptyChartState title="Gig Pipeline" icon={GitCommit} message="No gig data yet. Log a gig to see your pipeline." />;
    }

    return (
        <ChartContainer config={chartConfig} className="relative min-h-[250px]">
            <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                    <Tooltip content={<CustomTooltip />} />
                    <Pie data={gigPipelineData} dataKey="value" nameKey="name" innerRadius={60} strokeWidth={5}>
                        {gigPipelineData.map((entry) => (
                            <Cell key={`cell-${entry.name}`} fill={entry.fill} />
                        ))}
                    </Pie>
                     <Legend content={({ payload }) => (
                        <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs mt-2">
                            {payload?.map((entry, index) => (
                                <div key={`item-${index}`} className="flex items-center gap-1.5">
                                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
                                    <span>{entry.value}</span>
                                </div>
                            ))}
                        </div>
                    )} />
                </PieChart>
            </ResponsiveContainer>
             <div className="absolute text-center" style={{top: '45%', left: '50%', transform: 'translate(-50%, -50%)'}}>
                <p className="text-xs text-muted-foreground">Total Pipeline</p>
                <p className="text-lg font-bold">{formatUGX(totalValue)}</p>
            </div>
        </ChartContainer>
    );
}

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
        <ResponsiveContainer width="100%" height={250}>
            <PieChart>
                <Tooltip content={<CustomTooltip />} />
                <Pie data={expenseData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                     {expenseData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                </Pie>
                <Legend iconSize={10} />
            </PieChart>
        </ResponsiveContainer>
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
    const createMonthFilter = (month: number, year: number) => (isoDate: string) => {
        const d = new Date(isoDate);
        return d.getMonth() === month && d.getFullYear() === year;
    };
    
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const isCurrentMonth = useMemo(() => createMonthFilter(currentMonth, currentYear), [currentMonth, currentYear]);
    const monthName = now.toLocaleString('en-UG', { month: 'long' });

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 my-6">
            <Card className="rounded-xl shadow-sm bg-slate-800/50 border border-slate-700 p-4">
                <CardHeader>
                    <CardTitle>Gig Pipeline (All-Time)</CardTitle>
                </CardHeader>
                <CardContent>
                    <GigPipelineChart />
                </CardContent>
            </Card>

            <Card className="rounded-xl shadow-sm bg-slate-800/50 border border-slate-700 p-4">
                <CardHeader>
                    <CardTitle>Expense Breakdown ({monthName})</CardTitle>
                </CardHeader>
                <CardContent>
                    <ExpenseBreakdownChart monthFilter={isCurrentMonth} monthName={monthName} />
                </CardContent>
            </Card>
            
            <Card className="lg:col-span-2 rounded-xl shadow-sm bg-slate-800/50 border border-slate-700 p-4">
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
