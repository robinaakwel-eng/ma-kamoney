'use client';

import { useMemo, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useFinancials } from '@/contexts/FinancialContext';
import { isLast30Days, isLastMonth, createMonthFilter, getCurrentMonthName, isoToLocalDate } from '@/lib/dateUtils';
import { Button } from '@/components/ui/button';
import { ExecutiveSummary } from '@/components/reports/ExecutiveSummary';
import { MBMScorecard } from '@/components/reports/MBMScorecard';
import { ThreeTierBreakdown } from '@/components/reports/ThreeTierBreakdown';
import { GigPipeline } from '@/components/reports/GigPipeline';

type DateRange = 'thisMonth' | 'lastMonth' | 'last30' | 'allTime' | 'custom';

export default function ReportsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { expenses, income, gigs } = useFinancials();

  // State from URL
  const range = (searchParams.get('range') as DateRange) || 'thisMonth';
  const startDate = searchParams.get('start') || '';
  const endDate = searchParams.get('end') || '';

  // State setters that update URL
  const setRange = (newRange: DateRange) => {
    router.push(`/reports?range=${newRange}`);
  };

  const setCustomDate = (type: 'start' | 'end', value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('range', 'custom');
    if (value) {
      params.set(type, value);
    } else {
      params.delete(type);
    }
    router.replace(`/reports?${params.toString()}`);
  };

  // Derived state for validation and filtering
  const today = new Date().toISOString().split('T')[0];
  const isInvalidRange = range === 'custom' && !!startDate && !!endDate && startDate > endDate;
  
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const isCurrentMonth = useMemo(() => createMonthFilter(currentMonth, currentYear), [currentMonth, currentYear]);

  // Memoized filter engine
  const filterByDate = useCallback((isoDate: string) => {
    if (!isoDate) return false;
    
    if (range === 'custom') {
      if (isInvalidRange) return false;
      const localDate = isoToLocalDate(isoDate);
      const meetsStart = startDate ? localDate >= startDate : true;
      const meetsEnd = endDate ? localDate <= endDate : true;
      return meetsStart && meetsEnd;
    }
    
    switch (range) {
      case 'thisMonth': return isCurrentMonth(isoDate);
      case 'lastMonth': return isLastMonth(isoDate);
      case 'last30': return isLast30Days(isoDate);
      case 'allTime': return true;
      default: return true;
    }
  }, [range, startDate, endDate, isInvalidRange, isCurrentMonth]);

  // Memoized data derivation
  const reportExpenses = useMemo(() => expenses.filter(e => filterByDate(e.date)), [expenses, filterByDate]);
  const reportIncome = useMemo(() => income.filter(i => filterByDate(i.date)), [income, filterByDate]);
  const reportGigs = useMemo(() => gigs, [gigs]); // Pipeline is always all-time

  // Human-readable label formatting
  const formatDisplayDate = (iso: string) => new Date(iso).toLocaleDateString('en-UG', { day: 'numeric', month: 'short', year: 'numeric' });

  const periodLabel = useMemo(() => {
    const lastMonthDate = new Date();
    lastMonthDate.setMonth(lastMonthDate.getMonth() - 1);
    const lastMonthName = lastMonthDate.toLocaleString('en-UG', { month: 'long' });
    const lastMonthYear = lastMonthDate.getFullYear();

    const labels: Record<DateRange, string> = {
      thisMonth: `${getCurrentMonthName()} ${currentYear}`,
      lastMonth: `${lastMonthName} ${lastMonthYear}`,
      last30: 'Last 30 Days',
      allTime: 'All Time',
      custom: startDate && endDate && !isInvalidRange
        ? `${formatDisplayDate(startDate)} - ${formatDisplayDate(endDate)}`
        : startDate && !isInvalidRange
        ? `From ${formatDisplayDate(startDate)}`
        : isInvalidRange 
        ? 'Invalid Range'
        : 'Custom Range'
    };
    return labels[range];
  }, [range, currentYear, startDate, endDate, isInvalidRange]);
  
  const dateRanges: { label: string; value: DateRange }[] = [
    { label: 'This Month', value: 'thisMonth' },
    { label: 'Last Month', value: 'lastMonth' },
    { label: 'Last 30 Days', value: 'last30' },
    { label: 'All Time', value: 'allTime' },
    { label: 'Custom', value: 'custom' },
  ];

  return (
    <main className="p-4 sm:p-6 space-y-8">
        <h1 className="text-3xl font-bold tracking-tight">Financial Reports</h1>

        <div className="flex flex-col">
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

            {range === 'custom' && (
                <div className="flex flex-col gap-2 mt-4 animate-in fade-in slide-in-from-top-2">
                    <div className="flex gap-4 items-center flex-wrap">
                        <input type="date" value={startDate} max={endDate || today} onChange={(e) => setCustomDate('start', e.target.value)} className="bg-slate-800 text-white p-2 rounded-lg border border-slate-700 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                        <span className="text-slate-400 text-sm">to</span>
                        <input type="date" value={endDate} min={startDate} max={today} onChange={(e) => setCustomDate('end', e.target.value)} className="bg-slate-800 text-white p-2 rounded-lg border border-slate-700 text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                    </div>
                    {isInvalidRange && <p className="text-red-400 text-sm mt-1">⚠️ Start date must be before end date.</p>}
                </div>
            )}
        </div>

        <div>
            <ExecutiveSummary expenses={reportExpenses} income={reportIncome} gigs={reportGigs} periodLabel={periodLabel} />
            <MBMScorecard expenses={reportExpenses} income={reportIncome} periodLabel={periodLabel} />
            <ThreeTierBreakdown expenses={reportExpenses} periodLabel={periodLabel} />
            <GigPipeline gigs={reportGigs} periodLabel={periodLabel} />
        </div>
    </main>
  );
}
