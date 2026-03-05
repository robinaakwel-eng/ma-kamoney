'use client';

import { useState, useMemo, useEffect } from 'react';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, AlertCircle } from 'lucide-react';
import { useAuthContext } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { addExpense, addIncome, addGig } from '@/lib/actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import type { ExpenseTier, Gig } from '@/types';
import { useFinancials } from '@/contexts/FinancialContext';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { sanitizeAmount } from '@/lib/sanitizers';

// Schemas
const expenseSchema = z.object({
  amount: z.coerce.number().positive({ message: 'Amount must be positive.' }),
  date: z.coerce.date(),
  category: z.string().min(1, { message: 'Category is required.' }),
  tier: z.enum(['Tier 1 (Fixed)', 'Tier 2 (Discretionary)', 'Tier 3 (Investment/One-time)']),
  description: z.string().optional(),
});

const incomeSchema = z.object({
  amount: z.coerce.number().positive({ message: 'Amount must be positive.' }),
  date: z.coerce.date(),
  source: z.string().min(1, { message: 'Source is required.' }),
  type: z.enum(['Gig Payout', 'Salary', 'Gift', 'Other']),
  notes: z.string().optional(),
});

const gigSchema = z.object({
  clientName: z.string().min(1, { message: 'Client name is required.' }),
  description: z.string().optional(),
  totalFee: z.coerce.number().positive({ message: 'Fee must be positive.' }),
  dueDate: z.coerce.date(),
  status: z.enum(['pending', 'in-progress', 'completed', 'paid', 'partial']),
});

const expenseCategories = [
  'Groceries', 'Utilities', 'Transportation', 'Rent/Mortgage', 'Health & Wellness',
  'Entertainment', 'Shopping', 'Dining Out', 'Education', 'Miscellaneous'
];

