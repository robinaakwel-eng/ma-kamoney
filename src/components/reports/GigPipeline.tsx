'use client';

import type { Gig } from '@/types';

interface GigPipelineProps {
  gigs: Gig[];
  periodLabel: string;
}

export function GigPipeline({ gigs, periodLabel }: GigPipelineProps) {
  return (
    <div className="p-6 bg-slate-800/50 border border-slate-700 rounded-xl mb-6">
      <h3 className="font-bold text-lg mb-2">Gig Pipeline Analysis</h3>
      <p className="text-slate-400 text-sm mb-4">Period: {periodLabel}</p>
      <p>Coming Soon</p>
    </div>
  );
}
