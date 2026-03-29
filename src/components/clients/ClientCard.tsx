'use client';

import { useMemo } from 'react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
}

const formatUGX = (amount: number) => `UGX ${amount.toLocaleString('en-UG')}`;

const StatBox = ({ label, value, color }: { label: string; value: number; color?: string }) => (
  <div className="flex-1 text-center">
    <p className={`text-xl font-bold ${color || 'text-slate-200'}`}>{value}</p>
    <p className="text-xs text-slate-500 uppercase tracking-wider">{label}</p>
  </div>
);

export function ClientCard({ client, onViewProfile }: ClientCardProps) {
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
        <Button onClick={onViewProfile} variant="outline" className="w-full">
          View Profile & History
        </Button>
      </div>
    </div>
  );
}
