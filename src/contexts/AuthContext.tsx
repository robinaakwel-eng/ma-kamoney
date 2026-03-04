'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { onAuthStateChanged, getRedirectResult, signInWithRedirect, GoogleAuthProvider, signOut as firebaseSignOut, User } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { FullScreenLoader } from '@/components/shared/FullScreenLoader';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadingStates = React.useRef({
    redirect: true,
    authState: true,
  });

  const tryFinishLoading = useCallback(() => {
    if (!loadingStates.current.redirect && !loadingStates.current.authState) {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!auth) {
        loadingStates.current.redirect = false;
        loadingStates.current.authState = false;
        tryFinishLoading();
        return;
    }

    getRedirectResult(auth)
      .catch((error) => {
        console.error("Auth redirect error:", error);
      })
      .finally(() => {
        loadingStates.current.redirect = false;
        tryFinishLoading();
      });

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      loadingStates.current.authState = false;
      tryFinishLoading();
    });

    return () => unsubscribe();
  }, [tryFinishLoading]);

  const signInWithGoogle = async () => {
    if (!auth) return;
    const provider = new GoogleAuthProvider();
    await signInWithRedirect(auth, provider);
  };

  const signOut = async () => {
    if (!auth) return;
    await firebaseSignOut(auth);
    setUser(null);
  };

  const value = { user, isLoading, signInWithGoogle, signOut };

  if (isLoading) {
    return <FullScreenLoader />;
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuthContext = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuthContext must be used within an AuthProvider');
  }
  return context;
};

    