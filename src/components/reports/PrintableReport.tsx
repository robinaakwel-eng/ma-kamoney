
'use client';

import { useMemo } from 'react';
import { Expense, Gig, Income } from '@/types';
import { useSettings } from '@/contexts/SettingsContext';
import { TransactionTable } from './TransactionTable';

interface PrintableReportProps {
  expenses: Expense[];
  income: Income[];
  gigs: Gig[];
  periodLabel: string;
}

export default function PrintableReport({ expenses, income, gigs, periodLabel }: PrintableReportProps) {
  const { settings } = useSettings();
  const { fixed: fixedTarget, expendable: discTarget, investments: invTarget, buffer: bufferTarget } = settings.mbmTargets;

  const metrics = useMemo(() => {
    const totalInc = income.reduce((s, i) => s + i.amount, 0);
    const tier1 = expenses.filter(e => e.tier === 'Tier 1 (Fixed)').reduce((s, e) => s + e.amount, 0);
    const tier2 = expenses.filter(e => e.tier === 'Tier 2 (Discretionary)').reduce((s, e) => s + e.amount, 0);
    const tier3 = expenses.filter(e => e.tier === 'Tier 3 (Investment/One-time)').reduce((s, e) => s + e.amount, 0);
    const tier4 = expenses.filter(e => e.tier === 'Tier 4 (Buffer/Savings)').reduce((s, e) => s + e.amount, 0);
    const totalSpend = tier1 + tier2 + tier3 + tier4;
    const periodNet = totalInc - totalSpend;
    
    const fixedPct = totalInc > 0 ? Math.round((tier1 / totalInc) * 100) : 0;
    const discPct = totalInc > 0 ? Math.round((tier2 / totalInc) * 100) : 0;
    const invPct = totalInc > 0 ? Math.round((tier3 / totalInc) * 100) : 0;
    const bufferPct = totalInc > 0 ? Math.round((tier4 / totalInc) * 100) : 0;
    
    const pendingReceivables = gigs.filter(g => !g.isFaulted && g.status !== 'paid').reduce((s, g) => s + g.remainingBalance, 0);
    
    const collectionRate = gigs.reduce((s, g) => s + g.totalFee, 0) > 0
      ? Math.round((gigs.reduce((s, g) => s + g.amountPaid, 0) / gigs.reduce((s, g) => s + g.totalFee, 0)) * 100)
      : 0;

    return { 
      totalInc, tier1, tier2, tier3, tier4, totalSpend, 
      periodNet, fixedPct, discPct, invPct, bufferPct,
      pendingReceivables, collectionRate
    };
  }, [expenses, income, gigs]);

  const formatUGX = (val: number) => `${settings.currency} ${val.toLocaleString('en-UG')}`;

  const tier1Expenses = expenses.filter(e => e.tier === 'Tier 1 (Fixed)');
  const tier2Expenses = expenses.filter(e => e.tier === 'Tier 2 (Discretionary)');
  const tier3Expenses = expenses.filter(e => e.tier === 'Tier 3 (Investment/One-time)');
  const tier4Expenses = expenses.filter(e => e.tier === 'Tier 4 (Buffer/Savings)');
  const activeReceivables = gigs.filter(g => !g.isFaulted && g.remainingBalance > 0).sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());

  return (
    <div className="bg-white text-black p-8 font-sans" style={{ pageBreakInside: 'avoid', breakInside: 'avoid' }}>
      {/* Header */}
      <header style={{ marginBottom: '32px', borderBottom: '2px solid #111', paddingBottom: '16px' }}>
        <h1 style={{ fontSize: '28px', fontWeight: '700' }}>{settings.practiceTitle}</h1>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#555', marginTop: '8px' }}>
          <span>For: {settings.userName}</span>
          <span>Period: {periodLabel}</span>
          <span>Generated: {new Date().toLocaleDateString('en-UG', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
        </div>
      </header>

      {/* Section 1: Executive Summary */}
      <section style={{ marginBottom: '32px', pageBreakInside: 'avoid' }}>
        <h2 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '16px' }}>Executive Summary</h2>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
          <tbody>
            <tr style={{ backgroundColor: '#f8fafc' }}>
              <td style={{ padding: '12px', border: '1px solid #e2e8f0', fontWeight: '600' }}>Period Income</td>
              <td style={{ padding: '12px', border: '1px solid #e2e8f0' }}>{formatUGX(metrics.totalInc)}</td>
              <td style={{ padding: '12px', border: '1px solid #e2e8f0', fontWeight: '600' }}>Total Spend</td>
              <td style={{ padding: '12px', border: '1px solid #e2e8f0' }}>{formatUGX(metrics.totalSpend)}</td>
            </tr>
            <tr>
              <td style={{ padding: '12px', border: '1px solid #e2e8f0', fontWeight: '600' }}>Period Net</td>
              <td style={{ padding: '12px', border: '1px solid #e2e8f0', color: metrics.periodNet >= 0 ? 'green' : 'red' }}>{formatUGX(metrics.periodNet)}</td>
              <td style={{ padding: '12px', border: '1px solid #e2e8f0', fontWeight: '600' }}>Pending Receivables</td>
              <td style={{ padding: '12px', border: '1px solid #e2e8f0' }}>{formatUGX(metrics.pendingReceivables)}</td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* Section 2: MBM Scorecard */}
      <section style={{ marginBottom: '32px', pageBreakInside: 'avoid' }}>
        <h2 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '16px' }}>MBM Scorecard</h2>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          {/* Fixed */}
          <div style={{ border: '2px solid #3b82f6', borderRadius: '8px', padding: '16px' }}>
            <h3 style={{ fontWeight: '600' }}>Fixed (Body)</h3>
            <p style={{ fontSize: '12px', color: '#555', marginTop: '4px' }}>Target: ≤{fixedTarget}%</p>
            <p style={{ fontSize: '24px', fontWeight: '700', marginTop: '8px', color: metrics.fixedPct <= fixedTarget ? 'green' : 'red' }}>{metrics.fixedPct}% <span style={{fontSize: '16px'}}>{metrics.fixedPct <= fixedTarget ? '✓' : '✗'}</span></p>
          </div>
          {/* Discretionary */}
          <div style={{ border: '2px solid #f59e0b', borderRadius: '8px', padding: '16px' }}>
            <h3 style={{ fontWeight: '600' }}>Discretionary</h3>
            <p style={{ fontSize: '12px', color: '#555', marginTop: '4px' }}>Target: ~{discTarget}%</p>
            <p style={{ fontSize: '24px', fontWeight: '700', marginTop: '8px', color: metrics.discPct <= discTarget ? 'green' : 'red' }}>{metrics.discPct}% <span style={{fontSize: '16px'}}>{metrics.discPct <= discTarget ? '✓' : '✗'}</span></p>
          </div>
          {/* Investments */}
          <div style={{ border: '2px solid #a855f7', borderRadius: '8px', padding: '16px' }}>
            <h3 style={{ fontWeight: '600' }}>Investments (Future)</h3>
            <p style={{ fontSize: '12px', color: '#555', marginTop: '4px' }}>Target: ≥{invTarget}%</p>
            <p style={{ fontSize: '24px', fontWeight: '700', marginTop: '8px', color: metrics.invPct >= invTarget ? 'green' : 'red' }}>{metrics.invPct}% <span style={{fontSize: '16px'}}>{metrics.invPct >= invTarget ? '✓' : '✗'}</span></p>
          </div>
          {/* Buffer */}
          <div style={{ border: '2px solid #10b981', borderRadius: '8px', padding: '16px' }}>
            <h3 style={{ fontWeight: '600' }}>Buffer/Savings (Mind)</h3>
            <p style={{ fontSize: '12px', color: '#555', marginTop: '4px' }}>Target: ≥{bufferTarget}%</p>
            <p style={{ fontSize: '24px', fontWeight: '700', marginTop: '8px', color: metrics.bufferPct >= bufferTarget ? 'green' : 'red' }}>{metrics.bufferPct}% <span style={{fontSize: '16px'}}>{metrics.bufferPct >= bufferTarget ? '✓' : '✗'}</span></p>
          </div>
        </div>
      </section>
      
      {/* Section 3: Ledgers */}
      <div style={{ pageBreakInside: 'avoid' }}>
        <h2 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '16px' }}>Transaction Ledgers</h2>
        <TransactionTable title="Tier 1: Fixed Expenses" data={tier1Expenses} type="expense" accentColor="#3b82f6" emptyMsg="No Tier 1 expenses for this period." />
        <TransactionTable title="Tier 2: Discretionary Expenses" data={tier2Expenses} type="expense" accentColor="#f59e0b" emptyMsg="No Tier 2 expenses for this period." />
        <TransactionTable title="Tier 3: Investment Expenses" data={tier3Expenses} type="expense" accentColor="#a855f7" emptyMsg="No Tier 3 expenses for this period." />
        <TransactionTable title="Tier 4: Buffer & Savings" data={tier4Expenses} type="expense" accentColor="#10b981" emptyMsg="No Tier 4 transfers for this period." />
        <TransactionTable title="Income Ledger" data={income} type="income" accentColor="#10b981" emptyMsg="No income for this period." />
      </div>

      {/* Section 4: Receivables */}
      {activeReceivables.length > 0 && (
        <section style={{ pageBreakBefore: 'always' }}>
           <h2 style={{ fontSize: '20px', fontWeight: '600', marginBottom: '16px' }}>Active Receivables</h2>
           <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr>
                  <th style={{ borderBottom: '1px solid #cbd5e1', textAlign: 'left', padding: '8px' }}>Client & Description</th>
                  <th style={{ borderBottom: '1px solid #cbd5e1', textAlign: 'left', padding: '8px' }}>Due Date</th>
                  <th style={{ borderBottom: '1px solid #cbd5e1', textAlign: 'right', padding: '8px' }}>Remaining Balance</th>
                </tr>
              </thead>
              <tbody>
                {activeReceivables.map((gig) => (
                  <tr key={gig.id}>
                    <td style={{ borderBottom: '1px solid #e2e8f0', padding: '8px' }}>
                      <p style={{fontWeight: '600'}}>{gig.clientName}</p>
                      {gig.description && <p style={{color: '#555'}}>{gig.description}</p>}
                    </td>
                    <td style={{ borderBottom: '1px solid #e2e8f0', padding: '8px' }}>{new Date(gig.dueDate).toLocaleDateString('en-UG')}</td>
                    <td style={{ borderBottom: '1px solid #e2e8f0', padding: '8px', textAlign: 'right' }}>{formatUGX(gig.remainingBalance)}</td>
                  </tr>
                ))}
              </tbody>
           </table>
        </section>
      )}

      {/* Footer */}
      <footer style={{ marginTop: '48px', paddingTop: '16px', borderTop: '1px solid #ccc', fontSize: '10px', color: '#888', textAlign: 'center' }}>
          <p>{settings.reportFooter}</p>
      </footer>
    </div>
  );
}

    