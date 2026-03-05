'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode, useMemo, useCallback } from 'react';
import { collection, onSnapshot, Timestamp, Unsubscribe, DocumentData, QueryDocumentSnapshot, writeBatch, doc, arrayUnion, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuthContext } from './AuthContext';
import { sanitizeAmount, sanitizeDate, sanitizeString, sanitizeTier } from '@/lib/sanitizers';
import { useToast } from '@/hooks/use-toast';
import type { Expense, Income, Gig, Payment } from '@/types';

const toExpense = (doc: QueryDocumentSnapshot<DocumentData>): Expense => {
  const data = doc.data();
  return {
    id: doc.id,
    userId: sanitizeString(data.userId),
    amount: sanitizeAmount(data.amount),
    category: sanitizeString(data.category),
    date: sanitizeDate(data.date),
    description: sanitizeString(data.description),
    tier: sanitizeTier(data.tier),
  };
};

const toIncome = (doc: QueryDocumentSnapshot<DocumentData>): Income => {
  const data = doc.data();
  return {
    id: doc.id,
    userId: sanitizeString(data.userId),
    amount: sanitizeAmount(data.amount),
    source: sanitizeString(data.source),
    date: sanitizeDate(data.date),
    type: data.type,
    notes: data.notes,
  };
};

const toGig = (doc: QueryDocumentSnapshot<DocumentData>): Gig => {
  const data = doc.data();
  const isFaulted = data.isFaulted === true;
  
  const paymentsArray: Payment[] = Array.isArray(data.payments)
    ? data.payments.map((p: any) => ({
        id: sanitizeString(p.id) || crypto.randomUUID(),
        amount: sanitizeAmount(p.amount),
        date: sanitizeDate(p.date),
        note: sanitizeString(p.note),
      }))
    : [];

  const totalFee = sanitizeAmount(data.totalFee);
  const calculatedAmountPaid = paymentsArray.reduce((sum, p) => sum + p.amount, 0);
  
  const remainingBalance = isFaulted ? 0 : Math.max(0, totalFee - calculatedAmountPaid);

  let status: 'pending' | 'partial' | 'paid' | 'faulted';
  if (isFaulted) {
    status = 'faulted';
  } else if (calculatedAmountPaid <= 0) {
    status = 'pending';
  } else if (calculatedAmountPaid > 0 && calculatedAmountPaid < totalFee) {
    status = 'partial';
  } else {
    status = 'paid';
  }

  return {
    id: doc.id,
    userId: sanitizeString(data.userId),
    clientName: sanitizeString(data.clientName),
    description: sanitizeString(data.description),
    dueDate: sanitizeDate(data.dueDate),
    totalFee: totalFee,
    status: status,
    payments: paymentsArray,
    amountPaid: calculatedAmountPaid,
    remainingBalance: remainingBalance,
    isFaulted: isFaulted,
  };
};


interface FinancialContextType {
  expenses: Expense[];
  income: Income[];
  gigs: Gig[];
  isLoadingFinancials: boolean;
  totalExpenses: number;
  tier1Total: number;
  tier2Total: number;
  tier3Total: number;
  pendingReceivables: number;
  recordGigPayment: (gigId: string, gigName: string, amount: number, date: string, note?: string) => Promise<void>;
  toggleGigFaultStatus: (gigId: string, isCurrentlyFaulted: boolean) => Promise<void>;
}

const FinancialContext = createContext<FinancialContextType | undefined>(undefined);

