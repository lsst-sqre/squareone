import {
  type GitHubProject,
  mockGitHubProjects,
} from '@lsst-sqre/gafaelfawr-client';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import GitHubProjectsTable, {
  type GitHubProjectsTableProps,
} from './GitHubProjectsTable';

/**
 * The table with its filter and projects held in local state, standing in for
 * the container that keeps the filter in the URL and the projects in the
 * query cache, so typing in the box filters the rows and a row action that
 * succeeds changes them. `onFilterChange` and the action handlers are still
 * called, so a play function can watch them, and a handler that rejects
 * leaves the projects as they were.
 */
function StatefulTable(args: GitHubProjectsTableProps) {
  const { onDisableProject, onEnableProject, onDeleteProject } = args;
  const [filter, setFilter] = useState(args.filter);
  const [projects, setProjects] = useState(args.projects);

  const setEnabled = (projectId: number, enabled: boolean) =>
    setProjects((current) =>
      current.map((project) =>
        project.id === projectId ? { ...project, enabled } : project
      )
    );

  return (
    <GitHubProjectsTable
      {...args}
      projects={projects}
      filter={filter}
      onFilterChange={(value) => {
        setFilter(value);
        args.onFilterChange(value);
      }}
      onDisableProject={
        onDisableProject &&
        (async (project) => {
          await onDisableProject(project);
          setEnabled(project.id, false);
        })
      }
      onEnableProject={
        onEnableProject &&
        (async (project) => {
          await onEnableProject(project);
          setEnabled(project.id, true);
        })
      }
      onDeleteProject={
        onDeleteProject &&
        (async (project) => {
          await onDeleteProject(project);
          setProjects((current) =>
            current.filter((candidate) => candidate.id !== project.id)
          );
        })
      }
    />
  );
}

const meta: Meta<typeof GitHubProjectsTable> = {
  title: 'Components/GitHubProjectsTable',
  component: GitHubProjectsTable,
  parameters: {
    layout: 'padded',
  },
  args: {
    projects: mockGitHubProjects,
    filter: '',
    onFilterChange: fn(),
  },
  render: (args) => <StatefulTable {...args} />,
  // Run these stories as interaction tests in the `storybook` vitest project.
  tags: ['test'],
};

export default meta;
type Story = StoryObj<typeof meta>;

/** The `owner/name` of each listed project, in display order. */
function listedRepositories(canvasElement: HTMLElement): string[] {
  const table = within(canvasElement).getByRole('table');
  return within(table)
    .getAllByRole('rowgroup')
    .slice(1)
    .map(
      (group) =>
        within(within(group).getAllByRole('cell')[0]).getByText(
          /^[^/\s]+\/\S+$/
        ).textContent ?? ''
    );
}

/**
 * The loaded listing, sorted by repository: each project a primary row of
 * repository, workflow and creation time over a detail row of its
 * description, scopes and constraints.
 */
export const Loaded: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(listedRepositories(canvasElement)).toEqual([
      'lsst-sqre/old-pipeline',
      'lsst-sqre/phalanx',
      'lsst-sqre/sqr-062',
      'lsst-sqre/sqr-120',
      'lsst/times-square-notebooks',
    ]);
    await expect(canvas.getByText('5 projects')).toBeInTheDocument();

    // Each repository opens its project's page.
    await expect(
      canvas.getByRole('link', { name: 'lsst-sqre/phalanx' })
    ).toHaveAttribute('href', '/admin/github-projects/3');

    // The one disabled project is badged.
    await expect(canvas.getAllByText('Disabled')).toHaveLength(1);

    // Workflows drop their .github/workflows/ directory; an unconstrained
    // project matches any workflow.
    await expect(canvas.getByText('linkcheck.yaml')).toBeInTheDocument();
    await expect(canvas.getByText('Any workflow')).toBeInTheDocument();

    // The detail rows carry the scopes and the constraints that are set.
    await expect(
      canvas.getByRole('list', { name: 'lsst-sqre/sqr-062 scopes' })
    ).toBeInTheDocument();
    await expect(canvas.getByText('No scopes')).toBeInTheDocument();
    await expect(canvas.getByText('production')).toBeInTheDocument();
    await expect(canvas.getByText('refs/heads/main')).toBeInTheDocument();
    // The template a project was provisioned from opens the template's page.
    const templateLinks = canvas.getAllByRole('link', { name: 'technote' });
    await expect(templateLinks).toHaveLength(2);
    await expect(templateLinks[0]).toHaveAttribute(
      'href',
      '/admin/github-projects/templates/technote'
    );

    await expect(canvas.getByText('2026-09-18 16:45 UTC')).toBeInTheDocument();
  },
};

/**
 * Typing in the filter box narrows the rows to the repositories containing
 * the text, ignoring case, and the count says how many are shown.
 */
