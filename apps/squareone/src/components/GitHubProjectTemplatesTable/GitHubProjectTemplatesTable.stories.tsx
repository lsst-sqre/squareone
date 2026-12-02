import {
  mockGitHubProjects,
  mockGitHubProjectTemplates,
} from '@lsst-sqre/gafaelfawr-client';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, userEvent, within } from 'storybook/test';

import { countProjectsByTemplate } from '../../lib/githubProjects/projectCounts';
import GitHubProjectTemplatesTable from './GitHubProjectTemplatesTable';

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
