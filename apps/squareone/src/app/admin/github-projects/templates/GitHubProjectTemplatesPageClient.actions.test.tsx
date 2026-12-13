/**
 * Disabling and deleting a GitHub project template that another administrator
 * deleted behind the page's back, from `/admin/github-projects/templates`,
 * through the real Gafaelfawr client hooks and TanStack Query against a fake
 * Gafaelfawr. Gafaelfawr answers the change with a 404, which refetches the
 * listing; the fake holds that refetch until `releaseRefresh()`, so the tests
 * see the row before and after it goes. The call shapes and failure copy,
 * which need no network, are in `GitHubProjectTemplatesPageClient.test.tsx`.
 */
import {
  type GitHubProjectTemplate,
  mockGitHubProjects,
  mockGitHubProjectTemplates,
  mockLoginInfo,
} from '@lsst-sqre/gafaelfawr-client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

// No Repertoire URL: the hooks fall back to Gafaelfawr's default base URL,
// which the fake below answers.
vi.mock('../../../../hooks/useRepertoireUrl', () => ({
  useRepertoireUrl: vi.fn(() => undefined),
}));

// Import after mocking.
import GitHubProjectTemplatesPageClient from './GitHubProjectTemplatesPageClient';

const TEMPLATES_PATH = '/auth/api/v1/github/project-templates';

/** What the page says of a template that is gone. */
const GONE =
  'This GitHub project template no longer exists. It may have been deleted by another administrator.';

/**
 * Stand in for Gafaelfawr: answer login info, the projects (for the counts)
 * and the templates, and change a template with `PATCH` or `DELETE`. Every
 * template listing request after the first is held until `releaseRefresh()`,
 * and answered with the templates as they are then. `deleteElsewhere(name)`
 * deletes a template behind the page's back, so a change to it answers 404.
 */
function fakeGafaelfawr() {
  let stored: GitHubProjectTemplate[] = mockGitHubProjectTemplates.map(
    (template) => ({ ...template })
  );
  let listRequests = 0;
  let releaseRefresh: () => void = () => {};
  const refreshHeld = new Promise<void>((resolve) => {
    releaseRefresh = resolve;
  });

  vi.stubGlobal(
    'fetch',
    vi.fn(
      async (
        input: RequestInfo | URL,
        init?: RequestInit
      ): Promise<Response> => {
        const url = new URL(String(input), 'http://localhost');
        const method = (init?.method ?? 'GET').toUpperCase();
        if (method === 'GET' && url.pathname === '/auth/api/v1/login') {
          return Response.json(mockLoginInfo);
        }
        if (
          method === 'GET' &&
          url.pathname === '/auth/api/v1/github/projects'
        ) {
          return Response.json(mockGitHubProjects);
        }
        if (method === 'GET' && url.pathname === TEMPLATES_PATH) {
          listRequests += 1;
          if (listRequests > 1) await refreshHeld;
          return Response.json(stored);
        }
        const name = decodeURIComponent(
          url.pathname.slice(TEMPLATES_PATH.length + 1)
        );
        if (
          (method === 'PATCH' || method === 'DELETE') &&
          !stored.some((template) => template.name === name)
        ) {
          return Response.json(
            {
              detail: [
                {
                  loc: ['path', 'name'],
                  msg: `GitHub project template ${name} not found`,
                  type: 'not_found',
                },
              ],
            },
            { status: 404 }
          );
        }
        throw new Error(`Unexpected fetch: ${method} ${url.href}`);
      }
    )
  );

  const deleteElsewhere = (name: string) => {
    stored = stored.filter((template) => template.name !== name);
  };

  return { listRequests: () => listRequests, releaseRefresh, deleteElsewhere };
}

function renderPage() {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <GitHubProjectTemplatesPageClient />
    </QueryClientProvider>
  );
}

/** The template unit (primary and detail rows) named `name`, if listed. */
function templateGroup(name: string): HTMLElement | undefined {
  return within(screen.getByRole('table'))
    .getAllByRole('rowgroup')
    .slice(1)
    .find((group) => within(group).queryByRole('link', { name }));
}

/** Open the row actions menu of the template `name` and choose `item`. */
async function chooseAction(name: string, item: string) {
  await userEvent.click(
    await screen.findByRole('button', { name: `Actions for ${name}` })
  );
  await userEvent.click(await screen.findByRole('menuitem', { name: item }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('GitHubProjectTemplatesPageClient row actions on a deleted template', () => {
  test('drops the template once its disable answers 404, still saying why', async () => {
    const gafaelfawr = fakeGafaelfawr();
    renderPage();
    await screen.findByRole('button', { name: 'Actions for technote' });
    gafaelfawr.deleteElsewhere('technote');

    await chooseAction('technote', 'Disable');
    // Shown in the row while the listing's refresh is held.
    const group = templateGroup('technote');
    expect(
      group && (await within(group).findByRole('alert'))
    ).toHaveTextContent(`Could not disable technote: ${GONE}`);
    // The 404 refetched the listing; nothing focused the window.
    expect(gafaelfawr.listRequests()).toBe(2);
    gafaelfawr.releaseRefresh();

    await waitFor(() => expect(templateGroup('technote')).toBeUndefined());
    expect(screen.getByRole('alert')).toHaveTextContent(
      `Could not disable technote: ${GONE}`
    );
  });

  test('drops the template once its delete answers 404, keeping the message in the confirmation', async () => {
    const gafaelfawr = fakeGafaelfawr();
    renderPage();
    await screen.findByRole('button', { name: 'Actions for legacy-docs' });
    gafaelfawr.deleteElsewhere('legacy-docs');

    await chooseAction('legacy-docs', 'Delete');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Delete template' })
    );
    const dialog = screen.getByRole('dialog');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(GONE);
    expect(gafaelfawr.listRequests()).toBe(2);
    gafaelfawr.releaseRefresh();

    // The open dialog hides the listing from role queries, so wait on the
    // row's link text, which only the refetch removes.
    await waitFor(() =>
      expect(screen.queryByText('legacy-docs')).not.toBeInTheDocument()
    );
    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(within(dialog).getByRole('alert')).toHaveTextContent(GONE);
  });
});
