'use client';

import React, { useState, useMemo, useEffect, useCallback, Suspense } from 'react';
import dynamic from 'next/dynamic';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useAuthContext } from '@/contexts/AuthContext';
import { useFinancials } from '@/contexts/FinancialContext';
import { useSettings } from '@/contexts/SettingsContext';
import { FullScreenLoader } from '@/components/shared/FullScreenLoader';
import { SearchSortBar } from '@/components/ui/SearchSortBar';
import { ClientCard } from '@/components/clients/ClientCard';
import { X, FileText, Printer, BadgePercent, Banknote, AlertCircle, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { format } from 'date-fns';
import { getLocalToday } from '@/lib/dateUtils';
import type { Gig } from '@/types';

const PrintableStatement = dynamic(() => import('@/components/gigs/PrintableStatement'), { ssr: false });

const formatUGX = (amount: number) => `UGX ${amount.toLocaleString('en-UG')}`;
const sanitizeAmount = (v: unknown) => { const n = Number(v); return isFinite(n) ? n : 0; };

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

function ClientsPageContents() {
  const { user, isLoading } = useAuthContext();
  const authRouter = useRouter();
  const { gigs, isLoadingFinancials, clientCredits, allocateClientPayment } = useFinancials();
  const { settings, isLoading: isLoadingSettings } = useSettings();

  // URL State
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const searchQuery = searchParams.get('q') || '';
  const currentSort = searchParams.get('sort') || 'balance-desc';

  const updateParams = useCallback((key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }, [pathname, router, searchParams]);

  // Profile Modal State
  const [selectedClient, setSelectedClient] = useState<string | null>(null);
  
  // Statement Modal State
  const [statementClient, setStatementClient] = useState<any>(null);
  const [statementNotes, setStatementNotes] = useState('');
  const [printOrientation, setPrintOrientation] = useState<'portrait' | 'landscape'>('portrait');
  
  // Allocation Modal State
  const [allocatingClient, setAllocatingClient] = useState<string | null>(null);
  const [totalReceived, setTotalReceived] = useState('');
  const [paymentDate, setPaymentDate] = useState(getLocalToday());
  const [paymentNote, setPaymentNote] = useState('');
  const [allocations, setAllocations] = useState<Record<string, string>>({});
  const [isAllocating, setIsAllocating] = useState(false);
  const [allocationError, setAllocationError] = useState('');

  // Close modals on ESC
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (selectedClient) setSelectedClient(null);
        if (statementClient) { setStatementClient(null); setPrintOrientation('portrait'); }
        if (allocatingClient && !isAllocating) setAllocatingClient(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [selectedClient, statementClient, allocatingClient, isAllocating]);

  const clientProfiles = useMemo(() => {
    if (!gigs) return [];

    const clients = gigs.reduce((acc, gig) => {
      const name = gig.clientName;
      if (!name) return acc;

      if (!acc[name]) {
        acc[name] = {
          clientName: name,
          gigs: [],
          totalBilled: 0,
          totalReceived: 0,
          outstandingBalance: 0,
          clearedGigs: 0,
          activeGigs: 0,
          faultedGigs: 0,
          lastActivity: '',
        };
      }

      const client = acc[name];
      client.gigs.push(gig);
      client.totalBilled += gig.totalFee;
      client.totalReceived += gig.amountPaid;
      
      if (gig.isFaulted) {
        client.faultedGigs++;
      } else {
        client.outstandingBalance += gig.remainingBalance;
        if (gig.status === 'paid') {
          client.clearedGigs++;
        } else {
          client.activeGigs++;
        }
      }
      
      return acc;
    }, {} as Record<string, ClientProfile>);

    let profiles = Object.values(clients).map(client => {
      const sortedGigs = [...client.gigs].sort((a, b) => new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime());
      client.lastActivity = sortedGigs[0]?.createdAt ?? '';
      return client;
    });

    if (searchQuery) {
      profiles = profiles.filter(c => c.clientName.toLowerCase().includes(searchQuery.toLowerCase()));
    }

    profiles.sort((a, b) => {
      switch (currentSort) {
        case 'name-asc':
          return a.clientName.localeCompare(b.clientName);
        case 'activity-desc':
          return new Date(b.lastActivity).getTime() - new Date(a.lastActivity).getTime();
        case 'balance-desc':
        default:
          return b.outstandingBalance - a.outstandingBalance;
      }
    });

    return profiles;
  }, [gigs, searchQuery, currentSort]);

  // Derived state for Profile Modal
  const activeProfile = useMemo(() => {
    return clientProfiles.find(c => c.clientName === selectedClient);
  }, [clientProfiles, selectedClient]);

  // Derived state for Allocation Modal
  const allocatingProfile = useMemo(() => clientProfiles.find(p => p.clientName === allocatingClient), [clientProfiles, allocatingClient]);
  const outstandingGigs = useMemo(() => (allocatingProfile?.gigs ?? []).filter(g => !g.isFaulted && g.status !== 'paid').sort((a, b) => new Date(a.createdAt!).getTime() - new Date(b.createdAt!).getTime()), [allocatingProfile]);
  const safeTotal = sanitizeAmount(totalReceived);
  const existingCredit = clientCredits[allocatingClient ?? ''] ?? 0;
  const availableTotal = safeTotal + existingCredit;
  const totalAllocated = useMemo(() => Object.values(allocations).reduce((s, v) => s + sanitizeAmount(v), 0), [allocations]);
  const remainder = availableTotal - totalAllocated;

  const autoAllocate = useCallback(() => {
    if (availableTotal <= 0) return;
    let remaining = availableTotal;
    const newAlloc: Record<string, string> = {};
    for (const gig of outstandingGigs) {
        if (remaining <= 0) break;
        const apply = Math.min(remaining, gig.remainingBalance);
        if (apply > 0) {
            newAlloc[gig.id] = String(Math.round(apply));
            remaining -= apply;
        }
    }
    setAllocations(newAlloc);
  }, [availableTotal, outstandingGigs]);

  const handleAllocate = async () => {
    setAllocationError('');
    if (!allocatingClient) return;
    if (availableTotal <= 0) { setAllocationError('Total available funds (received + credit) must be greater than 0.'); return; }
    if (safeTotal <= 0 && totalAllocated <= 0) { setAllocationError('You must either enter a payment amount or allocate existing credit.'); return; }
    if (remainder < 0) { setAllocationError('Allocated amount exceeds available funds.'); return; }

    setIsAllocating(true);
    try {
        const allocationList = outstandingGigs
            .filter(g => sanitizeAmount(allocations[g.id]) > 0)
            .map(g => ({ gigId: g.id, gigName: g.description || g.clientName, amount: sanitizeAmount(allocations[g.id]) }));

        await allocateClientPayment(allocatingClient, safeTotal, allocationList, paymentDate, paymentNote || undefined, remainder > 0 ? remainder : 0);
        
        setAllocatingClient(null);
        setTotalReceived('');
        setAllocations({});
        setPaymentNote('');
        setPaymentDate(getLocalToday());
    } catch (err: any) {
        console.error("Allocation failed:", err);
        setAllocationError(err.message || 'Failed to process payment.');
    } finally {
        setIsAllocating(false);
    }
  };


  useEffect(() => {
    if (!isLoading && !user) {
      authRouter.push('/');
    }
  }, [isLoading, user, authRouter]);

  const sortOptions = [
    { label: 'Sort: Balance Due (High-Low)', value: 'balance-desc' },
    { label: 'Sort: Name (A-Z)', value: 'name-asc' },
    { label: 'Sort: Recent Activity', value: 'activity-desc' },
  ];

  if (isLoading || isLoadingFinancials || isLoadingSettings) {
    return <FullScreenLoader />;
  }

  const collectionRate = activeProfile && activeProfile.totalBilled > 0
    ? Math.round((activeProfile.totalReceived / activeProfile.totalBilled) * 100)
    : 0;

  return (
    <main className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Client Management</h1>

      <SearchSortBar
        searchValue={searchQuery}
        onSearchChange={(val) => updateParams('q', val)}
        sortOptions={sortOptions}
        currentSort={currentSort}
        onSortChange={(val) => updateParams('sort', val)}
        resultCount={clientProfiles.length}
        totalCount={Object.keys(clientProfiles).length}
        placeholder="Search clients..."
      />

      {clientProfiles.length === 0 ? (
        <div className="text-center p-8 text-slate-400 border-2 border-dashed rounded-lg">
          No clients found. Add a gig to start tracking clients.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {clientProfiles.map(client => (
            <ClientCard
              key={client.clientName}
              client={client}
              onViewProfile={() => setSelectedClient(client.clientName)}
              onAllocate={() => setAllocatingClient(client.clientName)}
              creditBalance={clientCredits[client.clientName]}
            />
          ))}
        </div>
      )}

      {/* Client Profile Modal */}
      {activeProfile && (
        <div 
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => setSelectedClient(null)}
        >
          <div 
            className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-5xl h-[90vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex-shrink-0 flex justify-between items-center p-4 border-b border-slate-800">
              <h2 className="text-xl font-bold">{activeProfile.clientName}</h2>
              <div className="flex items-center gap-3">
                <Button variant="outline" size="sm" onClick={() => { setStatementNotes(''); setStatementClient({ name: activeProfile.clientName, gigs: activeProfile.gigs, outstanding: activeProfile.outstandingBalance }); }}>
                  <FileText className="mr-2 h-4 w-4" />
                  Generate Statement
                </Button>
                <Button variant="ghost" size="icon" onClick={() => setSelectedClient(null)}>
                  <X className="h-5 w-5" />
                </Button>
              </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-8">
              {/* Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-800/60 p-4 rounded-lg"><p className="text-xs text-slate-400">Total Billed</p><p className="text-2xl font-bold">{formatUGX(activeProfile.totalBilled)}</p></div>
                <div className="bg-slate-800/60 p-4 rounded-lg"><p className="text-xs text-slate-400">Total Received</p><p className="text-2xl font-bold text-emerald-400">{formatUGX(activeProfile.totalReceived)}</p></div>
                <div className="bg-slate-800/60 p-4 rounded-lg"><p className="text-xs text-slate-400">Outstanding Balance</p><p className="text-2xl font-bold text-amber-400">{formatUGX(activeProfile.outstandingBalance)}</p></div>
                <div className="bg-slate-800/60 p-4 rounded-lg"><p className="text-xs text-slate-400">Total Gigs</p><p className="text-2xl font-bold">{activeProfile.gigs.length}</p></div>
              </div>
              
              {/* Collection Rate */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <h4 className="text-sm font-semibold text-slate-300">Lifetime Collection Rate</h4>
                  <p className="text-sm font-bold flex items-center gap-2"><BadgePercent className="h-4 w-4 text-emerald-400" />{collectionRate}%</p>
                </div>
                <Progress value={collectionRate} className="h-2 [&>div]:bg-emerald-500" />
              </div>

              {/* Gig History */}
              <div>
                <h4 className="text-sm font-semibold text-slate-300 mb-2">Gig History</h4>
                <div className="border border-slate-800 rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent border-b-slate-800">
                        <TableHead>Date</TableHead>
                        <TableHead>Invoice #</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead className="text-right">Billed</TableHead>
                        <TableHead className="text-right">Paid</TableHead>
                        <TableHead className="text-right">Balance</TableHead>
                        <TableHead className="text-center">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {[...activeProfile.gigs].sort((a,b) => new Date(a.createdAt!).getTime() - new Date(b.createdAt!).getTime()).map(gig => {
                        let statusColor = '';
                        if (gig.status === 'paid') statusColor = 'bg-emerald-500/20 text-emerald-400';
                        else if (gig.status === 'partial') statusColor = 'bg-amber-500/20 text-amber-400';
                        else if (gig.isFaulted) statusColor = 'bg-red-500/20 text-red-400';
                        else statusColor = 'bg-slate-700 text-slate-300';
                        
                        let rowClass = '';
                        if (gig.status === 'paid' && !gig.isFaulted) rowClass = 'text-slate-500';
                        else if (gig.isFaulted) rowClass = 'text-red-400/70';

                        return (
                          <TableRow key={gig.id} className={`border-slate-800 ${rowClass}`}>
                            <TableCell className="text-xs">{format(new Date(gig.dueDate), 'dd/MM/yy')}</TableCell>
                            <TableCell className="font-mono text-xs">{gig.invoiceNumber || 'N/A'}</TableCell>
                            <TableCell className={`text-sm ${gig.isFaulted ? 'line-through' : ''}`}>{gig.description || '-'}</TableCell>
                            <TableCell className="text-right font-mono text-sm">{formatUGX(gig.totalFee)}</TableCell>
                            <TableCell className="text-right font-mono text-sm text-emerald-400">{formatUGX(gig.amountPaid)}</TableCell>
                            <TableCell className="text-right font-mono text-sm text-amber-400">{formatUGX(gig.remainingBalance)}</TableCell>
                            <TableCell className="text-center"><Badge className={`text-xs ${statusColor}`}>{gig.isFaulted ? 'Faulted' : gig.status}</Badge></TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Statement Preview Modal */}
      {statementClient && (
        <div className="print-statement-wrapper fixed inset-0 z-[9999] bg-black/80 flex flex-col print:bg-white" onClick={() => { setStatementClient(null); setPrintOrientation('portrait'); }}>
          <style>{`@media print { @page { size: A4 ${printOrientation}; margin: 15mm; } }`}</style>
          <div 
            className="print-statement-toolbar print:hidden bg-slate-900 border-b border-slate-700 px-6 py-3 flex justify-between items-center flex-shrink-0"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-6">
              <div className="print-statement-notes">
                  <h2 className="text-white font-bold">Statement Preview for {statementClient.name}</h2>
                  <textarea
                      placeholder="Add payment distribution notes..."
                      value={statementNotes}
                      onChange={e => setStatementNotes(e.target.value)}
                      className="bg-slate-800 border-slate-600 mt-2 w-full max-w-md rounded-md p-2 text-sm"
                  />
              </div>
              <div className="flex items-center gap-2 print:hidden">
                  <span className="text-slate-400 text-xs hidden sm:block">Orientation:</span>
                  <div className="flex rounded-lg overflow-hidden border border-slate-700">
                      <button onClick={() => setPrintOrientation('portrait')} className={`px-3 py-1.5 text-xs font-medium transition-colors ${printOrientation === 'portrait' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}>▯ Portrait</button>
                      <button onClick={() => setPrintOrientation('landscape')} className={`px-3 py-1.5 text-xs font-medium transition-colors border-l border-slate-700 ${printOrientation === 'landscape' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}>▭ Landscape</button>
                  </div>
              </div>
            </div>
            <div className="flex gap-3">
              <Button onClick={() => window.print()} className="bg-emerald-600 hover:bg-emerald-500">
                <Printer className="w-4 h-4 mr-2" />
                Print {printOrientation === 'portrait' ? '▯' : '▭'} PDF
              </Button>
              <Button onClick={() => { setStatementClient(null); setPrintOrientation('portrait'); }} variant="ghost">
                <X className="w-4 h-4 mr-2" />
                Cancel
              </Button>
            </div>
          </div>
          <div 
            className="print-statement-scroll flex-1 overflow-y-auto bg-gray-100 p-6 print:p-0"
            onClick={e => e.stopPropagation()}
          >
            <div id="printable-statement-content" className="max-w-4xl mx-auto bg-white shadow-2xl min-h-screen p-8">
              <PrintableStatement 
                clientName={statementClient.name}
                gigs={statementClient.gigs}
                totalOutstanding={statementClient.outstanding}
                statementNotes={statementNotes}
                settings={settings}
              />
            </div>
          </div>
        </div>
      )}

      {/* Allocation Modal */}
      {allocatingClient && allocatingProfile && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 animate-in fade-in" onClick={() => !isAllocating && setAllocatingClient(null)}>
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-4xl h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex-shrink-0 flex justify-between items-center p-4 border-b border-slate-800">
              <h2 className="text-xl font-bold">Allocate Payment for {allocatingClient}</h2>
              <Button variant="ghost" size="icon" onClick={() => !isAllocating && setAllocatingClient(null)} disabled={isAllocating}><X className="h-5 w-5" /></Button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Payment Details */}
              <div className="bg-slate-800/50 p-4 rounded-lg">
                <h3 className="text-lg font-semibold mb-3">Payment Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="total-received">Amount Received</Label>
                    <Input id="total-received" type="number" value={totalReceived} onChange={e => setTotalReceived(e.target.value)} placeholder="0.00" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="payment-date">Payment Date</Label>
                    <Input id="payment-date" type="date" value={paymentDate} onChange={e => setPaymentDate(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="payment-note">Note (Optional)</Label>
                    <Input id="payment-note" value={paymentNote} onChange={e => setPaymentNote(e.target.value)} placeholder="e.g., Bank Deposit" />
                  </div>
                </div>
                 {existingCredit > 0 && (
                    <Alert className="mt-4 border-blue-500/30 bg-blue-900/20 text-blue-300">
                      <Info className="h-4 w-4 text-blue-400" />
                      <AlertTitle>Existing Credit</AlertTitle>
                      <AlertDescription>
                        This client has an existing credit of <span className="font-bold">{formatUGX(existingCredit)}</span>. This amount will be added to the available total for allocation.
                      </AlertDescription>
                    </Alert>
                )}
              </div>

              {/* Gig Allocation */}
              <div className="bg-slate-800/50 p-4 rounded-lg">
                <div className="flex justify-between items-center mb-3">
                    <h3 className="text-lg font-semibold">Allocate to Outstanding Gigs</h3>
                    <Button onClick={autoAllocate} variant="outline" size="sm" disabled={availableTotal <= 0}>⚡ Auto-fill</Button>
                </div>
                {outstandingGigs.length > 0 ? (
                  <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
                    {outstandingGigs.map(gig => (
                      <div key={gig.id} className="grid grid-cols-6 gap-4 items-center">
                        <div className="col-span-3">
                          <p className="text-sm font-medium truncate">{gig.description || gig.clientName}</p>
                          <p className="text-xs text-slate-400">Bal: <span className="font-mono">{formatUGX(gig.remainingBalance)}</span> {gig.invoiceNumber && `/ Inv: ${gig.invoiceNumber}`}</p>
                        </div>
                        <div className="col-span-3">
                           <Input type="number" value={allocations[gig.id] || ''} onChange={e => setAllocations(p => ({ ...p, [gig.id]: e.target.value }))} placeholder="0.00" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : <p className="text-sm text-slate-400 italic">No outstanding gigs for this client.</p>}
              </div>

              {/* Summary */}
              <div className="bg-slate-800/50 p-4 rounded-lg space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-slate-400">Amount Received</span><span className="font-mono">{formatUGX(safeTotal)}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">+ Existing Credit</span><span className="font-mono">{formatUGX(existingCredit)}</span></div>
                <div className="flex justify-between font-bold border-t border-slate-700 pt-2"><span className="text-slate-300">Available to Allocate</span><span className="font-mono">{formatUGX(availableTotal)}</span></div>
                <div className="flex justify-between text-amber-400"><span className="">- Total Allocated</span><span className="font-mono">{formatUGX(totalAllocated)}</span></div>
                <div className={`flex justify-between font-bold text-lg border-t border-slate-700 pt-2 ${remainder < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                  <span className="">{remainder < 0 ? 'Over-allocated by' : 'Credit Remainder'}</span>
                  <span className="font-mono">{formatUGX(Math.abs(remainder))}</span>
                </div>
              </div>
            </div>
            
            {/* Footer */}
            <div className="flex-shrink-0 flex flex-col items-center p-4 border-t border-slate-800">
                {allocationError && <p className="text-red-400 text-sm text-center mb-3">{allocationError}</p>}
                <div className="flex w-full justify-end gap-3">
                  <Button variant="ghost" onClick={() => !isAllocating && setAllocatingClient(null)} disabled={isAllocating}>Cancel</Button>
                  <Button onClick={handleAllocate} disabled={isAllocating || availableTotal <= 0 || (safeTotal <= 0 && totalAllocated <= 0) || remainder < 0} className="bg-emerald-600 hover:bg-emerald-500">
                    {isAllocating ? 'Processing...' : 'Confirm Allocation'}
                  </Button>
                </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function ClientsPage() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <ClientsPageContents />
    </Suspense>
  )
}
