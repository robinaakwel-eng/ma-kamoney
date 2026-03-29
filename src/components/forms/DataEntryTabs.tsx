
'use client';

import { useState, useMemo } from 'react';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useAuthContext } from '@/contexts/AuthContext';
import { useSettings } from '@/contexts/SettingsContext';
import { useFinancials } from '@/contexts/FinancialContext';
import { useToast } from '@/hooks/use-toast';
import { addExpense, addIncome, addGig } from '@/lib/actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import Link from 'next/link';
import { sanitizeAmount } from '@/lib/sanitizers';
import { MBMAllocator } from '@/components/MBMAllocator';

// Schemas
const expenseSchema = z.object({
  amount: z.coerce.number().positive({ message: 'Amount must be positive.' }),
  date: z.coerce.date(),
  category: z.string().min(1, { message: 'Category is required.' }),
  tier: z.enum(['Tier 1 (Fixed)', 'Tier 2 (Discretionary)', 'Tier 3 (Investment/One-time)', 'Tier 4 (Buffer/Savings)']),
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
  invoiceNumber: z.string().optional(),
  description: z.string().optional(),
  totalFee: z.coerce.number().positive({ message: 'Fee must be positive.' }),
  dueDate: z.coerce.date(),
  status: z.enum(['pending', 'in-progress', 'completed', 'paid', 'partial']),
});

