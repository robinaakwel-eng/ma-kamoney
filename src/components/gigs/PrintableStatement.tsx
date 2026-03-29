'use client';

import type { Gig } from '@/types';
import type { Settings as AppSettings } from '@/contexts/SettingsContext';

interface PrintableStatementProps {
  clientName: string;
  gigs: Gig[];
  totalOutstanding: number;
  statementNotes: string;
  settings: AppSettings;
}

const PrintableStatement = ({ clientName, gigs, totalOutstanding, statementNotes, settings }: PrintableStatementProps) => {

  const formatUGX = (val: number) => `${settings.currency} ${val.toLocaleString('en-UG')}`;
  const today = new Date().toLocaleDateString('en-GB'); // DD/MM/YYYY
  const reference = `TB-${clientName.slice(0, 3).toUpperCase()}-${new Date().toISOString().split('T')[0]}`;
  let runningBalance = 0;

  return (
    <div id="printable-statement-content" style={{ background: 'white', color: 'black', width: '100%', display: 'block' }}>
      {/* Header */}
      <header className="flex justify-between items-start pb-4 border-b-2 border-gray-800 break-inside-avoid mb-8" style={{ pageBreakInside: 'avoid' }}>
        <div>
          <h1 className="font-bold text-lg">{settings.practiceTitle}</h1>
          <p className="text-sm">{settings.userName}</p>
          <p className="text-sm text-gray-600">{settings.userAddress}</p>
          <p className="text-sm text-gray-600">{settings.userPhone}</p>
        </div>
        <div className="text-right">
          <h2 className="font-bold text-2xl uppercase text-gray-800">Statement</h2>
          <p className="text-xs mt-2">Ref: {reference}</p>
          <p className="text-xs">Date: {today}</p>
          <p className="text-sm mt-2">Client: <strong>{clientName}</strong></p>
        </div>
      </header>

      {/* Table */}
      <div className="mt-8">
        <table className="w-full border-collapse border border-gray-300 text-sm">
          <thead>
            <tr className="bg-gray-100 font-bold">
              <th className="border border-gray-300 p-2 text-left">Date</th>
              <th className="border border-gray-300 p-2 text-left">Invoice #</th>
              <th className="border border-gray-300 p-2 text-left">Description</th>
              <th className="border border-gray-300 p-2 text-right">Billed</th>
              <th className="border border-gray-300 p-2 text-right">Paid</th>
              <th className="border border-gray-300 p-2 text-right">Balance</th>
            </tr>
          </thead>
          <tbody>
            {gigs.map(gig => {
              const balanceEffect = gig.isFaulted ? 0 : (gig.totalFee - gig.amountPaid);
              runningBalance += balanceEffect;
              const isPaid = gig.status === 'paid' && !gig.isFaulted;
              const rowClass = isPaid ? 'text-gray-400' : gig.isFaulted ? 'text-red-400' : '';

              return (
                <tr key={gig.id} className={`break-inside-avoid border-b border-gray-300 ${rowClass}`} style={{ pageBreakInside: 'avoid' }}>
                  <td className="border border-gray-300 p-2">{new Date(gig.dueDate).toLocaleDateString('en-GB')}</td>
                  <td className="border border-gray-300 p-2">{gig.invoiceNumber || '-'}</td>
                  <td className="border border-gray-300 p-2">{gig.description || '-'}</td>
                  <td className="border border-gray-300 p-2 text-right font-mono">{formatUGX(gig.totalFee)}</td>
                  <td className="border border-gray-300 p-2 text-right font-mono">{formatUGX(gig.amountPaid)}</td>
                  <td className="border border-gray-300 p-2 text-right font-mono">
                    {gig.isFaulted ? <span className="font-bold">WRITTEN OFF</span> : formatUGX(runningBalance)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <footer className="break-inside-avoid mt-8 flex justify-between items-end pt-4 border-t border-gray-300" style={{ pageBreakInside: 'avoid' }}>
        <div className="text-sm w-1/2">
          <h4 className="font-bold">Notes:</h4>
          <p className="text-gray-700 whitespace-pre-wrap">{statementNotes || "Thank you for your business."}</p>
        </div>
        <div className="text-right">
          <p className="text-gray-600">Total Outstanding:</p>
          <p className={`font-bold text-2xl ${totalOutstanding > 0 ? 'text-red-600' : 'text-green-600'}`}>
            {formatUGX(totalOutstanding)}
          </p>
        </div>
      </footer>
    </div>
  );
};

export default PrintableStatement;
