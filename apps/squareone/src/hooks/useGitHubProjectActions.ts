'use client';

import {
  type GitHubProject,
  useDeleteGitHubProject,
  useUpdateGitHubProject,
} from '@lsst-sqre/gafaelfawr-client';
import { useCallback } from 'react';

import {
  describeGitHubProjectActionFailure,
  toGitHubProjectActionError,
} from '../lib/githubProjects/errors';

export type GitHubProjectActions = {
  /** Disable a project, revoking its outstanding tokens. */
  disableProject: (project: GitHubProject) => Promise<void>;
  /** Enable a disabled project. */
  enableProject: (project: GitHubProject) => Promise<void>;
  /** Delete a project, revoking its outstanding tokens. */
  deleteProject: (project: GitHubProject) => Promise<void>;
};

/**
 * The disable, enable and delete actions on a GitHub project, shaped for
 * `GitHubProjectsTable`'s `onDisableProject`, `onEnableProject` and
 * `onDeleteProject`.
 *
 * Each resolves once Gafaelfawr has made the change, by which time the
 * client hooks have written it into every cached project listing, so a
 * listing shows it without waiting for a refetch. A failure rejects with an
 * `Error` whose message is the sentence to show the admin (see
 * {@link describeGitHubProjectActionFailure}), such as Gafaelfawr's 409 for
 * enabling a project that would overlap another enabled one. A 404, the
 * project deleted in the meantime, rejects with a
 * {@link GitHubProjectGoneError} ({@link toGitHubProjectActionError}), so the
 * table can keep its message readable once the listing, which the client
 * hooks refetch on a 404, has dropped the row.
 *
 * Disabling and enabling send only `enabled`, so nothing else about the
 * project changes.
 *
 * @param repertoireUrl - Repertoire URL for discovering Gafaelfawr
 */
export function useGitHubProjectActions(
  repertoireUrl?: string
): GitHubProjectActions {
  const { updateGitHubProject } = useUpdateGitHubProject(repertoireUrl);
  const { deleteGitHubProject } = useDeleteGitHubProject(repertoireUrl);

  const setEnabled = useCallback(
    async (project: GitHubProject, enabled: boolean) => {
      try {
        await updateGitHubProject(project.id, { enabled });
      } catch (error) {
        throw toGitHubProjectActionError(
          error,
          describeGitHubProjectActionFailure(error)
        );
      }
    },
    [updateGitHubProject]
  );

  const disableProject = useCallback(
    (project: GitHubProject) => setEnabled(project, false),
    [setEnabled]
  );

  const enableProject = useCallback(
    (project: GitHubProject) => setEnabled(project, true),
    [setEnabled]
  );

  const deleteProject = useCallback(
    async (project: GitHubProject) => {
      try {
        await deleteGitHubProject(project.id);
      } catch (error) {
        throw toGitHubProjectActionError(
          error,
          describeGitHubProjectActionFailure(error)
        );
      }
    },
    [deleteGitHubProject]
  );

  return { disableProject, enableProject, deleteProject };
}
