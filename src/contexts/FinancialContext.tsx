'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode, useMemo, useCallback } from 'react';
import { collection, onSnapshot, Unsubscribe, DocumentData, QueryDocumentSnapshot, writeBatch, doc, arrayUnion, updateDoc, deleteDoc, query, where, getDocs, limit, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuthContext } from './AuthContext';
import { sanitizeAmount, sanitizeDate, sanitizeString, sanitizeTier } from '@/lib/sanitizers';
import { useToast } from '@/hooks/use-toast';
import type { Expense, Income, Gig, Payment } from '@/types';
import type { Business } from '@/types/business';

const toExpense = (doc: QueryDocumentSnapshot<DocumentData>): Expense => {
  const data = doc.data();
  return {
    id: doc.id,
    userId: sanitizeString(data.userId),
    amount: sanitizeAmount(data.amount),
    category: sanitizeString(data.category),
    date: sanitizeDate(data.date),
    description: sanitizeString(data.description),
    // tier is optional / deprecated — read it if present for historical records
    ...(data.tier !== undefined && { tier: sanitizeString(data.tier) }),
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
    linkedGigId: data.linkedGigId,
    linkedPaymentId: data.linkedPaymentId,
    sourceType: data.sourceType,
    category: data.category,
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
    invoiceNumber: sanitizeString(data.invoiceNumber),
    description: sanitizeString(data.description),
    dueDate: sanitizeDate(data.dueDate),
    totalFee: totalFee,
    status: status,
    payments: paymentsArray,
    amountPaid: calculatedAmountPaid,
    remainingBalance: remainingBalance,
    isFaulted: isFaulted,
    createdAt: data.createdAt,
  };
};

interface PaymentAllocation {
  gigId: string;
  gigName: string;
  amount: number;
}

interface FinancialContextType {
  expenses: Expense[];
  income: Income[];
  gigs: Gig[];
  businesses: Business[];
  clientCredits: Record<string, number>;
  isLoadingFinancials: boolean;
  totalExpenses: number;
  tier1Total: number;
  tier2Total: number;
  tier3Total: number;
  pendingReceivables: number;
  monthlyCategoryTotals: Record<string, number>;
  totalSalary: number;
  totalTips: number;
  totalBusinessRevenue: number;
  recordGigPayment: (gigId: string, gigName: string, amount: number, date: string, note?: string) => Promise<void>;
  allocateClientPayment: (clientName: string, totalReceived: number, allocations: PaymentAllocation[], date: string, note?: string, newCreditBalance?: number) => Promise<void>;
  toggleGigFaultStatus: (gigId: string, isCurrentlyFaulted: boolean) => Promise<void>;
  updateGig: (gigId: string, updates: Partial<Pick<Gig, 'clientName' | 'description' | 'totalFee' | 'dueDate' | 'invoiceNumber'>>) => Promise<void>;
  deleteGig: (gigId: string) => Promise<void>;
  updateGigPayment: (gigId: string, paymentId: string, newAmount: number, newDate: string, newNote?: string) => Promise<void>;
  deleteGigPayment: (gigId: string, paymentId: string) => Promise<void>;
  migrateGigPaymentLinks: () => Promise<void>;
  deleteIncome: (id: string) => Promise<void>;
  updateIncome: (id: string, updates: Partial<Pick<Income, 'amount' | 'source' | 'date' | 'notes'>>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  updateExpense: (id: string, updates: Partial<Pick<Expense, 'amount' | 'category' | 'date' | 'description'>>) => Promise<void>;
}

const FinancialContext = createContext<FinancialContextType | undefined>(undefined);

export const FinancialProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuthContext();
  const { toast } = useToast();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [income, setIncome] = useState<Income[]>([]);
  const [gigs, setGigs] = useState<Gig[]>([]);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [clientCredits, setClientCredits] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState({ expenses: true, income: true, gigs: true, businesses: true, credits: true });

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

