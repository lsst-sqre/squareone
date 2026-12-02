/**
 * Mock of the Gafaelfawr GitHub project collection endpoint.
 * GET  /auth/api/v1/github/projects  (list)
 * POST /auth/api/v1/github/projects  (create)
 * (rewritten to /api/dev/gafaelfawr/v1/github/projects)
 *
 * GET returns the in-memory dev store as an array of `GitHubProject`, ordered
 * by id, narrowed by the exact-match filters `repository` (case-insensitive),
 * `username`, `template` and `requested_by`. Like Gafaelfawr, there is no
 * pagination. POST registers a project directly and answers 201 with the
 * stored project and a `Location` header. Gafaelfawr's rules apply: the bot
 * username is derived as `bot-gh-<owner>-<repo>` when none is given, the
 * repository's ids are pinned (fake but stable), `max_lifetime` is taken as
 * seconds or ISO 8601 and returned as ISO 8601, and the 409s and 422s
 * (`github_project_overlap`, `duplicate_username`, `invalid_scopes`,
 * `invalid_max_lifetime`, `unknown_repository` for
 * `DEV_UNKNOWN_GITHUB_REPOSITORY`) answer with the same error types.
 *
 * This file is only built into the development server (see `next.config.js`
 * `pageExtensions`), so it never reaches the production bundle.
 */

import { NextResponse } from 'next/server';

import { getDevState } from '@/lib/mocks/devstate';
import { parseDevGitHubProjectCreate } from '@/lib/mocks/githubProjectRules';
import {
  addDevGitHubProject,
  getDevGitHubProjects,
} from '@/lib/mocks/githubProjectsStore';

import {
  denyUnlessGitHubAdmin,
  devGitHubErrorResponse,
  readJsonBody,
} from '../authz.dev';

export async function GET(request: Request) {
  const denied = denyUnlessGitHubAdmin();
  if (denied) {
    return denied;
  }

  const params = new URL(request.url).searchParams;
  return NextResponse.json(
    getDevGitHubProjects({
      repository: params.get('repository'),
      username: params.get('username'),
      template: params.get('template'),
      requestedBy: params.get('requested_by'),
    })
  );
}

export async function POST(request: Request) {
  const denied = denyUnlessGitHubAdmin();
  if (denied) {
    return denied;
  }

  try {
    const create = parseDevGitHubProjectCreate(await readJsonBody(request));
    // The real API attributes the project to the authenticated admin; in dev
    // we stand in the active dev-session username.
    const project = addDevGitHubProject(create, getDevState().username);
    return NextResponse.json(project, {
      status: 201,
      headers: { Location: `/auth/api/v1/github/projects/${project.id}` },
    });
  } catch (error) {
    return devGitHubErrorResponse(error);
  }
}
