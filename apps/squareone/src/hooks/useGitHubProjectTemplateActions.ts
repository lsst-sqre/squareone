'use client';

import {
  type GitHubProjectTemplate,
  useDeleteGitHubProjectTemplate,
  useUpdateGitHubProjectTemplate,
} from '@lsst-sqre/gafaelfawr-client';
import { useCallback } from 'react';

import { describeGitHubProjectTemplateActionFailure } from '../lib/githubProjects/errors';

export type GitHubProjectTemplateActions = {
  /** Disable a template, so no more projects are provisioned from it. */
  disableTemplate: (template: GitHubProjectTemplate) => Promise<void>;
  /** Enable a disabled template. */
  enableTemplate: (template: GitHubProjectTemplate) => Promise<void>;
  /** Delete a template that no project was provisioned from. */
  deleteTemplate: (template: GitHubProjectTemplate) => Promise<void>;
};

/**
 * The disable, enable and delete actions on a GitHub project template, shaped
 * for `GitHubProjectTemplatesTable`'s `onDisableTemplate`, `onEnableTemplate`
 * and `onDeleteTemplate`, and used by the template's detail page.
 *
 * Each resolves once Gafaelfawr has made the change, by which time the client
 * hooks have written it into the cached template listing and the template's
 * detail entry, so both show it without waiting for a refetch. A failure
 * rejects with an `Error` whose message is the sentence to show the admin
 * (see {@link describeGitHubProjectTemplateActionFailure}), such as
 * Gafaelfawr's 409 refusing to delete a template that projects were
 * provisioned from, with the advice to disable it instead.
 *
 * Disabling and enabling send only `enabled`, so nothing else about the
 * template changes; neither touches the projects already provisioned from it.
 *
 * @param repertoireUrl - Repertoire URL for discovering Gafaelfawr
 */
export function useGitHubProjectTemplateActions(
  repertoireUrl?: string
): GitHubProjectTemplateActions {
  const { updateGitHubProjectTemplate } =
    useUpdateGitHubProjectTemplate(repertoireUrl);
  const { deleteGitHubProjectTemplate } =
    useDeleteGitHubProjectTemplate(repertoireUrl);

  const setEnabled = useCallback(
    async (template: GitHubProjectTemplate, enabled: boolean) => {
      try {
        await updateGitHubProjectTemplate(template.name, { enabled });
      } catch (error) {
        throw new Error(describeGitHubProjectTemplateActionFailure(error));
      }
    },
    [updateGitHubProjectTemplate]
  );

  const disableTemplate = useCallback(
    (template: GitHubProjectTemplate) => setEnabled(template, false),
    [setEnabled]
  );

  const enableTemplate = useCallback(
    (template: GitHubProjectTemplate) => setEnabled(template, true),
    [setEnabled]
  );

  const deleteTemplate = useCallback(
    async (template: GitHubProjectTemplate) => {
      try {
        await deleteGitHubProjectTemplate(template.name);
      } catch (error) {
        throw new Error(describeGitHubProjectTemplateActionFailure(error));
      }
    },
    [deleteGitHubProjectTemplate]
  );

  return { disableTemplate, enableTemplate, deleteTemplate };
}
