'use client';

import type { Expense, Income } from '@/types';

interface TransactionTableProps {
  title: string;
  data: (Expense | Income)[];
  type: 'expense' | 'income';
  accentColor: string;
  emptyMsg: string;
}

export function TransactionTable({ title, data, type, accentColor, emptyMsg }: TransactionTableProps) {
  if (!data || data.length === 0) {
    return (
      <div style={{ marginBottom: '24px' }}>
        <h4 style={{ fontSize: '16px', fontWeight: '600', borderBottom: `2px solid ${accentColor}`, paddingBottom: '8px', marginBottom: '8px' }}>{title}</h4>
        <p style={{ fontStyle: 'italic', fontSize: '12px', color: '#666' }}>{emptyMsg}</p>
      </div>
    );
  }

  const sortedData = [...data].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const total = sortedData.reduce((sum, item) => sum + item.amount, 0);

  const formatDate = (iso: string) => new Date(iso).toLocaleDateString('en-UG', { day: 'numeric', month: 'short' });

  return (
    <div style={{ marginBottom: '24px' }}>
      <h4 style={{ fontSize: '16px', fontWeight: '600', borderBottom: `2px solid ${accentColor}`, paddingBottom: '8px', marginBottom: '8px' }}>{title}</h4>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
        <thead>
          <tr>
            <th style={{ borderBottom: '1px solid #cbd5e1', textAlign: 'left', padding: '8px' }}>Date</th>
            <th style={{ borderBottom: '1px solid #cbd5e1', textAlign: 'left', padding: '8px' }}>{type === 'expense' ? 'Category' : 'Source'}</th>
            <th style={{ borderBottom: '1px solid #cbd5e1', textAlign: 'left', padding: '8px', minWidth: '100px' }}>Description/Note</th>
            {type === 'income' && <th style={{ borderBottom: '1px solid #cbd5e1', textAlign: 'left', padding: '8px' }}>Type</th>}
            <th style={{ borderBottom: '1px solid #cbd5e1', textAlign: 'right', padding: '8px' }}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {sortedData.map((item) => (
            <tr key={item.id}>
              <td style={{ borderBottom: '1px solid #e2e8f0', padding: '8px' }}>{formatDate(item.date)}</td>
              <td style={{ borderBottom: '1px solid #e2e8f0', padding: '8px' }}>{type === 'expense' ? (item as Expense).category : (item as Income).source}</td>
              <td style={{ borderBottom: '1px solid #e2e8f0', padding: '8px' }}>{type === 'expense' ? (item as Expense).description : (item as Income).notes}</td>
              {type === 'income' && <td style={{ borderBottom: '1px solid #e2e8f0', padding: '8px' }}>{(item as Income).type}</td>}
              <td style={{ borderBottom: '1px solid #e2e8f0', padding: '8px', textAlign: 'right' }}>{item.amount.toLocaleString('en-UG')}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={type === 'expense' ? 3 : 4} style={{ textAlign: 'right', fontWeight: '700', paddingTop: '12px', paddingRight: '8px' }}>Total</td>
            <td style={{ textAlign: 'right', fontWeight: '700', paddingTop: '12px', paddingRight: '8px' }}>UGX {total.toLocaleString('en-UG')}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
