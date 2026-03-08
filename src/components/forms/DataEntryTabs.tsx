'use client';

import { useState } from 'react';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useAuthContext } from '@/contexts/AuthContext';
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

  const amountValue = form.watch('amount');
  const numericAmount = sanitizeAmount(amountValue);

  const fixedAlloc = Math.round(numericAmount * 0.50);
  const investAlloc = Math.round(numericAmount * 0.20);
  const bufferAlloc = Math.round(numericAmount * 0.15);
  const expendAlloc = numericAmount - fixedAlloc - investAlloc - bufferAlloc;
  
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

        {numericAmount > 0 && (
            <div className="space-y-3 pt-4">
                <h3 className="font-semibold text-lg">MBM Distribution Plan</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                    <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-3 overflow-hidden">
                        <div className="flex justify-between items-center">
                            <span className="font-semibold text-slate-300">Fixed (50%)</span>
                            <span className="font-mono text-chart-1">UGX {fixedAlloc.toLocaleString()}</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1 text-ellipsis overflow-hidden">Rent, utilities, groceries. Fuel your Body.</p>
                    </div>
                    <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-3 overflow-hidden">
                        <div className="flex justify-between items-center">
                            <span className="font-semibold text-slate-300">Investments (20%)</span>
                            <span className="font-mono text-chart-2">UGX {investAlloc.toLocaleString()}</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1 text-ellipsis overflow-hidden">Land fund & markets. Owe your future self.</p>
                    </div>
                    <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-3 overflow-hidden">
                        <div className="flex justify-between items-center">
                            <span className="font-semibold text-slate-300">Savings/Buffer (15%)</span>
                            <span className="font-mono text-chart-4">UGX {bufferAlloc.toLocaleString()}</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1 text-ellipsis overflow-hidden">Emergency & gig-smoothing. Protect your Mind.</p>
                    </div>
                    <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-3 overflow-hidden">
                        <div className="flex justify-between items-center">
                            <span className="font-semibold text-slate-300">Expendable (15%)</span>
                            <span className="font-mono text-chart-3">UGX {expendAlloc.toLocaleString()}</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1 text-ellipsis overflow-hidden">Guilt-free spending & networking.</p>
                    </div>
                </div>
                <div className="flex justify-between mt-3 pt-3 border-t border-slate-700">
                    <span className="text-slate-400 text-sm">Total Allocated</span>
                    <span className="text-sm font-bold text-chart-2">UGX {(fixedAlloc + investAlloc + bufferAlloc + expendAlloc).toLocaleString()} ✓</span>
                </div>
            </div>
        )}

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
    const [submissionSuccess, setSubmissionSuccess] = useState(false);
  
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
      setSubmissionSuccess(false);
      try {
        await addGig(user.uid, { ...values, dueDate: values.dueDate.toISOString() });
        toast({ title: 'Success', description: 'Gig has been logged.' });
        form.reset();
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
