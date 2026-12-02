/**
 * Mock of the Gafaelfawr single GitHub project endpoint.
 * GET    /auth/api/v1/github/projects/:projectId  (detail)
 * PATCH  /auth/api/v1/github/projects/:projectId  (update)
 * DELETE /auth/api/v1/github/projects/:projectId  (delete)
 * (rewritten to /api/dev/gafaelfawr/v1/github/projects/:projectId)
 *
 * Backed by the same in-memory store as the collection route. PATCH is a real
 * sparse update: only the fields present change, `null` clears an optional
 * field, `username: null` derives the bot username again, and a change that
 * would overlap another enabled project (including enabling a disabled one)
 * answers 409. DELETE answers 204. An unknown id answers 404 `not_found`, and
 * an id that is not a positive integer 422, as FastAPI does for Gafaelfawr's
 * `project_id` path parameter.
 *
 * This file is only built into the development server (see `next.config.js`
 * `pageExtensions`), so it never reaches the production bundle.
 */

import { NextResponse } from 'next/server';

import { getDevState } from '@/lib/mocks/devstate';
import { parseDevGitHubProjectUpdate } from '@/lib/mocks/githubProjectRules';
import {
  deleteDevGitHubProject,
  getDevGitHubProjectById,
  updateDevGitHubProject,
} from '@/lib/mocks/githubProjectsStore';

import {
  denyUnlessGitHubAdmin,
  devGitHubErrorResponse,
  errorResponse,
  readJsonBody,
} from '../../authz.dev';

type RouteContext = { params: Promise<{ projectId: string }> };

/**
 * Read the project id from the path, or answer the 422 FastAPI sends for a
 * `project_id` that is not an integer of at least 1.
 */
async function projectIdOf(
  params: RouteContext['params']
): Promise<number | NextResponse> {
  const { projectId } = await params;
  if (!/^-?\d+$/.test(projectId)) {
    return errorResponse(
      422,
      'Input should be a valid integer, unable to parse string as an integer',
      'int_parsing',
      ['path', 'project_id']
    );
  }
  const id = Number(projectId);
  if (id < 1) {
    return errorResponse(
      422,
      'Input should be greater than or equal to 1',
      'greater_than_equal',
      ['path', 'project_id']
    );
  }
  return id;
}

/** The 404 Gafaelfawr returns for an unknown project id. */
function projectNotFoundResponse(projectId: number): NextResponse {
  return errorResponse(
    404,
    `GitHub project ${projectId} not found`,
    'not_found'
  );
}

export async function GET(_request: Request, { params }: RouteContext) {
  const denied = denyUnlessGitHubAdmin();
  if (denied) {
    return denied;
  }

  const projectId = await projectIdOf(params);
  if (projectId instanceof NextResponse) {
    return projectId;
  }
  const project = getDevGitHubProjectById(projectId);
  if (!project) {
    return projectNotFoundResponse(projectId);
  }

  return NextResponse.json(project);
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const denied = denyUnlessGitHubAdmin();
  if (denied) {
    return denied;
  }

  const projectId = await projectIdOf(params);
  if (projectId instanceof NextResponse) {
    return projectId;
  }

  try {
    const update = parseDevGitHubProjectUpdate(await readJsonBody(request));
    const project = updateDevGitHubProject(
      projectId,
      update,
      getDevState().username
    );
    if (!project) {
      return projectNotFoundResponse(projectId);
    }
    return NextResponse.json(project);
  } catch (error) {
    return devGitHubErrorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const denied = denyUnlessGitHubAdmin();
  if (denied) {
    return denied;
  }

  const projectId = await projectIdOf(params);
  if (projectId instanceof NextResponse) {
    return projectId;
  }
  if (!deleteDevGitHubProject(projectId)) {
    return projectNotFoundResponse(projectId);
  }

  // Gafaelfawr responds 204 No Content on a successful delete.
  return new Response(null, { status: 204 });
}
