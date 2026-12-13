import {
  type GitHubProjectTemplate,
  mockGitHubProjects,
  mockGitHubProjectTemplates,
} from '@lsst-sqre/gafaelfawr-client';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { GitHubProjectGoneError } from '../../lib/githubProjects/errors';
import { countProjectsByTemplate } from '../../lib/githubProjects/projectCounts';
import GitHubProjectTemplatesTable, {
  type GitHubProjectTemplatesTableProps,
} from './GitHubProjectTemplatesTable';

/**
 * The table with its templates held in local state, standing in for the
 * container that keeps them in the query cache, so a row action that succeeds
 * changes them. The action handlers are still called, so a play function can
 * watch them, and a handler that rejects leaves the templates as they were,
 * unless it rejects with a `GitHubProjectGoneError`: the template is then
 * dropped, as the container's refetch after Gafaelfawr's 404 would drop it.
 */
function StatefulTable(args: GitHubProjectTemplatesTableProps) {
  const { onDisableTemplate, onEnableTemplate, onDeleteTemplate } = args;
  const [templates, setTemplates] = useState(args.templates);

  const setEnabled = (name: string, enabled: boolean) =>
    setTemplates((current) =>
      current.map((template) =>
        template.name === name ? { ...template, enabled } : template
      )
    );

  /** Call `action`, dropping the template if it says the template is gone. */
  const dropIfGone = async (
    template: GitHubProjectTemplate,
    action: (template: GitHubProjectTemplate) => Promise<void>
  ) => {
    try {
      await action(template);
    } catch (error) {
      if (error instanceof GitHubProjectGoneError) {
        setTemplates((current) =>
          current.filter((candidate) => candidate.name !== template.name)
        );
      }
      throw error;
    }
  };

  return (
    <GitHubProjectTemplatesTable
      {...args}
      templates={templates}
      onDisableTemplate={
        onDisableTemplate &&
        (async (template) => {
          await dropIfGone(template, onDisableTemplate);
          setEnabled(template.name, false);
        })
      }
      onEnableTemplate={
        onEnableTemplate &&
        (async (template) => {
          await dropIfGone(template, onEnableTemplate);
          setEnabled(template.name, true);
        })
      }
      onDeleteTemplate={
        onDeleteTemplate &&
        (async (template) => {
          await dropIfGone(template, onDeleteTemplate);
          setTemplates((current) =>
            current.filter((candidate) => candidate.name !== template.name)
          );
        })
      }
    />
  );
}

const meta: Meta<typeof GitHubProjectTemplatesTable> = {
  title: 'Components/GitHubProjectTemplatesTable',
  component: GitHubProjectTemplatesTable,
  parameters: {
    layout: 'padded',
  },
  args: {
    templates: mockGitHubProjectTemplates,
    projectCounts: countProjectsByTemplate(mockGitHubProjects),
  },
  render: (args) => <StatefulTable {...args} />,
  // Run these stories as interaction tests in the `storybook` vitest project.
  tags: ['test'],
};

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The name shown in a row group's first cell: the one lowercase slug there,
 * which the "Disabled" badge beside it is not.
 */
function nameOf(group: HTMLElement): string {
  return (
    within(within(group).getAllByRole('cell')[0]).getByText(/^[a-z0-9-]+$/)
      .textContent ?? ''
  );
}

/** The per-template row groups, in display order. */
function templateGroups(canvasElement: HTMLElement): HTMLElement[] {
  const table = within(canvasElement).getByRole('table');
  return within(table).getAllByRole('rowgroup').slice(1);
}

/** The template names, in display order. */
function listedNames(canvasElement: HTMLElement): string[] {
  return templateGroups(canvasElement).map(nameOf);
}

/** The text of each cell of the primary row of the template named `name`. */
function cellsOf(canvasElement: HTMLElement, name: string): string[] {
  const group = templateGroups(canvasElement).find(
    (candidate) => nameOf(candidate) === name
  );
  if (!group) throw new Error(`No row for ${name}`);
  return within(within(group).getAllByRole('row')[0])
    .getAllByRole('cell')
    .map((cell) => cell.textContent ?? '');
}

/**
 * The loaded listing, sorted by name: each template a primary row of name,
 * owners, workflow, project count and creation time over a detail row of its
 * description, repository pattern and scopes.
 */
