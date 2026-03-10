'use client';

import { useState } from "react";
import { useFinancials } from "@/contexts/FinancialContext";
import { SmartCSVImport } from "@/components/SmartCSVImport";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2 } from "lucide-react";


export default function SettingsPage() {
    const { migrateGigPaymentLinks } = useFinancials();
    const [isMigrating, setIsMigrating] = useState(false);

    const handleMigration = async () => {
        setIsMigrating(true);
        try {
            await migrateGigPaymentLinks();
        } catch(e) {
            // toast is handled in context
        } finally {
            setIsMigrating(false);
        }
    }

    return (
        <main className="p-4 sm:p-6">
            <div className="max-w-4xl mx-auto space-y-8">
                <h1 className="text-2xl font-bold mb-6">Settings & Utilities</h1>
                <SmartCSVImport />
                
                <Card>
                    <CardHeader>
                        <CardTitle>Data Migration</CardTitle>
                        <CardDescription>
                            One-time tools to update your data structure to the latest version.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <p className="text-sm mb-4">Run this tool once to link your legacy Gig Payments to their corresponding Income records. This enables automatic sync for edits and deletes.</p>
                        <Button onClick={handleMigration} disabled={isMigrating}>
                             {isMigrating ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Migrating...
                                </>
                            ) : (
                                'Link Legacy Gig Payments'
                            )}
                        </Button>
                    </CardContent>
                </Card>
            </div>
        </main>
    );
}
