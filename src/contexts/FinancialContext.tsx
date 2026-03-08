'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode, useMemo, useCallback } from 'react';
import { collection, onSnapshot, Timestamp, Unsubscribe, DocumentData, QueryDocumentSnapshot, writeBatch, doc, arrayUnion, updateDoc, deleteDoc } from 'firebase/firestore';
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
  updateGig: (gigId: string, updates: Partial<Pick<Gig, 'clientName' | 'description' | 'totalFee' | 'dueDate'>>) => Promise<void>;
  deleteGig: (gigId: string) => Promise<void>;
  updateGigPayment: (gigId: string, paymentId: string, newAmount: number, newDate: string, newNote?: string) => Promise<void>;
  deleteIncome: (id: string) => Promise<void>;
  updateIncome: (id: string, updates: Partial<Pick<Income, 'amount' | 'source' | 'date' | 'notes'>>) => Promise<void>;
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
    let total = 0, t1 = 0, t2 = 0, t3 = 0;
    for (const expense of expenses) {
      total += expense.amount;
      if (expense.tier === 'Tier 1 (Fixed)') t1 += expense.amount;
      else if (expense.tier === 'Tier 2 (Discretionary)') t2 += expense.amount;
      else if (expense.tier === 'Tier 3 (Investment/One-time)') t3 += expense.amount;
    }
    const receivables = gigs
      .filter(gig => !gig.isFaulted && gig.status !== 'paid')
      .reduce((sum, gig) => sum + (gig.remainingBalance || 0), 0);
    return { totalExpenses: total, tier1Total: t1, tier2Total: t2, tier3Total: t3, pendingReceivables: receivables };
  }, [expenses, gigs]);

  const recordGigPayment = useCallback(async (gigId: string, gigName: string, amount: number, date: string, note?: string) => {
    if (!user?.uid) throw new Error("User not authenticated.");
    const targetGig = gigs.find(g => g.id === gigId);
    if (targetGig?.isFaulted) throw new Error("Cannot record payment on a faulted gig. Un-fault it first.");
    const safeAmount = sanitizeAmount(amount);
    if (safeAmount <= 0) throw new Error("Payment amount must be positive");
    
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
        toast({ title: "Payment Recorded", description: `Payment for ${gigName} has been successfully recorded.` });
    } catch (e: any) {
        console.error("Error recording payment:", e);
        toast({ variant: "destructive", title: "Error", description: `Failed to record payment: ${e.message}` });
        throw e;
    }
  }, [user, gigs, toast]);

  const toggleGigFaultStatus = useCallback(async (gigId: string, isCurrentlyFaulted: boolean) => {
    if (!user?.uid) throw new Error("User not authenticated to perform this action.");
    const gigRef = doc(db, `users/${user.uid}/gigs`, gigId);
    try {
        await updateDoc(gigRef, { isFaulted: !isCurrentlyFaulted, updatedAt: new Date().toISOString() });
        toast({ title: "Gig Status Updated", description: `The gig has been marked as ${!isCurrentlyFaulted ? 'faulted' : 'active'}.` });
    } catch (err) {
        console.error("[Financial] toggleGigFaultStatus failed:", err);
        toast({ variant: "destructive", title: "Update Failed", description: "Could not update gig status. Please try again." });
        throw err;
    }
  }, [user, toast]);

  const updateGig = useCallback(async (gigId: string, updates: Partial<Pick<Gig, 'clientName' | 'description' | 'totalFee' | 'dueDate'>>) => {
    if (!user?.uid) throw new Error("User not authenticated.");
    const gigToUpdate = gigs.find(g => g.id === gigId);
    if (!gigToUpdate) throw new Error("Gig not found.");

    const sanitizedUpdates: { [key: string]: any } = {};
    if (updates.clientName !== undefined) sanitizedUpdates.clientName = sanitizeString(updates.clientName);
    if (updates.description !== undefined) sanitizedUpdates.description = sanitizeString(updates.description);
    if (updates.dueDate !== undefined) sanitizedUpdates.dueDate = sanitizeDate(updates.dueDate);
    if (updates.totalFee !== undefined) {
        sanitizedUpdates.totalFee = sanitizeAmount(updates.totalFee);
    }
    if (Object.keys(sanitizedUpdates).length === 0) return;
    sanitizedUpdates.updatedAt = new Date().toISOString();
    
    const gigRef = doc(db, `users/${user.uid}/gigs`, gigId);
    try {
        await updateDoc(gigRef, sanitizedUpdates);
        toast({ title: "Gig Updated", description: "The gig details have been successfully updated." });
    } catch (error: any) {
        console.error("[Financial] updateGig failed:", error);
        toast({ variant: "destructive", title: "Update Failed", description: error.message || "An unknown error occurred." });
        throw error;
    }
  }, [user, gigs, toast]);

  const deleteGig = useCallback(async (gigId: string) => {
    if (!user?.uid) throw new Error("User not authenticated.");

    const gigRef = doc(db, `users/${user.uid}/gigs`, gigId);
    try {
        await deleteDoc(gigRef);
        toast({ title: "Gig Deleted", description: "The gig has been permanently deleted." });
    } catch(error: any) {
        console.error("[Financial] deleteGig failed:", error);
        toast({
            variant: 'destructive',
            title: 'Deletion Failed',
            description: error.message || 'Could not delete gig.'
        });
        throw error;
    }
  }, [user, toast]);
  
  const updateGigPayment = useCallback(async (gigId: string, paymentId: string, newAmount: number, newDate: string, newNote?: string) => {
    if (!user?.uid) throw new Error("User not authenticated.");

    const gig = gigs.find(g => g.id === gigId);
    if (!gig) {
      throw new Error("Gig not found.");
    }

    const updatedPayments = gig.payments.map(p => {
      if (p.id === paymentId) {
        return {
          id: p.id,
          amount: sanitizeAmount(newAmount),
          date: sanitizeDate(newDate),
          note: sanitizeString(newNote)
        };
      }
      return p;
    });

    const gigRef = doc(db, `users/${user.uid}/gigs`, gigId);
    try {
      await updateDoc(gigRef, {
        payments: updatedPayments,
        updatedAt: new Date().toISOString()
      });
      toast({ title: "Payment Updated", description: "The payment details have been successfully updated." });
    } catch (error: any) {
      console.error("[Financial] updateGigPayment failed:", error);
      toast({ variant: "destructive", title: "Update Failed", description: error.message || "An unknown error occurred." });
      throw error;
    }
  }, [user, gigs, toast]);

  const deleteIncome = useCallback(async (id: string) => {
    if (!user?.uid) throw new Error("User not authenticated.");
    const incomeRef = doc(db, `users/${user.uid}/income`, id);
    try {
        await deleteDoc(incomeRef);
        toast({ title: "Income Deleted", description: "The income entry has been permanently deleted." });
    } catch(error: any) {
        console.error("[Financial] deleteIncome failed:", error);
        toast({
            variant: 'destructive',
            title: 'Deletion Failed',
            description: error.message || 'Could not delete income entry.'
        });
        throw error;
    }
  }, [user, toast]);

  const updateIncome = useCallback(async (id: string, updates: Partial<Pick<Income, 'amount' | 'source' | 'date' | 'notes'>>) => {
      if (!user?.uid) throw new Error("User not authenticated.");

      const sanitized: { [key: string]: any } = {};
      if (updates.amount !== undefined) sanitized.amount = sanitizeAmount(updates.amount);
      if (updates.date !== undefined) sanitized.date = sanitizeDate(updates.date);
      if (updates.source !== undefined) sanitized.source = sanitizeString(updates.source);
      if (updates.notes !== undefined) sanitized.notes = sanitizeString(updates.notes);

      if (Object.keys(sanitized).length === 0) return;
      sanitized.updatedAt = new Date().toISOString();

      const incomeRef = doc(db, `users/${user.uid}/income`, id);
      try {
          await updateDoc(incomeRef, sanitized);
          toast({ title: "Income Updated", description: "The income entry has been successfully updated." });
      } catch (error: any) {
          console.error("[Financial] updateIncome failed:", error);
          toast({ variant: "destructive", title: "Update Failed", description: error.message || "An unknown error occurred." });
          throw error;
      }
  }, [user, toast]);

  useEffect(() => {
    if (!user?.uid || !db) {
      setExpenses([]); setIncome([]); setGigs([]);
      setLoading({ expenses: false, income: false, gigs: false });
      return;
    }
    setLoading({ expenses: true, income: true, gigs: true });
    const unsubExpenses = onSnapshot(collection(db, `users/${user.uid}/expenses`), (snap) => { setExpenses(snap.docs.map(toExpense)); setLoading(p=>({...p, expenses: false})); }, (err) => { console.error(err); setLoading(p=>({...p, expenses: false})); });
    const unsubIncome = onSnapshot(collection(db, `users/${user.uid}/income`), (snap) => { setIncome(snap.docs.map(toIncome)); setLoading(p=>({...p, income: false})); }, (err) => { console.error(err); setLoading(p=>({...p, income: false})); });
    const unsubGigs = onSnapshot(collection(db, `users/${user.uid}/gigs`), (snap) => { setGigs(snap.docs.map(toGig)); setLoading(p=>({...p, gigs: false})); }, (err) => { console.error(err); setLoading(p=>({...p, gigs: false})); });
    return () => { unsubExpenses(); unsubIncome(); unsubGigs(); };
  }, [user?.uid]);

  const value = useMemo(() => ({
    expenses, income, gigs, isLoadingFinancials,
    totalExpenses, tier1Total, tier2Total, tier3Total, pendingReceivables,
    recordGigPayment, toggleGigFaultStatus, updateGig, deleteGig, updateGigPayment,
    deleteIncome, updateIncome
  }), [expenses, income, gigs, isLoadingFinancials, totalExpenses, tier1Total, tier2Total, tier3Total, pendingReceivables, recordGigPayment, toggleGigFaultStatus, updateGig, deleteGig, updateGigPayment, deleteIncome, updateIncome]);

  return (
    <FinancialContext.Provider value={value}>
      {children}
    </FinancialContext.Provider>
  );
};

export const useFinancials = () => {
  const context = useContext(FinancialContext);
  if (context === undefined) throw new Error('useFinancials must be used within a FinancialProvider');
  return context;
};
