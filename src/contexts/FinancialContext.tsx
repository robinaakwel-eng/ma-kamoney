'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode, useMemo } from 'react';
import { collection, onSnapshot, Timestamp, Unsubscribe, DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuthContext } from './AuthContext';
import type { Expense, Income, Gig, ExpenseTier } from '@/types';

const sanitizeAmount = (amount: any): number => {
  const num = Number(amount);
  if (isNaN(num) || !isFinite(num)) {
    return 0;
  }
  return num;
};

const sanitizeDate = (date: any): string => {
  if (date instanceof Timestamp) {
    return date.toDate().toISOString();
  }
  if (date instanceof Date) {
    return date.toISOString();
  }
  if (typeof date === 'string' && !isNaN(Date.parse(date))) {
    return new Date(date).toISOString();
  }
  if (typeof date === 'number') {
    return new Date(date).toISOString();
  }
  return new Date().toISOString();
};

const sanitizeString = (value: any): string => {
  if (typeof value === 'string') {
    return value.trim();
  }
  return '';
};

const expenseTiers: ExpenseTier[] = ['Tier 1 (Fixed)', 'Tier 2 (Discretionary)', 'Tier 3 (Investment/One-time)'];

const sanitizeTier = (tier: any): ExpenseTier => {
    if (typeof tier === 'string' && expenseTiers.includes(tier as ExpenseTier)) {
        return tier as ExpenseTier;
    }
    return 'Tier 2 (Discretionary)';
};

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
  };
};

const toGig = (doc: QueryDocumentSnapshot<DocumentData>): Gig => {
  const data = doc.data();
  return {
    id: doc.id,
    userId: sanitizeString(data.userId),
    clientName: sanitizeString(data.clientName),
    description: sanitizeString(data.description),
    dueDate: sanitizeDate(data.dueDate),
    totalFee: sanitizeAmount(data.totalFee),
    status: sanitizeString(data.status) as 'pending' | 'in-progress' | 'completed' | 'paid',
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
}

const FinancialContext = createContext<FinancialContextType | undefined>(undefined);

export const FinancialProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuthContext();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [income, setIncome] = useState<Income[]>([]);
  const [gigs, setGigs] = useState<Gig[]>([]);
  const [loading, setLoading] = useState({ expenses: true, income: true, gigs: true });

  const isLoadingFinancials = useMemo(() => Object.values(loading).some(Boolean), [loading]);

  const { totalExpenses, tier1Total, tier2Total, tier3Total } = useMemo(() => {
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
    return { totalExpenses: total, tier1Total: t1, tier2Total: t2, tier3Total: t3 };
  }, [expenses]);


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
  }), [expenses, income, gigs, isLoadingFinancials, totalExpenses, tier1Total, tier2Total, tier3Total]);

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
