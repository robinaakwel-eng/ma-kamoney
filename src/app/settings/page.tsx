
'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useAuthContext } from '@/contexts/AuthContext';
import { useSettings, type MBMTargets, type ExpenseCategories, type Settings } from '@/contexts/SettingsContext';
import { useFinancials } from '@/contexts/FinancialContext';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase';
import { collection, writeBatch, getDocs, query, where, doc } from 'firebase/firestore';

import { SmartCSVImport } from "@/components/SmartCSVImport";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Loader2, Save, CheckCircle, AlertTriangle, X, Download, Trash2, Plus } from "lucide-react";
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

function MBMCard() {
    const { settings, updateSettings } = useSettings();
    const [targets, setTargets] = useState<MBMTargets>(settings.mbmTargets);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        setTargets(settings.mbmTargets);
    }, [settings.mbmTargets]);

    const total = useMemo(() => Object.values(targets).reduce((sum, val) => sum + Number(val || 0), 0), [targets]);
    const isBalanced = total === 100;

    const handleSave = async () => {
        if (!isBalanced) return;
        setIsSaving(true);
        await updateSettings({ mbmTargets: targets });
        setIsSaving(false);
    };

    const handleTargetChange = (key: keyof MBMTargets, value: string) => {
        const numValue = Number(value);
        setTargets(prev => ({ ...prev, [key]: isNaN(numValue) ? 0 : numValue }));
    };

    return (
        <Card className="bg-slate-900/50 border border-slate-700 rounded-xl">
            <CardHeader>
                <CardTitle>MBM Targets</CardTitle>
                <CardDescription>Customize your Mind-Body-Milestones allocation targets. The total must equal 100%.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label>Fixed (Body) %</Label>
                    <Input type="number" value={targets.fixed} onChange={e => handleTargetChange('fixed', e.target.value)} />
                </div>
                <div className="space-y-2">
                    <Label>Investments (Future) %</Label>
                    <Input type="number" value={targets.investments} onChange={e => handleTargetChange('investments', e.target.value)} />
                </div>
                <div className="space-y-2">
                    <Label>Savings/Buffer (Mind) %</Label>
                    <Input type="number" value={targets.buffer} onChange={e => handleTargetChange('buffer', e.target.value)} />
                </div>
                <div className="space-y-2">
                    <Label>Expendable %</Label>
                    <Input type="number" value={targets.expendable} onChange={e => handleTargetChange('expendable', e.target.value)} />
                </div>
            </CardContent>
            <CardFooter className="flex-col items-start gap-4">
                {isBalanced ? (
                    <Alert variant="default" className="border-emerald-500/50 bg-emerald-900/20 text-emerald-300">
                        <CheckCircle className="h-4 w-4 !text-emerald-400" />
                        <AlertTitle>Targets Balanced</AlertTitle>
                        <AlertDescription>Your MBM targets add up to 100%.</AlertDescription>
                    </Alert>
                ) : (
                    <Alert variant="destructive">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertTitle>Imbalance Detected</AlertTitle>
                        <AlertDescription>Your targets add up to {total}%. They must equal 100%.</AlertDescription>
                    </Alert>
                )}
                <Button onClick={handleSave} disabled={!isBalanced || isSaving}>
                    {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                    Save MBM Targets
                </Button>
            </CardFooter>
        </Card>
    );
}

function CategoryManager({ tier, title, categories }: { tier: keyof ExpenseCategories, title: string, categories: string[] }) {
    const { settings, updateSettings } = useSettings();
    const [newCategory, setNewCategory] = useState("");

    const handleAdd = async () => {
        if (!newCategory.trim() || categories.includes(newCategory.trim())) {
            setNewCategory("");
            return;
        }
        const updatedCategories = [...categories, newCategory.trim()];
        await updateSettings({ expenseCategories: { ...settings.expenseCategories, [tier]: updatedCategories } });
        setNewCategory("");
    };

    const handleRemove = async (categoryToRemove: string) => {
        const updatedCategories = categories.filter(c => c !== categoryToRemove);
        await updateSettings({ expenseCategories: { ...settings.expenseCategories, [tier]: updatedCategories } });
    };

    return (
        <AccordionItem value={tier}>
            <AccordionTrigger>{title}</AccordionTrigger>
            <AccordionContent className="space-y-4">
                <div className="flex flex-wrap gap-2">
                    {categories.map(cat => (
                        <div key={cat} className="flex items-center gap-1 bg-slate-700 text-slate-200 text-xs font-medium pl-2 pr-1 py-0.5 rounded-full">
                            {cat}
                            <button onClick={() => handleRemove(cat)} className="hover:bg-red-500/50 rounded-full p-0.5">
                                <X className="h-3 w-3" />
                            </button>
                        </div>
                    ))}
                </div>
                <div className="flex gap-2">
                    <Input value={newCategory} onChange={e => setNewCategory(e.target.value)} placeholder="Add new category..." />
                    <Button onClick={handleAdd} size="icon"><Plus className="h-4 w-4" /></Button>
                </div>
            </AccordionContent>
        </AccordionItem>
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
    const [localReportFooter, setLocalReportFooter] = useState(settings?.reportFooter || "Report generated by Tight Budget 2.0");
    const [savedField, setSavedField] = useState<string | null>(null);

    useEffect(() => {
        if (settings) {
            setLocalPracticeTitle(settings.practiceTitle || "");
            setLocalReportTitle(settings.reportTitle || "Personal Financial Report");
            setLocalReportFooter(settings.reportFooter || "Report generated by Tight Budget 2.0");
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

            <MBMCard />
            
            <Card className="bg-slate-900/50 border border-slate-700 rounded-xl">
                <CardHeader>
                    <CardTitle>Expense Categories</CardTitle>
                    <CardDescription>Manage the categories for each expense tier.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Accordion type="single" collapsible className="w-full">
                        <CategoryManager tier="tier1" title="Tier 1 (Fixed)" categories={settings.expenseCategories.tier1} />
                        <CategoryManager tier="tier2" title="Tier 2 (Discretionary)" categories={settings.expenseCategories.tier2} />
                        <CategoryManager tier="tier3" title="Tier 3 (Investment/One-time)" categories={settings.expenseCategories.tier3} />
                        <CategoryManager tier="tier4" title="Tier 4 (Buffer & Savings)" categories={settings.expenseCategories.tier4} />
                    </Accordion>
                </CardContent>
            </Card>
            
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