// Expense Form
function ExpenseForm() {
  const { user } = useAuthContext();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<z.infer<typeof expenseSchema>>({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      amount: '' as any,
      date: new Date(),
      category: '',
      tier: 'Tier 2 (Discretionary)',
      description: '',
    },
  });

  async function onSubmit(values: z.infer<typeof expenseSchema>) {
    if (!user) {
      toast({ variant: 'destructive', title: 'Authentication Error', description: 'You must be signed in to log an expense.' });
      return;
    }
    setIsSubmitting(true);
    try {
      await addExpense(user.uid, {
        ...values,
        date: values.date.toISOString(),
      });
      toast({ title: 'Success', description: 'Expense has been logged.' });
      form.reset();
    } catch (error) {
      console.error(error);
      toast({ variant: 'destructive', title: 'Submission Error', description: 'Could not log your expense. Please try again.' });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField control={form.control} name="amount" render={({ field }) => (
            <FormItem>
              <FormLabel>Amount</FormLabel>
              <FormControl><Input type="number" placeholder="0.00" {...field} value={field.value ?? ''} /></FormControl>
              <FormMessage />
            </FormItem>
          )} />
          <FormField
            control={form.control}
            name="date"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Date</FormLabel>
                <FormControl>
                  <Input
                    type="date"
                    {...field}
                    value={field.value instanceof Date ? field.value.toISOString().split('T')[0] : typeof field.value === 'string' ? field.value : ''}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField control={form.control} name="category" render={({ field }) => (
            <FormItem>
              <FormLabel>Category</FormLabel>
              <Select onValueChange={field.onChange} value={field.value ?? ''}>
                <FormControl><SelectTrigger><SelectValue placeholder="Select a category" /></SelectTrigger></FormControl>
                <SelectContent>
                  {expenseCategories.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="tier" render={({ field }) => (
            <FormItem>
              <FormLabel>Expense Tier</FormLabel>
              <Select onValueChange={field.onChange} value={field.value ?? 'Tier 2 (Discretionary)'}>
                <FormControl><SelectTrigger><SelectValue placeholder="Select a tier" /></SelectTrigger></FormControl>
                <SelectContent>
                  <SelectItem value="Tier 1 (Fixed)">Tier 1 (Fixed)</SelectItem>
                  <SelectItem value="Tier 2 (Discretionary)">Tier 2 (Discretionary)</SelectItem>
                  <SelectItem value="Tier 3 (Investment/One-time)">Tier 3 (Investment/One-time)</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )} />
        </div>
        <FormField control={form.control} name="description" render={({ field }) => (
          <FormItem>
            <FormLabel>Description (Optional)</FormLabel>
            <FormControl><Textarea placeholder="e.g., Weekly grocery run" {...field} value={field.value ?? ''} /></FormControl>
            <FormMessage />
          </FormItem>
        )} />
        <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
          {isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : 'Log Expense'}
        </Button>
      </form>
    </Form>
  );
}

// Income Form
function IncomeForm() {
  const { user } = useAuthContext();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<z.infer<typeof incomeSchema>>({
    resolver: zodResolver(incomeSchema),
    defaultValues: {
      amount: '' as any,
      date: new Date(),
      source: '',
      type: 'Gig Payout',
      notes: '',
    },
  });

  async function onSubmit(values: z.infer<typeof incomeSchema>) {
    if (!user) {
      toast({ variant: 'destructive', title: 'Authentication Error', description: 'You must be signed in to log income.' });
      return;
    }
    setIsSubmitting(true);
    try {
      await addIncome(user.uid, { ...values, date: values.date.toISOString() });
      toast({ title: 'Success', description: 'Income has been logged.' });
      form.reset();
    } catch (error) {
      console.error(error);
      toast({ variant: 'destructive', title: 'Submission Error', description: 'Could not log your income. Please try again.' });
    } finally {
      setIsSubmitting(false);
    }
  }
  
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
         <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormField control={form.control} name="amount" render={({ field }) => (
              <FormItem>
                <FormLabel>Amount</FormLabel>
                <FormControl><Input type="number" placeholder="0.00" {...field} value={field.value ?? ''} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField
              control={form.control}
              name="date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Date Received</FormLabel>
                  <FormControl>
                    <Input
                      type="date"
                      {...field}
                      value={field.value instanceof Date ? field.value.toISOString().split('T')[0] : typeof field.value === 'string' ? field.value : ''}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField control={form.control} name="source" render={({ field }) => (
              <FormItem>
                <FormLabel>Source</FormLabel>
                <FormControl><Input placeholder="e.g., MTN Mobile Money" {...field} value={field.value ?? ''} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="type" render={({ field }) => (
            <FormItem>
                <FormLabel>Income Type</FormLabel>
                <Select onValueChange={field.onChange} value={field.value ?? 'Gig Payout'}>
                <FormControl><SelectTrigger><SelectValue placeholder="Select a type" /></SelectTrigger></FormControl>
                <SelectContent>
                    <SelectItem value="Gig Payout">Gig Payout</SelectItem>
                    <SelectItem value="Salary">Salary</SelectItem>
                    <SelectItem value="Gift">Gift</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
                </Select>
                <FormMessage />
            </FormItem>
            )} />
        </div>
        <FormField control={form.control} name="notes" render={({ field }) => (
          <FormItem>
            <FormLabel>Notes (Optional)</FormLabel>
            <FormControl><Textarea placeholder="e.g., Payment for project X" {...field} value={field.value ?? ''} /></FormControl>
            <FormMessage />
          </FormItem>
        )} />
        <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
          {isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : 'Log Income'}
        </Button>
      </form>
    </Form>
  );
}

// Gig Form
function GigForm() {
    const { user } = useAuthContext();
    const { toast } = useToast();
    const [isSubmitting, setIsSubmitting] = useState(false);
  
    const form = useForm<z.infer<typeof gigSchema>>({
      resolver: zodResolver(gigSchema),
      defaultValues: {
        clientName: '',
        description: '',
        totalFee: '' as any,
        dueDate: new Date(),
        status: 'pending',
      },
    });
  
    async function onSubmit(values: z.infer<typeof gigSchema>) {
      if (!user) {
        toast({ variant: 'destructive', title: 'Authentication Error', description: 'You must be signed in to log a gig.' });
        return;
      }
      setIsSubmitting(true);
      try {
        await addGig(user.uid, { ...values, dueDate: values.dueDate.toISOString() });
        toast({ title: 'Success', description: 'Gig has been logged.' });
        form.reset();
      } catch (error) {
        console.error(error);
        toast({ variant: 'destructive', title: 'Submission Error', description: 'Could not log your gig. Please try again.' });
      } finally {
        setIsSubmitting(false);
      }
    }

    return (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField control={form.control} name="clientName" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Client Name</FormLabel>
                    <FormControl><Input placeholder="e.g., Acme Corp" {...field} value={field.value ?? ''} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="totalFee" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Total Fee Owed</FormLabel>
                    <FormControl><Input type="number" placeholder="0.00" {...field} value={field.value ?? ''} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField
                  control={form.control}
                  name="dueDate"
                  render={({ field }) => (
                    <FormItem>
                        <FormLabel>Due Date</FormLabel>
                        <FormControl>
                          <Input
                            type="date"
                            {...field}
                            value={field.value instanceof Date ? field.value.toISOString().split('T')[0] : typeof field.value === 'string' ? field.value : ''}
                          />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField control={form.control} name="status" render={({ field }) => (
                <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value ?? 'pending'}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Select a status" /></SelectTrigger></FormControl>
                    <SelectContent>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="in-progress">In Progress</SelectItem>
                        <SelectItem value="partial">Partial Payment</SelectItem>
                        <SelectItem value="paid">Paid</SelectItem>
                        <SelectItem value="completed">Completed (Not Paid)</SelectItem>
                    </SelectContent>
                    </Select>
                    <FormMessage />
                </FormItem>
                )} />
            </div>
             <FormField control={form.control} name="description" render={({ field }) => (
              <FormItem>
                <FormLabel>Gig Description / Sub-heading (Optional)</FormLabel>
                <FormControl><Textarea placeholder="e.g., Q3 Marketing Campaign" {...field} value={field.value ?? ''} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
              {isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : 'Log Gig'}
            </Button>
          </form>
        </Form>
    );
}

const formatUGX = (amount: number) => {
  if (typeof amount !== 'number') return `UGX 0`;
  return `UGX ${amount.toLocaleString('en-US')}`;
};

function GigsLedger() {
    const { gigs, toggleGigFaultStatus, isLoadingFinancials, recordGigPayment, updateGig, deleteGig } = useFinancials();
    const { toast } = useToast();
    const [togglingId, setTogglingId] = useState<string | null>(null);

    // Payment Modal State
    const [activePaymentGigId, setActivePaymentGigId] = useState<string | null>(null);
    const [paymentAmount, setPaymentAmount] = useState('');
    const [paymentNote, setPaymentNote] = useState('');
    const [paymentFormError, setPaymentFormError] = useState<string | null>(null);
    const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);
    
    // Edit State
    const [editingGigId, setEditingGigId] = useState<string | null>(null);
    const [editClientName, setEditClientName] = useState('');
    const [editDescription, setEditDescription] = useState('');
    const [editTotalFee, setEditTotalFee] = useState('');
    const [editDueDate, setEditDueDate] = useState('');
    const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);
    const [editError, setEditError] = useState<string | null>(null);

    // Delete State
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const getLocalToday = () => {
       const d = new Date();
       const yyyy = d.getFullYear();
       const mm = String(d.getMonth() + 1).padStart(2, "0");
       const dd = String(d.getDate()).padStart(2, "0");
       return `${yyyy}-${mm}-${dd}`;
    };
    const [paymentDate, setPaymentDate] = useState(getLocalToday());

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

    const handleClosePaymentModal = () => {
        setActivePaymentGigId(null);
    };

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

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                handleClosePaymentModal();
                if(editingGigId) handleCancelEdit();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [editingGigId]);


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

    const handleEditClick = (gig: Gig) => {
        setEditingGigId(gig.id);
        setEditClientName(gig.clientName);
        setEditDescription(gig.description || '');
        setEditTotalFee(String(gig.totalFee));
        setEditDueDate(gig.dueDate ? format(new Date(gig.dueDate), 'yyyy-MM-dd') : '');
        setEditError(null);
        setConfirmDeleteId(null);
    };

    const handleCancelEdit = () => {
        setEditingGigId(null);
        setEditError(null);
    };

    const handleUpdateGig = async () => {
        if (!editingGigId) return;
        setIsSubmittingEdit(true);
        setEditError(null);

        try {
            await updateGig(editingGigId, {
                clientName: editClientName,
                description: editDescription,
                totalFee: parseFloat(editTotalFee),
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
            toast({
                variant: 'destructive',
                title: 'Deletion Failed',
                description: error.message || 'Could not delete gig.'
            });
            setConfirmDeleteId(null);
        } finally {
            setIsDeleting(false);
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
            case 'paid': return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/50 dark:text-green-300 dark:border-green-700';
            case 'partial': return 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/50 dark:text-yellow-300 dark:border-yellow-700';
            case 'pending': return 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/50 dark:text-orange-300 dark:border-orange-700';
            case 'faulted': return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/50 dark:text-red-300 dark:border-red-700';
            default: return 'bg-secondary text-secondary-foreground border-border';
        }
    }
    
    const activeGigForModal = activePaymentGigId ? gigs.find(g => g.id === activePaymentGigId) : null;

    return (
        <>
            <div className="space-y-6 mt-8">
                <h2 className="text-2xl font-bold tracking-tight">Gig Ledger</h2>
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {gigs.map((gig) => (
                        <Card key={gig.id} className={`flex flex-col transition-colors ${gig.isFaulted ? 'bg-muted/30 border-dashed' : ''} ${editingGigId === gig.id ? 'ring-2 ring-primary' : ''}`}>
                            <CardHeader>
                                {editingGigId !== gig.id && (
                                    <>
                                        <div className="flex justify-between items-start">
                                            <CardTitle className="truncate pr-4">{gig.clientName}</CardTitle>
                                            <Badge variant="outline" className={getBadgeClass(gig.status)}>{gig.status}</Badge>
                                        </div>
                                        {gig.description && <CardDescription className="pt-1">{gig.description}</CardDescription>}
                                        <CardDescription>
                                            Due: {format(new Date(gig.dueDate), 'PPP')}
                                        </CardDescription>
                                    </>
                                )}
                            </CardHeader>
                            <CardContent className="flex-grow space-y-3">
                                {editingGigId === gig.id ? (
                                    <div className="space-y-4">
                                        {editError && (
                                            <Alert variant="destructive">
                                                <AlertCircle className="h-4 w-4" />
                                                <AlertTitle>Update Error</AlertTitle>
                                                <AlertDescription>{editError}</AlertDescription>
                                            </Alert>
                                        )}
                                        <div className="space-y-2">
                                            <Label htmlFor={`edit-client-${gig.id}`}>Client Name</Label>
                                            <Input id={`edit-client-${gig.id}`} value={editClientName || ''} onChange={(e) => setEditClientName(e.target.value)} />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor={`edit-fee-${gig.id}`}>Total Fee</Label>
                                            <Input id={`edit-fee-${gig.id}`} type="number" value={editTotalFee || ''} onChange={(e) => setEditTotalFee(e.target.value)} />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor={`edit-due-${gig.id}`}>Due Date</Label>
                                            <Input id={`edit-due-${gig.id}`} type="date" value={editDueDate || ''} onChange={(e) => setEditDueDate(e.target.value)} />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor={`edit-desc-${gig.id}`}>Description (Optional)</Label>
                                            <Textarea id={`edit-desc-${gig.id}`} value={editDescription || ''} onChange={(e) => setEditDescription(e.target.value)} />
                                        </div>
                                    </div>
                                ) : (
                                    <>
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
                                    </>
                                )}
                            </CardContent>
                            <CardFooter className="flex items-center justify-between bg-black/5 dark:bg-black/20 py-3 px-6">
                                {editingGigId === gig.id ? (
                                    <div className="flex w-full justify-end gap-2">
                                        <Button variant="ghost" onClick={handleCancelEdit} disabled={isSubmittingEdit}>Cancel</Button>
                                        <Button onClick={handleUpdateGig} disabled={isSubmittingEdit}>
                                            {isSubmittingEdit ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : 'Save'}
                                        </Button>
                                    </div>
                                ) : (
                                    <>
                                        <div className="flex items-center space-x-2">
                                            <Switch id={`fault-switch-${gig.id}`} checked={gig.isFaulted} onCheckedChange={() => handleToggle(gig.id, gig.isFaulted)} disabled={togglingId === gig.id} aria-label="Toggle faulted status" />
                                            <Label htmlFor={`fault-switch-${gig.id}`} className="text-xs font-semibold">Faulted</Label>
                                            {togglingId === gig.id && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {confirmDeleteId === gig.id ? (
                                                <div className="flex items-center gap-2 text-sm">
                                                    <span>Delete?</span>
                                                    <Button variant="destructive" size="sm" onClick={() => handleDeleteGig(gig.id)} disabled={isDeleting}>{isDeleting ? <Loader2 className="h-4 w-4 animate-spin"/> : 'Yes'}</Button>
                                                    <Button variant="ghost" size="sm" onClick={() => setConfirmDeleteId(null)} disabled={isDeleting}>No</Button>
                                                </div>
                                            ) : (
                                                <>
                                                    {gig.status !== 'paid' && !gig.isFaulted && <Button variant="outline" size="sm" onClick={() => handleOpenPaymentModal(gig.id)}>Record Payment</Button>}
                                                    <Button variant="outline" size="sm" onClick={() => handleEditClick(gig)}>Edit</Button>
                                                    {gig.payments.length === 0 && <Button variant="destructive" size="sm" onClick={() => setConfirmDeleteId(gig.id)}>Delete</Button>}
                                                </>
                                            )}
                                        </div>
                                    </>
                                )}
                            </CardFooter>
                        </Card>
                    ))}
                </div>
            </div>

            <Dialog open={!!activePaymentGigId} onOpenChange={(isOpen) => { if (!isOpen) handleClosePaymentModal(); }}>
                <DialogContent onEscapeKeyDown={handleClosePaymentModal} className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle>Record Payment for '{activeGigForModal?.clientName}'</DialogTitle>
                        <DialogDescription>Enter payment details. This will also create an income entry.</DialogDescription>
                    </DialogHeader>
                    <form id="payment-form" onSubmit={handlePaymentSubmit} className="grid gap-4 py-4">
                        {paymentFormError && (
                            <Alert variant="destructive">
                                <AlertCircle className="h-4 w-4" />
                                <AlertTitle>Validation Error</AlertTitle>
                                <AlertDescription>{paymentFormError}</AlertDescription>
                            </Alert>
                        )}
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="amount" className="text-right">Amount</Label>
                            <Input id="amount" type="number" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} className="col-span-3" placeholder="0.00" />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="date" className="text-right">Date</Label>
                            <Input id="date" type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className="col-span-3" />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="note" className="text-right">Note</Label>
                            <Input id="note" value={paymentNote} onChange={(e) => setPaymentNote(e.target.value)} className="col-span-3" placeholder="(Optional)" />
                        </div>
                    </form>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={handleClosePaymentModal} disabled={isSubmittingPayment}>Cancel</Button>
                        <Button type="submit" form="payment-form" disabled={isSubmittingPayment}>
                            {isSubmittingPayment ? (
                                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting...</>
                            ) : (
                                'Submit Payment'
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

export function DataEntryTabs() {
  const [activeTab, setActiveTab] = useState('expense');
  return (
    <Tabs defaultValue={activeTab} onValueChange={setActiveTab} className="w-full">
      <TabsList className="grid w-full grid-cols-3">
        <TabsTrigger value="expense">Log Expense</TabsTrigger>
        <TabsTrigger value="income">Log Income</TabsTrigger>
        <TabsTrigger value="gig">Log Gig</TabsTrigger>
      </TabsList>
      <TabsContent value="expense">
        <Card className="rounded-t-none sm:rounded-t-xl">
          <CardHeader>
            <CardTitle>Log Expense</CardTitle>
            <CardDescription>Record a new expenditure.</CardDescription>
          </CardHeader>
          <CardContent>
            <ExpenseForm />
          </CardContent>
        </Card>
      </TabsContent>
      <TabsContent value="income">
        <Card className="rounded-t-none sm:rounded-t-xl">
          <CardHeader>
            <CardTitle>Log Income</CardTitle>
            <CardDescription>Record a new income stream.</CardDescription>
          </CardHeader>
          <CardContent>
            <IncomeForm />
          </CardContent>
        </Card>
      </TabsContent>
      <TabsContent value="gig">
        <Card className="rounded-t-none sm:rounded-t-xl">
          <CardHeader>
            <CardTitle>Log Gig</CardTitle>
            <CardDescription>Record a new client project or gig.</CardDescription>
          </CardHeader>
          <CardContent>
            <GigForm />
          </CardContent>
        </Card>
        <GigsLedger />
      </TabsContent>
    </Tabs>
  );
}
