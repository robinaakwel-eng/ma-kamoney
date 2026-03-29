
import { Timestamp } from 'firebase/firestore';
import type { ExpenseTier } from '@/types';

export const sanitizeAmount = (amount: any): number => {
  const num = Number(amount);
  if (isNaN(num) || !isFinite(num)) {
    return 0;
  }
  return num;
};

export const sanitizeDate = (date: any): string => {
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
  // Try to parse common date formats like MM/DD/YYYY
  if (typeof date === 'string') {
      const parsed = Date.parse(date.replace(/(\d+[/]\d+[/]\d+)/, (match) => new Date(match).toISOString()));
      if(!isNaN(parsed)) {
          return new Date(parsed).toISOString();
      }
  }

  // Handle Excel-style numeric dates (if read as string or number)
  if(typeof date === 'string' && /^\d+$/.test(date) || typeof date === 'number') {
      const excelEpoch = new Date(1899, 11, 30);
      const excelDate = new Date(excelEpoch.getTime() + Number(date) * 24 * 60 * 60 * 1000);
      if(!isNaN(excelDate.getTime())){
          return excelDate.toISOString();
      }
  }

  // Fallback for unparseable dates
  return new Date().toISOString();
};


export const sanitizeString = (value: any): string => {
  return String(value ?? '').trim();
};

const expenseTiers: ExpenseTier[] = ['Tier 1 (Fixed)', 'Tier 2 (Discretionary)', 'Tier 3 (Investment/One-time)', 'Tier 4 (Buffer/Savings)'];

export const sanitizeTier = (tier: any): ExpenseTier => {
    if (typeof tier === 'string' && expenseTiers.includes(tier as ExpenseTier)) {
        return tier as ExpenseTier;
    }
    return 'Tier 2 (Discretionary)';
};

export const assignTier = (oldCategory: string): ExpenseTier => {
    const tier1Categories = ['Utilities', 'Domestic Food', 'Family & Black Tax', 'Housing & Core Utilities'];
    const tier3Categories = ['Health & Fitness', 'Permanent Goods'];
    const tier4Categories = ["Emergency Fund Transfer", "Savings Account Transfer", "Buffer Transfer", "Sinking Fund"];

    const trimmedCategory = oldCategory.trim();

    if (tier1Categories.some(cat => cat.toLowerCase() === trimmedCategory.toLowerCase())) {
        return 'Tier 1 (Fixed)';
    }
    if (tier3Categories.some(cat => cat.toLowerCase() === trimmedCategory.toLowerCase())) {
        return 'Tier 3 (Investment/One-time)';
    }
    if (tier4Categories.some(cat => cat.toLowerCase() === trimmedCategory.toLowerCase())) {
        return 'Tier 4 (Buffer/Savings)';
    }
    
    return 'Tier 2 (Discretionary)';
};
