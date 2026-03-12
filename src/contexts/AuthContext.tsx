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

  useEffect(() => {
    const timeout = setTimeout(() => {
      setIsLoading(false);
    }, 10000); // 10 second maximum wait
    return () => clearTimeout(timeout);
  }, []);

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
      console.log('[Auth] Attempting sign-in with:', 
        process.env.NEXT_PUBLIC_APP_EMAIL ? 
        'email found' : 'EMAIL MISSING',
        process.env.NEXT_PUBLIC_APP_PASSWORD ? 
        'password found' : 'PASSWORD MISSING'
      );
      try {
        await signInWithEmailAndPassword(
          auth,
          process.env.NEXT_PUBLIC_APP_EMAIL!,
          process.env.NEXT_PUBLIC_APP_PASSWORD!
        );
      } catch (err: any) {
        console.error('[Auth] Auto sign-in FAILED:', err.code, err.message);
        setIsLoading(false); // Unblock the app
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

  if (!isLoading && !user) {
     return (
       <div style={{
         display: 'flex',
         flexDirection: 'column',
         alignItems: 'center',
         justifyContent: 'center',
         height: '100vh',
         background: '#0f0f1a',
         color: '#fff',
         gap: 16,
         fontFamily: 'sans-serif'
       }}>
         <p style={{ color: '#ff4d6d' }}>
           Auto sign-in failed.
         </p>
         <p style={{ color: '#666', fontSize: 12 }}>
           Check browser console for error details.
         </p>
       </div>
     );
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
