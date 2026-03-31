'use client';

import { useState, ChangeEvent, useRef } from 'react';
import { useAuthContext } from '@/contexts/AuthContext';
import { db } from '@/lib/firebase';
import { collection, doc, writeBatch } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { assignTier, sanitizeAmount, sanitizeDate, sanitizeString } from '@/lib/sanitizers';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, AlertCircle, Upload } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

// Manual CSV parsing function to avoid extra dependencies
const parseCSV = (csvText: string): Record<string, string>[] => {
    const lines = csvText.trim().split(/\r\n|\n/);
    if (lines.length < 2) return [];

    const header = lines[0].split(',').map(h => h.trim());
    const rows = [];

    for (let i = 1; i < lines.length; i++) {
        if (!lines[i]) continue; // Skip empty lines
        const values = lines[i].split(',');
        const rowObject: Record<string, string> = {};
        for (let j = 0; j < header.length; j++) {
            rowObject[header[j]] = values[j]?.trim();
        }
        rows.push(rowObject);
    }
    return rows;
};


export function SmartCSVImport() {
    const { user } = useAuthContext();
    const { toast } = useToast();
    const [isImporting, setIsImporting] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);

    const handleImport = async () => {
        if (!selectedFile || !user) {
            toast({
                variant: 'destructive',
                title: 'Error',
                description: 'Please select a file and ensure you are logged in.',
            });
            return;
        }

        // PRE-PARSE GUARD
        const isCsvExtension = selectedFile.name.toLowerCase().endsWith('.csv');
        const isCsvType = selectedFile.type === 'text/csv' || selectedFile.type === 'text/plain' || selectedFile.type === 'application/vnd.ms-excel' || selectedFile.type === '';
        
        if (!isCsvExtension || !isCsvType) {
            setIsImporting(false);
            toast({
                variant: 'destructive',
                title: 'Invalid File Format',
                description: 'Only .csv files are supported. Please select a valid CSV file.',
            });
            return;
        }

        setIsImporting(true);

        try {
            const csvText = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (event) => resolve(event.target?.result as string);
                reader.onerror = () => reject(new Error("Failed to read the file. The file may be corrupted or unreadable."));
                reader.readAsText(selectedFile);
            });

            const data = parseCSV(csvText);

            if (data.length === 0) {
                throw new Error("The CSV file appears to be empty or has an invalid structure.");
            }

            // ROW VALIDATION
            const firstRow = data[0];
            const requiredColumns = ['ID', 'Date', 'Amount', 'Category'];
            const missingColumns = requiredColumns.filter(col => !(col in firstRow));
            
            if (missingColumns.length > 0) {
                throw new Error(`CSV is missing required columns: ${missingColumns.join(', ')}. Please ensure your header row is exactly: ID, Date, Amount, Category, Description.`);
            }

            const batch = writeBatch(db);
            const expensesColRef = collection(db, `users/${user.uid}/expenses`);

            let processedCount = 0;
            for (const row of data) {
                if (!row.ID || !row.Amount || !row.Date || !row.Category) {
                    console.warn('Skipping invalid row:', row);
                    continue;
                }
                
                const safeAmount = sanitizeAmount(row.Amount);
                const safeDate = sanitizeDate(row.Date);
                const safeCategory = sanitizeString(row.Category);
                const safeDescription = sanitizeString(row.Description);
                const newTier = assignTier(safeCategory);
                const docId = sanitizeString(row.ID);

                if (!docId) {
                    console.warn('Skipping row with empty ID:', row);
                    continue;
                }

                const expenseDocRef = doc(expensesColRef, docId);
                
                const expenseData = {
                    userId: user.uid,
                    amount: safeAmount,
                    date: safeDate,
                    category: safeCategory,
                    description: safeDescription,
                    tier: newTier,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                };

                batch.set(expenseDocRef, expenseData, { merge: true });
                processedCount++;
            }

            if(processedCount === 0) {
                throw new Error("No valid rows found to import. All rows were skipped due to missing required data.");
            }

            await batch.commit();

            toast({
                title: 'Import Successful',
                description: `Successfully imported and sanitized ${processedCount} expenses.`,
            });

        } catch (error: any) {
            console.error("Import failed:", error);
            toast({
                variant: 'destructive',
                title: 'Import Failed',
                description: error.message || 'An unknown error occurred during import.',
            });
        } finally {
            setIsImporting(false);
        }
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>Smart CSV Importer</CardTitle>
                <CardDescription>
                    Import historical expense data from a CSV file. The file must contain ID, Amount, Date, and Category columns.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                 <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Important Instructions</AlertTitle>
                    <AlertDescription>
                        <ul className="list-disc pl-5 space-y-1 mt-2">
                            <li>The CSV file header MUST contain: <strong>ID, Date, Amount, Category, Description</strong>.</li>
                            <li>The `ID` column will be used as the unique identifier for each expense.</li>
                            <li>Data will be upserted: existing expenses with the same ID will be overwritten.</li>
                        </ul>
                    </AlertDescription>
                </Alert>
                
                <input 
                    type="file"
                    accept=".csv"
                    ref={fileInputRef}
                    onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        setSelectedFile(file);
                    }}
                    className="hidden"
                />

                <div className="flex flex-wrap items-center gap-3 mt-4">
                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-4 py-2.5 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-md text-sm font-medium flex items-center gap-2 transition-colors border border-slate-600"
                        >
                        <Upload className="w-4 h-4" />
                        Choose CSV File
                    </button>

                    <span className="text-sm text-slate-400 flex-1 truncate">
                        {selectedFile ? selectedFile.name : "No file chosen"}
                    </span>

                    <button
                        type="button"
                        onClick={handleImport}
                        disabled={!selectedFile || isImporting}
                        className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-md text-sm font-medium flex items-center gap-2 transition-colors"
                        >
                        {isImporting ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Importing...
                            </>
                        ) : (
                            'Import and Sanitize'
                        )}
                    </button>
                </div>

                {isImporting && <p className="text-sm text-muted-foreground text-center">Importing and sanitizing... Please wait.</p>}
            </CardContent>
        </Card>
    );
}
