/**
 * Mock of the Gafaelfawr single GitHub project template endpoint.
 * GET    /auth/api/v1/github/project-templates/:name  (detail)
 * PATCH  /auth/api/v1/github/project-templates/:name  (update)
 * DELETE /auth/api/v1/github/project-templates/:name  (delete)
 * (rewritten to /api/dev/gafaelfawr/v1/github/project-templates/:name)
 *
 * Backed by the same in-memory store as the collection route. PATCH is a real
 * sparse update: only the fields present change, `null` clears an optional
 * field, a `name` is ignored (a template's name is immutable), and a new owner
 * list keeps the pinned ids of owners already on the template. DELETE answers
 * 204, or 409 `template_in_use` naming how many projects were provisioned
 * from the template. An unknown name answers 404 `not_found`, and a name that
 * is not a lowercase slug of at most 64 characters 422, as FastAPI does for
 * Gafaelfawr's `name` path parameter. All three need `admin:token`.
 *
 * This file is only built into the development server (see `next.config.js`
 * `pageExtensions`), so it never reaches the production bundle.
 */

import { NextResponse } from 'next/server';

import { getDevState } from '@/lib/mocks/devstate';
import { parseDevGitHubProjectTemplateUpdate } from '@/lib/mocks/githubProjectRules';
import {
  deleteDevGitHubProjectTemplate,
  readDevGitHubProjectTemplate,
  updateDevGitHubProjectTemplate,
} from '@/lib/mocks/githubProjectTemplatesStore';

import {
  denyUnlessGitHubAdmin,
  devGitHubErrorResponse,
  readJsonBody,
  templateNameOf,
} from '../../authz.dev';

type RouteContext = { params: Promise<{ name: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const denied = denyUnlessGitHubAdmin();
  if (denied) {
    return denied;
  }

  const name = await templateNameOf(params);
  if (name instanceof NextResponse) {
    return name;
  }

  try {
    return NextResponse.json(readDevGitHubProjectTemplate(name));
  } catch (error) {
    return devGitHubErrorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const denied = denyUnlessGitHubAdmin();
  if (denied) {
    return denied;
  }

  const name = await templateNameOf(params);
  if (name instanceof NextResponse) {
    return name;
  }

  try {
    const update = parseDevGitHubProjectTemplateUpdate(
      await readJsonBody(request)
    );
    return NextResponse.json(
      updateDevGitHubProjectTemplate(name, update, getDevState().username)
    );
  } catch (error) {
    return devGitHubErrorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const denied = denyUnlessGitHubAdmin();
  if (denied) {
    return denied;
  }

  const name = await templateNameOf(params);
  if (name instanceof NextResponse) {
    return name;
  }

  try {
    deleteDevGitHubProjectTemplate(name);
  } catch (error) {
    return devGitHubErrorResponse(error);
  }

  // Gafaelfawr responds 204 No Content on a successful delete.
  return new Response(null, { status: 204 });
}
