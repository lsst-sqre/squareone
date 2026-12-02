/**
 * Mock of the Gafaelfawr endpoint that provisions a GitHub project from a
 * template.
 * POST /auth/api/v1/github/project-templates/:name/projects
 * (rewritten to /api/dev/gafaelfawr/v1/github/project-templates/:name/projects)
 *
 * Unlike every other GitHub route, this one accepts the narrower
 * `admin:github-oidc-provision` scope as well as `admin:token`. An unknown
 * template answers 404 and a disabled one 409 `template_disabled`. The
 * repository's owner must be one of the template's owners and its name must
 * fully match the template's pattern, case-insensitively, or the answer is 422
 * `repository_not_allowed`. Otherwise the project is created from the
 * template's fields with a derived username and the template recorded, under
 * the projects' usual username and overlap checks, and the answer is 201 with
 * a `Location` header. A repeat for a repository already provisioned from the
 * same template answers 200 with the existing project.
 *
 * This file is only built into the development server (see `next.config.js`
 * `pageExtensions`), so it never reaches the production bundle.
 */

import { NextResponse } from 'next/server';

import { getDevState } from '@/lib/mocks/devstate';
import { parseDevGitHubProjectProvision } from '@/lib/mocks/githubProjectRules';
import { provisionDevGitHubProject } from '@/lib/mocks/githubProjectTemplatesStore';

import {
  denyUnlessGitHubProvisioner,
  devGitHubErrorResponse,
  readJsonBody,
  templateNameOf,
} from '../../../authz.dev';

type RouteContext = { params: Promise<{ name: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  const denied = denyUnlessGitHubProvisioner();
  if (denied) {
    return denied;
  }

  const name = await templateNameOf(params);
  if (name instanceof NextResponse) {
    return name;
  }

  try {
    const provision = parseDevGitHubProjectProvision(
      await readJsonBody(request)
    );
    // The real API attributes the project to the authenticated provisioner;
    // in dev we stand in the active dev-session username.
    const { project, created } = provisionDevGitHubProject(
      name,
      provision,
      getDevState().username
    );
    if (!created) {
      return NextResponse.json(project, { status: 200 });
    }
    return NextResponse.json(project, {
      status: 201,
      headers: { Location: `/auth/api/v1/github/projects/${project.id}` },
    });
  } catch (error) {
    return devGitHubErrorResponse(error);
  }
}
