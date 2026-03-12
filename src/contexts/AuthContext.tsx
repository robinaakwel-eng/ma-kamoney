'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { 
  onAuthStateChanged, 
  signOut as firebaseSignOut, 
  User,
  signInWithEmailAndPassword
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { FullScreenLoader } from '@/components/shared/FullScreenLoader';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // This effect handles the initial authentication check.
  useEffect(() => {
    if (!auth) {
      setIsLoading(false);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsLoading(false); // We are loading until the first auth state is known.
    });
    return () => unsubscribe();
  }, []);

  // This effect handles the automatic silent sign-in.
  useEffect(() => {
    if (!auth) return;
    
    const autoSignIn = async () => {
      try {
        await signInWithEmailAndPassword(
          auth,
          process.env.NEXT_PUBLIC_APP_EMAIL!,
          process.env.NEXT_PUBLIC_APP_PASSWORD!
        );
      } catch (err) {
        console.info('[Auth] Auto sign-in skipped or failed:', err);
        // If auth fails critically (wrong password), stop the loading screen
        // to prevent the app from getting stuck.
        setIsLoading(false);
      }
    };
    
    // Set up a listener that triggers auto-signin if no user is detected.
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user) {
        autoSignIn();
      }
    });
    
    return () => unsubscribe();
  }, []);

  const signOut = async () => {
    if (!auth) return;
    await firebaseSignOut(auth);
    // onAuthStateChanged will handle setting the user to null.
  };

  const value = { user, isLoading, signOut };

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
