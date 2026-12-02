import { mockGitHubProjects } from '@lsst-sqre/gafaelfawr-client';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import GitHubProjectsTable, {
  type GitHubProjectsTableProps,
} from './GitHubProjectsTable';

/**
 * The table with its filter held in local state, standing in for the
 * container that keeps it in the URL, so typing in the box filters the rows.
 * `onFilterChange` is still called, so a play function can watch it.
 */
function StatefulTable(args: GitHubProjectsTableProps) {
  const [filter, setFilter] = useState(args.filter);
  return (
    <GitHubProjectsTable
      {...args}
      filter={filter}
      onFilterChange={(value) => {
        setFilter(value);
        args.onFilterChange(value);
      }}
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
    await expect(canvas.getAllByText('technote')).toHaveLength(2);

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