export const Loaded: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(listedNames(canvasElement)).toEqual([
      'legacy-docs',
      'technote',
      'times-square',
    ]);

    // The disabled template is badged.
    await expect(canvas.getAllByText('Disabled')).toHaveLength(1);
    await expect(cellsOf(canvasElement, 'legacy-docs')[0]).toContain(
      'Disabled'
    );

    // Owners, shortened workflow, the project count and the creation time.
    await expect(cellsOf(canvasElement, 'technote')).toEqual([
      'technote',
      'lsst-sqre, lsst-dm',
      'lsst-sqre/rubin-sphinx-technote-workflows/ci.yaml',
      '2',
      '2026-09-01 15:00 UTC',
    ]);
    await expect(cellsOf(canvasElement, 'legacy-docs')[2]).toBe('Any workflow');
    // A template with no projects counts zero.
    await expect(cellsOf(canvasElement, 'times-square')[3]).toBe('0');

    // Each count opens the listing of the template's projects.
    await expect(
      canvas.getByRole('link', { name: '2 projects provisioned from technote' })
    ).toHaveAttribute(
      'href',
      '/admin/github-projects/templates/technote/projects'
    );

    // Each name links to the template's page.
    await expect(
      canvas.getByRole('link', { name: 'technote' })
    ).toHaveAttribute('href', '/admin/github-projects/templates/technote');

    // The detail rows: description, repository pattern and scopes.
    await expect(
      canvas.getByText('Notebook deployments to Times Square')
    ).toBeInTheDocument();
    await expect(canvas.getByText('^[a-z]+-[0-9]{3,}$')).toBeInTheDocument();
    await expect(canvas.getAllByText('Any repository name')).toHaveLength(2);
    await expect(
      canvas.getByRole('list', { name: 'technote scopes' })
    ).toBeInTheDocument();
  },
};

/**
 * Sorting works over the whole list, which Gafaelfawr returns in one
 * response: the first click on "Projects" puts the template with the most
 * projects first.
 */
export const SortedByProjects: Story = {
  name: 'Sorted by projects',
  args: {
    projectCounts: new Map([
      ['technote', 4],
      ['legacy-docs', 1],
    ]),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole('button', { name: /projects/i }));

    await expect(
      canvas.getByRole('columnheader', { name: /projects/i })
    ).toHaveAttribute('aria-sort', 'descending');
    await expect(listedNames(canvasElement)).toEqual([
      'technote',
      'legacy-docs',
      'times-square',
    ]);
  },
};

/**
 * The project counts are not known (the projects request is still loading,
 * or failed): the table renders anyway, with the Projects column blank rather
 * than claiming zero.
 */
export const CountsUnknown: Story = {
  name: 'Counts unknown',
  args: {
    projectCounts: undefined,
  },
  play: async ({ canvasElement }) => {
    await expect(listedNames(canvasElement)).toHaveLength(3);
    for (const name of ['legacy-docs', 'technote', 'times-square']) {
      await expect(cellsOf(canvasElement, name)[3]).toBe('');
    }
  },
};

/** An environment with token exchange enabled but no templates yet. */
export const Empty: Story = {
  args: {
    templates: [],
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(
        /no github project templates are defined/i
      )
    ).toBeInTheDocument();
  },
};

/** Every row action, each succeeding, with fresh spies for each story. */
function rowActionArgs() {
  return {
    onDisableTemplate: fn(async (_template: GitHubProjectTemplate) => {}),
    onEnableTemplate: fn(async (_template: GitHubProjectTemplate) => {}),
    onDeleteTemplate: fn(async (_template: GitHubProjectTemplate) => {}),
  };
}

/** The primary row of the template named `name`. */
function rowOf(canvasElement: HTMLElement, name: string): HTMLElement {
  const group = templateGroups(canvasElement).find(
    (candidate) => nameOf(candidate) === name
  );
  if (!group) throw new Error(`No row for ${name}`);
  return within(group).getAllByRole('row')[0];
}

/**
 * Each row ends in an actions menu, reachable from the keyboard: Edit, which
 * opens the template's page, then Disable, which acts at once, since
 * disabling a template only stops new provisioning. The row then shows the
 * template disabled, and the menu offers Enable instead.
 */
export const DisableTemplate: Story = {
  name: 'Disable a template',
  args: rowActionArgs(),
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    // Menus and dialogs are portaled out of the story's canvas.
    const body = within(document.body);

    const trigger = canvas.getByRole('button', {
      name: 'Actions for technote',
    });
    trigger.focus();
    await userEvent.keyboard('{Enter}');
    await expect(
      await body.findByRole('menuitem', { name: 'Edit' })
    ).toHaveAttribute('href', '/admin/github-projects/templates/technote');
    await userEvent.keyboard('{ArrowDown}');
    await expect(body.getByRole('menuitem', { name: 'Disable' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');

    await expect(body.queryByRole('dialog')).toBeNull();
    await expect(args.onDisableTemplate).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'technote' })
    );
    await waitFor(() =>
      expect(
        within(rowOf(canvasElement, 'technote')).getByText('Disabled')
      ).toBeInTheDocument()
    );
    await userEvent.click(trigger);
    await expect(
      await body.findByRole('menuitem', { name: 'Enable' })
    ).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
  },
};

/**
 * A disable or enable that Gafaelfawr refuses is shown in the template's
 * row, which stays as it was, until dismissed.
 */
