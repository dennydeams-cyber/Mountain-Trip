import {
  createContext,
  ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  authService,
  AuthServiceError,
  type AuthSignUpResult,
} from '../services/authService';
import type { AuthProfile } from '../types';

export interface AuthContextValue {
  user: User | null;
  profile: AuthProfile | null;
  loading: boolean;
  isAuthenticated: boolean;
  disabledAccountMessage: string | null;
  clearDisabledAccountMessage: () => void;
  signIn: (email: string, password: string) => Promise<AuthProfile>;
  signUp: (
    email: string,
    password: string,
    fullName: string,
    phone: string
  ) => Promise<AuthSignUpResult>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<AuthProfile | null>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(
  undefined
);

const DISABLED_ACCOUNT_TEXT =
  'Akun Anda sedang dinonaktifkan sehingga tidak dapat mengakses dashboard. Hubungi administrator MOUNTAIN TRIP untuk bantuan.';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AuthProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [disabledAccountMessage, setDisabledAccountMessage] = useState<
    string | null
  >(null);

  const isMountedRef = useRef(true);
  const requestSeqRef = useRef(0);

  const clearDisabledAccountMessage = useCallback(() => {
    setDisabledAccountMessage(null);
  }, []);

  const syncSession = useCallback(
    async (
      session: Session | null,
      options: { retryMissingProfile?: boolean } = {}
    ): Promise<AuthProfile | null> => {
      const seq = ++requestSeqRef.current;

      if (!session?.user) {
        if (isMountedRef.current && seq === requestSeqRef.current) {
          setUser(null);
          setProfile(null);
          setLoading(false);
        }
        return null;
      }

      try {
        let fetchedProfile = await authService.getProfile(session.user.id);

        // Allow one brief retry if DB trigger is still finalizing profile row immediately after signup
        if (!fetchedProfile && options.retryMissingProfile) {
          await new Promise((resolve) => setTimeout(resolve, 350));
          if (!isMountedRef.current || seq !== requestSeqRef.current) {
            return null;
          }
          fetchedProfile = await authService.getProfile(session.user.id);
        }

        if (!isMountedRef.current || seq !== requestSeqRef.current) {
          return null;
        }

        if (!fetchedProfile) {
          setUser(null);
          setProfile(null);
          setLoading(false);
          return null;
        }

        if (!fetchedProfile.is_active) {
          setUser(null);
          setProfile(null);
          setDisabledAccountMessage(DISABLED_ACCOUNT_TEXT);
          setLoading(false);
          await authService.signOut().catch(() => undefined);
          return null;
        }

        setUser(session.user);
        setProfile(fetchedProfile);
        setDisabledAccountMessage(null);
        setLoading(false);
        return fetchedProfile;
      } catch {
        if (isMountedRef.current && seq === requestSeqRef.current) {
          setUser(null);
          setProfile(null);
          setLoading(false);
        }
        return null;
      }
    },
    []
  );

  useEffect(() => {
    isMountedRef.current = true;

    if (!isSupabaseConfigured || !supabase) {
      setUser(null);
      setProfile(null);
      setLoading(false);
      return () => {
        isMountedRef.current = false;
      };
    }

    let initialResolved = false;

    async function initializeAuth() {
      try {
        const initialSession = await authService.getSession();
        initialResolved = true;
        if (!isMountedRef.current) return;
        await syncSession(initialSession);
      } catch {
        initialResolved = true;
        if (isMountedRef.current) {
          setUser(null);
          setProfile(null);
          setLoading(false);
        }
      }
    }

    initializeAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMountedRef.current) return;

      // Initial session is handled via getSession() above to avoid duplicate race conditions.
      if (event === 'INITIAL_SESSION' && !initialResolved) {
        return;
      }
      if (event === 'INITIAL_SESSION') {
        return;
      }

      if (event === 'SIGNED_OUT') {
        requestSeqRef.current += 1;
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      void syncSession(nextSession, {
        retryMissingProfile: event === 'SIGNED_IN',
      });
    });

    return () => {
      isMountedRef.current = false;
      subscription.unsubscribe();
    };
  }, [syncSession]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthProfile> => {
      setDisabledAccountMessage(null);
      const result = await authService.signIn(email, password);
      const syncedProfile = await syncSession(result.session);

      if (!syncedProfile) {
        throw new AuthServiceError(
          DISABLED_ACCOUNT_TEXT,
          'account_inactive_or_missing'
        );
      }

      return syncedProfile;
    },
    [syncSession]
  );

  const signUp = useCallback(
    async (
      email: string,
      password: string,
      fullName: string,
      phone: string
    ): Promise<AuthSignUpResult> => {
      setDisabledAccountMessage(null);
      const result = await authService.signUp(email, password, fullName, phone);

      if (result.session) {
        await syncSession(result.session, { retryMissingProfile: true });
      }

      return result;
    },
    [syncSession]
  );

  const signOut = useCallback(async (): Promise<void> => {
    requestSeqRef.current += 1;
    await authService.signOut();
    if (isMountedRef.current) {
      setUser(null);
      setProfile(null);
      setDisabledAccountMessage(null);
      setLoading(false);
    }
  }, []);

  const refreshProfile = useCallback(async (): Promise<AuthProfile | null> => {
    const currentSession = await authService.getSession();
    return syncSession(currentSession);
  }, [syncSession]);

  const isAuthenticated = Boolean(user && profile && profile.is_active);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isAuthenticated,
        disabledAccountMessage,
        clearDisabledAccountMessage,
        signIn,
        signUp,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
