'use client';
import { collection } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { addDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import type { Expense, Income, Gig } from '@/types';

type ExpenseData = Omit<Expense, 'id' | 'userId' | 'createdAt' | 'updatedAt'>;
type IncomeData = Omit<Income, 'id' | 'userId' | 'createdAt' | 'updatedAt'>;
type GigData = Omit<Gig, 'id' | 'userId' | 'createdAt' | 'updatedAt' | 'payments' | 'amountPaid' | 'remainingBalance' | 'isFaulted'>;


export async function addExpense(userId: string, data: ExpenseData) {
  if (!userId) throw new Error('User not authenticated for adding expense.');
  
  const expenseCol = collection(db, `users/${userId}/expenses`);
  const newExpense: Omit<Expense, 'id'> = {
    userId,
    ...data,
    amount: Number(data.amount) || 0, // Ensure amount is a number
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return await addDocumentNonBlocking(expenseCol, newExpense);
}

export async function addIncome(userId: string, data: IncomeData) {
  if (!userId) throw new Error('User not authenticated for adding income.');

  const incomeCol = collection(db, `users/${userId}/income`);
  const newIncome: Omit<Income, 'id'> = {
    userId,
    ...data,
    amount: Number(data.amount) || 0, // Ensure amount is a number
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return await addDocumentNonBlocking(incomeCol, newIncome);
}

export async function addGig(userId: string, data: GigData) {
  if (!userId) throw new Error('User not authenticated for adding gig.');

  const gigsCol = collection(db, `users/${userId}/gigs`);
  const newGig = {
    userId,
    clientName: data.clientName,
    invoiceNumber: data.invoiceNumber ?? "",
    dueDate: data.dueDate,
    totalFee: Number(data.totalFee) || 0,
    status: data.status,
    description: data.description ?? "",
    payments: [], // Initialize with empty payments ledger
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  
  return await addDocumentNonBlocking(gigsCol, newGig);
}