export const EnableFailure: Story = {
  name: 'Enable failure',
  args: {
    ...rowActionArgs(),
    onEnableTemplate: fn(async (_template: GitHubProjectTemplate) => {
      throw new Error('Gafaelfawr is unavailable');
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);

    await userEvent.click(
      canvas.getByRole('button', { name: 'Actions for legacy-docs' })
    );
    await userEvent.click(
      await body.findByRole('menuitem', { name: 'Enable' })
    );

    await expect(await canvas.findByRole('alert')).toHaveTextContent(
      'Could not enable legacy-docs: Gafaelfawr is unavailable'
    );
    await expect(
      within(rowOf(canvasElement, 'legacy-docs')).getByText('Disabled')
    ).toBeInTheDocument();

    await userEvent.click(canvas.getByRole('button', { name: /dismiss/i }));
    await expect(canvas.queryByRole('alert')).toBeNull();
  },
};

/**
 * Two rows whose disable and enable both fail each show their own failure,
 * and dismissing one leaves the other.
 */
export const TwoStatusFailures: Story = {
  name: 'Two status failures',
  args: {
    ...rowActionArgs(),
    onDisableTemplate: fn(async (_template: GitHubProjectTemplate) => {
      throw new Error('Gafaelfawr is unavailable');
    }),
    onEnableTemplate: fn(async (_template: GitHubProjectTemplate) => {
      throw new Error('Bad Gateway');
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);

    for (const [name, item] of [
      ['technote', 'Disable'],
      ['legacy-docs', 'Enable'],
    ]) {
      await userEvent.click(
        canvas.getByRole('button', { name: `Actions for ${name}` })
      );
      await userEvent.click(await body.findByRole('menuitem', { name: item }));
    }

    await waitFor(() => expect(canvas.getAllByRole('alert')).toHaveLength(2));
    await userEvent.click(
      canvas.getByRole('button', { name: 'Dismiss the failure for technote' })
    );
    await expect(canvas.getByRole('alert')).toHaveTextContent(
      'Could not enable legacy-docs: Bad Gateway'
    );
  },
};

/**
 * A disable of a template another administrator deleted gets Gafaelfawr's
 * 404. The listing's refetch drops the row, and the failure moves above the
 * table, so the admin can still read why the disable failed, until
 * dismissed.
 */
export const DisableDeletedTemplate: Story = {
  name: 'Disable a template deleted elsewhere',
  args: {
    ...rowActionArgs(),
    onDisableTemplate: fn(async (_template: GitHubProjectTemplate) => {
      throw new GitHubProjectGoneError(
        'This GitHub project template no longer exists. It may have been deleted by another administrator.'
      );
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);

    await userEvent.click(
      canvas.getByRole('button', { name: 'Actions for technote' })
    );
    await userEvent.click(
      await body.findByRole('menuitem', { name: 'Disable' })
    );

    await expect(await canvas.findByRole('alert')).toHaveTextContent(
      'Could not disable technote: This GitHub project template no longer exists.'
    );
    await expect(canvas.queryByRole('link', { name: 'technote' })).toBeNull();
  },
};

/**
 * Delete asks for confirmation, naming the template; once confirmed the row
 * is gone and focus moves to the menu of the row now in its place.
 */
export const DeleteTemplate: Story = {
  name: 'Delete a template',
  args: rowActionArgs(),
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);

    await userEvent.click(
      canvas.getByRole('button', { name: 'Actions for legacy-docs' })
    );
    await userEvent.click(
      await body.findByRole('menuitem', { name: 'Delete' })
    );
    const dialog = await body.findByRole('dialog', {
      name: /delete this template/i,
    });
    await expect(dialog).toHaveAccessibleDescription(/legacy-docs/);
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Delete template' })
    );

    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
    await expect(args.onDeleteTemplate).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'legacy-docs' })
    );
    await expect(listedNames(canvasElement)).toEqual([
      'technote',
      'times-square',
    ]);
    await waitFor(() =>
      expect(
        canvas.getByRole('button', { name: 'Actions for technote' })
      ).toHaveFocus()
    );
  },
};

/**
 * Gafaelfawr refuses to delete a template that projects were provisioned
 * from; the refusal, with the advice to disable the template instead, stays
 * in the confirmation, and the row stays.
 */
export const DeleteConflict: Story = {
  name: 'Delete conflict',
  args: {
    ...rowActionArgs(),
    onDeleteTemplate: fn(async (_template: GitHubProjectTemplate) => {
      throw new Error(
        'GitHub project template technote is used by 2 projects and cannot be deleted, disable it instead. To retire the template, disable it: no new projects can then be provisioned from it, and the projects already provisioned from it keep working.'
      );
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);

    await userEvent.click(
      canvas.getByRole('button', { name: 'Actions for technote' })
    );
    await userEvent.click(
      await body.findByRole('menuitem', { name: 'Delete' })
    );
    const dialog = await body.findByRole('dialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Delete template' })
    );

    await expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      /failed to delete the template\. .*used by 2 projects.*to retire the template, disable it/i
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancel' })
    );
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
    await expect(listedNames(canvasElement)).toContain('technote');
  },
};
