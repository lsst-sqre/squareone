import {
  type GitHubProject,
  mockGitHubProjects,
} from '@lsst-sqre/gafaelfawr-client';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, test, vi } from 'vitest';

import { GitHubProjectGoneError } from '../../lib/githubProjects/errors';
import GitHubProjectsTable, {
  type GitHubProjectsTableProps,
} from './GitHubProjectsTable';

/** The mock project with this id. */
function project(id: number): GitHubProject {
  const found = mockGitHubProjects.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`No mock GitHub project ${id}`);
  return found;
}

function renderTable(props: Partial<GitHubProjectsTableProps> = {}) {
  const onFilterChange = vi.fn();
  render(
    <GitHubProjectsTable
      projects={mockGitHubProjects}
      filter=""
      onFilterChange={onFilterChange}
      {...props}
    />
  );
  return { onFilterChange };
}

/** The table's primary rows (one per project), skipping the header row. */
function primaryRows(): HTMLElement[] {
  const table = screen.getByRole('table');
  // Each project is its own <tbody> of a primary row over a detail row.
  return within(table)
    .getAllByRole('rowgroup')
    .slice(1)
    .map((group) => within(group).getAllByRole('row')[0]);
}

/** The `owner/name` of each listed project, in display order. */
function listedRepositories(): string[] {
  return primaryRows().map(
    (row) =>
      within(within(row).getAllByRole('cell')[0]).getByText(/^[^/\s]+\/\S+$/)
        .textContent ?? ''
  );
}

/** The detail row beneath the primary row of `repository`. */
function detailRowOf(repository: string): HTMLElement {
  const table = screen.getByRole('table');
  const group = within(table)
    .getAllByRole('rowgroup')
    .slice(1)
    .find((candidate) => within(candidate).queryByText(repository));
  if (!group) throw new Error(`No row for ${repository}`);
  return within(group).getAllByRole('row')[1];
}

