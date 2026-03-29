
'use client';

import { useMemo, useCallback, useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams, useRouter } from 'next/navigation';
import { useFinancials } from '@/contexts/FinancialContext';
import { isLast30Days, isLastMonth, createMonthFilter, getCurrentMonthName, isoToLocalDate } from '@/lib/dateUtils';
import { Button } from '@/components/ui/button';
import { ExecutiveSummary } from '@/components/reports/ExecutiveSummary';
import { MBMScorecard } from '@/components/reports/MBMScorecard';
import { ThreeTierBreakdown } from '@/components/reports/ThreeTierBreakdown';
import { GigPipeline } from '@/components/reports/GigPipeline';
import { Printer, X } from 'lucide-react';

const PrintableReport = dynamic(() => import('@/components/reports/PrintableReport'), { ssr: false });

type DateRange = 'thisMonth' | 'lastMonth' | 'last30' | 'allTime' | 'custom';

export default function ReportsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { expenses, income, gigs } = useFinancials();

  // State from URL
  const range = (searchParams.get('range') as DateRange) || 'thisMonth';
  const startDate = searchParams.get('start') || '';
  const endDate = searchParams.get('end') || '';
  const [showPreview, setShowPreview] = useState(false);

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

  // Centralized Metrics Calculation
  const metrics = useMemo(() => {
    const periodIncome = reportIncome.reduce((s, i) => s + Number(i.amount), 0);
    const tier1Spend = reportExpenses.filter(e => e.tier === 'Tier 1 (Fixed)').reduce((s, e) => s + Number(e.amount), 0);
    const tier2Spend = reportExpenses.filter(e => e.tier === 'Tier 2 (Discretionary)').reduce((s, e) => s + Number(e.amount), 0);
    const tier3Spend = reportExpenses.filter(e => e.tier === 'Tier 3 (Investment/One-time)').reduce((s, e) => s + Number(e.amount), 0);
    const tier4Spend = reportExpenses.filter(e => e.tier === 'Tier 4 (Buffer/Savings)').reduce((s, e) => s + Number(e.amount), 0);
    
    const totalSpend = tier1Spend + tier2Spend + tier3Spend + tier4Spend;
    const periodNet = periodIncome - totalSpend;
    
    const pendingReceivables = (reportGigs || []).filter(g => !g.isFaulted && g.status !== 'paid').reduce((s, g) => s + Number(g.remainingBalance), 0);
    
    const fixedLoadPct = periodIncome > 0 ? Math.round((tier1Spend / periodIncome) * 100) : 0;
    const deltaAmount = periodIncome > 0 ? Math.round(Math.abs(((fixedLoadPct - 50) / 100) * periodIncome)) : 0;

    const discPct = periodIncome > 0 ? Math.round((tier2Spend / periodIncome) * 100) : 0;
    const invPct = periodIncome > 0 ? Math.round((tier3Spend / periodIncome) * 100) : 0;
    const bufferPct = periodIncome > 0 ? Math.round((tier4Spend / periodIncome) * 100) : 0;

    return { 
      periodIncome, 
      tier1Spend, 
      tier2Spend, 
      tier3Spend,
      tier4Spend,
      totalSpend, 
      periodNet, 
      pendingReceivables, 
      fixedLoadPct, 
      deltaAmount, 
      hasIncome: periodIncome > 0,
      discPct,
      invPct,
      bufferPct
    };
  }, [reportExpenses, reportIncome, reportGigs]);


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

  // ESC key listener for modal
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowPreview(false);
    };
    if (showPreview) {
      window.addEventListener('keydown', handleEsc);
    }
    return () => {
      window.removeEventListener('keydown', handleEsc);
    };
  }, [showPreview]);

  return (
    <main className="p-4 sm:p-6 space-y-8">
      <div>
          <div className="flex justify-between items-center">
              <h1 className="text-3xl font-bold tracking-tight">Financial Reports</h1>
              <button
                onClick={() => setShowPreview(true)}
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2"
              >
                <Printer className="w-4 h-4" />
                Generate PDF
              </button>
          </div>

          <div className="flex flex-col mt-4">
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

          <div className="mt-8">
              <ExecutiveSummary metrics={metrics} periodLabel={periodLabel} />
              <MBMScorecard expenses={reportExpenses} income={reportIncome} periodLabel={periodLabel} />
              <ThreeTierBreakdown expenses={reportExpenses} periodLabel={periodLabel} />
              <GigPipeline gigs={reportGigs} periodLabel={periodLabel} />
          </div>
      </div>
      
      {showPreview && (
        <div 
          className="fixed inset-0 z-[9999] bg-black/80 flex flex-col print:bg-white print-modal-overlay"
          onClick={() => setShowPreview(false)}
        >
          {/* Sticky toolbar - hidden when printing */}
          <div 
            className="print:hidden print-hide bg-slate-900 border-b border-slate-700 px-6 py-3 flex justify-between items-center flex-shrink-0"
            onClick={e => e.stopPropagation()}
          >
            <div>
              <h2 className="text-white font-bold">
                Report Preview
              </h2>
              <p className="text-slate-400 text-xs">
                {periodLabel}
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => window.print()}
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2"
              >
                <Printer className="w-4 h-4" />
                Print / Save as PDF
              </button>
              <button
                onClick={() => setShowPreview(false)}
                className="bg-slate-700 hover:bg-slate-600 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2"
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
            </div>
          </div>

          {/* Scrollable preview area */}
          <div 
            className="flex-1 overflow-y-auto bg-gray-100 p-6 print:p-0 print:bg-white print-preview-wrapper"
            onClick={e => e.stopPropagation()}
          >
            <div 
              id="printable-report-content"
              className="max-w-4xl mx-auto bg-white shadow-2xl rounded-lg min-h-screen p-8 print:shadow-none print:rounded-none print-report-container">
              <PrintableReport
                expenses={reportExpenses}
                income={reportIncome}
                gigs={reportGigs}
                periodLabel={periodLabel}
              />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

    