import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { isDemoMode, requireSupabase } from '../data/supabase.ts';

function makeDemoSession(email = 'may@nhiphoc.demo', displayName = 'Mây'): Session {
  return {
    access_token: 'demo-token',
    refresh_token: 'demo-refresh',
    expires_in: 3600,
    token_type: 'bearer',
    user: {
      id: 'demo-user-1',
      aud: 'authenticated',
      role: 'authenticated',
      email,
      app_metadata: {},
      user_metadata: { display_name: displayName },
      created_at: new Date().toISOString(),
    },
  };
}

interface AuthValue {
  session: Session | null;
  loading: boolean;
  displayName: string;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string, displayName: string): Promise<void>;
  signOut(): Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => (isDemoMode ? makeDemoSession() : null));
  const [loading, setLoading] = useState(!isDemoMode);

  useEffect(() => {
    if (isDemoMode) return;
    const supabase = requireSupabase();
    supabase.auth
      .getSession()
      .then(({ data }) => {
        setSession(data.session);
        setLoading(false);
      })
      .catch(() => setLoading(false));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const fail = (error: { message: string } | null) => {
    if (error) throw new Error(error.message);
  };

  const value: AuthValue = {
    session,
    loading,
    displayName: (session?.user.user_metadata.display_name as string | undefined) ?? '',
    async signIn(email, password) {
      if (isDemoMode) {
        setSession(makeDemoSession(email || 'may@nhiphoc.demo', 'Mây'));
        return;
      }
      fail((await requireSupabase().auth.signInWithPassword({ email, password })).error);
    },
    async signUp(email, password, displayName) {
      if (isDemoMode) {
        setSession(makeDemoSession(email || 'may@nhiphoc.demo', displayName || 'Mây'));
        return;
      }
      fail(
        (await requireSupabase().auth.signUp({ email, password, options: { data: { display_name: displayName } } }))
          .error,
      );
    },
    async signOut() {
      if (isDemoMode) {
        setSession(null);
        return;
      }
      await requireSupabase().auth.signOut();
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
