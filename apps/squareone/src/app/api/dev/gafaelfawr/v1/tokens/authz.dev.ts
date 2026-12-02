/**
 * Shared authorization / error helpers for the Gafaelfawr admin token dev
 * mocks (`/auth/api/v1/tokens`).
 *
 * Real Gafaelfawr guards the admin token API with the `admin:token` scope and
 * answers with an `ErrorModel` body (`{ detail: [{ loc, msg, type }] }`) for
 * 401/403/422. These helpers let the mock routes mirror that, so the admin
 * UI's permission path is exercisable from the `/dev` panel by toggling the
 * scope off.
 *
 * These files are only built into the development server (see `next.config.js`
 * `pageExtensions`), so they never reach the production bundle.
 */

import { NextResponse } from 'next/server';

import { getDevState } from '@/lib/mocks/devstate';

/** The scope Gafaelfawr requires for the admin token endpoints. */
export const TOKEN_ADMIN_SCOPE = 'admin:token';

/**
 * Build an `ErrorModel`-shaped response, matching Gafaelfawr's error body.
 *
 * `loc` is omitted for errors about the request as a whole (a 401 or 403),
 * which is how Gafaelfawr reports them.
 */
export function errorResponse(
  status: number,
  msg: string,
  type: string,
  loc?: (string | number)[]
): NextResponse {
  return NextResponse.json(
    { detail: [{ loc: loc ?? null, msg, type }] },
    { status }
  );
}

/**
 * Return a 401/403 response when the dev session may not use the admin token
 * API, or `null` when it may.
 */
export function denyUnlessTokenAdmin(): NextResponse | null {
  const { loggedIn, scopes } = getDevState();
  if (!loggedIn) {
    return errorResponse(401, 'Not authenticated', 'not_authenticated');
  }
  if (!scopes.includes(TOKEN_ADMIN_SCOPE)) {
    return errorResponse(403, 'Permission denied', 'permission_denied');
  }
  return null;
}
