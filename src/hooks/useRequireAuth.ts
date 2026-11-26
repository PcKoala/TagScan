import { router, type Href } from 'expo-router';
import { useCallback } from 'react';
import { useAuth } from '@/state/AuthContext';

/** Why the sign-in screen opened. It picks the line shown under the title. */
export type AuthReason = 'scan' | 'history' | 'saved' | 'result' | 'profile';

/**
 * Login on demand.
 *
 *   requireAuth(href, reason)  signed in → go to href. Guest → open the sign-in
 *                              modal and continue to href after sign-in.
 *   openAuth(reason, mode)     open the sign-in modal without a destination
 *                              (the user stays where they are afterwards).
 *
 * This is for UX only. The real protection is Stack.Protected (routes) and the
 * database: guests run as `anon`, which can't read or call anything.
 */
export function useRequireAuth() {
  const { session, setPendingHref } = useAuth();

  const openAuth = useCallback(
    (reason: AuthReason, mode: 'sign-in' | 'sign-up' = 'sign-in') => {
      setPendingHref(null); // never carry an old destination over
      router.push({ pathname: '/auth', params: { reason, mode } });
    },
    [setPendingHref],
  );

  const requireAuth = useCallback(
    (href: Href, reason: AuthReason) => {
      if (session) {
        router.push(href);
        return;
      }
      setPendingHref(href);
      router.push({ pathname: '/auth', params: { reason, mode: 'sign-in' } });
    },
    [session, setPendingHref],
  );

  return { requireAuth, openAuth, signedIn: !!session };
}
