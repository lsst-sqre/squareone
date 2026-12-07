/**
 * Mock of the Gafaelfawr token change history endpoint.
 * GET /auth/api/v1/users/:username/token-change-history
 * (rewritten to /api/dev/gafaelfawr/v1/users/:username/token-change-history)
 *
 * Returns the history of the user's tokens in the dev token store, so the
 * token history pages and each token's Change History render in `pnpm dev`,
 * a `github` token's entry and its GitHub project link included:
 *
 * - 401 when logged out, and 403 for another user's history unless the
 *   session holds `admin:token`, as in Gafaelfawr;
 * - the `token_type`, `key`, `since`, `until` and `ip_address` filters (an
 *   exact address only), with a 422 for an unknown token type, a key that is
 *   not 22 characters long, or a time that is not a date-time;
 * - the whole history, newest first: `limit` and `cursor` are ignored, so the
 *   reply never carries the pagination headers.
 *
 * The history is derived from the stored tokens by
 * `@/lib/mocks/tokenChangeHistory`: one `create` entry per token.
 *
 * This file is only built into the development server (see `next.config.js`
 * `pageExtensions`), so it never reaches the production bundle.
 */

import { NextResponse } from 'next/server';

import { getDevState } from '@/lib/mocks/devstate';
import {
  listTokenChangeHistory,
  parseTokenChangeHistoryParams,
} from '@/lib/mocks/tokenChangeHistory';
import { getDevUserTokens } from '@/lib/mocks/userTokensStore';
import { forbiddenUnlessSelfOrTokenAdmin } from '../tokens/authz.dev';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ username: string }> }
) {
  const { loggedIn } = getDevState();
  if (!loggedIn) {
    return new Response('Not logged in', { status: 401 });
  }

  const { username } = await params;
  const decodedUsername = decodeURIComponent(username);
  const forbidden = forbiddenUnlessSelfOrTokenAdmin(decodedUsername);
  if (forbidden) {
    return forbidden;
  }

  const { query, errors } = parseTokenChangeHistoryParams(
    new URL(request.url).searchParams
  );
  if (errors.length > 0) {
    return NextResponse.json({ detail: errors }, { status: 422 });
  }

  return NextResponse.json(
    listTokenChangeHistory(getDevUserTokens(decodedUsername), query)
  );
}
