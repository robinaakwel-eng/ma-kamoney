'use client';

import { useMemo, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useFinancials } from '@/contexts/FinancialContext';
import { isLast30Days, isLastMonth, createMonthFilter, getCurrentMonthName } from '@/lib/dateUtils';
import { Button } from '@/components/ui/button';
import { ExecutiveSummary } from '@/components/reports/ExecutiveSummary';
import { MBMScorecard } from '@/components/reports/MBMScorecard';
import { ThreeTierBreakdown } from '@/components/reports/ThreeTierBreakdown';
import { GigPipeline } from '@/components/reports/GigPipeline';

type DateRange = 'thisMonth' | 'lastMonth' | 'last30' | 'allTime';

export default function ReportsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { expenses, income, gigs } = useFinancials();

  const range = (searchParams.get('range') as DateRange) || 'thisMonth';
  const setRange = (newRange: DateRange) => {
    router.push(`/reports?range=${newRange}`);
  };

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const isCurrentMonth = useMemo(() => createMonthFilter(currentMonth, currentYear), [currentMonth, currentYear]);

  const filterByDate = useCallback((isoDate: string) => {
    if (!isoDate) return false;
    switch (range) {
      case 'thisMonth':
        return isCurrentMonth(isoDate);
      case 'lastMonth':
        return isLastMonth(isoDate);
      case 'last30':
        return isLast30Days(isoDate);
      case 'allTime':
        return true;
      default:
        return true;
    }
  }, [range, isCurrentMonth]);

  const reportExpenses = useMemo(() => expenses.filter(e => filterByDate(e.date)), [expenses, filterByDate]);
  const reportIncome = useMemo(() => income.filter(i => filterByDate(i.date)), [income, filterByDate]);
  const reportGigs = useMemo(() => gigs, [gigs]); // Pipeline is always all-time

  const periodLabel = useMemo(() => {
    const lastMonthDate = new Date();
    lastMonthDate.setMonth(lastMonthDate.getMonth() - 1);
    const lastMonthName = lastMonthDate.toLocaleString('en-UG', { month: 'long' });
    const lastMonthYear = lastMonthDate.getFullYear();

    const labels: Record<DateRange, string> = {
      thisMonth: `${getCurrentMonthName()} ${currentYear}`,
      lastMonth: `${lastMonthName} ${lastMonthYear}`,
      last30: 'Last 30 Days',
      allTime: 'All Time'
    };
    return labels[range];
  }, [range, currentYear]);
  
  const dateRanges: { label: string; value: DateRange }[] = [
    { label: 'This Month', value: 'thisMonth' },
    { label: 'Last Month', value: 'lastMonth' },
    { label: 'Last 30 Days', value: 'last30' },
    { label: 'All Time', value: 'allTime' },
  ];

  return (
    <main className="p-4 sm:p-6 space-y-8">
        <h1 className="text-3xl font-bold tracking-tight">Financial Reports</h1>

        <div className="flex items-center gap-2 flex-wrap">
            {dateRanges.map(({label, value}) => (
                <Button 
                    key={value}
                    variant={range === value ? 'default' : 'outline'}
                    onClick={() => setRange(value)}
                >
                    {label}
                </Button>
            ))}
        </div>

        <div>
            <ExecutiveSummary expenses={reportExpenses} income={reportIncome} periodLabel={periodLabel} />
            <MBMScorecard expenses={reportExpenses} income={reportIncome} periodLabel={periodLabel} />
            <ThreeTierBreakdown expenses={reportExpenses} periodLabel={periodLabel} />
            <GigPipeline gigs={reportGigs} periodLabel={periodLabel} />
        </div>
    </main>
  );
}
