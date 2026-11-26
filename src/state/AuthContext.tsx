import { isAuthApiError, isAuthRetryableFetchError, type AuthError, type Session, type User } from '@supabase/supabase-js';
import type { Href } from 'expo-router';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { supabase } from '@/lib/supabase';

/**
 * Supabase auth state for the whole app (login on demand).
 *
 * Guests have no session at all (no anonymous sign-in). Screens that need an
 * account go through `useRequireAuth()`, which remembers where the guest was
 * going (`pendingHref`) so the app can continue there after sign-in.
 */

export type AuthOutcome =
  | { ok: true }
  /** Sign-up worked, but the project still requires email confirmation. */
  | { ok: false; kind: 'confirm-email'; message: string }
  | { ok: false; kind: 'error'; message: string; field?: 'email' | 'password' };

/** Shown on the auth screen when the session ended without the user signing out. */
export type AuthNotice = 'session-expired' | null;

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  /** False until the saved session has been restored from storage. */
  ready: boolean;
  notice: AuthNotice;
  signIn: (email: string, password: string) => Promise<AuthOutcome>;
  signUp: (email: string, password: string) => Promise<AuthOutcome>;
  signOut: () => Promise<void>;
  /** Where a guest was going when they were asked to sign in. In memory only. */
  pendingHref: Href | null;
  setPendingHref: (href: Href | null) => void;
  /** Synchronous check, safe inside navigation listeners. */
  isSignedIn: () => boolean;
  clearNotice: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Plain-language messages for Supabase Auth errors. */
function describe(error: AuthError): Extract<AuthOutcome, { kind: 'error' }> {
  if (isAuthRetryableFetchError(error)) {
    return { ok: false, kind: 'error', message: 'No connection. Check your internet and try again.' };
  }
  const code = isAuthApiError(error) ? error.code : undefined;
  switch (code) {
    case 'invalid_credentials':
      return { ok: false, kind: 'error', message: 'Email or password is incorrect.' };
    case 'user_already_exists':
    case 'email_exists':
      return {
        ok: false,
        kind: 'error',
        field: 'email',
        message: 'An account with this email already exists. Sign in instead.',
      };
    case 'weak_password':
      return {
        ok: false,
        kind: 'error',
        field: 'password',
        message: error.message || 'Choose a stronger password.',
      };
    case 'email_address_invalid':
    case 'validation_failed':
      return { ok: false, kind: 'error', field: 'email', message: 'Enter a valid email, like name@example.com' };
    case 'email_not_confirmed':
      return { ok: false, kind: 'error', message: 'Confirm your email first, using the link we sent you.' };
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return { ok: false, kind: 'error', message: 'Too many attempts. Try again in a minute.' };
    case 'signup_disabled':
    case 'email_provider_disabled':
      return { ok: false, kind: 'error', message: 'New accounts can’t be created right now.' };
    default:
      return { ok: false, kind: 'error', message: 'Something went wrong. Please try again.' };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState<AuthNotice>(null);
  const [pendingHref, setPendingHref] = useState<Href | null>(null);
  const sessionRef = useRef<Session | null>(null);
  const signingOut = useRef(false);

  useEffect(() => {
    let active = true;

    // Restore the saved session. If it's unreadable or its refresh token is no
    // longer valid, treat the user as signed out.
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) supabase.auth.signOut({ scope: 'local' }).catch(() => {});
        sessionRef.current = error ? null : data.session;
        setSession(sessionRef.current);
      })
      .catch(() => {})
      .finally(() => active && setReady(true));

    // Keep in sync with sign-in, sign-out, token refresh and expiry.
    // (No awaits on other Supabase calls inside this callback.)
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      const hadSession = sessionRef.current !== null;
      sessionRef.current = next;
      setSession(next);
      if (event === 'SIGNED_OUT' && hadSession && !signingOut.current) setNotice('session-expired');
      if (event === 'SIGNED_IN') setNotice(null);
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string): Promise<AuthOutcome> => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return error ? describe(error) : { ok: true };
  }, []);

  const signUp = useCallback(async (email: string, password: string): Promise<AuthOutcome> => {
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
    if (error) return describe(error);
    // With email confirmation on, Supabase hides duplicates: it returns a user
    // with no identities instead of an error.
    if (data.user && data.user.identities?.length === 0) {
      return {
        ok: false,
        kind: 'error',
        field: 'email',
        message: 'An account with this email already exists. Sign in instead.',
      };
    }
    if (!data.session) {
      return { ok: false, kind: 'confirm-email', message: 'Check your email to confirm your account, then sign in.' };
    }
    return { ok: true };
  }, []);

  const signOut = useCallback(async () => {
    signingOut.current = true;
    setPendingHref(null);
    try {
      const { error } = await supabase.auth.signOut();
      // Offline or server error: still end the session on this device.
      if (error) await supabase.auth.signOut({ scope: 'local' });
    } finally {
      signingOut.current = false;
    }
  }, []);

  const isSignedIn = useCallback(() => sessionRef.current !== null, []);
  const clearNotice = useCallback(() => setNotice(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      ready,
      notice,
      signIn,
      signUp,
      signOut,
      pendingHref,
      setPendingHref,
      isSignedIn,
      clearNotice,
    }),
    [session, ready, notice, signIn, signUp, signOut, pendingHref, isSignedIn, clearNotice],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const ctx = use(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
