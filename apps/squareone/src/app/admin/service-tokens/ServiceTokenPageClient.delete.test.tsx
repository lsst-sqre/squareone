/**
 * Deleting a service token from `/admin/service-tokens`, end to end through
 * the real Gafaelfawr client hooks and TanStack Query against a fake
 * Gafaelfawr, so the tests see the list refresh the way the browser does:
 * the delete's cache invalidation re-requests the listing, and the page shows
 * what Gafaelfawr answers next. The other page states, which need no network,
 * are in `ServiceTokenPageClient.test.tsx`.
 */
import {
  mockServiceTokens,
  type TokenInfo,
} from '@lsst-sqre/gafaelfawr-client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type React from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';

// No Repertoire URL: the hooks fall back to Gafaelfawr's default base URL,
// which the fake below answers.
vi.mock('../../../hooks/useRepertoireUrl', () => ({
  useRepertoireUrl: vi.fn(() => undefined),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/admin/service-tokens',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
  }: {
    href: string;
    children: React.ReactNode;
  }) => <a href={href}>{children}</a>,
}));

// Import after mocking.
import ServiceTokenPageClient from './ServiceTokenPageClient';

/** Gafaelfawr's default API base, where the hooks send every request. */
const BASE_PATH = '/auth/api/v1';

/** A per-user token path: `/auth/api/v1/users/<username>/tokens/<key>`. */
const TOKEN_PATH = /^\/auth\/api\/v1\/users\/([^/]+)\/tokens\/([^/]+)$/;

/** Login info for an admin holding `admin:token`, with a CSRF token. */
const loginInfo = {
  csrf: 'mock-csrf-token',
  username: 'admin',
  scopes: ['admin:token'],
  config: { scopes: [{ name: 'read:tap', description: 'Table access' }] },
};

function json(body: unknown, status = 200, headers?: HeadersInit): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

/**
 * Stand in for Gafaelfawr: answer login info, list `tokens` (all in one page,
 * with `X-Total-Count`), and revoke a token with `DELETE` — removing it, or
 * answering `deleteError` instead when given.
 */
function fakeGafaelfawr(
  tokens: TokenInfo[],
  deleteError?: { status: number; message: string }
) {
  let stored = [...tokens];
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = new URL(String(input), 'http://localhost');
      const method = (init?.method ?? 'GET').toUpperCase();
      if (method === 'GET' && url.pathname === `${BASE_PATH}/login`) {
        return json(loginInfo);
      }
      if (method === 'GET' && url.pathname === `${BASE_PATH}/tokens`) {
        return json(stored, 200, { 'X-Total-Count': String(stored.length) });
      }
      const match = url.pathname.match(TOKEN_PATH);
      if (method === 'DELETE' && match) {
        if (deleteError) {
          return json(
            {
              detail: [{ msg: deleteError.message, type: 'permission_denied' }],
            },
            deleteError.status
          );
        }
        const [, username, key] = match.map(decodeURIComponent);
        stored = stored.filter(
          (token) => !(token.username === username && token.token === key)
        );
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected fetch: ${method} ${url.href}`);
    }
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** The listing requests `fetchMock` has answered so far. */
function listingCalls(fetchMock: ReturnType<typeof fakeGafaelfawr>) {
  return fetchMock.mock.calls.filter(([input]) =>
    String(input).startsWith(`${BASE_PATH}/tokens`)
  );
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <ServiceTokenPageClient />
    </QueryClientProvider>
  );
}

/** The table row holding a token's key. */
function rowFor(token: TokenInfo): HTMLElement {
  const row = screen.getByText(token.token).closest('tr');
  if (!row) throw new Error(`No row for token ${token.token}`);
  return row;
}

/** Choose a row's Delete action and confirm it in the dialog. */
async function deleteFromRow(token: TokenInfo) {
  const user = userEvent.setup();
  await user.click(
    within(rowFor(token)).getByRole('button', { name: /^Delete/ })
  );
  await user.click(screen.getByRole('button', { name: 'Delete token' }));
}

/** The token the tests delete: bot-times-square's, the second fixture. */
const target = mockServiceTokens[1];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ServiceTokenPageClient deletion', () => {
  test("revokes the row's token as its bot user, with the CSRF token", async () => {
    const fetchMock = fakeGafaelfawr(mockServiceTokens);
    renderPage();
    await screen.findByText('Showing 8 of 8 tokens');

    await deleteFromRow(target);

    await waitFor(() => {
      const deleteCall = fetchMock.mock.calls.find(
        ([, init]) => init?.method === 'DELETE'
      );
      expect(String(deleteCall?.[0])).toBe(
        `${BASE_PATH}/users/${target.username}/tokens/${target.token}`
      );
      expect(deleteCall?.[1]?.headers).toMatchObject({
        'X-CSRF-Token': loginInfo.csrf,
      });
    });
  });

  test('removes the row and lowers the count without a page reload', async () => {
    const fetchMock = fakeGafaelfawr(mockServiceTokens);
    renderPage();
    await screen.findByText('Showing 8 of 8 tokens');
    expect(listingCalls(fetchMock)).toHaveLength(1);

    await deleteFromRow(target);

    // The delete invalidated the listing, which was fetched again.
    expect(
      await screen.findByText('Showing 7 of 7 tokens')
    ).toBeInTheDocument();
    expect(screen.queryByText(target.token)).not.toBeInTheDocument();
    expect(listingCalls(fetchMock)).toHaveLength(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('shows why a delete failed and keeps the row and count', async () => {
    const fetchMock = fakeGafaelfawr(mockServiceTokens, {
      status: 403,
      message: 'Permission denied',
    });
    renderPage();
    await screen.findByText('Showing 8 of 8 tokens');

    await deleteFromRow(target);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(target.token);
    expect(alert).toHaveTextContent('Permission denied');
    expect(rowFor(target)).toBeInTheDocument();
    expect(screen.getByText('Showing 8 of 8 tokens')).toBeInTheDocument();
    // A failed delete leaves the cached listing as it was.
    expect(listingCalls(fetchMock)).toHaveLength(1);
  });
});
