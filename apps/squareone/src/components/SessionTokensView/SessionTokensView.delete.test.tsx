/**
 * Deleting a session token from `/settings/sessions`, through the real
 * Gafaelfawr client hooks and TanStack Query against a fake Gafaelfawr that
 * holds the list's refresh after the delete, so the test sees the token leave
 * the list when Gafaelfawr confirms the delete rather than when the refresh
 * lands. The view's other states, which need no network, are in
 * `SessionTokensView.test.tsx`.
 */
import {
  mockLoginInfo,
  mockTokens,
  type TokenInfo,
} from '@lsst-sqre/gafaelfawr-client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type React from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';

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
import SessionTokensView from './SessionTokensView';

/** The user whose tokens `mockTokens` are. */
const USERNAME = 'testuser';

/** The user's token list, and each of their tokens beneath it. */
const TOKENS_PATH = `/auth/api/v1/users/${USERNAME}/tokens`;

/** The user's session token in `mockTokens`. */
const session = mockTokens[0];

/** A second session, from another browser, which stays. */
const otherSession: TokenInfo = {
  ...session,
  token: 'gt-othersession1234567',
};

/**
 * Stand in for Gafaelfawr: answer login info, list the user's tokens, and
 * revoke one with `DELETE`. Every list request after the first is held until
 * `releaseRefresh()`, and answered with the tokens as they are then.
 */
function fakeGafaelfawr(tokens: TokenInfo[]) {
  let stored = [...tokens];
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

describe('SessionTokensView deletion', () => {
  test('drops the session from the list as soon as Gafaelfawr deletes it', async () => {
    const user = userEvent.setup();
    const gafaelfawr = fakeGafaelfawr([...mockTokens, otherSession]);
    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <SessionTokensView username={USERNAME} tokenType="session" />
      </QueryClientProvider>
    );
    await screen.findByText(session.token);

    await user.click(deleteButtonFor(session.token));
    await user.click(
      await screen.findByRole('button', { name: 'Delete token' })
    );

    // The list's refresh is still held, yet the session has gone, and its
    // confirmation with it.
    await waitFor(() =>
      expect(screen.queryByText(session.token)).not.toBeInTheDocument()
    );
    expect(gafaelfawr.listRequests()).toBe(2);
    expect(screen.getByText(otherSession.token)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    gafaelfawr.releaseRefresh();
  });
});
