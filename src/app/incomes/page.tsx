'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { format } from 'date-fns';
import { useAuthContext } from '@/contexts/AuthContext';
import { useFinancials } from '@/contexts/FinancialContext';
import { useToast } from '@/hooks/use-toast';
import { FullScreenLoader } from '@/components/shared/FullScreenLoader';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Loader2, AlertCircle, Info } from 'lucide-react';
import { sanitizeAmount } from '@/lib/sanitizers';
import { isoToLocalDate } from '@/lib/dateUtils';
import type { Income } from '@/types';
import { SearchSortBar } from '@/components/ui/SearchSortBar';

const formatUGX = (amount: number) => {
    if (typeof amount !== 'number') return `UGX 0`;
    return `UGX ${amount.toLocaleString('en-US')}`;
};

export default function IncomesLedgerPage() {
    const { user, isLoading } = useAuthContext();
    const authRouter = useRouter();
    const { income, deleteIncome, updateIncome, isLoadingFinancials } = useFinancials();
    const { toast } = useToast();

    // URL State
    const searchParams = useSearchParams();
    const router = useRouter();
    const pathname = usePathname();
    const searchQuery = searchParams.get('q') || '';
    const currentSort = searchParams.get('sort') || 'date-desc';
    const currentType = searchParams.get('type') || 'all';

    const updateParams = useCallback((key: string, value: string) => {
        const params = new URLSearchParams(searchParams.toString());
        if (value && value !== 'all') {
            params.set(key, value);
        } else {
            params.delete(key);
        }
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    }, [pathname, router, searchParams]);

    // Edit State
    const [editingIncomeId, setEditingIncomeId] = useState<string | null>(null);
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [editError, setEditError] = useState<string | null>(null);

    // Form fields state
    const [editAmount, setEditAmount] = useState('');
    const [editSource, setEditSource] = useState('');
    const [editDate, setEditDate] = useState('');
    const [editNotes, setEditNotes] = useState('');

    useEffect(() => {
        if (!isLoading && !user) {
            authRouter.push('/');
        }
    }, [isLoading, user, authRouter]);

    const handleEditClick = (entry: Income) => {
        setEditingIncomeId(entry.id);
        setConfirmDeleteId(null);
        setEditAmount(String(entry.amount));
        setEditSource(entry.source);
        setEditDate(isoToLocalDate(entry.date));
        setEditNotes(entry.notes || '');
        setEditError(null);
    };

    const handleCancelEdit = () => {
        setEditingIncomeId(null);
        setEditError(null);
    };

    const handleUpdateIncome = async () => {
        if (!editingIncomeId) return;
        setIsSubmitting(true);
        setEditError(null);

        try {
            const sanitizedTotalAmount = sanitizeAmount(editAmount);
            if (sanitizedTotalAmount <= 0) {
                throw new Error("Amount must be a positive number.");
            }
            await updateIncome(editingIncomeId, {
                amount: sanitizedTotalAmount,
                source: editSource,
                date: editDate,
                notes: editNotes,
            });
            setEditingIncomeId(null);
        } catch (error: any) {
            console.error("Failed to update income:", error);
            setEditError(error.message || "An unknown error occurred.");
        } finally {
            setIsSubmitting(false);
        }
    };
    
    const handleDeleteIncome = async (id: string) => {
        setIsDeleting(true);
        try {
            await deleteIncome(id);
            setConfirmDeleteId(null);
        } catch (error: any) {
            setConfirmDeleteId(null);
        } finally {
            setIsDeleting(false);
        }
    };
    
    const processedIncomes = useMemo(() => {
        let filtered = [...income];

        // Search
        if (searchQuery) {
            const lowercasedQuery = searchQuery.toLowerCase();
            filtered = filtered.filter(item => 
                (item.source?.toLowerCase().includes(lowercasedQuery)) ||
                (item.notes?.toLowerCase().includes(lowercasedQuery)) ||
                (item.amount.toString().includes(lowercasedQuery))
            );
        }

        // Filter by Type
        if (currentType === 'gig') {
            filtered = filtered.filter(item => item.type === 'Gig Payout');
        } else if (currentType === 'manual') {
            filtered = filtered.filter(item => item.type !== 'Gig Payout');
        }

        // Sort
        filtered.sort((a, b) => {
            switch(currentSort) {
                case 'date-asc':
                    return new Date(a.date).getTime() - new Date(b.date).getTime();
                case 'amount-desc':
                    return b.amount - a.amount;
                case 'amount-asc':
                    return a.amount - b.amount;
                case 'date-desc':
                default:
                    return new Date(b.date).getTime() - new Date(a.date).getTime();
            }
        });

        return filtered;
    }, [income, searchQuery, currentSort, currentType]);
    
    const totalShown = useMemo(() => processedIncomes.reduce((sum, i) => sum + i.amount, 0), [processedIncomes]);
    const fromGigs = useMemo(() => processedIncomes.filter(i => i.type === 'Gig Payout').reduce((sum, i) => sum + i.amount, 0), [processedIncomes]);
    const manualEntries = useMemo(() => processedIncomes.filter(i => i.type !== 'Gig Payout').reduce((sum, i) => sum + i.amount, 0), [processedIncomes]);
    
    if (isLoading || isLoadingFinancials || !user) {
        return <FullScreenLoader />;
    }

    const getBadgeClass = (isGig: boolean) => {
        return isGig 
            ? 'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900/50 dark:text-purple-300 dark:border-purple-700'
            : 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/50 dark:text-blue-300 dark:border-blue-700';
    };

    const sortOptions = [
        { label: 'Sort: Newest', value: 'date-desc' },
        { label: 'Sort: Oldest', value: 'date-asc' },
        { label: 'Sort: Amount (High)', value: 'amount-desc' },
        { label: 'Sort: Amount (Low)', value: 'amount-asc' },
    ];

    const filterOptions = [
        { label: 'All Types', value: 'all' },
        { label: 'Gig Payouts', value: 'gig' },
        { label: 'Manual Entry', value: 'manual' },
    ];

    return (
        <main className="space-y-6">
            <h1 className="text-3xl font-bold tracking-tight">Income Ledger</h1>
            
            <div className="grid gap-4 md:grid-cols-3">
                 <Card>
                    <CardHeader className="pb-2">
                        <CardDescription>Total Shown</CardDescription>
                        <CardTitle className="text-4xl">{formatUGX(totalShown)}</CardTitle>
                    </CardHeader>
                </Card>
                <Card>
                    <CardHeader className="pb-2">
                        <CardDescription>From Gigs</CardDescription>
                        <CardTitle className="text-4xl">{formatUGX(fromGigs)}</CardTitle>
                    </CardHeader>
                </Card>
                <Card>
                    <CardHeader className="pb-2">
                        <CardDescription>Manual Entries</CardDescription>
                        <CardTitle className="text-4xl">{formatUGX(manualEntries)}</CardTitle>
                    </CardHeader>
                </Card>
            </div>

            <SearchSortBar
                searchValue={searchQuery}
                onSearchChange={(val) => updateParams('q', val)}
                sortOptions={sortOptions}
                currentSort={currentSort}
                onSortChange={(val) => updateParams('sort', val)}
                filterOptions={filterOptions}
                currentFilter={currentType}
                onFilterChange={(val) => updateParams('type', val)}
                resultCount={processedIncomes.length}
                totalCount={income.length}
                placeholder="Search by source, notes, or amount..."
            />

            {processedIncomes.length === 0 ? (
                <div className="text-center p-8 text-slate-400 border-2 border-dashed rounded-lg">
                    No income entries match your criteria. Add manual income from the Cash Flow page, or record a Gig Payment.
                </div>
            ) : (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {processedIncomes.map((entry) => {
                        const isGigPayment = !!entry.linkedPaymentId;

                        return (
                            <Card key={entry.id} className={`flex flex-col transition-colors ${editingIncomeId === entry.id ? 'ring-2 ring-primary' : ''}`}>
                                <CardHeader>
                                    {editingIncomeId !== entry.id && (
                                        <>
                                            <div className="flex justify-between items-start">
                                                <CardTitle className="truncate pr-4">{entry.source}</CardTitle>
                                                <Badge variant="outline" className={getBadgeClass(isGigPayment)}>
                                                    {isGigPayment ? 'Gig Payment' : 'Manual Entry'}
                                                </Badge>
                                            </div>
                                            <CardDescription>
                                                Received: {format(new Date(entry.date), 'PPP')}
                                            </CardDescription>
                                        </>
                                    )}
                                </CardHeader>
                                <CardContent className="flex-grow space-y-4">
                                    {editingIncomeId === entry.id ? (
                                        <div className="space-y-4">
                                            {isGigPayment && (
                                                <Alert>
                                                    <Info className="h-4 w-4" />
                                                    <AlertTitle>Synced Payment</AlertTitle>
                                                    <AlertDescription>
                                                        To edit or delete this payment safely, use the Gig Management page for automatic sync. Editing here only updates this income record.
                                                    </AlertDescription>
                                                </Alert>
                                            )}
                                            {editError && (
                                                <Alert variant="destructive">
                                                    <AlertCircle className="h-4 w-4" />
                                                    <AlertTitle>Update Error</AlertTitle>
                                                    <AlertDescription>{editError}</AlertDescription>
                                                </Alert>
                                            )}
                                            <div className="space-y-2">
                                                <Label htmlFor={`edit-amount-${entry.id}`}>Amount</Label>
                                                <Input id={`edit-amount-${entry.id}`} type="number" value={editAmount} onChange={(e) => setEditAmount(e.target.value)} />
                                            </div>
                                            <div className="space-y-2">
                                                <Label htmlFor={`edit-source-${entry.id}`}>Source</Label>
                                                <Input id={`edit-source-${entry.id}`} value={editSource} onChange={(e) => setEditSource(e.target.value)} />
                                            </div>
                                            <div className="space-y-2">
                                                <Label htmlFor={`edit-date-${entry.id}`}>Date</Label>
                                                <Input id={`edit-date-${entry.id}`} type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} />
                                            </div>
                                            <div className="space-y-2">
                                                <Label htmlFor={`edit-notes-${entry.id}`}>Notes (Optional)</Label>
                                                <Input id={`edit-notes-${entry.id}`} value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
                                            </div>
                                        </div>
                                    ) : (
                                        <>
                                            <p className="text-3xl font-bold font-mono">{formatUGX(entry.amount)}</p>
                                            {entry.notes && <p className="text-sm italic text-muted-foreground">"{entry.notes}"</p>}
                                        </>
                                    )}
                                </CardContent>
                                <CardFooter className="flex flex-col items-start bg-black/5 dark:bg-black/20 p-4">
                                    <div className="flex flex-wrap items-center gap-2 w-full">
                                        {editingIncomeId === entry.id ? (
                                             <div className="flex w-full justify-end gap-2">
                                                <Button variant="ghost" onClick={handleCancelEdit} disabled={isSubmitting}>Cancel</Button>
                                                <Button onClick={handleUpdateIncome} disabled={isSubmitting}>
                                                    {isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : 'Save Changes'}
                                                </Button>
                                            </div>
                                        ) : confirmDeleteId === entry.id ? (
                                            <div className="w-full">
                                                {isGigPayment ? (
                                                    <>
                                                        <Alert variant="destructive" className="mb-2">
                                                            <AlertCircle className="h-4 w-4" />
                                                            <AlertTitle>Action Blocked</AlertTitle>
                                                            <AlertDescription>
                                                            This is a synced gig payment. Please delete it from the Gig Management page.
                                                            </AlertDescription>
                                                        </Alert>
                                                        <Button variant="outline" size="sm" onClick={() => setConfirmDeleteId(null)} className="w-full">
                                                            OK
                                                        </Button>
                                                    </>
                                                ) : (
                                                    <>
                                                        <p className="text-sm w-full mb-2">Permanently delete this entry?</p>
                                                        <div className="flex flex-wrap items-center gap-2 w-full">
                                                            <Button variant="destructive" size="sm" onClick={() => handleDeleteIncome(entry.id)} disabled={isDeleting} className="w-full sm:flex-1 min-w-[120px]">
                                                            {isDeleting ? <Loader2 className="h-4 w-4 animate-spin"/> : 'Yes, Delete'}
                                                            </Button>
                                                            <Button variant="ghost" size="sm" onClick={() => setConfirmDeleteId(null)} disabled={isDeleting} className="w-full sm:flex-1 min-w-[120px]">
                                                            Cancel
                                                            </Button>
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        ) : (
                                            <>
                                                <Button variant="outline" size="sm" onClick={() => handleEditClick(entry)} className="w-full sm:flex-1 min-w-[120px]">
                                                  Edit
                                                </Button>
                                                <Button variant="destructive" size="sm" onClick={() => setConfirmDeleteId(entry.id)} className="w-full sm:flex-1 min-w-[120px]">
                                                    Delete
                                                </Button>
                                            </>
                                        )}
                                    </div>
                                </CardFooter>
                            </Card>
                        )
                    })}
                </div>
            )}
        </main>
    );
}
