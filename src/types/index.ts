import type { Timestamp } from 'firebase/firestore';

export type Expense = {
  id: string;
  userId: string;
  amount: number;
  category: string;
  date: string; // ISO 8601 string
  description?: string;
};

export type Income = {
  id: string;
  userId: string;
  amount: number;
  source: string;
  date: string; // ISO 8601 string
};

export type Gig = {
  id: string;
  userId: string;
  clientName: string;
  description: string;
  dueDate: string; // ISO 8601 string
  totalFee: number;
  status: 'pending' | 'in-progress' | 'completed' | 'paid';
};

// Raw types from Firestore before sanitization
export type FirestoreExpense = Omit<Expense, 'id' | 'date'> & { date: Timestamp };
export type FirestoreIncome = Omit<Income, 'id' | 'date'> & { date: Timestamp };
export type FirestoreGig = Omit<Gig, 'id' | 'dueDate'> & { dueDate: Timestamp };
