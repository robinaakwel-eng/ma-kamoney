'use client';

import { useState } from 'react';
import { useFinancials } from '@/contexts/FinancialContext';
import { DataEntryTabs } from '@/components/forms/DataEntryTabs';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import type { Gig } from '@/types';

const formatUGX = (amount: number) => {
  if (typeof amount !== 'number') return `UGX 0`;
  return `UGX ${amount.toLocaleString('en-US')}`;
};

function GigsLedger() {
    const { gigs, toggleGigFaultStatus, isLoadingFinancials } = useFinancials();
    const [togglingId, setTogglingId] = useState<string | null>(null);

    const handleToggle = async (gigId: string, isCurrentlyFaulted: boolean) => {
        setTogglingId(gigId);
        try {
            await toggleGigFaultStatus(gigId, isCurrentlyFaulted);
        } catch (error) {
            // Error is already toasted in the context
        } finally {
            setTogglingId(null);
        }
    };
    
    if (isLoadingFinancials) {
        return <div className="flex justify-center items-center p-8"><Loader2 className="h-8 w-8 animate-spin" /></div>;
    }

    if (!gigs || gigs.length === 0) {
        return <p className="text-center text-muted-foreground mt-8">No gigs logged yet.</p>;
    }

    const getBadgeClass = (status: Gig['status']) => {
        switch (status) {
            case 'paid':
                return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/50 dark:text-green-300 dark:border-green-700';
            case 'partial':
                return 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/50 dark:text-yellow-300 dark:border-yellow-700';
            case 'pending':
                return 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/50 dark:text-orange-300 dark:border-orange-700';
            case 'faulted':
                 return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/50 dark:text-red-300 dark:border-red-700';
            default:
                return 'bg-secondary text-secondary-foreground border-border';
        }
    }

    return (
        <div className="space-y-6 mt-8">
            <h2 className="text-2xl font-bold tracking-tight">Gig Ledger</h2>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {gigs.map((gig) => (
                    <Card key={gig.id} className={`flex flex-col transition-colors ${gig.isFaulted ? 'bg-muted/30 border-dashed' : ''}`}>
                        <CardHeader>
                            <div className="flex justify-between items-start">
                                <CardTitle className="truncate pr-4">{gig.clientName}</CardTitle>
                                <Badge variant="outline" className={getBadgeClass(gig.status)}>{gig.status}</Badge>
                            </div>
                            <CardDescription>
                                Due: {format(new Date(gig.dueDate), 'PPP')}
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex-grow space-y-3">
                             <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">Total Fee:</span>
                                <span className="font-mono">{formatUGX(gig.totalFee)}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">Amount Paid:</span>
                                <span className="font-mono">{formatUGX(gig.amountPaid)}</span>
                            </div>
                             <div className="flex justify-between font-semibold">
                                <span className="text-muted-foreground">Balance:</span>
                                <span className="font-mono">{formatUGX(gig.remainingBalance)}</span>
                            </div>
                        </CardContent>
                        <CardFooter className="flex items-center justify-between bg-black/5 dark:bg-black/20 py-3 px-6">
                             <div className="flex items-center space-x-2">
                                <Switch
                                    id={`fault-switch-${gig.id}`}
                                    checked={gig.isFaulted}
                                    onCheckedChange={() => handleToggle(gig.id, gig.isFaulted)}
                                    disabled={togglingId === gig.id}
                                    aria-label="Toggle faulted status"
                                />
                                <Label htmlFor={`fault-switch-${gig.id}`} className="text-xs font-semibold">Mark as Faulted</Label>
                            </div>
                             {togglingId === gig.id && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                        </CardFooter>
                    </Card>
                ))}
            </div>
        </div>
    );
}


export default function GigsPage() {
  return (
    <main className="p-4 sm:p-6 space-y-8">
      <DataEntryTabs />
      <GigsLedger />
    </main>
  );
}
