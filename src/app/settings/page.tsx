import { SmartCSVImport } from "@/components/SmartCSVImport";

export default function SettingsPage() {
    return (
        <main className="p-4 sm:p-6">
            <div className="max-w-4xl mx-auto">
                <h1 className="text-2xl font-bold mb-6">Settings & Utilities</h1>
                <SmartCSVImport />
            </div>
        </main>
    );
}