  const { totalSalary, totalTips, totalBusinessRevenue } = useMemo(() => {
    let salary = 0, tips = 0, businessRev = 0;
    for (const i of income) {
      if (i.sourceType === 'salary' || i.type === 'Salary') {
        salary += i.amount;
      } else if (i.sourceType === 'tips') {
        tips += i.amount;
      } else if (i.sourceType === 'business') {
        businessRev += i.amount;
      }
    }
    return { totalSalary: salary, totalTips: tips, totalBusinessRevenue: businessRev };
  }, [income]);

  const monthlyCategoryTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    for (const expense of expenses) {
      if (!expense.date) continue;
      const d = new Date(expense.date);
      if (d.getMonth() === currentMonth && d.getFullYear() === currentYear) {
        const cat = expense.category || 'Uncategorized';
        totals[cat] = (totals[cat] || 0) + expense.amount;
      }
    }
    return totals;
  }, [expenses]);

  const allocateClientPayment = useCallback(async (
    clientName: string,
    totalReceived: number,
    allocations: PaymentAllocation[],
    date: string,
    note?: string,
    newCreditBalance?: number
  ) => {
    if (!user?.uid) throw new Error("User not authenticated.");

    const batch = writeBatch(db);
    const safeDate = sanitizeDate(date);
    const safeNote = sanitizeString(note);

    for (const allocation of allocations) {
        if (allocation.amount <= 0) continue;
        const gig = gigs.find(g => g.id === allocation.gigId);
        if (!gig) continue;

        const newPayment = { id: crypto.randomUUID(), amount: sanitizeAmount(allocation.amount), date: safeDate, note: safeNote || `Payment from ${clientName}` };

        const gigRef = doc(db, `users/${user.uid}/gigs`, allocation.gigId);
        batch.update(gigRef, { payments: arrayUnion(newPayment) });

        const incomeRef = doc(collection(db, `users/${user.uid}/income`));
        batch.set(incomeRef, { 
            userId: user.uid, 
            amount: sanitizeAmount(allocation.amount), 
            date: safeDate, 
            source: allocation.gigName, 
            type: 'Gig Payout', 
            notes: safeNote, 
            linkedPaymentId: newPayment.id, 
            linkedGigId: allocation.gigId, 
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        });
    }

    if (newCreditBalance !== undefined) {
        const creditKey = clientName.toLowerCase().replace(/\s+/g, '_');
        const creditRef = doc(db, 'clientCredits', creditKey);
        batch.set(creditRef, { 
            clientName, 
            creditBalance: newCreditBalance, 
            userId: user.uid, 
            lastUpdated: new Date().toISOString() 
        }, { merge: true });
    }

    await batch.commit();
    toast({ title: "Payment Allocated", description: "The client payment has been successfully distributed." });
  }, [user, gigs, toast]);


  const recordGigPayment = useCallback(async (gigId: string, gigName: string, amount: number, date: string, note?: string) => {
    if (!user?.uid) throw new Error("User not authenticated.");
    const targetGig = gigs.find(g => g.id === gigId);
    if (targetGig?.isFaulted) throw new Error("Cannot record payment on a faulted gig. Un-fault it first.");
    const safeAmount = sanitizeAmount(amount);
    if (safeAmount <= 0) throw new Error("Payment amount must be positive");
    
    const batch = writeBatch(db);
    const newPaymentId = crypto.randomUUID();

    // 1. Update Gig with new payment
    const gigRef = doc(db, `users/${user.uid}/gigs`, gigId);
    const newPaymentObject = {
        id: newPaymentId,
        amount: safeAmount,
        date: sanitizeDate(date),
        note: sanitizeString(note),
    };
    batch.update(gigRef, { payments: arrayUnion(newPaymentObject) });

    // 2. Create linked Income document
    const incomeColRef = collection(db, `users/${user.uid}/income`);
    const newIncomeRef = doc(incomeColRef); // Auto-generate ID for income doc
    batch.set(newIncomeRef, {
        userId: user.uid,
        amount: safeAmount,
        date: sanitizeDate(date),
        source: gigName,
        type: 'Gig Payout',
        notes: `Payment for gig: ${gigName}${note ? ` - ${note}` : ''}`,
        linkedGigId: gigId,
        linkedPaymentId: newPaymentId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    });
    try {
        await batch.commit();
        toast({ title: "Payment Recorded", description: `Payment for ${gigName} has been successfully recorded and income synced.` });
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

  const updateGig = useCallback(async (gigId: string, updates: Partial<Pick<Gig, 'clientName' | 'description' | 'totalFee' | 'dueDate' | 'invoiceNumber'>>) => {
    if (!user?.uid) throw new Error("User not authenticated.");
    
    const sanitizedUpdates: { [key: string]: any } = {};
    if (updates.clientName !== undefined) sanitizedUpdates.clientName = sanitizeString(updates.clientName);
    if (updates.invoiceNumber !== undefined) sanitizedUpdates.invoiceNumber = sanitizeString(updates.invoiceNumber);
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
  }, [user, toast]);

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
    if (!gig) throw new Error("Gig not found.");

    const safeAmount = sanitizeAmount(newAmount);
    const safeDate = sanitizeDate(newDate);
    const safeNote = sanitizeString(newNote);

    const updatedPayments = gig.payments.map(p => {
      if (p.id === paymentId) {
        return { id: p.id, amount: safeAmount, date: safeDate, note: safeNote };
      }
      return p;
    });

    const batch = writeBatch(db);

    const gigRef = doc(db, `users/${user.uid}/gigs`, gigId);
    batch.update(gigRef, {
        payments: updatedPayments,
        updatedAt: new Date().toISOString()
    });

    const incomeColRef = collection(db, `users/${user.uid}/income`);
    const q = query(incomeColRef, where("linkedPaymentId", "==", paymentId));
    
    try {
        const incomeSnap = await getDocs(q);
        if (!incomeSnap.empty) {
            const incomeDocRef = incomeSnap.docs[0].ref;
            batch.update(incomeDocRef, {
                amount: safeAmount,
                date: safeDate,
                notes: `Payment for gig: ${gig.clientName}${safeNote ? ` - ${safeNote}` : ''}`,
                updatedAt: new Date().toISOString(),
            });
        }
        
        await batch.commit();
        toast({ title: "Payment Updated", description: "The payment has been updated and the income record synced." });

    } catch (error: any) {
      console.error("[Financial] updateGigPayment failed:", error);
      toast({ variant: "destructive", title: "Update Failed", description: error.message || "An unknown error occurred." });
      throw error;
    }
  }, [user, gigs, toast]);

  const deleteGigPayment = useCallback(async (gigId: string, paymentId: string) => {
    if (!user?.uid) throw new Error("User not authenticated.");

    const gig = gigs.find(g => g.id === gigId);
    if (!gig) throw new Error("Gig not found.");

    const updatedPayments = gig.payments.filter(p => p.id !== paymentId);

    const batch = writeBatch(db);
    
    const gigRef = doc(db, `users/${user.uid}/gigs`, gigId);
    batch.update(gigRef, {
      payments: updatedPayments,
      updatedAt: new Date().toISOString(),
    });

    const incomeColRef = collection(db, `users/${user.uid}/income`);
    const q = query(incomeColRef, where("linkedPaymentId", "==", paymentId));
    
    try {
      const incomeSnap = await getDocs(q);
      if (!incomeSnap.empty) {
        const incomeDocRef = incomeSnap.docs[0].ref;
        batch.delete(incomeDocRef);
      }

      await batch.commit();
      toast({ title: "Payment Deleted", description: "The payment and its linked income record have been deleted." });

    } catch (error: any) {
      console.error("[Financial] deleteGigPayment failed:", error);
      toast({ variant: "destructive", title: "Deletion Failed", description: error.message || "Could not delete payment." });
      throw error;
    }
  }, [user, gigs, toast]);

  const deleteIncome = useCallback(async (id: string) => {
    if (!user?.uid) throw new Error("User not authenticated.");
    const incomeToDelete = income.find(i => i.id === id);
    if (incomeToDelete?.linkedPaymentId) {
      toast({
        variant: 'destructive',
        title: 'Action Blocked',
        description: 'This is a synced gig payment. Please delete it from the Gig Management page to keep data consistent.'
      });
      throw new Error("Cannot delete a synced income entry directly.");
    }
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
  }, [user, income, toast]);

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
  
  const deleteExpense = useCallback(async (id: string) => {
    if (!user?.uid) throw new Error("User not authenticated.");
    const expenseRef = doc(db, `users/${user.uid}/expenses`, id);
    try {
        await deleteDoc(expenseRef);
        toast({ title: "Expense Deleted", description: "The expense has been permanently deleted." });
    } catch(error: any) {
        console.error("[Financial] deleteExpense failed:", error);
        toast({
            variant: 'destructive',
            title: 'Deletion Failed',
            description: error.message || 'Could not delete expense entry.'
        });
        throw error;
    }
  }, [user, toast]);

  const updateExpense = useCallback(async (id: string, updates: Partial<Pick<Expense, 'amount' | 'category' | 'date' | 'description'>>) => {
      if (!user?.uid) throw new Error("User not authenticated.");

      const sanitized: { [key: string]: any } = {};
      if (updates.amount !== undefined) sanitized.amount = sanitizeAmount(updates.amount);
      if (updates.date !== undefined) sanitized.date = sanitizeDate(updates.date);
      if (updates.category !== undefined) sanitized.category = sanitizeString(updates.category) || 'Uncategorized';
      if (updates.description !== undefined) sanitized.description = sanitizeString(updates.description);
      
      if (Object.keys(sanitized).length === 0) return;
      sanitized.updatedAt = new Date().toISOString();

      const expenseRef = doc(db, `users/${user.uid}/expenses`, id);
      try {
          await updateDoc(expenseRef, sanitized);
          toast({ title: "Expense Updated", description: "The expense has been successfully updated." });
      } catch (error: any) {
          console.error("[Financial] updateExpense failed:", error);
          toast({ variant: "destructive", title: "Update Failed", description: error.message || "An unknown error occurred." });
          throw error;
      }
  }, [user, toast]);

  const migrateGigPaymentLinks = useCallback(async () => {
    if (!user?.uid || gigs.length === 0) {
      toast({ title: "Migration Skipped", description: "Not logged in or no gigs to migrate." });
      return;
    }

    const batch = writeBatch(db);
    let linksCreated = 0;
    const incomeColRef = collection(db, `users/${user.uid}/income`);

    try {
      for (const gig of gigs) {
        for (const payment of gig.payments) {
          const q = query(
            incomeColRef,
            where("type", "==", "Gig Payout"),
            where("amount", "==", payment.amount),
            where("source", "==", gig.clientName),
            where("linkedPaymentId", "==", null)
          );
          
          const incomeSnap = await getDocs(q);
          
          if (!incomeSnap.empty) {
            let bestMatch: any = null;
            let smallestDiff = Infinity;
            const paymentDate = new Date(payment.date).getTime();

            incomeSnap.forEach(doc => {
              const incomeDate = new Date(sanitizeDate(doc.data().date)).getTime();
              const diff = Math.abs(paymentDate - incomeDate);

              if (diff < smallestDiff) {
                smallestDiff = diff;
                bestMatch = doc;
              }
            });

            if (bestMatch) {
              const incomeRef = bestMatch.ref;
              batch.update(incomeRef, {
                linkedGigId: gig.id,
                linkedPaymentId: payment.id,
              });
              linksCreated++;
            }
          }
        }
      }

      if (linksCreated > 0) {
        await batch.commit();
        toast({ title: "Migration Complete", description: `${linksCreated} legacy gig payments have been linked to income records.` });
      } else {
        toast({ title: "Migration Complete", description: "No unlinked legacy payments were found." });
      }

    } catch (error: any) {
      console.error("[Financial] migrateGigPaymentLinks failed:", error);
      toast({ variant: "destructive", title: "Migration Failed", description: error.message || "An unknown error occurred during migration." });
    }
  }, [user, gigs, toast]);


  useEffect(() => {
    if (!user?.uid || !db) {
      setExpenses([]); setIncome([]); setGigs([]); setBusinesses([]); setClientCredits({});
      setLoading({ expenses: false, income: false, gigs: false, businesses: false, credits: false });
      return;
    }
    setLoading({ expenses: true, income: true, gigs: true, businesses: true, credits: true });
    
    const expensesQuery = query(collection(db, `users/${user.uid}/expenses`), orderBy('date', 'desc'), limit(500));
    const incomeQuery   = query(collection(db, `users/${user.uid}/income`),   orderBy('date', 'desc'), limit(500));
    const gigsQuery     = query(collection(db, `users/${user.uid}/gigs`),     orderBy('dueDate', 'desc'), limit(500));

    const unsubExpenses = onSnapshot(expensesQuery, (snap) => { setExpenses(snap.docs.map(toExpense)); setLoading(p=>({...p, expenses: false})); }, (err) => { console.error(err); setLoading(p=>({...p, expenses: false})); });
    const unsubIncome   = onSnapshot(incomeQuery,   (snap) => { setIncome(snap.docs.map(toIncome));   setLoading(p=>({...p, income: false}));   }, (err) => { console.error(err); setLoading(p=>({...p, income: false})); });
    const unsubGigs     = onSnapshot(gigsQuery,     (snap) => { setGigs(snap.docs.map(toGig));         setLoading(p=>({...p, gigs: false}));     }, (err) => { console.error(err); setLoading(p=>({...p, gigs: false})); });
    
    const creditsQuery = query(collection(db, 'clientCredits'), where('userId', '==', user.uid));
    const unsubCredits = onSnapshot(creditsQuery, (snap) => {
        const credits: Record<string, number> = {};
        snap.docs.forEach(doc => { 
            const data = doc.data(); 
            if (data.clientName) {
                credits[data.clientName] = sanitizeAmount(data.creditBalance); 
            }
        });
        setClientCredits(credits);
        setLoading(p=>({...p, credits: false}));
    }, (err) => { 
        console.error("Error fetching client credits:", err); 
        setLoading(p=>({...p, credits: false})); 
    });

    const unsubBusinesses = onSnapshot(collection(db, `users/${user.uid}/businesses`), (snap) => {
      const bList = snap.docs.map(doc => {
        const d = doc.data();
        return {
          id: doc.id,
          userId: sanitizeString(d.userId),
          name: sanitizeString(d.name),
          category: sanitizeString(d.category),
          description: sanitizeString(d.description),
          isActive: d.isActive,
          createdAt: d.createdAt?.toDate ? d.createdAt.toDate() : new Date(),
        } as Business;
      });
      setBusinesses(bList);
      setLoading(p=>({...p, businesses: false}));
    }, (err) => {
      console.error(err);
      setLoading(p=>({...p, businesses: false}));
    });

    return () => { unsubExpenses(); unsubIncome(); unsubGigs(); unsubCredits(); unsubBusinesses(); };
  }, [user?.uid]);

  const value = useMemo(() => ({
    expenses, income, gigs, businesses, clientCredits, isLoadingFinancials,
    totalExpenses, tier1Total, tier2Total, tier3Total, pendingReceivables, monthlyCategoryTotals,
    totalSalary, totalTips, totalBusinessRevenue,
    recordGigPayment, 
    allocateClientPayment,
    toggleGigFaultStatus, 
    updateGig, 
    deleteGig, 
    updateGigPayment,
    deleteGigPayment,
    deleteIncome, 
    updateIncome,
    deleteExpense,
    updateExpense,
    migrateGigPaymentLinks,
  }), [
    expenses, income, gigs, businesses, clientCredits, isLoadingFinancials, 
    totalExpenses, tier1Total, tier2Total, tier3Total, pendingReceivables, monthlyCategoryTotals,
    totalSalary, totalTips, totalBusinessRevenue,
    recordGigPayment, allocateClientPayment, toggleGigFaultStatus, updateGig, deleteGig, updateGigPayment, deleteGigPayment,
    deleteIncome, updateIncome, deleteExpense, updateExpense, migrateGigPaymentLinks
  ]);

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
