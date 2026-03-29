'use client';

import { useMemo } from 'react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Banknote } from 'lucide-react';
import type { Gig } from '@/types';

interface ClientProfile {
  clientName: string;
  gigs: Gig[];
  totalBilled: number;
  totalReceived: number;
  outstandingBalance: number;
  clearedGigs: number;
  activeGigs: number;
  faultedGigs: number;
  lastActivity: string;
}

interface ClientCardProps {
  client: ClientProfile;
  onViewProfile: () => void;
  onAllocate: () => void;
  creditBalance?: number;
}

const formatUGX = (amount: number) => `UGX ${amount.toLocaleString('en-UG')}`;

const StatBox = ({ label, value, color }: { label: string; value: number; color?: string }) => (
  <div className="flex-1 text-center">
    <p className={`text-xl font-bold ${color || 'text-slate-200'}`}>{value}</p>
    <p className="text-xs text-slate-500 uppercase tracking-wider">{label}</p>
  </div>
);

export function ClientCard({ client, onViewProfile, onAllocate, creditBalance }: ClientCardProps) {
  const {
    clientName,
    outstandingBalance,
    lastActivity,
    totalBilled,
    totalReceived,
    clearedGigs,
    activeGigs,
    faultedGigs,
  } = client;

  const totalGigs = clearedGigs + activeGigs + faultedGigs;
  const hasCredit = creditBalance && creditBalance > 0;

  return (
    <div className="bg-slate-900/50 border border-slate-700 rounded-xl p-5 flex flex-col gap-4">
      {/* Header */}
      <div className="flex justify-between items-start gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-100">{clientName}</h3>
          <p className="text-xs text-slate-500">
            Last activity: {lastActivity ? format(new Date(lastActivity), 'dd MMM yyyy') : 'N/A'}
          </p>
        </div>
        {outstandingBalance > 0 ? (
          <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/30 whitespace-nowrap">
            Balance Due
          </Badge>
        ) : (
          <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/30 whitespace-nowrap">
            All Clear ✓
          </Badge>
        )}
      </div>

      {/* Stats Row */}
      <div className="flex items-center justify-around bg-slate-800/60 rounded-lg p-3">
        <StatBox label="Total Gigs" value={totalGigs} />
        <StatBox label="Cleared" value={clearedGigs} color="text-emerald-400" />
        <StatBox label="Outstanding" value={activeGigs} color="text-amber-400" />
      </div>

      {/* Financials */}
      <div className="space-y-1.5 text-sm">
        <div className="flex justify-between">
          <span className="text-slate-400">Total Billed:</span>
          <span className="font-mono text-slate-300">{formatUGX(totalBilled)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Total Received:</span>
          <span className="font-mono text-emerald-400">{formatUGX(totalReceived)}</span>
        </div>
        <div className="flex justify-between font-bold">
          <span className="text-slate-300">Outstanding Balance:</span>
          <span className={`font-mono ${outstandingBalance > 0 ? 'text-amber-300' : 'text-slate-400'}`}>
            {formatUGX(outstandingBalance)}
          </span>
        </div>
      </div>

      {/* Footer Action */}
      <div className="mt-auto pt-4">
        {hasCredit && (
          <div className="flex justify-between text-xs mb-3 pt-2 border-t border-slate-800">
            <span className="text-blue-400">Credit Balance</span>
            <span className="text-blue-400 font-medium">{formatUGX(creditBalance!)}</span>
          </div>
        )}
        <div className="flex items-center gap-3">
          <Button onClick={onViewProfile} variant="outline" className="flex-1">
            View Profile
          </Button>
          <Button onClick={onAllocate} variant="default" className="flex-1 bg-emerald-600 hover:bg-emerald-500">
            <Banknote className="mr-2 h-4 w-4" />
            Pay
          </Button>
        </div>
      </div>
    </div>
  );
}
