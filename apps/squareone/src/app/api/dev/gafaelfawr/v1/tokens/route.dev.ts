/**
 * Mock of the Gafaelfawr admin token listing.
 * GET /auth/api/v1/tokens
 * (rewritten to /api/dev/gafaelfawr/v1/tokens)
 *
 * Lists the tokens of every user in the dev token store — the seeded bot
 * service tokens plus the tokens of the personas used so far — the way the
 * handler added in lsst-sqre/gafaelfawr#1540 does, so `useAdminTokens()` and
 * the `/admin/service-tokens` list work without a live Gafaelfawr:
 *
 * - 401 when logged out and 403 without `admin:token`;
 * - the `token_type`, `username`, `username_prefix`, and repeated `scope`
 *   filters (a 422 `conflicting_filters` when both username filters are
 *   given);
 * - `sort` (`created` by default, or `username`) and `order` (`desc` by
 *   default, or `asc`) with Gafaelfawr's tie-breaks;
 * - `limit` / `cursor` keyset pagination, with `Link` and `X-Total-Count`
 *   headers sent only when a `limit` or `cursor` is given (a 422
 *   `invalid_cursor` for a cursor from another sort field or order).
 *
 * The listing logic lives in `@/lib/mocks/adminTokenListing`.
 *
 * This file is only built into the development server (see `next.config.js`
 * `pageExtensions`), so it never reaches the production bundle.
 */

import type { TokenInfo } from '@lsst-sqre/gafaelfawr-client';
import { NextResponse } from 'next/server';

import {
  ADMIN_TOKENS_PATH,
  AdminTokenListError,
  type AdminTokenListResult,
  buildLinkHeader,
  listAdminTokens,
  parseAdminTokenListParams,
} from '@/lib/mocks/adminTokenListing';
import { getAllDevTokens } from '@/lib/mocks/userTokensStore';

import { denyUnlessTokenAdmin, errorResponse } from './authz.dev';

/**
 * Drop the unset fields of a token, as Gafaelfawr does for this route
 * (`response_model_exclude_none`): an unnamed, non-expiring service token has
 * no `token_name` or `expires` at all.
 */
function withoutNulls(token: TokenInfo): Partial<TokenInfo> {
  return Object.fromEntries(
    Object.entries(token).filter(([, value]) => value !== null)
  );
}

export async function GET(request: Request) {
  const denied = denyUnlessTokenAdmin();
  if (denied) {
    return denied;
  }

  const url = new URL(request.url);
  const { query, errors } = parseAdminTokenListParams(url.searchParams);
  if (errors.length > 0) {
    return NextResponse.json({ detail: errors }, { status: 422 });
  }

  let result: AdminTokenListResult;
  try {
    result = listAdminTokens(getAllDevTokens(), query);
  } catch (error) {
    if (error instanceof AdminTokenListError) {
      return errorResponse(422, error.message, error.type, error.loc);
    }
    throw error;
  }

  const headers = new Headers();
  if (query.limit !== undefined || query.cursor !== undefined) {
    // Link to the public path the client called, not the rewritten mock path.
    const currentUrl = new URL(`${ADMIN_TOKENS_PATH}${url.search}`, url.origin);
    headers.set('Link', buildLinkHeader(currentUrl, result));
    headers.set('X-Total-Count', String(result.totalCount));
  }
  return NextResponse.json(result.tokens.map(withoutNulls), { headers });
}
