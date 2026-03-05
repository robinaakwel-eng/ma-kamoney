'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Briefcase, Home, LogOut, PieChart, Receipt, Wallet, Cog, DollarSign } from 'lucide-react';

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
import { useAuthContext } from '@/contexts/AuthContext';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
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
  const { user, signOut, isLoading: isAuthLoading } = useAuthContext();
  const { isLoadingFinancials } = useFinancials();

  if (isAuthLoading) {
    return <FullScreenLoader />;
  }

  if (!user) {
    // This case is handled by the AuthProvider redirecting to a login page,
    // or by the page itself if it's a public page.
    // For this app, all pages are protected, so AuthProvider handles it.
    // We render children to let the page handle its unauthenticated state (e.g. page.tsx)
    return <>{children}</>;
  }
  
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
          <div className="flex items-center gap-3 p-2">
             <Avatar className="h-9 w-9">
                <AvatarImage src={user?.photoURL ?? ''} alt={user?.displayName ?? 'User'} />
                <AvatarFallback>{user?.displayName?.charAt(0) ?? 'U'}</AvatarFallback>
             </Avatar>
             <div className="flex flex-col truncate">
                <span className="font-medium truncate">{user?.displayName}</span>
                <span className="text-xs text-muted-foreground truncate">{user?.email}</span>
             </div>
             <Button variant="ghost" size="icon" onClick={signOut} className="ml-auto">
                <LogOut />
             </Button>
          </div>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="bg-slate-50 dark:bg-zinc-900/50">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-4 border-b bg-background px-4 sm:static sm:h-auto sm:border-0 sm:bg-transparent sm:px-6 md:justify-end">
            <SidebarTrigger className="md:hidden"/>
            <div className="hidden md:flex items-center gap-4">
              <span className="text-sm text-muted-foreground">Welcome, {user.displayName?.split(' ')[0]}</span>
              <Button onClick={signOut} variant="outline">
                  <LogOut className="mr-2 h-4 w-4" /> Sign Out
              </Button>
            </div>
        </header>
        <main className="flex-1 p-4 sm:p-6">
          {isLoadingFinancials ? <FullScreenLoader /> : children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
