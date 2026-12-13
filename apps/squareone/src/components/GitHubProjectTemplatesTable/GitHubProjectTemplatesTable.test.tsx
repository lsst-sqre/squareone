import {
  type GitHubProjectTemplate,
  mockGitHubProjectTemplates,
} from '@lsst-sqre/gafaelfawr-client';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, test, vi } from 'vitest';

import { GitHubProjectGoneError } from '../../lib/githubProjects/errors';
import GitHubProjectTemplatesTable, {
  type GitHubProjectTemplatesTableProps,
} from './GitHubProjectTemplatesTable';

/** The mock template with this name. */
function template(name: string): GitHubProjectTemplate {
  const found = mockGitHubProjectTemplates.find(
    (candidate) => candidate.name === name
  );
  if (!found) throw new Error(`No mock GitHub project template ${name}`);
  return found;
}

function renderTable(props: Partial<GitHubProjectTemplatesTableProps> = {}) {
  render(
    <GitHubProjectTemplatesTable
      templates={mockGitHubProjectTemplates}
      {...props}
    />
  );
}

/** The table's per-template row groups, skipping the header. */
function templateGroups(): HTMLElement[] {
  const table = screen.getByRole('table');
  // Each template is its own <tbody> of a primary row over a detail row.
  return within(table).getAllByRole('rowgroup').slice(1);
}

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

/** The template names, in display order. */
function listedNames(): string[] {
  return templateGroups().map(nameOf);
}

/** The primary row of the template named `name`. */
function rowOf(name: string): HTMLElement {
  const group = templateGroups().find(
    (candidate) => nameOf(candidate) === name
  );
  if (!group) throw new Error(`No row for ${name}`);
  return within(group).getAllByRole('row')[0];
}

/** The detail row beneath the template named `name`. */
function detailRowOf(name: string): HTMLElement {
  const primary = rowOf(name);
  const group = primary.closest('tbody');
  if (!group) throw new Error(`No row group for ${name}`);
  return within(group).getAllByRole('row')[1];
}

/** The text of each cell of the template's primary row. */
function cellsOf(name: string): string[] {
  return within(rowOf(name))
    .getAllByRole('cell')
    .map((cell) => cell.textContent ?? '');
}