// Expense Form
function ExpenseForm() {
  const { user } = useAuthContext();
  const { settings, isLoading: isLoadingSettings } = useSettings();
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
  
  const tier = form.watch('tier');

  const categories = useMemo(() => {
    if (!settings || !tier) return [];
    switch (tier) {
        case 'Tier 1 (Fixed)': return settings.expenseCategories.tier1;
        case 'Tier 2 (Discretionary)': return settings.expenseCategories.tier2;
        case 'Tier 3 (Investment/One-time)': return settings.expenseCategories.tier3;
        case 'Tier 4 (Buffer/Savings)': return settings.expenseCategories.tier4;
        default: return [];
    }
  }, [settings, tier]);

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
      form.reset({
        amount: '' as any,
        date: new Date(),
        category: '',
        tier: 'Tier 2 (Discretionary)',
        description: '',
      });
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
          <FormField control={form.control} name="tier" render={({ field }) => (
            <FormItem>
              <FormLabel>Expense Tier</FormLabel>
              <Select onValueChange={field.onChange} value={field.value ?? 'Tier 2 (Discretionary)'}>
                <FormControl><SelectTrigger><SelectValue placeholder="Select a tier" /></SelectTrigger></FormControl>
                <SelectContent>
                  <SelectItem value="Tier 1 (Fixed)">Tier 1 (Fixed)</SelectItem>
                  <SelectItem value="Tier 2 (Discretionary)">Tier 2 (Discretionary)</SelectItem>
                  <SelectItem value="Tier 3 (Investment/One-time)">Tier 3 (Investment/One-time)</SelectItem>
                  <SelectItem value="Tier 4 (Buffer/Savings)">Tier 4 — Buffer & Savings Transfer</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )} />
           <FormField control={form.control} name="category" render={({ field }) => (
            <FormItem>
              <FormLabel>Category</FormLabel>
              <Select onValueChange={field.onChange} value={field.value ?? ''} disabled={isLoadingSettings || !tier}>
                <FormControl><SelectTrigger><SelectValue placeholder={isLoadingSettings ? "Loading..." : "Select a category"} /></SelectTrigger></FormControl>
                <SelectContent>
                  {isLoadingSettings ? (
                    <SelectItem value="loading" disabled>Loading categories...</SelectItem>
                  ) : (
                    categories.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)
                  )}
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

  const amountValue = form.watch('amount');
  const numericAmount = sanitizeAmount(amountValue);
  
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

        <MBMAllocator amount={numericAmount} />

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
    const { gigs } = useFinancials();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submissionSuccess, setSubmissionSuccess] = useState(false);
    
    // Autocomplete State
    const [clientInput, setClientInput] = useState("");
    const [showDropdown, setShowDropdown] = useState(false);
    const [invoiceSource, setInvoiceSource] = useState<'auto' | 'manual' | 'new'>('new');
  
    const form = useForm<z.infer<typeof gigSchema>>({
      resolver: zodResolver(gigSchema),
      defaultValues: {
        clientName: '',
        invoiceNumber: '',
        description: '',
        totalFee: '' as any,
        dueDate: new Date(),
        status: 'pending',
      },
    });

    const uniqueClients = useMemo(() => Array.from(new Set(gigs.map(g => g.clientName))).filter(Boolean).sort(), [gigs]);

    const getNextInvoiceForClient = (clientName: string) => {
        const clientGigs = gigs.filter(g => g.clientName === clientName && g.invoiceNumber);
        if (clientGigs.length === 0) return "";
        clientGigs.sort((a, b) => new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime());
        const lastInvoice = clientGigs[0].invoiceNumber || "";
        const match = lastInvoice.match(/^(.*?)(\d+)$/);
        if (!match) return "";
        const prefix = match[1];
        const numStr = match[2];
        const nextNum = parseInt(numStr, 10) + 1;
        return `${prefix}${String(nextNum).padStart(numStr.length, '0')}`;
    };

    const filteredClients = useMemo(() => uniqueClients.filter(c => c.toLowerCase().includes(clientInput.toLowerCase())), [uniqueClients, clientInput]);
  
    async function onSubmit(values: z.infer<typeof gigSchema>) {
      if (!user) {
        toast({ variant: 'destructive', title: 'Authentication Error', description: 'You must be signed in to log a gig.' });
        return;
      }
      setIsSubmitting(true);
      setSubmissionSuccess(false);
      try {
        await addGig(user.uid, { 
          ...values, 
          dueDate: values.dueDate.toISOString(),
          ...(values.invoiceNumber && { invoiceNumber: values.invoiceNumber })
        });
        toast({ title: 'Success', description: 'Gig has been logged.' });
        form.reset({
            clientName: '',
            invoiceNumber: '',
            description: '',
            totalFee: '' as any,
            dueDate: new Date(),
            status: 'pending',
        });
        setClientInput("");
        setInvoiceSource('new');
        setSubmissionSuccess(true);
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
                    <div className="relative">
                        <FormControl>
                            <Input
                                placeholder="Type or select a client"
                                value={clientInput}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setClientInput(val);
                                    field.onChange(val); // Update RHF
                                    setShowDropdown(true);

                                    const next = getNextInvoiceForClient(val);
                                    if (next) {
                                        form.setValue('invoiceNumber', next, { shouldValidate: true });
                                        setInvoiceSource('auto');
                                    } else if (invoiceSource === 'auto') {
                                        form.setValue('invoiceNumber', '', { shouldValidate: true });
                                        setInvoiceSource('new');
                                    }
                                }}
                                onFocus={() => setShowDropdown(true)}
                                onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
                                autoComplete="off"
                            />
                        </FormControl>
                        {showDropdown && filteredClients.length > 0 && (
                            <div className="absolute z-50 w-full mt-1 bg-slate-800 border border-slate-700 rounded-lg shadow-xl max-h-48 overflow-y-auto">
                                {filteredClients.map(client => {
                                    const nextInv = getNextInvoiceForClient(client);
                                    return (
                                        <button
                                            key={client}
                                            type="button"
                                            onMouseDown={() => {
                                                setClientInput(client);
                                                form.setValue('clientName', client, { shouldValidate: true });
                                                setShowDropdown(false);
                                                if (nextInv) {
                                                    form.setValue('invoiceNumber', nextInv, { shouldValidate: true });
                                                    setInvoiceSource('auto');
                                                }
                                            }}
                                            className="w-full text-left px-4 py-2.5 text-sm text-slate-200 hover:bg-slate-700 flex justify-between items-center border-b border-slate-700/50 last:border-0"
                                        >
                                            <span className="font-medium">{client}</span>
                                            <span className="text-slate-500 text-xs">{nextInv ? `Next: ${nextInv}` : 'New series'}</span>
                                        </button>
                                    );
                                })}
                                {clientInput && !uniqueClients.includes(clientInput) && (
                                     <div className="px-4 py-2.5 text-xs text-slate-500 bg-slate-900/50 border-t border-slate-700">✦ New client — you will set the first invoice number manually</div>
                                )}
                            </div>
                        )}
                    </div>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="invoiceNumber" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Invoice Number (Optional)</FormLabel>
                    <div className="relative">
                        <FormControl>
                            <Input
                                placeholder="e.g., INV-00123"
                                {...field}
                                onChange={(e) => {
                                    field.onChange(e.target.value);
                                    setInvoiceSource('manual');
                                }}
                                value={field.value ?? ''}
                             />
                        </FormControl>
                        {invoiceSource === 'auto' && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-emerald-400 bg-emerald-900/50 px-2 py-0.5 rounded">Auto ✓</span>}
                        {invoiceSource === 'manual' && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-amber-400 bg-amber-900/50 px-2 py-0.5 rounded">Custom</span>}
                    </div>
                    {invoiceSource === 'auto' && <p className="text-xs text-muted-foreground mt-1.5">Next invoice number for this client was auto-filled.</p>}
                    {invoiceSource === 'manual' && <p className="text-xs text-muted-foreground mt-1.5">You are setting this invoice number manually.</p>}
                    {invoiceSource === 'new' && <p className="text-xs text-muted-foreground mt-1.5">Enter the first invoice number for this client to start a series.</p>}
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
            {submissionSuccess && (
                <p className="text-sm text-muted-foreground mt-4">
                    Gig saved successfully.{' '}
                    <Link href="/gigs" className="text-primary underline hover:text-primary/80">
                        View in Gig Management →
                    </Link>
                </p>
            )}
          </form>
        </Form>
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
      </TabsContent>
    </Tabs>
  );
}
