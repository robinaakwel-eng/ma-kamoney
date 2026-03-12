'use client';

import React, { createContext, useContext, ReactNode } from 'react';

const STATIC_USER = {
  uid: 'tight-budget-solo-user',
  displayName: 'Solo User',
  email: 'user@tight-budget.app',
  photoURL: null,
};

interface AuthContextType {
  user: {
    uid: string;
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
  };
  isLoading: boolean;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: STATIC_USER,
  isLoading: false,
  signOut: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  return (
    <AuthContext.Provider
      value={{
        user: STATIC_USER,
        isLoading: false,
        signOut: () => {},
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext(): AuthContextType {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuthContext must be used within an AuthProvider');
  }
  return context;
}
