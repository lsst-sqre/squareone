/**
 * Mock of the Gafaelfawr GitHub project template collection endpoint.
 * GET  /auth/api/v1/github/project-templates  (list)
 * POST /auth/api/v1/github/project-templates  (create)
 * (rewritten to /api/dev/gafaelfawr/v1/github/project-templates)
 *
 * GET returns the in-memory dev store as an array of `GitHubProjectTemplate`,
 * ordered by name, with no filters or pagination, as in Gafaelfawr. POST
 * creates a template and answers 201 with it and a `Location` header. Owners
 * are sent as bare names and returned as `{ name, id }` with fake but stable
 * ids; `DEV_UNKNOWN_GITHUB_OWNER` answers 422 `unknown_owner`. A name already
 * in use answers 409 `duplicate_template`, and the scope and lifetime rules
 * are those of the project routes (`invalid_scopes`, `invalid_max_lifetime`).
 * Both need `admin:token`.
 *
 * This file is only built into the development server (see `next.config.js`
 * `pageExtensions`), so it never reaches the production bundle.
 */

import { NextResponse } from 'next/server';

import { getDevState } from '@/lib/mocks/devstate';
import { parseDevGitHubProjectTemplateCreate } from '@/lib/mocks/githubProjectRules';
import {
  addDevGitHubProjectTemplate,
  getDevGitHubProjectTemplates,
} from '@/lib/mocks/githubProjectTemplatesStore';

import {
  denyUnlessGitHubAdmin,
  devGitHubErrorResponse,
  readJsonBody,
} from '../authz.dev';

export async function GET() {
  const denied = denyUnlessGitHubAdmin();
  if (denied) {
    return denied;
  }

  return NextResponse.json(getDevGitHubProjectTemplates());
}

export async function POST(request: Request) {
  const denied = denyUnlessGitHubAdmin();
  if (denied) {
    return denied;
  }

  try {
    const create = parseDevGitHubProjectTemplateCreate(
      await readJsonBody(request)
    );
    // The real API attributes the template to the authenticated admin; in dev
    // we stand in the active dev-session username.
    const template = addDevGitHubProjectTemplate(
      create,
      getDevState().username
    );
    return NextResponse.json(template, {
      status: 201,
      headers: {
        Location: `/auth/api/v1/github/project-templates/${template.name}`,
      },
    });
  } catch (error) {
    return devGitHubErrorResponse(error);
  }
}
