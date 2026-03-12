'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Briefcase, Home, PieChart, Receipt, Wallet, Cog, DollarSign } from 'lucide-react';

import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
  SidebarFooter
} from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { useFinancials } from '@/contexts/FinancialContext';
import { FullScreenLoader } from '../shared/FullScreenLoader';

const navItems = [
  { href: '/', icon: Home, label: 'Dashboard' },
  { href: '/cash-flow', icon: Wallet, label: 'Cash Flow & Gigs' },
  { href: '/gigs', icon: Briefcase, label: 'Gig Management' },
  { href: '/expenses', icon: Receipt, label: 'Expenses' },
  { href: '/incomes', icon: DollarSign, label: 'Incomes' },
  { href: '/reports', icon: PieChart, label: 'Reports' },
  { href: '/settings', icon: Cog, label: 'Settings' },
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isLoadingFinancials } = useFinancials();
  
  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" className="shrink-0 bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground">
              <Wallet />
            </Button>
            <h1 className="text-lg font-semibold">Tight Budget 2.0</h1>
          </div>
        </SidebarHeader>
        <SidebarContent>
          <SidebarMenu>
            {navItems.map((item) => (
              <SidebarMenuItem key={item.href}>
                <Link href={item.href}>
                  <SidebarMenuButton
                    isActive={pathname === item.href}
                    tooltip={item.label}
                  >
                    <item.icon />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </Link>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarContent>
        <SidebarFooter>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="bg-slate-50 dark:bg-zinc-900/50">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-4 border-b bg-background px-4 sm:static sm:h-auto sm:border-0 sm:bg-transparent sm:px-6 md:justify-end">
            <SidebarTrigger className="md:hidden"/>
        </header>
        <main className="flex-1 p-4 sm:p-6">
          {isLoadingFinancials ? <FullScreenLoader /> : children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
