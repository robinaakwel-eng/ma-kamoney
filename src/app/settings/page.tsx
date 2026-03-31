
'use client';

import { useState, useEffect } from 'react';
import { useAuthContext } from '@/contexts/AuthContext';
import { useSettings, type Settings } from '@/contexts/SettingsContext';
import { useFinancials } from '@/contexts/FinancialContext';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase';
import { collection, writeBatch, getDocs, query, where, doc } from 'firebase/firestore';

import { SmartCSVImport } from "@/components/SmartCSVImport";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Loader2, Save, CheckCircle, X, Download, Trash2, Plus } from "lucide-react";
import { FullScreenLoader } from '@/components/shared/FullScreenLoader';


function SettingsInput({ label, value, onSave, ...props }: { label: string, value: string, onSave: (val: string) => Promise<void> } & React.ComponentProps<typeof Input>) {
    const [localValue, setLocalValue] = useState(value);
    const [isSaving, setIsSaving] = useState(false);
    const [justSaved, setJustSaved] = useState(false);

    useEffect(() => {
        setLocalValue(value);
    }, [value]);

    const handleBlur = async () => {
        if (localValue === value) return;
        setIsSaving(true);
        await onSave(localValue);
        setIsSaving(false);
        setJustSaved(true);
        setTimeout(() => setJustSaved(false), 2000);
    };

    return (
        <div className="space-y-2">
            <Label>{label}</Label>
            <div className="relative">
                <Input
                    value={localValue}
                    onChange={(e) => setLocalValue(e.target.value)}
                    onBlur={handleBlur}
                    {...props}
                    className="pr-16"
                />
                <div className="absolute inset-y-0 right-0 flex items-center pr-3">
                    {isSaving ? (
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                    ) : justSaved ? (
                        <span className="flex items-center gap-1 text-xs text-emerald-500">
                            <CheckCircle className="h-4 w-4" /> Saved
                        </span>
                    ) : null}
                </div>
            </div>
        </div>
    );
}