describe('GitHubProjectsTable', () => {
  test('columns are the repository, its workflow and when it was created', () => {
    renderTable();

    expect(
      within(screen.getByRole('table'))
        .getAllByRole('columnheader')
        .map((header) => header.textContent)
    ).toEqual(['Repository', 'Workflow', 'Created']);
  });

  test('sorts by repository, ascending, by default', () => {
    // Hand the projects over in an order that is not the sorted one.
    renderTable({ projects: [...mockGitHubProjects].reverse() });

    expect(listedRepositories()).toEqual([
      'lsst-sqre/old-pipeline',
      'lsst-sqre/phalanx',
      'lsst-sqre/sqr-062',
      'lsst-sqre/sqr-120',
      'lsst/times-square-notebooks',
    ]);
    expect(
      screen.getByRole('columnheader', { name: /repository/i })
    ).toHaveAttribute('aria-sort', 'ascending');
  });

  test('marks a disabled project with a Disabled badge', () => {
    renderTable();

    const [disabledRow] = primaryRows();
    expect(
      within(disabledRow).getByText('lsst-sqre/old-pipeline')
    ).toBeVisible();
    expect(within(disabledRow).getByText('Disabled')).toBeInTheDocument();
    // Only the one disabled project carries the badge.
    expect(screen.getAllByText('Disabled')).toHaveLength(1);
  });

  test('links each repository to its project page', () => {
    renderTable();

    expect(
      screen.getByRole('link', { name: 'lsst-sqre/phalanx' })
    ).toHaveAttribute('href', '/admin/github-projects/3');
    expect(
      screen.getByRole('link', { name: 'lsst/times-square-notebooks' })
    ).toHaveAttribute('href', '/admin/github-projects/5');
  });

  test('shows the workflow without its .github/workflows/ directory', () => {
    renderTable();

    expect(screen.getByText('linkcheck.yaml')).toBeInTheDocument();
    expect(
      screen.getAllByText('lsst-sqre/rubin-sphinx-technote-workflows/ci.yaml')
    ).toHaveLength(2);
    expect(screen.queryByText(/\.github\/workflows/)).not.toBeInTheDocument();
  });

  test('says "Any workflow" for a project without a workflow constraint', () => {
    renderTable({ projects: [project(4)] });

    expect(screen.getByText('Any workflow')).toBeInTheDocument();
  });

  test('formats the creation time as a stable UTC timestamp', () => {
    renderTable({ projects: [project(3)] });

    expect(screen.getByText('2026-09-18 16:45 UTC')).toBeInTheDocument();
  });

  test('lists the project scopes as badges in the detail row', () => {
    renderTable();

    const detail = detailRowOf('lsst-sqre/sqr-062');
    const scopes = within(detail).getByRole('list', {
      name: 'lsst-sqre/sqr-062 scopes',
    });
    expect(
      within(scopes)
        .getAllByRole('listitem')
        .map((item) => item.textContent)
    ).toEqual(['write:docverse', 'exec:linkcheck']);
  });

  test('says "No scopes" for a project that grants none', () => {
    renderTable();

    expect(
      within(detailRowOf('lsst/times-square-notebooks')).getByText('No scopes')
    ).toBeInTheDocument();
  });

  test('shows the environment, ref and template constraints when set', () => {
    renderTable();

    const notebooks = within(detailRowOf('lsst/times-square-notebooks'));
    expect(notebooks.getByText('Environment')).toBeInTheDocument();
    expect(notebooks.getByText('production')).toBeInTheDocument();

    const phalanx = within(detailRowOf('lsst-sqre/phalanx'));
    expect(phalanx.getByText('Ref')).toBeInTheDocument();
    expect(phalanx.getByText('refs/heads/main')).toBeInTheDocument();

    const technote = within(detailRowOf('lsst-sqre/sqr-120'));
    expect(technote.getByText('Template')).toBeInTheDocument();
    expect(technote.getByText('technote')).toBeInTheDocument();
  });

  test('links the template a project was provisioned from to its page', () => {
    renderTable();

    expect(
      within(detailRowOf('lsst-sqre/sqr-120')).getByRole('link', {
        name: 'technote',
      })
    ).toHaveAttribute('href', '/admin/github-projects/templates/technote');
  });

  test('leaves out the constraints a project does not set', () => {
    renderTable();

    const detail = within(detailRowOf('lsst-sqre/sqr-062'));
    expect(detail.queryByText('Environment')).not.toBeInTheDocument();
    expect(detail.queryByText('Ref')).not.toBeInTheDocument();
  });

  test('shows the description when there is one', () => {
    renderTable();

    expect(
      within(detailRowOf('lsst-sqre/phalanx')).getByText(
        'Nightly link checks for the Phalanx docs'
      )
    ).toBeInTheDocument();
  });

  test('shows only the projects whose repository contains the filter', () => {
    renderTable({ filter: 'SQR-' });

    expect(listedRepositories()).toEqual([
      'lsst-sqre/sqr-062',
      'lsst-sqre/sqr-120',
    ]);
  });

  test('says how many projects the filter shows out of the total', () => {
    renderTable({ filter: 'sqr-' });

    expect(screen.getByText('Showing 2 of 5 projects')).toBeInTheDocument();
  });

  test('gives the total when nothing is filtered', () => {
    renderTable();

    expect(screen.getByText('5 projects')).toBeInTheDocument();
  });

  test('says no projects match when the filter rules them all out', () => {
    renderTable({ filter: 'no-such-repo' });

    expect(screen.getByText(/no projects match/i)).toBeInTheDocument();
    expect(screen.getByText('Showing 0 of 5 projects')).toBeInTheDocument();
    // The box stays, so the filter can be changed.
    expect(
      screen.getByRole('searchbox', { name: /filter by repository/i })
    ).toHaveValue('no-such-repo');
  });

  test('reports each change to the filter box', async () => {
    const { onFilterChange } = renderTable();

    await userEvent.type(
      screen.getByRole('searchbox', { name: /filter by repository/i }),
      'p'
    );

    expect(onFilterChange).toHaveBeenCalledWith('p');
  });

  test('shows an empty state, without a filter box, with no projects', () => {
    renderTable({ projects: [] });

    expect(
      screen.getByText(/no github projects are registered/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('searchbox', { name: /filter by repository/i })
    ).not.toBeInTheDocument();
  });

  test('says what the container gives as the empty state with no projects', () => {
    renderTable({
      projects: [],
      emptyMessage: 'No projects have been provisioned from technote yet.',
    });

    expect(
      screen.getByText('No projects have been provisioned from technote yet.')
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/no github projects are registered/i)
    ).not.toBeInTheDocument();
  });

  test('gives the empty state with no projects, even with a filter from the URL', () => {
    // No filter box is shown without projects, so the message must not
    // blame a filter the admin cannot see or clear.
    renderTable({
      projects: [],
      filter: 'foo',
      emptyMessage: 'No projects have been provisioned from technote yet.',
    });

    expect(
      screen.getByText('No projects have been provisioned from technote yet.')
    ).toBeInTheDocument();
    expect(screen.queryByText(/no projects match/i)).not.toBeInTheDocument();
  });

  test('offers no row actions without action handlers', () => {
    renderTable();

    expect(
      screen.queryByRole('button', { name: /^actions for/i })
    ).not.toBeInTheDocument();
  });
});