export const Filtering: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByRole('searchbox', {
      name: /filter by repository/i,
    });

    await userEvent.type(box, 'SQR-');

    await expect(args.onFilterChange).toHaveBeenLastCalledWith('SQR-');
    await expect(listedRepositories(canvasElement)).toEqual([
      'lsst-sqre/sqr-062',
      'lsst-sqre/sqr-120',
    ]);
    await expect(
      canvas.getByText('Showing 2 of 5 projects')
    ).toBeInTheDocument();

    await userEvent.clear(box);
    await expect(listedRepositories(canvasElement)).toHaveLength(5);
    await expect(canvas.getByText('5 projects')).toBeInTheDocument();
  },
};

/** A filter, from a shared `?q=` URL, that matches no repository. */
export const NoMatch: Story = {
  name: 'No match',
  args: {
    filter: 'no-such-repo',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.getByText('No projects match “no-such-repo”.')
    ).toBeInTheDocument();
    await expect(
      canvas.getByText('Showing 0 of 5 projects')
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole('searchbox', { name: /filter by repository/i })
    ).toHaveValue('no-such-repo');
  },
};

/**
 * Sorting works over the whole list, which Gafaelfawr returns in one
 * response: the first click on "Created" puts the newest project first.
 */
export const SortedByCreated: Story = {
  name: 'Sorted by created',
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole('button', { name: /created/i }));

    await expect(
      canvas.getByRole('columnheader', { name: /created/i })
    ).toHaveAttribute('aria-sort', 'descending');
    await expect(listedRepositories(canvasElement)[0]).toBe(
      'lsst/times-square-notebooks'
    );
  },
};

/**
 * An environment with token exchange enabled but no projects yet: the empty
 * state, without a filter box that would have nothing to filter.
 */
export const Empty: Story = {
  args: {
    projects: [],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.getByText(/no github projects are registered/i)
    ).toBeInTheDocument();
    await expect(
      canvas.queryByRole('searchbox', { name: /filter by repository/i })
    ).not.toBeInTheDocument();
  },
};

/**
 * One template's listing before any project was provisioned from it: the
 * container's own empty message in place of the environment-wide one.
 */
export const EmptyTemplate: Story = {
  name: 'Empty template',
  args: {
    projects: [],
    emptyMessage: 'No projects have been provisioned from technote yet.',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.getByText('No projects have been provisioned from technote yet.')
    ).toBeInTheDocument();
    await expect(
      canvas.queryByText(/no github projects are registered/i)
    ).not.toBeInTheDocument();
  },
};

/** Every row action, each succeeding, with fresh spies for each story. */
function rowActionArgs() {
  return {
    onDisableProject: fn(async (_project: GitHubProject) => {}),
    onEnableProject: fn(async (_project: GitHubProject) => {}),
    onDeleteProject: fn(async (_project: GitHubProject) => {}),
  };
}

/** The primary row of `repository`. */
function rowOf(canvasElement: HTMLElement, repository: string): HTMLElement {
  const table = within(canvasElement).getByRole('table');
  const group = within(table)
    .getAllByRole('rowgroup')
    .slice(1)
    .find((candidate) => within(candidate).queryByText(repository));
  if (!group) throw new Error(`No row for ${repository}`);
  return within(group).getAllByRole('row')[0];
}

/**
 * Each row ends in an actions menu, reachable from the keyboard: Edit, which
 * opens the project's page, then Disable, which for an enabled project asks
 * for confirmation, naming the repository and the
 * token revocation, and once confirmed the row shows the project disabled and
 * the menu offers Enable instead.
 */
export const DisableProject: Story = {
  name: 'Disable a project',
  args: rowActionArgs(),
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    // Menus and dialogs are portaled out of the story's canvas.
    const body = within(document.body);

    canvas
      .getByRole('button', { name: 'Actions for lsst-sqre/sqr-120' })
      .focus();
    await userEvent.keyboard('{Enter}');
    await expect(
      await body.findByRole('menuitem', { name: 'Edit' })
    ).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect(body.getByRole('menuitem', { name: 'Disable' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');

    const dialog = await body.findByRole('dialog', {
      name: /disable this project/i,
    });
    await expect(dialog).toHaveAccessibleDescription(
      /lsst-sqre\/sqr-120.*outstanding tokens are revoked/
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Disable project' })
    );

    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
    await expect(args.onDisableProject).toHaveBeenCalledWith(
      expect.objectContaining({ repository: 'lsst-sqre/sqr-120' })
    );
    await expect(
      within(rowOf(canvasElement, 'lsst-sqre/sqr-120')).getByText('Disabled')
    ).toBeInTheDocument();
    // Focus is back on the row's menu, which now offers Enable.
    const trigger = canvas.getByRole('button', {
      name: 'Actions for lsst-sqre/sqr-120',
    });
    await waitFor(() => expect(trigger).toHaveFocus());
    await userEvent.click(trigger);
    await expect(
      await body.findByRole('menuitem', { name: 'Enable' })
    ).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
  },
};

/** Cancelling a confirmation changes nothing. */
export const CancelDisable: Story = {
  name: 'Cancel disabling a project',
  args: rowActionArgs(),
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);

    await userEvent.click(
      canvas.getByRole('button', { name: 'Actions for lsst-sqre/sqr-120' })
    );
    await userEvent.click(
      await body.findByRole('menuitem', { name: 'Disable' })
    );
    const dialog = await body.findByRole('dialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancel' })
    );

    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
    await expect(args.onDisableProject).not.toHaveBeenCalled();
    await expect(canvas.getAllByText('Disabled')).toHaveLength(1);
  },
};

