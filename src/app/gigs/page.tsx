'use client';

import React, { useState, useEffect, useMemo, Suspense, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { format } from 'date-fns';
import { useAuthContext } from '@/contexts/AuthContext';
import { useFinancials } from '@/contexts/FinancialContext';
import { useSettings } from '@/contexts/SettingsContext';
import { useToast } from '@/hooks/use-toast';
import { FullScreenLoader } from '@/components/shared/FullScreenLoader';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Loader2, AlertCircle, Pencil, Trash2, FileText, Printer, X } from 'lucide-react';
import { sanitizeAmount } from '@/lib/sanitizers';
import { isoToLocalDate } from '@/lib/dateUtils';
import type { Gig, Payment } from '@/types';
import { MBMAllocator } from '@/components/MBMAllocator';
import { cn } from '@/lib/utils';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { SearchSortBar } from '@/components/ui/SearchSortBar';

const PrintableStatement = dynamic(() => import('@/components/gigs/PrintableStatement'), { ssr: false });

const formatUGX = (amount: number) => {
    if (typeof amount !== 'number') return `UGX 0`;
    return `UGX ${amount.toLocaleString('en-US')}`;
};

type GigStatusFilter = 'all' | 'active' | 'paid' | 'faulted';

function GigManagementPageContents() {
    const { user, isLoading } = useAuthContext();
    const { gigs, toggleGigFaultStatus, isLoadingFinancials, recordGigPayment, updateGig, deleteGig, updateGigPayment, deleteGigPayment } = useFinancials();
    const { settings, isLoading: isLoadingSettings } = useSettings();
    const { toast } = useToast();
    const [togglingId, setTogglingId] = useState<string | null>(null);

    // URL State
    const searchParams = useSearchParams();
    const router = useRouter();
    const pathname = usePathname();
    const view = searchParams.get('view') || 'individual';
    const searchQuery = searchParams.get('q') || '';
    const currentSort = searchParams.get('sort') || 'due-desc';
    const currentStatus = (searchParams.get('status') as GigStatusFilter) || 'all';

    const updateParams = useCallback((key: string, value: string) => {
        const params = new URLSearchParams(searchParams.toString());
        if (value && value !== 'all') {
            params.set(key, value);
        } else {
            params.delete(key);
        }
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    }, [pathname, router, searchParams]);
    
    // Payment Modal State
    const [activePaymentGigId, setActivePaymentGigId] = useState<string | null>(null);
    const [paymentAmount, setPaymentAmount] = useState('');
    const [paymentNote, setPaymentNote] = useState('');
    const [paymentFormError, setPaymentFormError] = useState<string | null>(null);
    const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);
    
    // Edit Gig State
    const [editingGigId, setEditingGigId] = useState<string | null>(null);
    const [editClientName, setEditClientName] = useState('');
    const [editInvoiceNumber, setEditInvoiceNumber] = useState('');
    const [editDescription, setEditDescription] = useState('');
    const [editTotalFee, setEditTotalFee] = useState('');
    const [editDueDate, setEditDueDate] = useState('');
    const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);
    const [editError, setEditError] = useState<string | null>(null);

    // Edit Payment State
    const [editingPaymentGigId, setEditingPaymentGigId] = useState<string | null>(null);
    const [editingPaymentId, setEditingPaymentId] = useState<string | null>(null);
    const [editPayAmount, setEditPayAmount] = useState('');
    const [editPayDate, setEditPayDate] = useState('');
    const [editPayNote, setEditPayNote] = useState('');
    const [isSubmittingPayEdit, setIsSubmittingPayEdit] = useState(false);
    const [editPayError, setEditPayError] = useState<string | null>(null);
    
    // Delete Payment State
    const [confirmDeletePaymentId, setConfirmDeletePaymentId] = useState<string | null>(null);
    const [isDeletingPayment, setIsDeletingPayment] = useState(false);

    // Delete State
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Statement Generator State
    const [statementClient, setStatementClient] = useState<{name: string, gigs: Gig[], outstanding: number} | null>(null);
    const [statementNotes, setStatementNotes] = useState("");
    const [printOrientation, setPrintOrientation] = useState<'portrait' | 'landscape'>('portrait');


    const getLocalToday = () => isoToLocalDate(new Date().toISOString());
    const [paymentDate, setPaymentDate] = useState(getLocalToday());
    
    useEffect(() => {
        if (!isLoading && !user) router.push('/');
    }, [isLoading, user, router]);

    const resetPaymentForm = () => {
        setPaymentAmount('');
        setPaymentNote('');
        setPaymentDate(getLocalToday());
        setPaymentFormError(null);
        setIsSubmittingPayment(false);
    };
    
    const handleOpenPaymentModal = (gigId: string) => {
        resetPaymentForm();
        setActivePaymentGigId(gigId);
    };

    const handleClosePaymentModal = () => setActivePaymentGigId(null);

    const handlePaymentSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activePaymentGigId) return;

        const safeAmount = sanitizeAmount(paymentAmount);
        if (safeAmount <= 0) {
            setPaymentFormError("Please enter a valid amount greater than zero.");
            return;
        }
        setPaymentFormError(null);
        setIsSubmittingPayment(true);

        const activeGig = gigs.find(g => g.id === activePaymentGigId);
        if (!activeGig) {
            setPaymentFormError("Could not find the specified gig.");
            setIsSubmittingPayment(false);
            return;
        }

        try {
            await recordGigPayment(activePaymentGigId, activeGig.clientName, safeAmount, paymentDate, paymentNote);
            handleClosePaymentModal();
        } catch (error) {
            console.error("Failed to record payment", error);
            setPaymentFormError((error as Error).message || "Failed to submit payment. Please try again.");
        } finally {
            setIsSubmittingPayment(false);
        }
    };
    
    const handleCancelPaymentEdit = () => {
        setEditingPaymentGigId(null);
        setEditingPaymentId(null);
    };

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                if (statementClient) {
                    setStatementClient(null);
                    setPrintOrientation('portrait');
                }
                handleClosePaymentModal();
                if(editingGigId) handleCancelEdit();
                if(editingPaymentId) handleCancelPaymentEdit();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [editingGigId, editingPaymentId, statementClient]);

    const handleToggle = async (gigId: string, isCurrentlyFaulted: boolean) => {
        setTogglingId(gigId);
        try {
            await toggleGigFaultStatus(gigId, isCurrentlyFaulted);
        } catch (error) { /* Toasted in context */ } 
        finally { setTogglingId(null); }
    };

    const handleEditClick = (gig: Gig) => {
        setEditingGigId(gig.id);
        setEditingPaymentGigId(null);
        setEditingPaymentId(null);
        setEditClientName(gig.clientName);
        setEditInvoiceNumber(gig.invoiceNumber || '');
        setEditDescription(gig.description || '');
        setEditTotalFee(String(gig.totalFee));
        setEditDueDate(gig.dueDate ? format(new Date(gig.dueDate), 'yyyy-MM-dd') : '');
        setEditError(null);
        setConfirmDeleteId(null);
    };

    const handleCancelEdit = () => { setEditingGigId(null); setEditError(null); };

    const handleUpdateGig = async () => {
        if (!editingGigId) return;
        setIsSubmittingEdit(true);
        setEditError(null);
        try {
            const sanitizedTotalFee = sanitizeAmount(editTotalFee);
            await updateGig(editingGigId, {
                clientName: editClientName,
                invoiceNumber: editInvoiceNumber,
                description: editDescription,
                totalFee: sanitizedTotalFee,
                dueDate: editDueDate,
            });
            setEditingGigId(null);
        } catch (error: any) {
            console.error("Failed to update gig:", error);
            setEditError(error.message || "An unknown error occurred.");
        } finally {
            setIsSubmittingEdit(false);
        }
    };
    
    const handleDeleteGig = async (gigId: string) => {
        setIsDeleting(true);
        try {
            await deleteGig(gigId);
            setConfirmDeleteId(null);
        } catch(error: any) {
            toast({ variant: 'destructive', title: 'Deletion Failed', description: error.message || 'Could not delete gig.' });
            setConfirmDeleteId(null);
        } finally {
            setIsDeleting(false);
        }
    };
    
    const handleEditPaymentClick = (gig: Gig, payment: Payment) => {
        setEditingGigId(null);
        setEditingPaymentGigId(gig.id);
        setEditingPaymentId(payment.id);
        setEditPayAmount(String(payment.amount));
        setEditPayDate(isoToLocalDate(payment.date));
        setEditPayNote(payment.note || '');
        setEditPayError(null);
    };

    const handleUpdatePayment = async () => {
        if (!editingPaymentGigId || !editingPaymentId) return;
        const safeAmount = sanitizeAmount(editPayAmount);
        if (safeAmount <= 0) {
            setEditPayError("Amount must be a positive number.");
            return;
        }
        setIsSubmittingPayEdit(true);
        setEditPayError(null);
        try {
            await updateGigPayment(editingPaymentGigId, editingPaymentId, safeAmount, editPayDate, editPayNote);
            handleCancelPaymentEdit();
        } catch (error: any) {
            setEditPayError(error.message || "Failed to update payment.");
        } finally {
            setIsSubmittingPayEdit(false);
        }
    };
    
    const processedGigs = useMemo(() => {
        let filtered = [...gigs];

        // Search
        if (searchQuery) {
            const lowercasedQuery = searchQuery.toLowerCase();
            filtered = filtered.filter(gig => 
                (gig.clientName?.toLowerCase().includes(lowercasedQuery)) ||
                (gig.description?.toLowerCase().includes(lowercasedQuery)) ||
                (gig.invoiceNumber?.toLowerCase().includes(lowercasedQuery)) ||
                (gig.totalFee.toString().includes(lowercasedQuery))
            );
        }

        // Filter by Status
        if (currentStatus === 'active') {
            filtered = filtered.filter(gig => !gig.isFaulted && (gig.status === 'pending' || gig.status === 'partial'));
        } else if (currentStatus === 'paid') {
            filtered = filtered.filter(gig => gig.status === 'paid');
        } else if (currentStatus === 'faulted') {
            filtered = filtered.filter(gig => gig.isFaulted === true);
        }

        // Sort
        filtered.sort((a, b) => {
            switch(currentSort) {
                case 'date-asc':
                    return new Date(a.createdAt || '9999').getTime() - new Date(b.createdAt || '9999').getTime();
                case 'due-asc':
                    return new Date(a.dueDate || '9999').getTime() - new Date(b.dueDate || '9999').getTime();
                case 'due-desc':
                    return new Date(b.dueDate || '0').getTime() - new Date(a.dueDate || '0').getTime();
                case 'amount-desc':
                    return b.totalFee - a.totalFee;
                case 'amount-asc':
                    return a.totalFee - b.totalFee;
                case 'date-desc':
                default:
                    return new Date(b.createdAt || '0').getTime() - new Date(a.createdAt || '0').getTime();
            }
        });

        return filtered;
    }, [gigs, searchQuery, currentSort, currentStatus]);
    
    const pipelineValue = useMemo(() => processedGigs.reduce((sum, g) => sum + g.totalFee, 0), [processedGigs]);

    const clientData = useMemo(() => {
        if (view !== 'client') return [];
        const clients: { [key: string]: { gigs: Gig[], totalBilled: number, totalPaid: number, totalOutstanding: number, totalFaulted: number } } = {};

        processedGigs.filter(g => g.clientName).forEach(gig => {
            if (!clients[gig.clientName]) {
                clients[gig.clientName] = { gigs: [], totalBilled: 0, totalPaid: 0, totalOutstanding: 0, totalFaulted: 0 };
            }
            const client = clients[gig.clientName];
            client.gigs.push(gig);
            client.totalBilled += gig.totalFee;
            client.totalPaid += gig.amountPaid;

            if (gig.isFaulted) {
                client.totalFaulted += gig.totalFee;
            } else if (gig.status !== 'paid') {
                client.totalOutstanding += gig.remainingBalance;
            }
        });
        return Object.entries(clients)
            .map(([clientName, data]) => ({
                clientName,
                ...data,
                gigs: data.gigs.sort((a, b) => new Date(a.createdAt || a.dueDate).getTime() - new Date(b.createdAt || b.dueDate).getTime()),
            }))
            .sort((a, b) => a.clientName.localeCompare(b.clientName));
    }, [processedGigs, view]);

    if (isLoading || isLoadingFinancials || isLoadingSettings || !user) return <FullScreenLoader />;
    
    const getBadgeClass = (status: Gig['status']) => {
        switch (status) {
            case 'paid': return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/50 dark:text-green-300 dark:border-green-700';
            case 'partial': return 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/50 dark:text-yellow-300 dark:border-yellow-700';
            case 'pending': return 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/50 dark:text-orange-300 dark:border-orange-700';
            case 'faulted': return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/50 dark:text-red-300 dark:border-red-700';
            default: return 'bg-secondary text-secondary-foreground border-border';
        }
    }
    
    const activeGigForModal = activePaymentGigId ? gigs.find(g => g.id === activePaymentGigId) : null;
    
    const sortOptions = [
        { label: 'Sort: Created Date (Newest)', value: 'date-desc' },
        { label: 'Sort: Created Date (Oldest)', value: 'date-asc' },
        { label: 'Sort: Due Date (Overdue First)', value: 'due-desc' },
        { label: 'Sort: Due Date (Soonest)', value: 'due-asc' },
        { label: 'Sort: Fee (High)', value: 'amount-desc' },
        { label: 'Sort: Fee (Low)', value: 'amount-asc' },
    ];
    
    const filterOptions = [
        { label: 'All Statuses', value: 'all' },
        { label: 'Active', value: 'active' },
        { label: 'Paid', value: 'paid' },
        { label: 'Written Off', value: 'faulted' },
    ];

    return (
        <main className="space-y-6">
            <h1 className="text-3xl font-bold tracking-tight">Gig Management</h1>

            <div className="flex items-center gap-2">
                <Button variant={view === 'individual' ? 'default' : 'outline'} onClick={() => updateParams('view', 'individual')}>Individual Gigs</Button>
                <Button variant={view === 'client' ? 'default' : 'outline'} onClick={() => updateParams('view', 'client')}>Client View</Button>
            </div>

            <SearchSortBar
                searchValue={searchQuery}
                onSearchChange={(val) => updateParams('q', val)}
                sortOptions={sortOptions}
                currentSort={currentSort}
                onSortChange={(val) => updateParams('sort', val)}
                filterOptions={filterOptions}
                currentFilter={currentStatus}
                onFilterChange={(val) => updateParams('status', val)}
                resultCount={processedGigs.length}
                totalCount={gigs.length}
                placeholder="Search by client, description, or invoice number..."
            />
            
            {view === 'client' ? (
                clientData.length === 0 ? (
                    <div className="text-center p-8 text-slate-400 border-2 border-dashed rounded-lg">
                        No gigs match your criteria. Add one from the{' '}
                        <Link href="/cash-flow" className="text-primary underline">Cash Flow & Gigs</Link> page.
                    </div>
                ) : (
                    <div className="space-y-8">
                        {clientData.map(client => {
                            let runningBalance = 0;
                            return (
                                <Card key={client.clientName} className="flex flex-col">
                                    <CardHeader>
                                        <div className="flex flex-wrap justify-between items-center gap-4">
                                            <CardTitle className="text-2xl">{client.clientName}</CardTitle>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Badge>Billed: {formatUGX(client.totalBilled)}</Badge>
                                                <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/30">Paid: {formatUGX(client.totalPaid)}</Badge>
                                                <Badge className={client.totalOutstanding > 0 ? "bg-amber-500/20 text-amber-300 border-amber-500/30" : "bg-slate-700 text-slate-300 border-slate-600"}>
                                                    Outstanding: {formatUGX(client.totalOutstanding)}
                                                </Badge>
                                                <Button variant="outline" size="sm" className="bg-slate-800" onClick={() => { setStatementNotes(""); setStatementClient({ name: client.clientName, gigs: client.gigs, outstanding: client.totalOutstanding }); }}>
                                                    <FileText className="mr-2 h-4 w-4" />
                                                    Generate PDF
                                                </Button>
                                            </div>
                                        </div>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="overflow-x-auto">
                                            <Table>
                                                <TableHeader>
                                                    <TableRow>
                                                        <TableHead>Date</TableHead>
                                                        <TableHead>Invoice #</TableHead>
                                                        <TableHead>Description</TableHead>
                                                        <TableHead className="text-right">Billed</TableHead>
                                                        <TableHead className="text-right">Paid</TableHead>
                                                        <TableHead className="text-right">Running Balance</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {client.gigs.map(gig => {
                                                        const balanceEffect = gig.isFaulted ? 0 : (gig.totalFee - gig.amountPaid);
                                                        runningBalance += balanceEffect;
                                                        const rowClasses = cn({
                                                            'text-slate-500': gig.status === 'paid' && !gig.isFaulted,
                                                            'text-red-400/50': gig.isFaulted
                                                        });
                                                        return (
                                                            <TableRow key={gig.id} className={rowClasses}>
                                                                <TableCell>{format(new Date(gig.dueDate), 'yyyy-MM-dd')}</TableCell>
                                                                <TableCell>{gig.invoiceNumber || 'N/A'}</TableCell>
                                                                <TableCell className="max-w-xs truncate">
                                                                    {gig.isFaulted && <Badge variant="destructive" className="mr-2">WRITTEN OFF</Badge>}
                                                                    {gig.description}
                                                                </TableCell>
                                                                <TableCell className="text-right font-mono">{formatUGX(gig.totalFee)}</TableCell>
                                                                <TableCell className="text-right font-mono">{formatUGX(gig.amountPaid)}</TableCell>
                                                                <TableCell className="text-right font-mono">{formatUGX(runningBalance)}</TableCell>
                                                            </TableRow>
                                                        )
                                                    })}
                                                </TableBody>
                                            </Table>
                                        </div>
                                    </CardContent>
                                    <CardFooter className="bg-black/20 p-4 flex justify-end">
                                        {client.totalOutstanding > 0 ? (
                                             <p className="font-bold">Total Outstanding: <span className="text-amber-300 font-mono">{formatUGX(client.totalOutstanding)}</span></p>
                                        ) : (
                                            <p className="font-bold text-emerald-400">All invoices settled ✓</p>
                                        )}
                                    </CardFooter>
                                </Card>
                            )
                        })}
                    </div>
                )
            ) : (
                <>
                    <div className="grid gap-4 md:grid-cols-2">
                        <Card>
                            <CardHeader className="pb-2">
                                <CardDescription>Pipeline Value</CardDescription>
                                <CardTitle className="text-4xl">{formatUGX(pipelineValue)}</CardTitle>
                            </CardHeader>
                        </Card>
                        <Card>
                            <CardHeader className="pb-2">
                                <CardDescription>Gig Count</CardDescription>
                                <CardTitle className="text-4xl">{processedGigs.length}</CardTitle>
                            </CardHeader>
                        </Card>
                    </div>
            
                    {processedGigs.length === 0 ? (
                        <div className="text-center p-8 text-slate-400 border-2 border-dashed rounded-lg">
                            No gigs for this status. Add a gig from the{' '}
                            <Link href="/cash-flow" className="text-primary underline">Cash Flow & Gigs</Link> page.
                        </div>
                    ) : (
                        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                            {processedGigs.map((gig) => (
                                <Card key={gig.id} className={`flex flex-col transition-colors ${gig.isFaulted ? 'bg-muted/30 border-dashed' : ''} ${editingGigId === gig.id ? 'ring-2 ring-primary' : ''}`}>
                                    <CardHeader>
                                        {editingGigId !== gig.id && (
                                            <>
                                                <div className="flex justify-between items-start">
                                                    <CardTitle className="truncate pr-4">{gig.clientName}</CardTitle>
                                                    <Badge variant="outline" className={getBadgeClass(gig.status)}>{gig.status}</Badge>
                                                </div>
                                                {gig.invoiceNumber && <CardDescription className="pt-1 font-mono text-xs">#{gig.invoiceNumber}</CardDescription>}
                                                {gig.description && <CardDescription className="pt-1">{gig.description}</CardDescription>}
                                                <CardDescription>Due: {format(new Date(gig.dueDate), 'PPP')}</CardDescription>
                                            </>
                                        )}
                                    </CardHeader>
                                    <CardContent className="flex-grow space-y-3">
                                        {editingGigId === gig.id ? (
                                            <div className="space-y-4">
                                                {editError && <Alert variant="destructive"><AlertCircle className="h-4 w-4" /><AlertTitle>Update Error</AlertTitle><AlertDescription>{editError}</AlertDescription></Alert>}
                                                <div className="space-y-2"><Label htmlFor={`edit-client-${gig.id}`}>Client Name</Label><Input id={`edit-client-${gig.id}`} value={editClientName || ''} onChange={(e) => setEditClientName(e.target.value)} /></div>
                                                <div className="space-y-2"><Label htmlFor={`edit-invoice-${gig.id}`}>Invoice Number</Label><Input id={`edit-invoice-${gig.id}`} value={editInvoiceNumber || ''} onChange={(e) => setEditInvoiceNumber(e.target.value)} /></div>
                                                <div className="space-y-2"><Label htmlFor={`edit-fee-${gig.id}`}>Total Fee</Label><Input id={`edit-fee-${gig.id}`} type="number" value={editTotalFee || ''} onChange={(e) => setEditTotalFee(e.target.value)} /></div>
                                                <div className="space-y-2"><Label htmlFor={`edit-due-${gig.id}`}>Due Date</Label><Input id={`edit-due-${gig.id}`} type="date" value={editDueDate || ''} onChange={(e) => setEditDueDate(e.target.value)} /></div>
                                                <div className="space-y-2"><Label htmlFor={`edit-desc-${gig.id}`}>Description (Optional)</Label><Textarea id={`edit-desc-${gig.id}`} value={editDescription || ''} onChange={(e) => setEditDescription(e.target.value)} /></div>
                                            </div>
                                        ) : (
                                            <>
                                                <div className="flex justify-between text-sm"><span className="text-muted-foreground">Total Fee:</span><span className="font-mono">{formatUGX(gig.totalFee)}</span></div>
                                                <div className="flex justify-between text-sm"><span className="text-muted-foreground">Amount Paid:</span><span className="font-mono">{formatUGX(gig.amountPaid)}</span></div>
                                                <div className="flex justify-between font-semibold"><span className="text-muted-foreground">Balance:</span><span className="font-mono">{formatUGX(gig.remainingBalance)}</span></div>
                                                {gig.payments.length > 0 && (
                                                    <div className="mt-4 pt-4 border-t">
                                                        <h4 className="text-sm font-semibold mb-2">Payment History</h4>
                                                        <ul className="space-y-3">
                                                            {gig.payments.map(p => (
                                                                <li key={p.id}>
                                                                    {editingPaymentGigId === gig.id && editingPaymentId === p.id ? (
                                                                        <div className="p-3 bg-muted/50 rounded-lg space-y-4">
                                                                            {editPayError && <Alert variant="destructive"><AlertDescription>{editPayError}</AlertDescription></Alert>}
                                                                            <div className="space-y-2"><Label htmlFor={`pay-amount-${p.id}`} className="text-xs">Amount</Label><Input id={`pay-amount-${p.id}`} type="number" value={editPayAmount} onChange={e => setEditPayAmount(e.target.value)} /></div>
                                                                            <div className="space-y-2"><Label htmlFor={`pay-date-${p.id}`} className="text-xs">Date</Label><Input id={`pay-date-${p.id}`} type="date" value={editPayDate} onChange={e => setEditPayDate(e.target.value)} /></div>
                                                                            <div className="space-y-2"><Label htmlFor={`pay-note-${p.id}`} className="text-xs">Note</Label><Input id={`pay-note-${p.id}`} value={editPayNote} onChange={e => setEditPayNote(e.target.value)} /></div>
                                                                            <MBMAllocator amount={sanitizeAmount(editPayAmount)} title="MBM Recalculation" subtitle="Updated routing for this payment" compact={true} />
                                                                            <div className="flex gap-2 justify-end"><Button variant="ghost" size="sm" onClick={handleCancelPaymentEdit} disabled={isSubmittingPayEdit}>Cancel</Button><Button size="sm" onClick={handleUpdatePayment} disabled={isSubmittingPayEdit}>{isSubmittingPayEdit ? <Loader2 className="h-4 w-4 animate-spin"/> : 'Save'}</Button></div>
                                                                        </div>
                                                                    ) : (
                                                                        <>
                                                                            <div className="flex justify-between items-center text-sm">
                                                                                <div><p className="font-mono">{formatUGX(p.amount)}</p><p className="text-xs text-muted-foreground">{format(new Date(p.date), 'PPP')}</p>{p.note && <p className="text-xs italic text-muted-foreground">"{p.note}"</p>}</div>
                                                                                <div className="flex items-center"><Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEditPaymentClick(gig, p)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" className="h-8 w-8 text-destructive/70 hover:text-destructive" onClick={() => setConfirmDeletePaymentId(p.id)}><Trash2 className="h-4 w-4" /></Button></div>
                                                                            </div>
                                                                            {confirmDeletePaymentId === p.id && (
                                                                                <div className="mt-2 p-3 bg-destructive/10 border border-destructive/20 rounded-lg text-sm">
                                                                                    <p className="font-semibold mb-2">Delete this payment?</p><p className="text-xs text-destructive mb-3">This will also delete the linked income record. This cannot be undone.</p>
                                                                                    <div className="flex gap-2 justify-end">
                                                                                        <Button size="sm" variant="ghost" onClick={() => setConfirmDeletePaymentId(null)} disabled={isDeletingPayment}>Cancel</Button>
                                                                                        <Button size="sm" variant="destructive" onClick={async () => { setIsDeletingPayment(true); try { await deleteGigPayment(gig.id, p.id); setConfirmDeletePaymentId(null); } catch (e) {} finally { setIsDeletingPayment(false); } }} disabled={isDeletingPayment}>
                                                                                            {isDeletingPayment ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Yes, Delete'}
                                                                                        </Button>
                                                                                    </div>
                                                                                </div>
                                                                            )}
                                                                        </>
                                                                    )}
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    </div>
                                                )}
                                            </>
                                        )}
                                    </CardContent>
                                    <CardFooter className="flex flex-col items-start bg-black/5 dark:bg-black/20 p-4">
                                        <div className="flex items-center space-x-2 mb-4"><Switch id={`fault-switch-${gig.id}`} checked={gig.isFaulted} onCheckedChange={() => handleToggle(gig.id, gig.isFaulted)} disabled={togglingId === gig.id} aria-label="Toggle faulted status" /><Label htmlFor={`fault-switch-${gig.id}`} className="text-xs font-semibold">Faulted</Label>{togglingId === gig.id && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}</div>
                                        {editingGigId === gig.id ? (
                                            <div className="flex w-full justify-end gap-2"><Button variant="ghost" onClick={handleCancelEdit} disabled={isSubmittingEdit}>Cancel</Button><Button onClick={handleUpdateGig} disabled={isSubmittingEdit} className="w-full sm:flex-1 min-w-[120px]">{isSubmittingEdit ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : 'Save Changes'}</Button></div>
                                        ) : (
                                            <div className="flex flex-wrap items-center gap-2 w-full">
                                                {confirmDeleteId === gig.id ? (
                                                    <div className="w-full">
                                                        <p className="text-sm w-full mb-2">Delete? This cannot be undone.</p>
                                                        {gig.payments.length > 0 && <p className="text-xs text-destructive mb-2">⚠️ This gig has {gig.payments.length} payment(s) totalling {formatUGX(gig.amountPaid)}. Remember to delete the corresponding income entries manually.</p>}
                                                        <div className="flex flex-wrap items-center gap-2 w-full">
                                                            <Button variant="destructive" size="sm" onClick={() => handleDeleteGig(gig.id)} disabled={isDeleting} className="w-full sm:flex-1 min-w-[120px]">{isDeleting ? <Loader2 className="h-4 w-4 animate-spin"/> : 'Yes, Delete'}</Button>
                                                            <Button variant="ghost" size="sm" onClick={() => setConfirmDeleteId(null)} disabled={isDeleting} className="w-full sm:flex-1 min-w-[120px]">Cancel</Button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <>
                                                        {gig.status !== 'paid' && !gig.isFaulted && <Button variant="outline" size="sm" onClick={() => handleOpenPaymentModal(gig.id)} className="w-full sm:flex-1 min-w-[120px]">Record Payment</Button>}
                                                        <Button variant="outline" size="sm" onClick={() => handleEditClick(gig)} className="w-full sm:flex-1 min-w-[120px]">Edit</Button>
                                                        <Button variant="destructive" size="sm" onClick={() => setConfirmDeleteId(gig.id)} className="w-full sm:flex-1 min-w-[120px]">Delete</Button>
                                                    </>
                                                )}
                                            </div>
                                        )}
                                    </CardFooter>
                                </Card>
                            ))}
                        </div>
                    )}
                </>
            )}

            <Dialog open={!!activePaymentGigId} onOpenChange={(isOpen) => { if (!isOpen) handleClosePaymentModal(); }}>
                <DialogContent onEscapeKeyDown={handleClosePaymentModal} className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle>Record Payment for '{activeGigForModal?.clientName}'</DialogTitle>
                        <DialogDescription>Enter payment details. This will also create an income entry.</DialogDescription>
                    </DialogHeader>
                    <form id="payment-form" onSubmit={handlePaymentSubmit} className="grid gap-4 py-4">
                        {paymentFormError && <Alert variant="destructive"><AlertCircle className="h-4 w-4" /><AlertTitle>Validation Error</AlertTitle><AlertDescription>{paymentFormError}</AlertDescription></Alert>}
                        <div className="grid grid-cols-4 items-center gap-4"><Label htmlFor="amount" className="text-right">Amount</Label><Input id="amount" type="number" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} className="col-span-3" placeholder="0.00" /></div>
                        <div className="grid grid-cols-4 items-center gap-4"><Label htmlFor="date" className="text-right">Date</Label><Input id="date" type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className="col-span-3" /></div>
                        <div className="grid grid-cols-4 items-center gap-4"><Label htmlFor="note" className="text-right">Note</Label><Input id="note" value={paymentNote} onChange={(e) => setPaymentNote(e.target.value)} className="col-span-3" placeholder="(Optional)" /></div>
                        <MBMAllocator amount={sanitizeAmount(paymentAmount)} title="MBM Milestone Split" subtitle="Route this gig payment to your four buckets" compact={true} />
                    </form>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={handleClosePaymentModal} disabled={isSubmittingPayment}>Cancel</Button>
                        <Button type="submit" form="payment-form" disabled={isSubmittingPayment}>{isSubmittingPayment ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting...</> : 'Submit Payment'}</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {statementClient && (
              <div className="print-statement-wrapper fixed inset-0 z-[9999] bg-black/80 flex flex-col print:bg-white" onClick={() => { setStatementClient(null); setPrintOrientation('portrait'); }}>
                <style>{`@media print { @page { size: A4 ${printOrientation}; margin: 15mm; } }`}</style>
                <div 
                  className="print:hidden bg-slate-900 border-b border-slate-700 px-6 py-3 flex justify-between items-center flex-shrink-0 print-statement-toolbar"
                  onClick={e => e.stopPropagation()}
                >
                  <div className="flex items-center gap-6">
                    <div className="print-statement-notes">
                        <h2 className="text-white font-bold">Statement Preview for {statementClient.name}</h2>
                        <Textarea 
                            placeholder="Add payment distribution notes..."
                            value={statementNotes}
                            onChange={e => setStatementNotes(e.target.value)}
                            className="bg-slate-800 border-slate-600 mt-2 w-full max-w-md"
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
                  className="flex-1 overflow-y-auto bg-gray-100 p-6 print:p-0 print-statement-scroll"
                  onClick={e => e.stopPropagation()}
                >
                  <PrintableStatement 
                    clientName={statementClient.name}
                    gigs={statementClient.gigs}
                    totalOutstanding={statementClient.outstanding}
                    statementNotes={statementNotes}
                    settings={settings}
                  />
                </div>
              </div>
            )}
        </main>
    );
}

export default function GigManagementPage() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <GigManagementPageContents />
    </Suspense>
  )
}
