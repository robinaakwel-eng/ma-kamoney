
'use client';

export const createMonthFilter = (month: number, year: number) => (isoDate: string): boolean => {
    if (!isoDate) return false;
    try {
        const d = new Date(isoDate);
        return d.getMonth() === month && d.getFullYear() === year;
    } catch(e) {
        return false;
    }
};

export const getCurrentMonthName = (): string => {
    return new Date().toLocaleString('en-UG', { month: 'long' });
};

export const isoToLocalDate = (iso: string | null | undefined): string => {
    if (!iso) return '';
    try {
        const d = new Date(iso);
        if (isNaN(d.getTime())) return '';
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    } catch (e) {
        return '';
    }
};
