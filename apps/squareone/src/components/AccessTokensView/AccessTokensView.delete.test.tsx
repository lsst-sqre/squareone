/**
 * Deleting an access token from `/settings/tokens`, through the real
 * Gafaelfawr client hooks and TanStack Query against a fake Gafaelfawr that
 * holds the list's refresh after the delete, so the test sees the token leave
 * the list when Gafaelfawr confirms the delete rather than when the refresh
 * lands. The view's other states, which need no network, are in
 * `AccessTokensView.test.tsx`.
 */
import { mockLoginInfo, mockTokens } from '@lsst-sqre/gafaelfawr-client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type React from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';

// No Repertoire URL: the hooks fall back to Gafaelfawr's default base URL,
// which the fake below answers.
vi.mock('../../hooks/useRepertoireUrl', () => ({
  useRepertoireUrl: vi.fn(() => undefined),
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
import AccessTokensView from './AccessTokensView';

/** The user whose tokens `mockTokens` are. */
const USERNAME = 'testuser';

/** The user's token list, and each of their tokens beneath it. */
const TOKENS_PATH = `/auth/api/v1/users/${USERNAME}/tokens`;

/**
 * Stand in for Gafaelfawr: answer login info, list the user's tokens, and
 * revoke one with `DELETE`. Every list request after the first is held until
 * `releaseRefresh()`, and answered with the tokens as they are then.
 */
function fakeGafaelfawr() {
  let stored = [...mockTokens];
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
        if (method === 'GET' && url.pathname === TOKENS_PATH) {
          listRequests += 1;
          if (listRequests > 1) await refreshHeld;
          return Response.json(stored);
        }
        if (method === 'DELETE' && url.pathname.startsWith(`${TOKENS_PATH}/`)) {
          const key = url.pathname.slice(TOKENS_PATH.length + 1);
          stored = stored.filter((token) => token.token !== key);
          return new Response(null, { status: 204 });
        }
        throw new Error(`Unexpected fetch: ${method} ${url.href}`);
      }
    )
  );

  return { listRequests: () => listRequests, releaseRefresh };
}

/** The Delete button of the token item showing `text`. */
function deleteButtonFor(text: string): HTMLElement {
  let item = screen.getByText(text).parentElement;
  while (item && !within(item).queryByRole('button', { name: 'Delete' })) {
    item = item.parentElement;
  }
  if (!item) throw new Error(`No token item showing ${text}`);
  return within(item).getByRole('button', { name: 'Delete' });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AccessTokensView deletion', () => {
  test('drops the token from the list as soon as Gafaelfawr deletes it', async () => {
    const user = userEvent.setup();
    const gafaelfawr = fakeGafaelfawr();
    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <AccessTokensView username={USERNAME} />
      </QueryClientProvider>
    );
    await screen.findByText('TAP access token');

    await user.click(deleteButtonFor('TAP access token'));
    await user.click(
      await screen.findByRole('button', { name: 'Delete token' })
    );

    // The list's refresh is still held, yet the token has gone, and its
    // confirmation with it.
    await waitFor(() =>
      expect(screen.queryByText('TAP access token')).not.toBeInTheDocument()
    );
    expect(gafaelfawr.listRequests()).toBe(2);
    expect(screen.getByText('CI Pipeline Token')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    gafaelfawr.releaseRefresh();
  });
});