export const FinancialProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuthContext();
  const { toast } = useToast();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [income, setIncome] = useState<Income[]>([]);
  const [gigs, setGigs] = useState<Gig[]>([]);
  const [loading, setLoading] = useState({ expenses: true, income: true, gigs: true });

  const isLoadingFinancials = useMemo(() => Object.values(loading).some(Boolean), [loading]);

  const { totalExpenses, tier1Total, tier2Total, tier3Total, pendingReceivables } = useMemo(() => {
    let total = 0;
    let t1 = 0;
    let t2 = 0;
    let t3 = 0;

    for (const expense of expenses) {
      total += expense.amount;
      if (expense.tier === 'Tier 1 (Fixed)') {
        t1 += expense.amount;
      } else if (expense.tier === 'Tier 2 (Discretionary)') {
        t2 += expense.amount;
      } else if (expense.tier === 'Tier 3 (Investment/One-time)') {
        t3 += expense.amount;
      }
    }

    const receivables = gigs
      .filter(gig => !gig.isFaulted && gig.status !== 'paid')
      .reduce((sum, gig) => sum + (gig.remainingBalance || 0), 0);

    return { totalExpenses: total, tier1Total: t1, tier2Total: t2, tier3Total: t3, pendingReceivables: receivables };
  }, [expenses, gigs]);

  const recordGigPayment = useCallback(async (gigId: string, gigName: string, amount: number, date: string, note?: string) => {
    if (!user?.uid) {
        toast({ variant: "destructive", title: "Authentication Error", description: "You must be signed in." });
        throw new Error("User not authenticated.");
    }

    const targetGig = gigs.find(g => g.id === gigId);
    if (targetGig?.isFaulted) {
      toast({ variant: "destructive", title: "Action Blocked", description: "Cannot record payment on a faulted gig. Un-fault it first." });
      throw new Error("Cannot record payment on a faulted gig. Un-fault it first.");
    }

    const safeAmount = sanitizeAmount(amount);
    if (safeAmount <= 0) {
        toast({ variant: "destructive", title: "Invalid Amount", description: "Payment amount must be positive." });
        throw new Error("Payment amount must be positive");
    }

    const batch = writeBatch(db);

    const gigRef = doc(db, `users/${user.uid}/gigs`, gigId);
    batch.update(gigRef, {
        payments: arrayUnion({
            id: crypto.randomUUID(),
            amount: safeAmount,
            date: sanitizeDate(date),
            note: sanitizeString(note),
        })
    });

    const incomeColRef = collection(db, `users/${user.uid}/income`);
    const newIncomeRef = doc(incomeColRef);
    batch.set(newIncomeRef, {
        userId: user.uid,
        amount: safeAmount,
        date: sanitizeDate(date),
        source: gigName,
        type: 'Gig Payout',
        notes: `Payment for gig: ${gigName}${note ? ` - ${note}` : ''}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    });
    
    try {
        await batch.commit();
        toast({
            title: "Payment Recorded",
            description: `Payment for ${gigName} has been successfully recorded.`,
        });
    } catch (e: any) {
        console.error("Error recording payment:", e);
        toast({
            variant: "destructive",
            title: "Error",
            description: `Failed to record payment: ${e.message}`,
        });
        throw e;
    }
  }, [user, gigs, toast]);

  const toggleGigFaultStatus = useCallback(async (gigId: string, isCurrentlyFaulted: boolean) => {
    if (!user?.uid) {
        throw new Error("User not authenticated to perform this action.");
    }
    const gigRef = doc(db, `users/${user.uid}/gigs`, gigId);
    try {
        await updateDoc(gigRef, { isFaulted: !isCurrentlyFaulted });
        toast({
          title: "Gig Status Updated",
          description: `The gig has been marked as ${!isCurrentlyFaulted ? 'faulted' : 'active'}.`
        });
    } catch (err) {
        console.error("[Financial] toggleGigFaultStatus failed:", err);
        toast({
          variant: "destructive",
          title: "Update Failed",
          description: "Could not update gig status. Please try again."
        });
        throw err;
    }
  }, [user, toast]);


  useEffect(() => {
    if (!user?.uid || !db) {
      setExpenses([]);
      setIncome([]);
      setGigs([]);
      setLoading({ expenses: false, income: false, gigs: false });
      return;
    }

    setLoading({ expenses: true, income: true, gigs: true });

    const expensesUnsub = onSnapshot(collection(db, `users/${user.uid}/expenses`), 
      (snap) => {
        setExpenses(snap.docs.map(toExpense));
        setLoading(prev => ({...prev, expenses: false}));
      },
      (err) => {
        console.error("Expenses snapshot error:", err);
        setLoading(prev => ({...prev, expenses: false}));
      }
    );

    const incomeUnsub = onSnapshot(collection(db, `users/${user.uid}/income`),
      (snap) => {
        setIncome(snap.docs.map(toIncome));
        setLoading(prev => ({...prev, income: false}));
      },
      (err) => {
        console.error("Income snapshot error:", err);
        setLoading(prev => ({...prev, income: false}));
      }
    );
      
    const gigsUnsub = onSnapshot(collection(db, `users/${user.uid}/gigs`),
      (snap) => {
        setGigs(snap.docs.map(toGig));
        setLoading(prev => ({...prev, gigs: false}));
      },
      (err) => {
        console.error("Gigs snapshot error:", err);
        setLoading(prev => ({...prev, gigs: false}));
      }
    );
    
    return () => {
      expensesUnsub();
      incomeUnsub();
      gigsUnsub();
    };
  }, [user?.uid]);

  const value = useMemo(() => ({
    expenses,
    income,
    gigs,
    isLoadingFinancials,
    totalExpenses,
    tier1Total,
    tier2Total,
    tier3Total,
    pendingReceivables,
    recordGigPayment,
    toggleGigFaultStatus,
  }), [expenses, income, gigs, isLoadingFinancials, totalExpenses, tier1Total, tier2Total, tier3Total, pendingReceivables, recordGigPayment, toggleGigFaultStatus]);

  return (
    <FinancialContext.Provider value={value}>
      {children}
    </FinancialContext.Provider>
  );
};

export const useFinancials = () => {
  const context = useContext(FinancialContext);
  if (context === undefined) {
    throw new Error('useFinancials must be used within a FinancialProvider');
  }
  return context;
};
