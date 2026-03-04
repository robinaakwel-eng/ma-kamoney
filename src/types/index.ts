import type { Timestamp } from 'firebase/firestore';

export type ExpenseTier = 'Tier 1 (Fixed)' | 'Tier 2 (Discretionary)' | 'Tier 3 (Investment/One-time)';

export type Expense = {
  id: string;
  userId: string;
  amount: number;
  category: string;
  date: string; // ISO 8601 string
  description?: string;
  tier: ExpenseTier;
  createdAt?: string; // ISO 8601 string
  updatedAt?: string; // ISO 8601 string
};

export type Income = {
  id: string;
  userId: string;
  amount: number;
  source: string;
  date: string; // ISO 8601 string
  type?: 'Gig Payout' | 'Salary' | 'Gift' | 'Other';
  notes?: string;
  createdAt?: string; // ISO 8601 string
  updatedAt?: string; // ISO 8601 string
};

export type Gig = {
  id: string;
  userId: string;
  clientName: string;
  description: string;
  dueDate: string; // ISO 8601 string
  totalFee: number;
  status: 'pending' | 'in-progress' | 'completed' | 'paid' | 'partial';
  createdAt?: string; // ISO 8601 string
  updatedAt?: string; // ISO 8601 string
};

// Raw types from Firestore before sanitization
export type FirestoreExpense = Omit<Expense, 'id' | 'date' | 'createdAt' | 'updatedAt'> & { date: Timestamp; createdAt?: Timestamp, updatedAt?: Timestamp };
export type FirestoreIncome = Omit<Income, 'id' | 'date' | 'createdAt' | 'updatedAt'> & { date: Timestamp; createdAt?: Timestamp, updatedAt?: Timestamp };
export type FirestoreGig = Omit<Gig, 'id' | 'dueDate' | 'createdAt' | 'updatedAt'> & { dueDate: Timestamp; createdAt?: Timestamp, updatedAt?: Timestamp };
