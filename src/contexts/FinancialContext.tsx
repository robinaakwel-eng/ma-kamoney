'use client';

import React, { createContext, useContext, useEffect, useState, useMemo, ReactNode } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from './AuthContext';
import type { Expense, Income, Gig, FirestoreExpense, FirestoreIncome, FirestoreGig } from '@/types';

interface FinancialContextType {
  expenses: Expense[];
  income: Income[];
  gigs: Gig[];
  isLoading: boolean;
}

const FinancialContext = createContext<FinancialContextType | undefined>(undefined);

export function FinancialProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [income, setIncome] = useState<Income[]>([]);
  const [gigs, setGigs] = useState<Gig[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!user?.uid) {
      setExpenses([]);
      setIncome([]);
      setGigs([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);

    const expensesQuery = query(collection(db, 'expenses'), where('userId', '==', user.uid));
    const incomeQuery = query(collection(db, 'income'), where('userId', '==', user.uid));
    const gigsQuery = query(collection(db, 'gigs'), where('userId', '==', user.uid));
    
    let initialLoads = 3;
    const onInitialLoadDone = () => {
        initialLoads--;
        if (initialLoads === 0) {
            setIsLoading(false);
        }
    };

    const unsubExpenses = onSnapshot(expensesQuery, (snapshot) => {
      const expensesData = snapshot.docs.map(doc => {
        const data = doc.data() as FirestoreExpense;
        return {
          id: doc.id,
          userId: data.userId,
          amount: Number(data.amount) || 0,
          category: data.category,
          date: data.date?.toDate().toISOString() || new Date().toISOString(),
          description: data.description,
        } as Expense;
      });
      setExpenses(expensesData);
      onInitialLoadDone();
    }, (error) => {
        console.error("Error fetching expenses: ", error);
        onInitialLoadDone();
    });

    const unsubIncome = onSnapshot(incomeQuery, (snapshot) => {
      const incomeData = snapshot.docs.map(doc => {
        const data = doc.data() as FirestoreIncome;
        return {
          id: doc.id,
          userId: data.userId,
          amount: Number(data.amount) || 0,
          source: data.source,
          date: data.date?.toDate().toISOString() || new Date().toISOString(),
        } as Income;
      });
      setIncome(incomeData);
      onInitialLoadDone();
    }, (error) => {
        console.error("Error fetching income: ", error);
        onInitialLoadDone();
    });

    const unsubGigs = onSnapshot(gigsQuery, (snapshot) => {
      const gigsData = snapshot.docs.map(doc => {
        const data = doc.data() as FirestoreGig;
        return {
          id: doc.id,
          userId: data.userId,
          clientName: data.clientName,
          description: data.description,
          dueDate: data.dueDate?.toDate().toISOString() || new Date().toISOString(),
          totalFee: Number(data.totalFee) || 0,
          status: data.status || 'pending',
        } as Gig;
      });
      setGigs(gigsData);
      onInitialLoadDone();
    }, (error) => {
        console.error("Error fetching gigs: ", error);
        onInitialLoadDone();
    });

    return () => {
      unsubExpenses();
      unsubIncome();
      unsubGigs();
    };
  }, [user?.uid]);

  const value = useMemo(() => ({
    expenses,
    income,
    gigs,
    isLoading,
  }), [expenses, income, gigs, isLoading]);

  return (
    <FinancialContext.Provider value={value}>
      {children}
    </FinancialContext.Provider>
  );
}

export const useFinancials = () => {
  const context = useContext(FinancialContext);
  if (context === undefined) {
    throw new Error('useFinancials must be used within a FinancialProvider');
  }
  return context;
};
