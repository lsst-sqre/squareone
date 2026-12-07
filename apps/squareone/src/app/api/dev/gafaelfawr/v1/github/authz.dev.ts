/**
 * Shared authorization, request and error helpers for the Gafaelfawr GitHub
 * Actions token exchange dev mocks (`/auth/api/v1/github/*`).
 *
 * Real Gafaelfawr guards the GitHub project and template routes with the
 * `admin:token` scope (the provisioning route also accepts
 * `admin:github-oidc-provision`) and answers with an `ErrorModel` body
 * (`{ detail: [{ loc, msg, type }] }`) for 401/403/404/409/422. These helpers
 * let the mock routes mirror that, so the admin UI's permission path is
 * exercisable from the `/dev` panel by toggling the scopes, validate the
 * template `name` path parameter as FastAPI does, and turn the dev stores'
 * `DevGitHubApiError`s into the same bodies Gafaelfawr sends.
 *
 * These files are only built into the development server (see `next.config.js`
 * `pageExtensions`), so they never reach the production bundle.
 */

import { GITHUB_PROJECT_TEMPLATE_NAME_PATTERN } from '@lsst-sqre/gafaelfawr-client';
import { NextResponse } from 'next/server';

import { getDevState } from '@/lib/mocks/devstate';
import { DevGitHubApiError } from '@/lib/mocks/githubProjectRules';

/** The scope Gafaelfawr requires for every GitHub project route. */
export const GITHUB_ADMIN_SCOPE = 'admin:token';

/**
 * The narrower scope a provisioner such as Templatebot holds: it is accepted,
 * besides `admin:token`, by the provisioning route alone.
 */
export const GITHUB_PROVISION_SCOPE = 'admin:github-oidc-provision';

/**
 * Build an `ErrorModel`-shaped response, matching Gafaelfawr's error body.
 *
 * `loc` is null for errors about the request as a whole (a 403, a missing
 * project), which is how Gafaelfawr reports them.
 */
export function errorResponse(
  status: number,
  msg: string,
  type: string,
  loc?: (string | number)[] | null
): NextResponse {
  return NextResponse.json(
    { detail: [{ loc: loc ?? null, msg, type }] },
    { status }
  );
}

/**
 * Return a 401/403 response when the dev session may not use the GitHub
 * project routes, or `null` when it may.
 */
export function denyUnlessGitHubAdmin(): NextResponse | null {
  const { loggedIn, scopes } = getDevState();
  if (!loggedIn) {
    return errorResponse(401, 'Not authenticated', 'not_authenticated');
  }
  if (!scopes.includes(GITHUB_ADMIN_SCOPE)) {
    return errorResponse(
      403,
      `Token does not have required scope ${GITHUB_ADMIN_SCOPE}`,
      'permission_denied'
    );
  }
  return null;
}

/**
 * Return a 401/403 response when the dev session may not provision a project
 * from a template, or `null` when it may: either `admin:token` or
 * {@link GITHUB_PROVISION_SCOPE} will do. The 403 carries the message
 * Gafaelfawr's `_check_provisioning_authorization` sends.
 */
export function denyUnlessGitHubProvisioner(): NextResponse | null {
  const { loggedIn, scopes } = getDevState();
  if (!loggedIn) {
    return errorResponse(401, 'Not authenticated', 'not_authenticated');
  }
  if (
    !scopes.includes(GITHUB_ADMIN_SCOPE) &&
    !scopes.includes(GITHUB_PROVISION_SCOPE)
  ) {
    return errorResponse(
      403,
      `Missing required ${GITHUB_ADMIN_SCOPE} or ${GITHUB_PROVISION_SCOPE} scope`,
      'permission_denied'
    );
  }
  return null;
}

/** Gafaelfawr's limit on a template name, as for its `name` path parameter. */
const TEMPLATE_NAME_MAX_LENGTH = 64;

/**
 * Read a template name from the path, or answer the 422 FastAPI sends when it
 * breaks the `name` path parameter's constraints (at most 64 characters, a
 * lowercase slug).
 */
export async function templateNameOf(
  params: Promise<{ name: string }>
): Promise<string | NextResponse> {
  const { name } = await params;
  if (name.length > TEMPLATE_NAME_MAX_LENGTH) {
    return errorResponse(
      422,
      `String should have at most ${TEMPLATE_NAME_MAX_LENGTH} characters`,
      'string_too_long',
      ['path', 'name']
    );
  }
  if (!GITHUB_PROJECT_TEMPLATE_NAME_PATTERN.test(name)) {
    return errorResponse(
      422,
      `String should match pattern '${GITHUB_PROJECT_TEMPLATE_NAME_PATTERN.source}'`,
      'string_pattern_mismatch',
      ['path', 'name']
    );
  }
  return name;
}

/**
 * Read a JSON request body, throwing Gafaelfawr's 422 for one that does not
 * parse rather than letting `request.json()` turn into a 500.
 */
export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new DevGitHubApiError(422, 'json_invalid', 'Invalid JSON body', [
      'body',
    ]);
  }
}

/**
 * Answer a `DevGitHubApiError` thrown by the dev store or its rules with the
 * `ErrorModel` response Gafaelfawr would send. Anything else is a bug in the
 * mock and is rethrown.
 */
export function devGitHubErrorResponse(error: unknown): NextResponse {
  if (error instanceof DevGitHubApiError) {
    return errorResponse(error.status, error.message, error.type, error.loc);
  }
  throw error;
}