/** Handlers for every row action, each resolving at once. */
function actionHandlers() {
  return {
    onDisableProject: vi.fn(async (_project: GitHubProject) => {}),
    onEnableProject: vi.fn(async (_project: GitHubProject) => {}),
    onDeleteProject: vi.fn(async (_project: GitHubProject) => {}),
  };
}

/**
 * The table with every row action, holding its projects in state so a
 * handler can change them as the container's listing would.
 */
function renderWithActions(
  handlers: Partial<ReturnType<typeof actionHandlers>> = {}
) {
  const all = { ...actionHandlers(), ...handlers };
  render(
    <GitHubProjectsTable
      projects={mockGitHubProjects}
      filter=""
      onFilterChange={vi.fn()}
      {...all}
    />
  );
  return all;
}

/** The row actions menu trigger of `repository`. */
function menuTriggerOf(repository: string): HTMLElement {
  return screen.getByRole('button', { name: `Actions for ${repository}` });
}

/** Open the row actions menu of `repository` and choose `item`. */
async function chooseAction(repository: string, item: string) {
  await userEvent.click(menuTriggerOf(repository));
  await userEvent.click(await screen.findByRole('menuitem', { name: item }));
}

/** Open the row actions menu of `repository` and find its `item`. */
async function menuItemOf(repository: string, item: string) {
  await userEvent.click(menuTriggerOf(repository));
  return screen.findByRole('menuitem', { name: item });
}

/**
 * The mock projects with lsst-sqre/phalanx (id 3) disabled too, so two rows
 * offer Enable: it and lsst-sqre/old-pipeline (id 4).
 */
const twoDisabledProjects = mockGitHubProjects.map((candidate) =>
  candidate.id === 3 ? { ...candidate, enabled: false } : candidate
);

/**
 * An enable handler whose calls stay in flight until `finish` or `fail`
 * settles the call for a project id.
 */
function deferredEnable() {
  const calls = new Map<
    number,
    { resolve: () => void; reject: (error: Error) => void }
  >();
  const onEnableProject = vi.fn(
    (enabling: GitHubProject) =>
      new Promise<void>((resolve, reject) => {
        calls.set(enabling.id, { resolve, reject });
      })
  );
  const finish = async (id: number) => {
    await act(async () => calls.get(id)?.resolve());
  };
  const fail = async (id: number, error: string | Error) => {
    await act(async () =>
      calls
        .get(id)
        ?.reject(typeof error === 'string' ? new Error(error) : error)
    );
  };
  return { onEnableProject, finish, fail };
}

/** What the enable handler rejects with for a project deleted elsewhere. */
const goneError = new GitHubProjectGoneError(
  'This GitHub project no longer exists. It may have been deleted by another administrator.'
);

/** The mock projects with lsst-sqre/old-pipeline (id 4) gone. */
const withoutOldPipeline = twoDisabledProjects.filter(
  (candidate) => candidate.id !== 4
);

/**
 * The table over {@link twoDisabledProjects}, with the enables of both
 * disabled rows failed: lsst-sqre/old-pipeline (id 4) with `oldPipeline`, and
 * lsst-sqre/phalanx (id 3) with a 502. `rerender` hands the table new
 * projects, as the container does when its listing changes.
 */
