
'use client';
import type { Timestamp } from 'firebase/firestore';

// @deprecated — MBM tier system is deprecated. Use `category` (spendingCategories) going forward.
export type ExpenseTier = 'Tier 1 (Fixed)' | 'Tier 2 (Discretionary)' | 'Tier 3 (Investment/One-time)' | 'Tier 4 (Buffer/Savings)';

export type Expense = {
  id: string;
  userId: string;
  amount: number;
  category: string;
  date: string; // ISO 8601 string
  description?: string;
  tier?: string; // @deprecated — optional for backward compat with historical data. Use `category` instead.
  createdAt?: string; // ISO 8601 string
  updatedAt?: string; // ISO 8601 string
};

export type IncomeSourceType = 'salary' | 'tips' | 'business' | 'rental' | 'gig' | 'manual';

export type Income = {
  id: string;
  userId: string;
  amount: number;
  source: string;
  date: string; // ISO 8601 string
  type?: 'Gig Payout' | 'Salary' | 'Gift' | 'Other';
  notes?: string;
  linkedGigId?: string;
  linkedPaymentId?: string;
  createdAt?: string; // ISO 8601 string
  updatedAt?: string; // ISO 8601 string
  sourceType?: IncomeSourceType;
  category?: string;
};

export type Payment = {
  id: string;
  amount: number;
  date: string; // ISO 8601 string
  note?: string;
};

export type Gig = {
  id: string;
  userId: string;
  clientName: string;
  invoiceNumber?: string;
  description?: string;
  dueDate: string; // ISO 8601 string
  totalFee: number;
  status: 'pending' | 'partial' | 'paid' | 'faulted'; // Calculated status
  payments: Payment[];
  amountPaid: number; // Calculated
  remainingBalance: number; // Calculated
  isFaulted: boolean;
  createdAt?: string; // ISO 8601 string
  updatedAt?: string; // ISO 8601 string
};

// Raw types from Firestore before sanitization
export type FirestoreExpense = Omit<Expense, 'id' | 'date' | 'createdAt' | 'updatedAt'> & { date: Timestamp; createdAt?: Timestamp, updatedAt?: Timestamp };
export type FirestoreIncome = Omit<Income, 'id' | 'date' | 'createdAt' | 'updatedAt'> & { date: Timestamp; createdAt?: Timestamp, updatedAt?: Timestamp };

// The shape of the Gig document as it is stored in Firestore.
// It includes the raw `payments` array but not the calculated fields.
// The `status` from Firestore is ignored in favor of dynamic calculation.
export type FirestoreGig = Omit<Gig, 'id' | 'dueDate' | 'createdAt' | 'updatedAt' | 'status' | 'amountPaid' | 'remainingBalance' | 'isFaulted'> & { 
  dueDate: Timestamp; 
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  payments?: Payment[]; // Payments are stored here
  status?: 'pending' | 'in-progress' | 'completed' | 'paid' | 'partial' | 'faulted'; // Legacy status
  isFaulted?: boolean;
};
