'use client';

import { useState } from 'react';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { format } from 'date-fns';
import { CalendarIcon, Loader2 } from 'lucide-react';
import { useAuthContext } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { addExpense, addIncome, addGig } from '@/lib/actions';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import type { ExpenseTier } from '@/types';

// Schemas
const expenseSchema = z.object({
  amount: z.coerce.number().positive({ message: 'Amount must be positive.' }),
  date: z.date(),
  category: z.string().min(1, { message: 'Category is required.' }),
  tier: z.enum(['Tier 1 (Fixed)', 'Tier 2 (Discretionary)', 'Tier 3 (Investment/One-time)']),
  description: z.string().optional(),
});

const incomeSchema = z.object({
  amount: z.coerce.number().positive({ message: 'Amount must be positive.' }),
  date: z.date(),
  source: z.string().min(1, { message: 'Source is required.' }),
  type: z.enum(['Gig Payout', 'Salary', 'Gift', 'Other']),
  notes: z.string().optional(),
});

const gigSchema = z.object({
  clientName: z.string().min(1, { message: 'Client name is required.' }),
  totalFee: z.coerce.number().positive({ message: 'Fee must be positive.' }),
  dueDate: z.date(),
  status: z.enum(['pending', 'in-progress', 'completed', 'paid', 'partial']),
  description: z.string().optional(),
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
      amount: 0,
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
              <FormControl><Input type="number" placeholder="0.00" {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="date" render={({ field }) => (
            <FormItem>
              <FormLabel>Date</FormLabel>
              <Popover>
                <PopoverTrigger asChild>
                  <FormControl>
                    <Button variant="outline" className={cn('w-full pl-3 text-left font-normal', !field.value && 'text-muted-foreground')}>
                      {field.value ? format(field.value, 'PPP') : <span>Pick a date</span>}
                      <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                    </Button>
                  </FormControl>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus />
                </PopoverContent>
              </Popover>
              <FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="category" render={({ field }) => (
            <FormItem>
              <FormLabel>Category</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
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
              <Select onValueChange={field.onChange} defaultValue={field.value}>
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
            <FormControl><Textarea placeholder="e.g., Weekly grocery run" {...field} /></FormControl>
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
      amount: 0,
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
                <FormControl><Input type="number" placeholder="0.00" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="date" render={({ field }) => (
              <FormItem>
                <FormLabel>Date Received</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button variant="outline" className={cn('w-full pl-3 text-left font-normal', !field.value && 'text-muted-foreground')}>
                        {field.value ? format(field.value, 'PPP') : <span>Pick a date</span>}
                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="source" render={({ field }) => (
              <FormItem>
                <FormLabel>Source</FormLabel>
                <FormControl><Input placeholder="e.g., MTN Mobile Money" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="type" render={({ field }) => (
            <FormItem>
                <FormLabel>Income Type</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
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
            <FormControl><Textarea placeholder="e.g., Payment for project X" {...field} /></FormControl>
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
        totalFee: 0,
        dueDate: new Date(),
        status: 'pending',
        description: '',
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
                    <FormControl><Input placeholder="e.g., Acme Corp" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="totalFee" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Total Fee Owed</FormLabel>
                    <FormControl><Input type="number" placeholder="0.00" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="dueDate" render={({ field }) => (
                <FormItem>
                    <FormLabel>Due Date</FormLabel>
                    <Popover>
                    <PopoverTrigger asChild>
                        <FormControl>
                        <Button variant="outline" className={cn('w-full pl-3 text-left font-normal', !field.value && 'text-muted-foreground')}>
                            {field.value ? format(field.value, 'PPP') : <span>Pick a date</span>}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                        </Button>
                        </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                        <Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus />
                    </PopoverContent>
                    </Popover>
                    <FormMessage />
                </FormItem>
                )} />
                <FormField control={form.control} name="status" render={({ field }) => (
                <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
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
                <FormLabel>Description (Optional)</FormLabel>
                <FormControl><Textarea placeholder="e.g., Design and build a new landing page" {...field} /></FormControl>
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


export function DataEntryTabs() {
  return (
    <Tabs defaultValue="expense" className="w-full">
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