async function renderTwoFailedEnables(
  oldPipeline: string | Error = 'Constraints overlap GitHub project 9'
) {
  const { onEnableProject, fail } = deferredEnable();
  const props = {
    filter: '',
    onFilterChange: vi.fn(),
    onEnableProject,
    onDeleteProject: vi.fn(async (_project: GitHubProject) => {}),
  };
  const view = render(
    <GitHubProjectsTable projects={twoDisabledProjects} {...props} />
  );
  await chooseAction('lsst-sqre/old-pipeline', 'Enable');
  await chooseAction('lsst-sqre/phalanx', 'Enable');
  await fail(4, oldPipeline);
  await fail(3, 'Gafaelfawr is unavailable');
  const rerender = (projects: GitHubProject[]) =>
    view.rerender(<GitHubProjectsTable projects={projects} {...props} />);
  return { onEnableProject, rerender };
}

/** The text of the failure shown in `repository`'s row, if any. */
function rowFailureOf(repository: string): string | null {
  return (
    within(detailRowOf(repository)).queryByText(/^Could not enable/)
      ?.textContent ?? null
  );
}

/** The failures shown outside the table's rows, by their text. */
function failuresAboveTable(): string[] {
  const table = screen.getByRole('table');
  return screen
    .queryAllByText(/^Could not enable/)
    .filter((failure) => !table.contains(failure))
    .map((failure) => failure.textContent ?? '');
}

