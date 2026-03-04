'use client';

import { useState, ChangeEvent } from 'react';
import { useAuthContext } from '@/contexts/AuthContext';
import { db } from '@/lib/firebase';
import { collection, doc, writeBatch } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { assignTier, sanitizeAmount, sanitizeDate, sanitizeString } from '@/lib/sanitizers';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Loader2, AlertCircle } from 'lucide-react';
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
    const [file, setFile] = useState<File | null>(null);

    const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            setFile(e.target.files[0]);
        }
    };

    const handleImport = async () => {
        if (!file || !user) {
            toast({
                variant: 'destructive',
                title: 'Error',
                description: 'Please select a file and ensure you are logged in.',
            });
            return;
        }

        setIsImporting(true);

        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const csvText = event.target?.result as string;
                const data = parseCSV(csvText);

                if (data.length === 0) {
                    throw new Error("CSV is empty or invalid.");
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
                    throw new Error("No valid rows found to import. Check CSV headers and content.");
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
                // Do not reset file input so user can see which file failed if needed.
            }
        };

        reader.readAsText(file);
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
                <div className="flex flex-col sm:flex-row gap-4">
                    <Input
                        type="file"
                        accept=".csv"
                        onChange={handleFileChange}
                        disabled={isImporting}
                        className="flex-grow file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
                    />
                    <Button onClick={handleImport} disabled={isImporting || !file} className="w-full sm:w-auto">
                        {isImporting ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Importing...
                            </>
                        ) : (
                            'Import and Sanitize'
                        )}
                    </Button>
                </div>
                {isImporting && <p className="text-sm text-muted-foreground text-center">Importing and sanitizing... Please wait.</p>}
            </CardContent>
        </Card>
    );
}