describe('GitHubProjectTemplatesTable', () => {
  test('columns are the name, owners, workflow, project count and creation time', () => {
    renderTable();

    expect(
      within(screen.getByRole('table'))
        .getAllByRole('columnheader')
        .map((header) => header.textContent)
    ).toEqual(['Name', 'Owners', 'Workflow', 'Projects', 'Created']);
  });

  test('sorts by name, ascending, by default', () => {
    renderTable({ templates: [...mockGitHubProjectTemplates].reverse() });

    expect(listedNames()).toEqual(['legacy-docs', 'technote', 'times-square']);
  });

  test('links each name to its template page', () => {
    renderTable();

    expect(
      within(rowOf('technote')).getByRole('link', { name: 'technote' })
    ).toHaveAttribute('href', '/admin/github-projects/templates/technote');
  });

  test('badges a disabled template', () => {
    renderTable();

    expect(within(rowOf('legacy-docs')).getByText('Disabled')).toBeVisible();
    expect(
      within(rowOf('technote')).queryByText('Disabled')
    ).not.toBeInTheDocument();
  });

  test('lists the owners whose repositories may be provisioned', () => {
    renderTable();

    expect(cellsOf('technote')[1]).toBe('lsst-sqre, lsst-dm');
    expect(cellsOf('times-square')[1]).toBe('lsst');
  });

  test('shortens the workflow, or says any workflow matches', () => {
    renderTable();

    expect(cellsOf('technote')[2]).toBe(
      'lsst-sqre/rubin-sphinx-technote-workflows/ci.yaml'
    );
    expect(cellsOf('times-square')[2]).toBe('deploy.yaml');
    expect(cellsOf('legacy-docs')[2]).toBe('Any workflow');
  });

  test('counts the projects provisioned from each template', () => {
    renderTable({ projectCounts: new Map([['technote', 4]]) });

    expect(cellsOf('technote')[3]).toBe('4');
    // A template with no projects counts zero once the counts are known.
    expect(cellsOf('times-square')[3]).toBe('0');
  });

  test('links each count to the projects provisioned from the template', () => {
    renderTable({ projectCounts: new Map([['technote', 4]]) });

    expect(
      within(rowOf('technote')).getByRole('link', {
        name: '4 projects provisioned from technote',
      })
    ).toHaveAttribute(
      'href',
      '/admin/github-projects/templates/technote/projects'
    );
    // A count of zero still opens the (empty) listing, which offers to
    // provision the first project.
    expect(
      within(rowOf('times-square')).getByRole('link', {
        name: '0 projects provisioned from times-square',
      })
    ).toHaveAttribute(
      'href',
      '/admin/github-projects/templates/times-square/projects'
    );
  });

  test('leaves the counts blank when they are not known', () => {
    renderTable({ projectCounts: undefined });

    for (const name of ['technote', 'times-square', 'legacy-docs']) {
      expect(cellsOf(name)[3]).toBe('');
      expect(
        within(rowOf(name)).queryByRole('link', {
          name: /projects provisioned/,
        })
      ).not.toBeInTheDocument();
    }
  });

  test('sorts by project count', async () => {
    renderTable({
      projectCounts: new Map([
        ['technote', 4],
        ['legacy-docs', 1],
      ]),
    });

    await userEvent.click(screen.getByRole('button', { name: /projects/i }));

    expect(
      screen.getByRole('columnheader', { name: /projects/i })
    ).toHaveAttribute('aria-sort', 'descending');
    expect(listedNames()).toEqual(['technote', 'legacy-docs', 'times-square']);
  });

  test('shows when each template was created', () => {
    renderTable();

    expect(cellsOf('times-square')[4]).toBe('2026-11-18 10:00 UTC');
  });

  test('describes each template beneath it', () => {
    renderTable();

    expect(
      within(detailRowOf('technote')).getByText(
        template('technote').description ?? ''
      )
    ).toBeVisible();
  });

  test('shows the repository pattern, or that any repository name is allowed', () => {
    renderTable();

    expect(
      within(detailRowOf('technote')).getByText('^[a-z]+-[0-9]{3,}$')
    ).toBeVisible();
    expect(
      within(detailRowOf('times-square')).getByText('Any repository name')
    ).toBeVisible();
  });

  test('lists the scopes a provisioned project gets', () => {
    renderTable();

    const scopes = within(detailRowOf('technote')).getByRole('list', {
      name: 'technote scopes',
    });
    expect(
      within(scopes)
        .getAllByRole('listitem')
        .map((item) => item.textContent)
    ).toEqual(['write:docverse', 'exec:linkcheck']);
  });

  test('says when a template grants no scopes', () => {
    renderTable({
      templates: [{ ...template('technote'), scopes: [] }],
    });

    expect(
      within(detailRowOf('technote')).getByText('No scopes')
    ).toBeVisible();
  });

  test('says when no templates are defined', () => {
    renderTable({ templates: [] });

    expect(
      screen.getByText(/no github project templates are defined/i)
    ).toBeInTheDocument();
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
    onDisableTemplate: vi.fn(async (_template: GitHubProjectTemplate) => {}),
    onEnableTemplate: vi.fn(async (_template: GitHubProjectTemplate) => {}),
    onDeleteTemplate: vi.fn(async (_template: GitHubProjectTemplate) => {}),
  };
}

/** The table with every row action. */
function renderWithActions(
  handlers: Partial<ReturnType<typeof actionHandlers>> = {}
) {
  const all = { ...actionHandlers(), ...handlers };
  render(
    <GitHubProjectTemplatesTable
      templates={mockGitHubProjectTemplates}
      {...all}
    />
  );
  return all;
}

/** The row actions menu trigger of the template named `name`. */
function menuTriggerOf(name: string): HTMLElement {
  return screen.getByRole('button', { name: `Actions for ${name}` });
}

/** Open the row actions menu of the template named `name` and choose `item`. */
async function chooseAction(name: string, item: string) {
  await userEvent.click(menuTriggerOf(name));
  await userEvent.click(await screen.findByRole('menuitem', { name: item }));
}

/** Open the row actions menu of the template named `name` and find `item`. */
async function menuItemOf(name: string, item: string) {
  await userEvent.click(menuTriggerOf(name));
  return screen.findByRole('menuitem', { name: item });
}

/**
 * Disable and enable handlers whose calls stay in flight until `finish` or
 * `fail` settles the call for a template name.
 */
function deferredStatusChanges() {
  const calls = new Map<
    string,
    { resolve: () => void; reject: (error: Error) => void }
  >();
  const pending = (changing: GitHubProjectTemplate) =>
    new Promise<void>((resolve, reject) => {
      calls.set(changing.name, { resolve, reject });
    });
  const finish = async (name: string) => {
    await act(async () => calls.get(name)?.resolve());
  };
  const fail = async (name: string, error: string | Error) => {
    await act(async () =>
      calls
        .get(name)
        ?.reject(typeof error === 'string' ? new Error(error) : error)
    );
  };
  return {
    onDisableTemplate: vi.fn(pending),
    onEnableTemplate: vi.fn(pending),
    finish,
    fail,
  };
}

/** What a status change rejects with for a template deleted elsewhere. */
const goneError = new GitHubProjectGoneError(
  'This GitHub project template no longer exists. It may have been deleted by another administrator.'
);

/** The mock templates with technote gone. */
const withoutTechnote = mockGitHubProjectTemplates.filter(
  (candidate) => candidate.name !== 'technote'
);

/**
 * The table with the status changes of two rows failed: technote's disable
 * with `technote`, and legacy-docs' enable with a 502. `rerender` hands the
 * table new templates, as the container does when its listing changes.
 */
async function renderTwoFailedStatusChanges(
  technote: string | Error = 'Gafaelfawr is unavailable'
) {
  const { onDisableTemplate, onEnableTemplate, fail } = deferredStatusChanges();
  const props = {
    onDisableTemplate,
    onEnableTemplate,
    onDeleteTemplate: vi.fn(async (_template: GitHubProjectTemplate) => {}),
  };
  const view = render(
    <GitHubProjectTemplatesTable
      templates={mockGitHubProjectTemplates}
      {...props}
    />
  );
  await chooseAction('technote', 'Disable');
  await chooseAction('legacy-docs', 'Enable');
  await fail('technote', technote);
  await fail('legacy-docs', 'Bad Gateway');
  const rerender = (templates: GitHubProjectTemplate[]) =>
    view.rerender(
      <GitHubProjectTemplatesTable templates={templates} {...props} />
    );
  return { onDisableTemplate, rerender };
}

/** The text of the failure shown in the row of the template `name`, if any. */
function rowFailureOf(name: string): string | null {
  return (
    within(detailRowOf(name)).queryByText(/^Could not (disable|enable)/)
      ?.textContent ?? null
  );
}

/** The failures shown outside the table's rows, by their text. */
function failuresAboveTable(): string[] {
  const table = screen.getByRole('table');
  return screen
    .queryAllByText(/^Could not (disable|enable)/)
    .filter((failure) => !table.contains(failure))
    .map((failure) => failure.textContent ?? '');
}

describe('GitHubProjectTemplatesTable row actions', () => {
  test('adds an actions menu to every row', () => {
    renderWithActions();

    for (const name of listedNames()) {
      expect(menuTriggerOf(name)).toBeInTheDocument();
    }
    expect(
      within(screen.getByRole('table'))
        .getAllByRole('columnheader')
        .map((header) => header.textContent)
    ).toEqual(['Name', 'Owners', 'Workflow', 'Projects', 'Created', 'Actions']);
  });

  test('offers Edit, Disable and Delete for an enabled template', async () => {
    renderWithActions();

    await userEvent.click(menuTriggerOf('technote'));

    expect(
      (await screen.findAllByRole('menuitem')).map((item) => item.textContent)
    ).toEqual(['Edit', 'Disable', 'Delete']);
  });

  test('offers Edit, Enable and Delete for a disabled template', async () => {
    renderWithActions();

    await userEvent.click(menuTriggerOf('legacy-docs'));

    expect(
      (await screen.findAllByRole('menuitem')).map((item) => item.textContent)
    ).toEqual(['Edit', 'Enable', 'Delete']);
  });

  test('links Edit to the template page', async () => {
    renderWithActions();

    await userEvent.click(menuTriggerOf('times-square'));

    expect(
      await screen.findByRole('menuitem', { name: 'Edit' })
    ).toHaveAttribute('href', '/admin/github-projects/templates/times-square');
  });

  test('disables a template at once, without asking', async () => {
    const { onDisableTemplate } = renderWithActions();

    await chooseAction('technote', 'Disable');

    expect(onDisableTemplate).toHaveBeenCalledWith(template('technote'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('enables a disabled template at once', async () => {
    const { onEnableTemplate } = renderWithActions();

    await chooseAction('legacy-docs', 'Enable');

    expect(onEnableTemplate).toHaveBeenCalledWith(template('legacy-docs'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('keeps a row’s Disable unavailable while its change is in flight, as another row’s starts', async () => {
    const { onDisableTemplate, onEnableTemplate } = deferredStatusChanges();
    renderWithActions({ onDisableTemplate, onEnableTemplate });

    await chooseAction('technote', 'Disable');
    await chooseAction('legacy-docs', 'Enable');

    expect(await menuItemOf('technote', 'Disable')).toHaveAttribute(
      'aria-disabled',
      'true'
    );
  });

  test('makes Disable or Enable available again only on the row whose change finished', async () => {
    const { onDisableTemplate, onEnableTemplate, finish } =
      deferredStatusChanges();
    renderWithActions({ onDisableTemplate, onEnableTemplate });

    await chooseAction('technote', 'Disable');
    await chooseAction('legacy-docs', 'Enable');
    await finish('technote');

    expect(await menuItemOf('legacy-docs', 'Enable')).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    await userEvent.keyboard('{Escape}');
    expect(await menuItemOf('technote', 'Disable')).not.toHaveAttribute(
      'aria-disabled'
    );
  });

  test('works from the keyboard', async () => {
    const { onDisableTemplate } = renderWithActions();

    menuTriggerOf('technote').focus();
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByRole('menuitem', { name: 'Edit' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Disable' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');

    expect(onDisableTemplate).toHaveBeenCalledWith(template('technote'));
  });

  test('shows a failed disable in its row', async () => {
    renderWithActions({
      onDisableTemplate: vi.fn(async () => {
        throw new Error('Gafaelfawr is unavailable');
      }),
    });

    await chooseAction('technote', 'Disable');

    expect(
      await within(detailRowOf('technote')).findByRole('alert')
    ).toHaveTextContent(
      'Could not disable technote: Gafaelfawr is unavailable'
    );
    // Still enabled: the row is as it was.
    expect(
      within(rowOf('technote')).queryByText('Disabled')
    ).not.toBeInTheDocument();
  });

  test('shows each of two failed status changes in its own row', async () => {
    await renderTwoFailedStatusChanges();

    expect(screen.getAllByRole('alert')).toHaveLength(2);
    expect(rowFailureOf('technote')).toBe(
      'Could not disable technote: Gafaelfawr is unavailable'
    );
    expect(rowFailureOf('legacy-docs')).toBe(
      'Could not enable legacy-docs: Bad Gateway'
    );
  });

  test('dismissing one row’s failure leaves the other row’s', async () => {
    await renderTwoFailedStatusChanges();

    await userEvent.click(
      within(detailRowOf('technote')).getByRole('button', {
        name: /dismiss/i,
      })
    );

    expect(rowFailureOf('technote')).toBeNull();
    expect(rowFailureOf('legacy-docs')).toBe(
      'Could not enable legacy-docs: Bad Gateway'
    );
  });

  test('changing a row’s status again clears only its own failure', async () => {
    const { onDisableTemplate } = await renderTwoFailedStatusChanges();

    await chooseAction('technote', 'Disable');

    expect(onDisableTemplate).toHaveBeenCalledTimes(2);
    expect(rowFailureOf('technote')).toBeNull();
    expect(rowFailureOf('legacy-docs')).toBe(
      'Could not enable legacy-docs: Bad Gateway'
    );
  });

  test('asking to delete a row clears only its own failure', async () => {
    await renderTwoFailedStatusChanges();

    await chooseAction('technote', 'Delete');
    // Cancelled, so the rows can be read again; the failure stays cleared.
    await userEvent.click(
      await screen.findByRole('button', { name: /cancel/i })
    );
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );

    expect(rowFailureOf('technote')).toBeNull();
    expect(rowFailureOf('legacy-docs')).toBe(
      'Could not enable legacy-docs: Bad Gateway'
    );
  });

  test('drops a row’s failure once its template changes status elsewhere, leaving the other row’s', async () => {
    const { rerender } = await renderTwoFailedStatusChanges();

    rerender(
      mockGitHubProjectTemplates.map((candidate) =>
        candidate.name === 'technote'
          ? { ...candidate, enabled: false }
          : candidate
      )
    );

    expect(rowFailureOf('technote')).toBeNull();
    expect(rowFailureOf('legacy-docs')).toBe(
      'Could not enable legacy-docs: Bad Gateway'
    );
  });

  test('drops a row’s failure once its template is gone, leaving the other row’s', async () => {
    const { rerender } = await renderTwoFailedStatusChanges();

    rerender(withoutTechnote);

    expect(listedNames()).not.toContain('technote');
    expect(failuresAboveTable()).toEqual([]);
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(rowFailureOf('legacy-docs')).toBe(
      'Could not enable legacy-docs: Bad Gateway'
    );
  });

  test('keeps a 404’s failure readable above the table once its row is gone', async () => {
    const { rerender } = await renderTwoFailedStatusChanges(goneError);
    // Shown in its row while the row is still listed.
    expect(rowFailureOf('technote')).toBe(
      `Could not disable technote: ${goneError.message}`
    );

    // The listing's refetch drops the template.
    rerender(withoutTechnote);

    expect(listedNames()).not.toContain('technote');
    expect(failuresAboveTable()).toEqual([
      `Could not disable technote: ${goneError.message}`,
    ]);
    expect(screen.getAllByRole('alert')).toHaveLength(2);
    expect(rowFailureOf('legacy-docs')).toBe(
      'Could not enable legacy-docs: Bad Gateway'
    );
  });

  test('dismissing a gone row’s failure moves focus to the row now in its place', async () => {
    const { rerender } = await renderTwoFailedStatusChanges(goneError);
    rerender(withoutTechnote);

    await userEvent.click(
      screen.getByRole('button', {
        name: /dismiss the failure for technote/i,
      })
    );

    expect(failuresAboveTable()).toEqual([]);
    // technote sorted between legacy-docs and times-square, so times-square
    // takes its place.
    expect(menuTriggerOf('times-square')).toHaveFocus();
  });

  test('keeps a 404 on a delete in the confirmation once the row is gone', async () => {
    const onDeleteTemplate = vi.fn(async () => {
      throw goneError;
    });
    const { rerender } = render(
      <GitHubProjectTemplatesTable
        templates={mockGitHubProjectTemplates}
        onDeleteTemplate={onDeleteTemplate}
      />
    );

    await chooseAction('technote', 'Delete');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Delete template' })
    );
    const dialog = screen.getByRole('dialog');
    await within(dialog).findByRole('alert');
    rerender(
      <GitHubProjectTemplatesTable
        templates={withoutTechnote}
        onDeleteTemplate={onDeleteTemplate}
      />
    );

    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      goneError.message
    );
  });

  test('dismisses a failed enable, returning focus to its menu', async () => {
    renderWithActions({
      onEnableTemplate: vi.fn(async () => {
        throw new Error('Gafaelfawr is unavailable');
      }),
    });

    await chooseAction('legacy-docs', 'Enable');
    expect(
      await within(detailRowOf('legacy-docs')).findByRole('alert')
    ).toHaveTextContent('Could not enable legacy-docs');
    await userEvent.click(
      within(detailRowOf('legacy-docs')).getByRole('button', {
        name: /dismiss/i,
      })
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(menuTriggerOf('legacy-docs')).toHaveFocus();
  });

  test('asks for confirmation, naming the template, before deleting', async () => {
    const { onDeleteTemplate } = renderWithActions();

    await chooseAction('legacy-docs', 'Delete');

    const dialog = await screen.findByRole('dialog', {
      name: /delete this template/i,
    });
    expect(dialog).toHaveAccessibleDescription(/legacy-docs/);
    expect(onDeleteTemplate).not.toHaveBeenCalled();
  });

  test('deletes the template once confirmed and closes the confirmation', async () => {
    const { onDeleteTemplate } = renderWithActions();

    await chooseAction('legacy-docs', 'Delete');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Delete template' })
    );

    expect(onDeleteTemplate).toHaveBeenCalledWith(template('legacy-docs'));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
  });

  test('cancelling the delete confirmation changes nothing and returns focus to the menu', async () => {
    const { onDeleteTemplate } = renderWithActions();

    await chooseAction('technote', 'Delete');
    await userEvent.click(
      await screen.findByRole('button', { name: /cancel/i })
    );

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
    expect(onDeleteTemplate).not.toHaveBeenCalled();
    await waitFor(() => expect(menuTriggerOf('technote')).toHaveFocus());
  });

  test('shows a refused delete inside the confirmation and leaves it open', async () => {
    renderWithActions({
      onDeleteTemplate: vi.fn(async () => {
        throw new Error(
          'GitHub project template technote is used by 2 projects and cannot be deleted, disable it instead.'
        );
      }),
    });

    await chooseAction('technote', 'Delete');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Delete template' })
    );

    const dialog = screen.getByRole('dialog');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Failed to delete the template. GitHub project template technote is used by 2 projects'
    );
    // Still open, so the admin can cancel or try again.
    expect(
      within(dialog).getByRole('button', { name: 'Delete template' })
    ).toBeEnabled();
  });

  test('moves focus to the row that takes a deleted template’s place', async () => {
    function Stateful() {
      const [templates, setTemplates] = useState(mockGitHubProjectTemplates);
      return (
        <GitHubProjectTemplatesTable
          templates={templates}
          onDeleteTemplate={async (deleted) => {
            setTemplates((current) =>
              current.filter((candidate) => candidate.name !== deleted.name)
            );
          }}
        />
      );
    }
    render(<Stateful />);

    await chooseAction('legacy-docs', 'Delete');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Delete template' })
    );

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
    expect(listedNames()).not.toContain('legacy-docs');
    // technote sorted just after legacy-docs.
    await waitFor(() => expect(menuTriggerOf('technote')).toHaveFocus());
  });
});
