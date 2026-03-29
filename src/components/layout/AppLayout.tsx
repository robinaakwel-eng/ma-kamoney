'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Briefcase, Home, PieChart, Receipt, Wallet, Cog, DollarSign, Menu, X, Users } from 'lucide-react';

import { useFinancials } from '@/contexts/FinancialContext';
import { FullScreenLoader } from '../shared/FullScreenLoader';

const navItems = [
  { href: '/', icon: Home, label: 'Dashboard' },
  { href: '/cash-flow', icon: Wallet, label: 'Cash Flow & Gigs' },
  { href: '/gigs', icon: Briefcase, label: 'Gig Management' },
  { href: '/clients', icon: Users, label: 'Clients' },
  { href: '/expenses', icon: Receipt, label: 'Expenses' },
  { href: '/incomes', icon: DollarSign, label: 'Incomes' },
  { href: '/reports', icon: PieChart, label: 'Reports' },
  { href: '/settings', icon: Cog, label: 'Settings' },
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isLoadingFinancials } = useFinancials();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    if (isMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isMenuOpen]);

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-slate-900">
      <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
        <Link href="/" className="flex items-center gap-2" onClick={() => setIsMenuOpen(false)}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Wallet className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-semibold text-white">Tight Budget 2.0</h1>
        </Link>
        <button
          onClick={() => setIsMenuOpen(false)}
          className="p-2 text-slate-400 hover:text-white lg:hidden"
        >
          <X className="h-6 w-6" />
        </button>
      </div>
      <nav className="flex-1 space-y-2 p-4">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setIsMenuOpen(false)}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-slate-300 transition-colors ${
              pathname === item.href
                ? 'bg-primary text-white'
                : 'hover:bg-slate-700 hover:text-white'
            }`}
          >
            <item.icon className="h-5 w-5" />
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed top-0 left-0 z-20 hidden h-full w-64 border-r border-slate-800 lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile menu Overlay */}
      {isMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setIsMenuOpen(false)}
        />
      )}
      
      {/* Mobile menu Drawer */}
      <div
        className={`fixed top-0 left-0 z-50 h-full w-64 transform transition-transform duration-300 ease-in-out lg:hidden ${
          isMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <SidebarContent />
      </div>

      <div className="lg:ml-64">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-4 border-b bg-background px-4 sm:px-6 lg:justify-end">
          <button
            onClick={() => setIsMenuOpen(true)}
            className="p-2 text-slate-500 lg:hidden -ml-2"
            aria-label="Open menu"
          >
            <Menu className="h-6 w-6" />
          </button>
        </header>
        <main className="p-4 sm:p-6">
          {isLoadingFinancials ? <FullScreenLoader /> : children}
        </main>
      </div>
    </div>
  );
}