/** Enable acts at once, without a confirmation. */
export const EnableProject: Story = {
  name: 'Enable a project',
  args: rowActionArgs(),
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);

    await userEvent.click(
      canvas.getByRole('button', { name: 'Actions for lsst-sqre/old-pipeline' })
    );
    await userEvent.click(
      await body.findByRole('menuitem', { name: 'Enable' })
    );

    await expect(body.queryByRole('dialog')).toBeNull();
    await expect(args.onEnableProject).toHaveBeenCalledWith(
      expect.objectContaining({ repository: 'lsst-sqre/old-pipeline' })
    );
    await waitFor(() =>
      expect(canvas.queryByText('Disabled')).not.toBeInTheDocument()
    );
  },
};

/**
 * An enable that Gafaelfawr refuses, as it does when the project would
 * overlap another enabled one, is shown in the project's row, which stays
 * disabled, until dismissed.
 */
export const EnableConflict: Story = {
  name: 'Enable conflict',
  args: {
    ...rowActionArgs(),
    onEnableProject: fn(async (_project: GitHubProject) => {
      throw new Error(
        'Constraints overlap GitHub project 9 for lsst-sqre/old-pipeline'
      );
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);

    await userEvent.click(
      canvas.getByRole('button', { name: 'Actions for lsst-sqre/old-pipeline' })
    );
    await userEvent.click(
      await body.findByRole('menuitem', { name: 'Enable' })
    );

    await expect(await canvas.findByRole('alert')).toHaveTextContent(
      'Could not enable lsst-sqre/old-pipeline: Constraints overlap GitHub project 9 for lsst-sqre/old-pipeline'
    );
    await expect(
      within(rowOf(canvasElement, 'lsst-sqre/old-pipeline')).getByText(
        'Disabled'
      )
    ).toBeInTheDocument();

    await userEvent.click(canvas.getByRole('button', { name: /dismiss/i }));
    await expect(canvas.queryByRole('alert')).toBeNull();
  },
};

/**
 * Delete asks for confirmation; once confirmed the row is gone, the count
 * says so, and focus moves to the menu of the row now in its place.
 */
export const DeleteProject: Story = {
  name: 'Delete a project',
  args: rowActionArgs(),
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);

    await userEvent.click(
      canvas.getByRole('button', { name: 'Actions for lsst-sqre/phalanx' })
    );
    await userEvent.click(
      await body.findByRole('menuitem', { name: 'Delete' })
    );
    const dialog = await body.findByRole('dialog', {
      name: /delete this project/i,
    });
    await expect(dialog).toHaveAccessibleDescription(/lsst-sqre\/phalanx/);
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Delete project' })
    );

    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
    await expect(args.onDeleteProject).toHaveBeenCalledWith(
      expect.objectContaining({ repository: 'lsst-sqre/phalanx' })
    );
    await expect(listedRepositories(canvasElement)).not.toContain(
      'lsst-sqre/phalanx'
    );
    await expect(canvas.getByText('4 projects')).toBeInTheDocument();
    await waitFor(() =>
      expect(
        canvas.getByRole('button', { name: 'Actions for lsst-sqre/sqr-062' })
      ).toHaveFocus()
    );
  },
};

/**
 * A delete that fails stays in its confirmation, which can be retried or
 * cancelled, and the row stays.
 */
export const DeleteFailure: Story = {
  name: 'Delete failure',
  args: {
    ...rowActionArgs(),
    onDeleteProject: fn(async (_project: GitHubProject) => {
      throw new Error('Gafaelfawr is unavailable');
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);

    await userEvent.click(
      canvas.getByRole('button', { name: 'Actions for lsst-sqre/phalanx' })
    );
    await userEvent.click(
      await body.findByRole('menuitem', { name: 'Delete' })
    );
    const dialog = await body.findByRole('dialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Delete project' })
    );

    await expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Failed to delete the project. Gafaelfawr is unavailable'
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancel' })
    );
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
    await expect(listedRepositories(canvasElement)).toContain(
      'lsst-sqre/phalanx'
    );
  },
};

/**
 * The loaded listing in dark mode, so the table's adaptive
 * `--rsd-component-*` tokens stay verifiable there too.
 */
export const Dark: Story = {
  // Pins the theme global to dark, which in docs mode would flip the shared
  // <html data-theme> for every story on the page; keep it out of autodocs.
  tags: ['!autodocs'],
  globals: {
    theme: 'dark',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText('lsst-sqre/phalanx')).toBeInTheDocument();
  },
};
