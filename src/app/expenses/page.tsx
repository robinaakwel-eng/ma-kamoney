
'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { format } from 'date-fns';
import { useAuthContext } from '@/contexts/AuthContext';
import { useFinancials } from '@/contexts/FinancialContext';
import { FullScreenLoader } from '@/components/shared/FullScreenLoader';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, AlertCircle } from 'lucide-react';
import { isoToLocalDate } from '@/lib/dateUtils';
import type { Expense, ExpenseTier } from '@/types';
import { SearchSortBar } from '@/components/ui/SearchSortBar';

const formatUGX = (amount: number) => {
    if (typeof amount !== 'number') return `UGX 0`;
    return `UGX ${amount.toLocaleString('en-US')}`;
};

export default function ExpensesLedgerPage() {
    const { user, isLoading } = useAuthContext();
    const authRouter = useRouter();
    const { expenses, deleteExpense, updateExpense, isLoadingFinancials } = useFinancials();

    // URL State
    const searchParams = useSearchParams();
    const router = useRouter();
    const pathname = usePathname();
    const searchQuery = searchParams.get('q') || '';
    const currentSort = searchParams.get('sort') || 'date-desc';
    const currentTierFilter = searchParams.get('tier') || 'all';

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
    const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [editError, setEditError] = useState<string | null>(null);

    // Form fields state
    const [editAmount, setEditAmount] = useState('');
    const [editCategory, setEditCategory] = useState('');
    const [editDate, setEditDate] = useState('');
    const [editTier, setEditTier] = useState<ExpenseTier>('Tier 2 (Discretionary)');
    const [editDescription, setEditDescription] = useState('');
    
    // Delete State
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    
    useEffect(() => {
        if (!isLoading && !user) {
            authRouter.push('/');
        }
    }, [isLoading, user, authRouter]);

    const handleEditClick = (entry: Expense) => {
        setEditingExpenseId(entry.id);
        setConfirmDeleteId(null);
        setEditAmount(String(entry.amount));
        setEditCategory(entry.category);
        setEditDate(isoToLocalDate(entry.date));
        setEditTier(entry.tier);
        setEditDescription(entry.description || '');
        setEditError(null);
    };

    const handleCancelEdit = () => {
        setEditingExpenseId(null);
        setEditError(null);
    };

    const handleUpdateExpense = async () => {
        if (!editingExpenseId) return;
        setIsSubmitting(true);
        setEditError(null);

        try {
            const sanitizedAmountVal = Number(editAmount);
            if (sanitizedAmountVal <= 0) {
                throw new Error("Amount must be a positive number.");
            }
            await updateExpense(editingExpenseId, {
                amount: sanitizedAmountVal,
                category: editCategory,
                date: editDate,
                tier: editTier,
                description: editDescription,
            });
            setEditingExpenseId(null);
        } catch (error: any) {
            console.error("Failed to update expense:", error);
            setEditError(error.message || "An unknown error occurred.");
        } finally {
            setIsSubmitting(false);
        }
    };
    
    const handleDeleteExpense = async (id: string) => {
        setIsDeleting(true);
        try {
            await deleteExpense(id);
            setConfirmDeleteId(null);
        } catch (error: any) {
            setConfirmDeleteId(null); 
        } finally {
            setIsDeleting(false);
        }
    };
    
    const processedExpenses = useMemo(() => {
        let filtered = [...expenses];

        // Search
        if (searchQuery) {
            const lowercasedQuery = searchQuery.toLowerCase();
            filtered = filtered.filter(exp => 
                (exp.description?.toLowerCase().includes(lowercasedQuery)) ||
                (exp.category.toLowerCase().includes(lowercasedQuery)) ||
                (exp.amount.toString().includes(lowercasedQuery))
            );
        }

        // Filter by Tier
        if (currentTierFilter !== 'all') {
            filtered = filtered.filter(exp => exp.tier === currentTierFilter);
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
    }, [expenses, searchQuery, currentSort, currentTierFilter]);
    
    const summaryTotal = useMemo(() => 
        processedExpenses.reduce((sum, e) => sum + e.amount, 0), 
    [processedExpenses]);

    if (isLoading || isLoadingFinancials || !user) {
        return <FullScreenLoader />;
    }

    const getTierBadgeClass = (tier: ExpenseTier) => {
        switch (tier) {
            case 'Tier 1 (Fixed)': return 'bg-blue-500/20 text-blue-300 border-blue-500/30';
            case 'Tier 2 (Discretionary)': return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
            case 'Tier 3 (Investment/One-time)': return 'bg-purple-500/20 text-purple-300 border-purple-500/30';
            case 'Tier 4 (Buffer/Savings)': return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
            default: return 'bg-secondary text-secondary-foreground border-border';
        }
    };

    const sortOptions = [
        { label: 'Sort: Newest', value: 'date-desc' },
        { label: 'Sort: Oldest', value: 'date-asc' },
        { label: 'Sort: Amount (High)', value: 'amount-desc' },
        { label: 'Sort: Amount (Low)', value: 'amount-asc' },
    ];
    
    const filterOptions = [
        { label: 'All Tiers', value: 'all' },
        { label: 'Tier 1 (Fixed)', value: 'Tier 1 (Fixed)' },
        { label: 'Tier 2 (Discretionary)', value: 'Tier 2 (Discretionary)' },
        { label: 'Tier 3 (Investment/One-time)', value: 'Tier 3 (Investment/One-time)' },
        { label: 'Tier 4 (Buffer)', value: 'Tier 4 (Buffer/Savings)' },
    ];
    
    return (
        <main className="space-y-6">
            <h1 className="text-3xl font-bold tracking-tight">Expenses Ledger</h1>
            
            <div className="grid gap-4 md:grid-cols-2">
                 <Card>
                    <CardHeader className="pb-2">
                        <CardDescription>Total Shown</CardDescription>
                        <CardTitle className="text-4xl">{formatUGX(summaryTotal)}</CardTitle>
                    </CardHeader>
                </Card>
                <Card>
                    <CardHeader className="pb-2">
                        <CardDescription># of Entries</CardDescription>
                        <CardTitle className="text-4xl">{processedExpenses.length}</CardTitle>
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
                currentFilter={currentTierFilter}
                onFilterChange={(val) => updateParams('tier', val)}
                resultCount={processedExpenses.length}
                totalCount={expenses.length}
                placeholder="Search by description, category, amount..."
            />

            {processedExpenses.length === 0 ? (
                <div className="text-center p-8 text-slate-400 border-2 border-dashed rounded-lg">
                    No expenses match your criteria. Add one from the{' '}
                    <a href="/cash-flow" className="text-primary underline">Cash Flow</a> page.
                </div>
            ) : (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {processedExpenses.map((entry) => (
                        <Card key={entry.id} className={`flex flex-col transition-colors ${editingExpenseId === entry.id ? 'ring-2 ring-primary' : ''}`}>
                            <CardHeader>
                                {editingExpenseId !== entry.id && (
                                    <>
                                        <CardTitle className="truncate pr-4 font-mono text-2xl">{formatUGX(entry.amount)}</CardTitle>
                                        <div className="flex justify-between items-start pt-1">
                                            <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${getTierBadgeClass(entry.tier)}`}>
                                                {entry.category}
                                            </span>
                                        </div>
                                        <CardDescription>
                                            On: {format(new Date(entry.date), 'PPP')}
                                        </CardDescription>
                                    </>
                                )}
                            </CardHeader>
                            <CardContent className="flex-grow space-y-4">
                                {editingExpenseId === entry.id ? (
                                    <div className="space-y-4">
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
                                            <Label htmlFor={`edit-category-${entry.id}`}>Category</Label>
                                            <Input id={`edit-category-${entry.id}`} value={editCategory} onChange={(e) => setEditCategory(e.target.value)} />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor={`edit-date-${entry.id}`}>Date</Label>
                                            <Input id={`edit-date-${entry.id}`} type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor={`edit-tier-${entry.id}`}>Expense Tier</Label>
                                            <Select value={editTier} onValueChange={(v) => setEditTier(v as ExpenseTier)}>
                                                <SelectTrigger id={`edit-tier-${entry.id}`}>
                                                    <SelectValue placeholder="Select a tier" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="Tier 1 (Fixed)">Tier 1 (Fixed)</SelectItem>
                                                    <SelectItem value="Tier 2 (Discretionary)">Tier 2 (Discretionary)</SelectItem>
                                                    <SelectItem value="Tier 3 (Investment/One-time)">Tier 3 (Investment/One-time)</SelectItem>
                                                    <SelectItem value="Tier 4 (Buffer/Savings)">Tier 4 (Buffer/Savings)</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor={`edit-desc-${entry.id}`}>Description (Optional)</Label>
                                            <Textarea id={`edit-desc-${entry.id}`} value={editDescription} onChange={(e) => setEditDescription(e.target.value)} />
                                        </div>
                                    </div>
                                ) : (
                                    <>
                                        {entry.description && <p className="text-sm italic text-muted-foreground">"{entry.description}"</p>}
                                    </>
                                )}
                            </CardContent>
                            <CardFooter className="flex flex-col items-start bg-black/5 dark:bg-black/20 p-4">
                                <div className="flex flex-wrap items-center gap-2 w-full">
                                    {editingExpenseId === entry.id ? (
                                         <div className="flex w-full justify-end gap-2">
                                            <Button variant="ghost" onClick={handleCancelEdit} disabled={isSubmitting}>Cancel</Button>
                                            <Button onClick={handleUpdateExpense} disabled={isSubmitting}>
                                                {isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : 'Save Changes'}
                                            </Button>
                                        </div>
                                    ) : confirmDeleteId === entry.id ? (
                                        <div className="w-full">
                                            <p className="text-sm w-full mb-2">Permanently delete this entry?</p>
                                            <div className="flex flex-wrap items-center gap-2 w-full">
                                                <Button variant="destructive" size="sm" onClick={() => handleDeleteExpense(entry.id)} disabled={isDeleting} className="w-full sm:flex-1 min-w-[120px]">
                                                {isDeleting ? <Loader2 className="h-4 w-4 animate-spin"/> : 'Yes, Delete'}
                                                </Button>
                                                <Button variant="ghost" size="sm" onClick={() => setConfirmDeleteId(null)} disabled={isDeleting} className="w-full sm:flex-1 min-w-[120px]">
                                                Cancel
                                                </Button>
                                            </div>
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
                    ))}
                </div>
            )}
        </main>
    );
}
