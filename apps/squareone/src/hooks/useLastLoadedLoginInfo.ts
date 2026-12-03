'use client';

import type { LoginInfo } from '@lsst-sqre/gafaelfawr-client';
import { useState } from 'react';

import { useLoginInfo } from './useLoginInfo';

/** What {@link useLastLoadedLoginInfo} returns. */
export type UseLastLoadedLoginInfoReturn = {
  /**
   * The signed-in user's login info: the latest, or the last loaded once a
   * later refresh has come back without it. Null until it first loads, and
   * when that first load failed.
   */
  loginInfo: LoginInfo | null;
  /** Whether the first load is in flight. */
  isLoading: boolean;
  /**
   * Whether the latest refresh came back without login info after it had
   * loaded, so `loginInfo` is the last loaded value. The login-info query also
   * holds the CSRF token mutations send, so a submit made meanwhile is refused
   * ("CSRF token not available").
   */
  isRefreshFailed: boolean;
  /** Fetch login info again. */
  refetch: () => void;
};

/**
 * Login info for a page with a form, which needs it to stay put once it has
 * loaded: its scopes are the form's options, and the access check and any
 * prefill come from it.
 *
 * The login-info query ({@link useLoginInfo}) resolves to `null` on any
 * failure, rather than rejecting, since `null` is how it says a session is
 * signed out. A refresh that fails (on window focus once it is 30 seconds
 * old, say) therefore replaces login info with `null`, and a page that tests
 * for it on every render would unmount its form, which comes back empty. This
 * keeps the last loaded login info instead, and says that the refresh failed,
 * so the page can warn above the form with a retry
 * (`GitHubProjectRefreshFailure`). Only a first load that fails leaves
 * `loginInfo` null.
 */
export function useLastLoadedLoginInfo(): UseLastLoadedLoginInfoReturn {
  const { loginInfo: latest, error, isLoading, refetch } = useLoginInfo();

  // Remember each login info that loads, for a later refresh that comes back
  // without it. State set during render, as React suggests for tracking a
  // changing value, skips an effect's extra render with the stale value.
  const [lastLoaded, setLastLoaded] = useState<LoginInfo | null>(latest);
  if (latest !== null && latest !== lastLoaded) {
    setLastLoaded(latest);
  }

  const loginInfo = latest ?? lastLoaded;
  return {
    loginInfo,
    isLoading: isLoading && loginInfo === null,
    isRefreshFailed: loginInfo !== null && (latest === null || error !== null),
    refetch,
  };
}