describe('GitHubProjectsTable row actions', () => {
  test('adds an actions menu to every row', () => {
    renderWithActions();

    for (const repository of listedRepositories()) {
      expect(menuTriggerOf(repository)).toBeInTheDocument();
    }
    expect(
      within(screen.getByRole('table'))
        .getAllByRole('columnheader')
        .map((header) => header.textContent)
    ).toEqual(['Repository', 'Workflow', 'Created', 'Actions']);
  });

  test('offers Edit, Disable and Delete for an enabled project', async () => {
    renderWithActions();

    await userEvent.click(menuTriggerOf('lsst-sqre/sqr-120'));

    expect(
      (await screen.findAllByRole('menuitem')).map((item) => item.textContent)
    ).toEqual(['Edit', 'Disable', 'Delete']);
  });

  test('offers Edit, Enable and Delete for a disabled project', async () => {
    renderWithActions();

    await userEvent.click(menuTriggerOf('lsst-sqre/old-pipeline'));

    expect(
      (await screen.findAllByRole('menuitem')).map((item) => item.textContent)
    ).toEqual(['Edit', 'Enable', 'Delete']);
  });

  test('links Edit to the project page', async () => {
    renderWithActions();

    await userEvent.click(menuTriggerOf('lsst-sqre/phalanx'));

    expect(
      await screen.findByRole('menuitem', { name: 'Edit' })
    ).toHaveAttribute('href', '/admin/github-projects/3');
  });

  test('works from the keyboard', async () => {
    const { onDisableProject } = renderWithActions();

    menuTriggerOf('lsst-sqre/sqr-120').focus();
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByRole('menuitem', { name: 'Edit' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Disable' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Disable project' })
    );

    expect(onDisableProject).toHaveBeenCalledWith(project(2));
  });

  test('asks for confirmation, naming the repository, before disabling', async () => {
    const { onDisableProject } = renderWithActions();

    await chooseAction('lsst-sqre/sqr-120', 'Disable');

    const dialog = await screen.findByRole('dialog', {
      name: /disable this project/i,
    });
    expect(dialog).toHaveAccessibleDescription(/lsst-sqre\/sqr-120/);
    expect(onDisableProject).not.toHaveBeenCalled();
  });

  test('disables the project once confirmed and closes the confirmation', async () => {
    const { onDisableProject } = renderWithActions();

    await chooseAction('lsst-sqre/sqr-120', 'Disable');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Disable project' })
    );

    expect(onDisableProject).toHaveBeenCalledWith(project(2));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
  });

  test('cancelling the disable confirmation changes nothing and returns focus to the menu', async () => {
    const { onDisableProject } = renderWithActions();

    await chooseAction('lsst-sqre/sqr-120', 'Disable');
    await userEvent.click(
      await screen.findByRole('button', { name: /cancel/i })
    );

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
    expect(onDisableProject).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(menuTriggerOf('lsst-sqre/sqr-120')).toHaveFocus()
    );
  });

  test('shows a failed disable inside the confirmation and leaves it open', async () => {
    renderWithActions({
      onDisableProject: vi.fn(async () => {
        throw new Error('GitHub project 2 not found');
      }),
    });

    await chooseAction('lsst-sqre/sqr-120', 'Disable');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Disable project' })
    );

    const dialog = screen.getByRole('dialog');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'GitHub project 2 not found'
    );
    // The row is as it was: only the one already-disabled project is badged.
    expect(screen.getAllByText('Disabled')).toHaveLength(1);
  });

  test('enables a disabled project without asking', async () => {
    const { onEnableProject } = renderWithActions();

    await chooseAction('lsst-sqre/old-pipeline', 'Enable');

    expect(onEnableProject).toHaveBeenCalledWith(project(4));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('shows a failed enable in its row', async () => {
    renderWithActions({
      onEnableProject: vi.fn(async () => {
        throw new Error(
          'Constraints overlap GitHub project 9 for lsst-sqre/old-pipeline'
        );
      }),
    });

    await chooseAction('lsst-sqre/old-pipeline', 'Enable');

    const alert = await within(
      detailRowOf('lsst-sqre/old-pipeline')
    ).findByRole('alert');
    expect(alert).toHaveTextContent(
      'Could not enable lsst-sqre/old-pipeline: Constraints overlap GitHub project 9 for lsst-sqre/old-pipeline'
    );
    // Still disabled: the row is as it was.
    expect(within(primaryRows()[0]).getByText('Disabled')).toBeInTheDocument();
  });

  test('keeps a row’s Enable unavailable while its enable is in flight, as another row’s starts', async () => {
    const { onEnableProject } = deferredEnable();
    render(
      <GitHubProjectsTable
        projects={twoDisabledProjects}
        filter=""
        onFilterChange={vi.fn()}
        onEnableProject={onEnableProject}
      />
    );

    await chooseAction('lsst-sqre/old-pipeline', 'Enable');
    await chooseAction('lsst-sqre/phalanx', 'Enable');

    expect(
      await menuItemOf('lsst-sqre/old-pipeline', 'Enable')
    ).toHaveAttribute('aria-disabled', 'true');
  });

  test('makes Enable available again only on the row whose enable finished', async () => {
    const { onEnableProject, finish } = deferredEnable();
    render(
      <GitHubProjectsTable
        projects={twoDisabledProjects}
        filter=""
        onFilterChange={vi.fn()}
        onEnableProject={onEnableProject}
      />
    );

    await chooseAction('lsst-sqre/old-pipeline', 'Enable');
    await chooseAction('lsst-sqre/phalanx', 'Enable');
    await finish(4);

    expect(await menuItemOf('lsst-sqre/phalanx', 'Enable')).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    await userEvent.keyboard('{Escape}');
    expect(
      await menuItemOf('lsst-sqre/old-pipeline', 'Enable')
    ).not.toHaveAttribute('aria-disabled');
  });

  test('shows each of two failed enables in its own row', async () => {
    const { onEnableProject, fail } = deferredEnable();
    render(
      <GitHubProjectsTable
        projects={twoDisabledProjects}
        filter=""
        onFilterChange={vi.fn()}
        onEnableProject={onEnableProject}
      />
    );

    await chooseAction('lsst-sqre/old-pipeline', 'Enable');
    await chooseAction('lsst-sqre/phalanx', 'Enable');
    await fail(4, 'Constraints overlap GitHub project 9');
    await fail(3, 'Gafaelfawr is unavailable');

    expect(screen.getAllByRole('alert')).toHaveLength(2);
    expect(
      within(detailRowOf('lsst-sqre/old-pipeline')).getByRole('alert')
    ).toHaveTextContent(
      'Could not enable lsst-sqre/old-pipeline: Constraints overlap GitHub project 9'
    );
    expect(
      within(detailRowOf('lsst-sqre/phalanx')).getByRole('alert')
    ).toHaveTextContent(
      'Could not enable lsst-sqre/phalanx: Gafaelfawr is unavailable'
    );
  });

  test('dismissing one row’s failure leaves the other row’s', async () => {
    await renderTwoFailedEnables();

    await userEvent.click(
      within(detailRowOf('lsst-sqre/old-pipeline')).getByRole('button', {
        name: /dismiss/i,
      })
    );

    expect(rowFailureOf('lsst-sqre/old-pipeline')).toBeNull();
    expect(rowFailureOf('lsst-sqre/phalanx')).toBe(
      'Could not enable lsst-sqre/phalanx: Gafaelfawr is unavailable'
    );
  });

  test('enabling a row again clears only its own failure', async () => {
    const { onEnableProject } = await renderTwoFailedEnables();

    await chooseAction('lsst-sqre/old-pipeline', 'Enable');

    expect(onEnableProject).toHaveBeenCalledTimes(3);
    expect(rowFailureOf('lsst-sqre/old-pipeline')).toBeNull();
    expect(rowFailureOf('lsst-sqre/phalanx')).toBe(
      'Could not enable lsst-sqre/phalanx: Gafaelfawr is unavailable'
    );
  });

  test('asking to delete a row clears only its own failure', async () => {
    await renderTwoFailedEnables();

    await chooseAction('lsst-sqre/old-pipeline', 'Delete');
    // Cancelled, so the rows can be read again; the failure stays cleared.
    await userEvent.click(
      await screen.findByRole('button', { name: /cancel/i })
    );
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );

    expect(rowFailureOf('lsst-sqre/old-pipeline')).toBeNull();
    expect(rowFailureOf('lsst-sqre/phalanx')).toBe(
      'Could not enable lsst-sqre/phalanx: Gafaelfawr is unavailable'
    );
  });

  test('drops a row’s failure once its project is enabled elsewhere, leaving the other row’s', async () => {
    const { rerender } = await renderTwoFailedEnables();

    rerender(
      twoDisabledProjects.map((candidate) =>
        candidate.id === 4 ? { ...candidate, enabled: true } : candidate
      )
    );

    expect(rowFailureOf('lsst-sqre/old-pipeline')).toBeNull();
    expect(rowFailureOf('lsst-sqre/phalanx')).toBe(
      'Could not enable lsst-sqre/phalanx: Gafaelfawr is unavailable'
    );
  });

  test('drops a row’s failure once its project is gone, leaving the other row’s', async () => {
    const { rerender } = await renderTwoFailedEnables();

    rerender(withoutOldPipeline);

    expect(listedRepositories()).not.toContain('lsst-sqre/old-pipeline');
    expect(failuresAboveTable()).toEqual([]);
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(rowFailureOf('lsst-sqre/phalanx')).toBe(
      'Could not enable lsst-sqre/phalanx: Gafaelfawr is unavailable'
    );
  });

  test('keeps a 404’s failure readable above the table once its row is gone', async () => {
    const { rerender } = await renderTwoFailedEnables(goneError);
    // Shown in its row while the row is still listed.
    expect(rowFailureOf('lsst-sqre/old-pipeline')).toBe(
      `Could not enable lsst-sqre/old-pipeline: ${goneError.message}`
    );

    // The listing's refetch drops the project.
    rerender(withoutOldPipeline);

    expect(listedRepositories()).not.toContain('lsst-sqre/old-pipeline');
    expect(failuresAboveTable()).toEqual([
      `Could not enable lsst-sqre/old-pipeline: ${goneError.message}`,
    ]);
    expect(screen.getAllByRole('alert')).toHaveLength(2);
    expect(rowFailureOf('lsst-sqre/phalanx')).toBe(
      'Could not enable lsst-sqre/phalanx: Gafaelfawr is unavailable'
    );
  });

  test('dismissing a gone row’s failure moves focus to the row now in its place', async () => {
    const { rerender } = await renderTwoFailedEnables(goneError);
    rerender(withoutOldPipeline);

    await userEvent.click(
      screen.getByRole('button', {
        name: /dismiss the failure for lsst-sqre\/old-pipeline/i,
      })
    );

    expect(failuresAboveTable()).toEqual([]);
    // lsst-sqre/old-pipeline sorted first, so lsst-sqre/phalanx takes its
    // place.
    expect(menuTriggerOf('lsst-sqre/phalanx')).toHaveFocus();
  });

  test('keeps a 404 on a delete in the confirmation once the row is gone', async () => {
    const onDeleteProject = vi.fn(async () => {
      throw goneError;
    });
    const props = { filter: '', onFilterChange: vi.fn(), onDeleteProject };
    const { rerender } = render(
      <GitHubProjectsTable projects={twoDisabledProjects} {...props} />
    );

    await chooseAction('lsst-sqre/old-pipeline', 'Delete');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Delete project' })
    );
    const dialog = screen.getByRole('dialog');
    await within(dialog).findByRole('alert');
    rerender(<GitHubProjectsTable projects={withoutOldPipeline} {...props} />);

    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      goneError.message
    );
  });

  test('dismisses a failed enable, returning focus to its menu', async () => {
    renderWithActions({
      onEnableProject: vi.fn(async () => {
        throw new Error('Constraints overlap');
      }),
    });

    await chooseAction('lsst-sqre/old-pipeline', 'Enable');
    await userEvent.click(
      await within(detailRowOf('lsst-sqre/old-pipeline')).findByRole('button', {
        name: /dismiss/i,
      })
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(menuTriggerOf('lsst-sqre/old-pipeline')).toHaveFocus();
  });

  test('asks for confirmation, naming the repository, before deleting', async () => {
    const { onDeleteProject } = renderWithActions();

    await chooseAction('lsst-sqre/phalanx', 'Delete');

    const dialog = await screen.findByRole('dialog', {
      name: /delete this project/i,
    });
    expect(dialog).toHaveAccessibleDescription(/lsst-sqre\/phalanx/);
    expect(onDeleteProject).not.toHaveBeenCalled();
  });

  test('deletes the project once confirmed and closes the confirmation', async () => {
    const { onDeleteProject } = renderWithActions();

    await chooseAction('lsst-sqre/phalanx', 'Delete');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Delete project' })
    );

    expect(onDeleteProject).toHaveBeenCalledWith(project(3));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
  });

  test('cancelling the delete confirmation changes nothing', async () => {
    const { onDeleteProject } = renderWithActions();

    await chooseAction('lsst-sqre/phalanx', 'Delete');
    await userEvent.click(
      await screen.findByRole('button', { name: /cancel/i })
    );

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
    expect(onDeleteProject).not.toHaveBeenCalled();
    expect(listedRepositories()).toContain('lsst-sqre/phalanx');
  });

  test('shows a failed delete inside the confirmation and leaves it open', async () => {
    renderWithActions({
      onDeleteProject: vi.fn(async () => {
        throw new Error('Gafaelfawr is unavailable');
      }),
    });

    await chooseAction('lsst-sqre/phalanx', 'Delete');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Delete project' })
    );

    const dialog = screen.getByRole('dialog');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Gafaelfawr is unavailable'
    );
  });

  test('moves focus to the row that takes a deleted project’s place', async () => {
    function Stateful() {
      const [projects, setProjects] = useState(mockGitHubProjects);
      return (
        <GitHubProjectsTable
          projects={projects}
          filter=""
          onFilterChange={vi.fn()}
          onDeleteProject={async (deleted) => {
            setProjects((current) =>
              current.filter((candidate) => candidate.id !== deleted.id)
            );
          }}
        />
      );
    }
    render(<Stateful />);

    await chooseAction('lsst-sqre/phalanx', 'Delete');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Delete project' })
    );

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
    expect(listedRepositories()).not.toContain('lsst-sqre/phalanx');
    // lsst-sqre/sqr-062 sorted just after lsst-sqre/phalanx.
    await waitFor(() =>
      expect(menuTriggerOf('lsst-sqre/sqr-062')).toHaveFocus()
    );
  });
});