function SpendingCategoriesCard() {
    const { settings, updateSettings } = useSettings();

    // ── Category chip state ──────────────────────────────────────────────────
    const [newCategory, setNewCategory] = useState("");

    const handleAddCategory = async () => {
        const trimmed = newCategory.trim();
        if (!trimmed || settings.spendingCategories.includes(trimmed)) {
            setNewCategory("");
            return;
        }
        await updateSettings({ spendingCategories: [...settings.spendingCategories, trimmed] });
        setNewCategory("");
    };

    const handleRemoveCategory = async (cat: string) => {
        const updated = settings.spendingCategories.filter(c => c !== cat);
        // Also prune the removed category from budgets
        const updatedBudgets = { ...settings.categoryBudgets };
        delete updatedBudgets[cat];
        await updateSettings({ spendingCategories: updated, categoryBudgets: updatedBudgets });
    };

    // ── Budget targets state — mirrors settings.categoryBudgets reactively ──
    // Store as strings so the input can be blank (empty string = unset)
    const [localBudgets, setLocalBudgets] = useState<Record<string, string>>(() =>
        Object.fromEntries(
            settings.spendingCategories.map(cat => [
                cat,
                settings.categoryBudgets[cat] > 0 ? String(settings.categoryBudgets[cat]) : "",
            ])
        )
    );
    const [isSaving, setIsSaving] = useState(false);
    const [justSaved, setJustSaved] = useState(false);

    // Keep local budget inputs in sync when spendingCategories or categoryBudgets change
    useEffect(() => {
        setLocalBudgets(
            Object.fromEntries(
                settings.spendingCategories.map(cat => [
                    cat,
                    settings.categoryBudgets[cat] > 0 ? String(settings.categoryBudgets[cat]) : "",
                ])
            )
        );
    }, [settings.spendingCategories, settings.categoryBudgets]);

    const handleBudgetChange = (cat: string, val: string) => {
        setLocalBudgets(prev => ({ ...prev, [cat]: val }));
    };

    const handleSaveBudgets = async () => {
        setIsSaving(true);
        // Only write values > 0; leave unset categories out of the record
        const budgetsToSave: Record<string, number> = {};
        for (const cat of settings.spendingCategories) {
            const num = Number(localBudgets[cat]);
            if (!isNaN(num) && num > 0) {
                budgetsToSave[cat] = num;
            }
        }
        try {
            await updateSettings({ categoryBudgets: budgetsToSave });
            setJustSaved(true);
            setTimeout(() => setJustSaved(false), 2000);
        } catch (error) {
            console.error('Save budget targets failed:', error);
            // updateSettings already shows a destructive toast on error
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <Card className="bg-slate-900/50 border border-slate-700 rounded-xl">
            <CardHeader>
                <CardTitle>Spending Categories &amp; Budget Targets</CardTitle>
                <CardDescription>
                    Manage your active spending categories and set monthly UGX limits per category.
                    These targets power the Budget Health dashboard.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-8">

                {/* ── Category Chip Manager ── */}
                <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-slate-300">Active Categories</h3>
                    <div className="flex flex-wrap gap-2">
                        {settings.spendingCategories.map(cat => (
                            <div
                                key={cat}
                                className="flex items-center gap-1 bg-slate-700 text-slate-200 text-xs font-medium pl-3 pr-1.5 py-1 rounded-full"
                            >
                                {cat}
                                <button
                                    onClick={() => handleRemoveCategory(cat)}
                                    className="hover:bg-red-500/50 rounded-full p-0.5 transition-colors"
                                    aria-label={`Remove ${cat}`}
                                >
                                    <X className="h-3 w-3" />
                                </button>
                            </div>
                        ))}
                        {settings.spendingCategories.length === 0 && (
                            <p className="text-sm text-slate-500 italic">No categories yet.</p>
                        )}
                    </div>
                    <div className="flex gap-2 max-w-sm">
                        <Input
                            value={newCategory}
                            onChange={e => setNewCategory(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && handleAddCategory()}
                            placeholder="Add new category…"
                            className="bg-slate-950 border-slate-700"
                        />
                        <Button onClick={handleAddCategory} size="icon" aria-label="Add category">
                            <Plus className="h-4 w-4" />
                        </Button>
                    </div>
                </div>

                {/* ── Budget Targets ── */}
                {settings.spendingCategories.length > 0 && (
                    <div className="space-y-4">
                        <h3 className="text-sm font-semibold text-slate-300">Monthly Budget Targets (UGX)</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {settings.spendingCategories.map(cat => (
                                <div key={cat} className="space-y-1.5">
                                    <Label htmlFor={`budget-${cat}`} className="text-slate-400 text-xs">{cat}</Label>
                                    <div className="relative">
                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-500 pointer-events-none">
                                            UGX
                                        </span>
                                        <Input
                                            id={`budget-${cat}`}
                                            type="number"
                                            min={0}
                                            placeholder="No limit set"
                                            value={localBudgets[cat] ?? ""}
                                            onChange={e => handleBudgetChange(cat, e.target.value)}
                                            className="bg-slate-950 border-slate-700 pl-12"
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </CardContent>
            <CardFooter>
                <Button
                    onClick={handleSaveBudgets}
                    disabled={isSaving || settings.spendingCategories.length === 0}
                >
                    {isSaving ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : justSaved ? (
                        <CheckCircle className="mr-2 h-4 w-4 text-emerald-400" />
                    ) : (
                        <Save className="mr-2 h-4 w-4" />
                    )}
                    {isSaving ? 'Saving…' : justSaved ? 'Saved!' : 'Save Budget Targets'}
                </Button>
            </CardFooter>
        </Card>
    );
}

function DataManagerCard() {
    const { expenses, income, gigs, migrateGigPaymentLinks } = useFinancials();
    const [isMigrating, setIsMigrating] = useState(false);

    const handleMigration = async () => {
        setIsMigrating(true);
        await migrateGigPaymentLinks();
        setIsMigrating(false);
    }
    
    const handleDownload = () => {
        let csvContent = "Type,Date,Amount,Category/Source,Description/Notes,Tier/GigClient\r\n";
        
        expenses.forEach(item => {
            csvContent += `Expense,${item.date},${item.amount},"${item.category}","${item.description || ''}","${item.tier}"\r\n`;
        });
        income.forEach(item => {
            csvContent += `Income,${item.date},${item.amount},"${item.source}","${item.notes || ''}","${item.type || 'N/A'}"\r\n`;
        });
        gigs.forEach(item => {
            csvContent += `Gig,${item.dueDate},${item.totalFee},"${item.clientName}","${item.description || ''}","Status: ${item.status}"\r\n`;
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", `tight-budget-backup-${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <Card className="bg-slate-900/50 border border-slate-700 rounded-xl">
             <CardHeader>
                <CardTitle>Data Management</CardTitle>
                <CardDescription>Import, export, or migrate your financial data.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                <SmartCSVImport />
                <div>
                    <h3 className="font-semibold mb-2">Download Backup</h3>
                    <p className="text-sm text-muted-foreground mb-4">Download all your expenses, income, and gigs as a single CSV file.</p>
                    <Button onClick={handleDownload} variant="outline">
                        <Download className="mr-2 h-4 w-4" /> Download CSV Backup
                    </Button>
                </div>
                <div>
                    <h3 className="font-semibold mb-2">Data Migration</h3>
                    <p className="text-sm text-muted-foreground mb-4">One-time tools to update your data structure. Run this if you have legacy data from a previous version.</p>
                     <Button onClick={handleMigration} disabled={isMigrating}>
                         {isMigrating ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Migrating...</> : 'Link Legacy Gig Payments'}
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}

function DangerZoneCard() {
    const { user } = useAuthContext();
    const { expenses, income, gigs } = useFinancials();
    const { toast } = useToast();
    const [showConfirm, setShowConfirm] = useState(false);
    const [confirmText, setConfirmText] = useState("");
    const [isDeleting, setIsDeleting] = useState(false);

    const handleDeleteAll = async () => {
        if (confirmText !== "DELETE" || !user?.uid) return;

        setIsDeleting(true);
        const batch = writeBatch(db);
        
        [...expenses, ...income, ...gigs].forEach(item => {
            let collectionName: string | null = null;
            if ('category' in item) collectionName = 'expenses';
            else if ('source' in item) collectionName = 'income';
            else if ('clientName' in item) collectionName = 'gigs';

            if (collectionName) {
                const docRef = doc(db, `users/${user.uid}/${collectionName}`, item.id);
                batch.delete(docRef);
            }
        });

        try {
            await batch.commit();
            toast({ title: "Data Wiped", description: "All financial records have been deleted."});
            setShowConfirm(false);
            setConfirmText("");
        } catch (error: any) {
            console.error("Error wiping data:", error);
            toast({ variant: 'destructive', title: "Deletion Failed", description: error.message });
        } finally {
            setIsDeleting(false);
        }
    };

    return (
         <Card className="bg-slate-900/50 border border-red-900/50 rounded-xl">
             <CardHeader>
                <CardTitle className="text-red-400">Danger Zone</CardTitle>
                <CardDescription>These actions are permanent and cannot be undone.</CardDescription>
            </CardHeader>
            <CardContent>
                {!showConfirm ? (
                    <Button variant="destructive" onClick={() => setShowConfirm(true)}>
                        <Trash2 className="mr-2 h-4 w-4" />
                        Clear All Financial Data
                    </Button>
                ) : (
                    <div className="p-4 bg-red-900/20 border border-red-500/30 rounded-lg space-y-4">
                        <h4 className="font-bold">Are you absolutely sure?</h4>
                        <p className="text-sm">This will permanently delete all expenses, income, and gigs. To proceed, type <strong>DELETE</strong> in the box below.</p>
                        <Input value={confirmText} onChange={e => setConfirmText(e.target.value)} placeholder="DELETE" className="bg-slate-800 border-slate-600" />
                        <div className="flex gap-2">
                             <Button variant="secondary" onClick={() => { setShowConfirm(false); setConfirmText(""); }}>Cancel</Button>
                             <Button variant="destructive" onClick={handleDeleteAll} disabled={confirmText !== "DELETE" || isDeleting}>
                                {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                I understand, delete everything
                            </Button>
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

export default function SettingsPage() {
    const { settings, updateSettings, isLoading } = useSettings();
    const { user, isLoading: isAuthLoading } = useAuthContext();
    
    const [localPracticeTitle, setLocalPracticeTitle] = useState(settings?.practiceTitle || "");
    const [localReportTitle, setLocalReportTitle] = useState(settings?.reportTitle || "Personal Financial Report");
    const [localReportFooter, setLocalReportFooter] = useState(settings?.reportFooter || "Report generated by Ma Kamoney");
    const [savedField, setSavedField] = useState<string | null>(null);

    useEffect(() => {
        if (settings) {
            setLocalPracticeTitle(settings.practiceTitle || "");
            setLocalReportTitle(settings.reportTitle || "Personal Financial Report");
            setLocalReportFooter(settings.reportFooter || "Report generated by Ma Kamoney");
        }
    }, [settings]);

    const handleSettingSave = (key: keyof Settings, value: string) => {
        updateSettings({ [key]: value });
        setSavedField(key);
        setTimeout(() => setSavedField(null), 1500);
    };

    if (isLoading || isAuthLoading) {
        return <FullScreenLoader />;
    }

    return (
        <div className="max-w-3xl mx-auto w-full px-4 py-6 space-y-8">
            <h1 className="text-3xl font-bold tracking-tight">Settings & Control Center</h1>

            <Card className="bg-slate-900/50 border border-slate-700 rounded-xl">
                <CardHeader>
                    <CardTitle>Profile & Identity</CardTitle>
                    <CardDescription>Your global identity and currency settings.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <SettingsInput label="Your Name / Entity Name" value={settings.userName} onSave={val => updateSettings({ userName: val })} />
                    <SettingsInput label="Your Address" value={settings.userAddress} onSave={val => updateSettings({ userAddress: val })} />
                    <SettingsInput label="Phone Number" value={settings.userPhone} onSave={val => updateSettings({ userPhone: val })} />
                    <SettingsInput label="Currency Symbol" value={settings.currency} onSave={val => updateSettings({ currency: val })} />
                </CardContent>
            </Card>

            <Card className="bg-slate-900/50 border border-slate-700 rounded-xl">
                <CardHeader>
                    <CardTitle>Account</CardTitle>
                </CardHeader>
                <CardContent>
                     <p className="text-sm text-muted-foreground">You are signed in with a static user ID for this solo version of the app.</p>
                     <p className="text-sm font-mono mt-2 p-2 bg-slate-800 rounded-md">User ID: {user?.uid}</p>
                </CardContent>
            </Card>

            <SpendingCategoriesCard />
            
            <Card className="bg-slate-900/50 border border-slate-700 rounded-xl">
                <CardHeader>
                    <CardTitle>Report Preferences</CardTitle>
                    <CardDescription>Customize the look and feel of your generated PDF reports.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                        <div className="space-y-2">
                           <Label>
                                Practice/Company Title
                                {savedField === 'practiceTitle' && <span className="text-emerald-400 text-xs ml-2">Saved ✓</span>}
                           </Label>
                           <Input 
                             value={localPracticeTitle} 
                             onChange={(e) => setLocalPracticeTitle(e.target.value)} 
                             onBlur={() => handleSettingSave('practiceTitle', localPracticeTitle)}
                             className="bg-slate-950 border border-slate-700 rounded-lg p-2.5" />
                        </div>
                         <div className="space-y-2">
                           <Label>
                                Report Title
                                {savedField === 'reportTitle' && <span className="text-emerald-400 text-xs ml-2">Saved ✓</span>}
                           </Label>
                           <Input 
                             value={localReportTitle} 
                             onChange={(e) => setLocalReportTitle(e.target.value)} 
                             onBlur={() => handleSettingSave('reportTitle', localReportTitle)}
                             className="bg-slate-950 border border-slate-700 rounded-lg p-2.5" />
                        </div>
                        <div className="col-span-1 sm:col-span-2 space-y-2">
                           <Label>
                                Footer Text
                                {savedField === 'reportFooter' && <span className="text-emerald-400 text-xs ml-2">Saved ✓</span>}
                           </Label>
                           <Input 
                             value={localReportFooter} 
                             onChange={(e) => setLocalReportFooter(e.target.value)} 
                             onBlur={() => handleSettingSave('reportFooter', localReportFooter)}
                             className="bg-slate-950 border border-slate-700 rounded-lg p-2.5" />
                        </div>
                    </div>
                     <div className="p-8 border-2 border-dashed border-slate-600 rounded-lg">
                        <h3 className="text-xl font-bold text-center mb-1">{localPracticeTitle}</h3>
                        <p className="text-sm text-center text-slate-400 mb-4">{settings.userAddress} | {settings.userPhone}</p>
                        <p className="text-lg font-bold text-slate-300 text-center mb-12">{localReportTitle}</p>
                        <p className="text-sm text-slate-300 text-center">For: {settings?.userName || "Your Name"}</p>
                        <div className="mt-16 pt-4 border-t border-slate-700">
                             <p className="text-xs text-slate-500 text-center">{localReportFooter}</p>
                        </div>
                    </div>
                </CardContent>
            </Card>

            <DataManagerCard />

            <DangerZoneCard />
        </div>
    );
}
