/**
 * Changing the sort or filters on `/admin/service-tokens`, end to end through
 * the real Gafaelfawr client hooks and TanStack Query against a fake
 * Gafaelfawr, with a URL that follows each push the way the App Router's does.
 *
 * Every sort or filter change is a new listing query. These tests hold that
 * listing's reply to see what the page shows meanwhile: the previous rows, in
 * a table that stays mounted and is marked busy, not "Loading service
 * tokens…", and never an empty-list message for a listing still on its way.
 * They can also hold the URL itself, which follows a push only after the
 * navigation's server round trip, to see that changes made meanwhile build on
 * each other, or take the browser offline, to see that a paused first load
 * still reads as loading. A held reply can also fail, to see that a failed
 * "Load more" keeps the listing already on screen. The other page states,
 * which need no network, are in `ServiceTokenPageClient.test.tsx`.
 */
import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  buildLinkHeader,
  listAdminTokens,
  parseAdminTokenListParams,
} from '../../../lib/mocks/adminTokenListing';
import {
  getAllDevTokens,
  resetDevUserTokens,
} from '../../../lib/mocks/userTokensStore';

// The page's URL, held outside React and updated by `router.push` the way the
// App Router's is, so a header click or a filter re-renders the page with the
// new query string. `holdPushes()` stands in for the navigation's server round
// trip: pushes from then on wait in order until `commitNextPush()` applies the
// oldest, or `commitLatestPush()` applies the newest and drops the rest, as
// Next.js drops a navigation still in flight when another starts.
const location = vi.hoisted(() => {
  let search = new URLSearchParams();
  let heldPushes: string[] | null = null;
  const listeners = new Set<() => void>();
  const set = (query: string) => {
    search = new URLSearchParams(query);
    for (const listener of listeners) listener();
  };
  const apply = (href: string) => set(new URL(href, 'http://localhost').search);
  return {
    getSearch: () => search,
    set,
    push: (href: string) => {
      if (heldPushes) {
        heldPushes.push(href);
      } else {
        apply(href);
      }
    },
    holdPushes: () => {
      heldPushes = [];
    },
    commitNextPush: () => {
      const href = heldPushes?.shift();
      if (href === undefined) throw new Error('No push is waiting');
      apply(href);
    },
    commitLatestPush: () => {
      const href = heldPushes?.pop();
      if (href === undefined) throw new Error('No push is waiting');
      heldPushes = [];
      apply(href);
    },
    releasePushes: () => {
      heldPushes = null;
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
});

vi.mock('next/navigation', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    useRouter: () => ({ push: location.push }),
    usePathname: () => '/admin/service-tokens',
    useSearchParams: () =>
      useSyncExternalStore(location.subscribe, location.getSearch),
  };
});

// No Repertoire URL: the hooks fall back to Gafaelfawr's default base URL,
// which the fake below answers.
vi.mock('../../../hooks/useRepertoireUrl', () => ({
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
import ServiceTokenPageClient from './ServiceTokenPageClient';

/** Gafaelfawr's default API base, where the hooks send every request. */
const BASE_PATH = '/auth/api/v1';

/** A per-user token path: `/auth/api/v1/users/<username>/tokens/<key>`. */
const TOKEN_PATH = /^\/auth\/api\/v1\/users\/[^/]+\/tokens\/[^/]+$/;

/** Login info for an admin holding `admin:token`, offering two scopes. */
const loginInfo = {
  csrf: 'mock-csrf-token',
  username: 'admin',
  scopes: ['admin:token'],
  config: {
    scopes: [
      { name: 'exec:notebook', description: 'Notebooks' },
      { name: 'read:tap', description: 'Table access' },
    ],
  },
};

function json(body: unknown, status = 200, headers?: HeadersInit): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

/**
 * Stand in for Gafaelfawr: answer login info, and list the dev mock's 53
 * seeded service tokens the way Gafaelfawr's admin listing does — filtered,
 * sorted, and 50 to a page with `Link` and `X-Total-Count`. Every delete is
 * refused (403), so the listing never changes under a filter.
 *
 * `holdListings()` holds every listing request from then on until the
 * function it returns is called, which answers them, or answers them with
 * `failure` instead when given. `listingRequests()` gives the URL of every
 * listing request so far, in order.
 */
function fakeGafaelfawr() {
  let held: Promise<{ status: number; message: string } | undefined> | null =
    null;
  const listingRequests: URL[] = [];
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = new URL(String(input), 'http://localhost');
      const method = (init?.method ?? 'GET').toUpperCase();
      if (method === 'GET' && url.pathname === `${BASE_PATH}/login`) {
        return json(loginInfo);
      }
      if (method === 'GET' && url.pathname === `${BASE_PATH}/tokens`) {
        listingRequests.push(url);
        const failure = held ? await held : undefined;
        if (failure) {
          return json(
            { detail: [{ msg: failure.message, type: 'invalid_cursor' }] },
            failure.status
          );
        }
        const { query } = parseAdminTokenListParams(url.searchParams);
        const result = listAdminTokens(getAllDevTokens(), query);
        return json(result.tokens, 200, {
          Link: buildLinkHeader(url, result),
          'X-Total-Count': String(result.totalCount),
        });
      }
      if (method === 'DELETE' && TOKEN_PATH.test(url.pathname)) {
        return json(
          { detail: [{ msg: 'Permission denied', type: 'permission_denied' }] },
          403
        );
      }
      throw new Error(`Unexpected fetch: ${method} ${url.href}`);
    }
  );
  vi.stubGlobal('fetch', fetchMock);

  return {
    listingRequests: (): readonly URL[] => listingRequests,
    holdListings(): (failure?: { status: number; message: string }) => void {
      let release: (failure?: { status: number; message: string }) => void =
        () => {};
      held = new Promise((resolve) => {
        release = resolve;
      });
      return (failure) => {
        held = null;
        release(failure);
      };
    },
  };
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

/** The service-token table. */
function table(): HTMLElement {
  return screen.getByRole('table', { name: 'Service tokens' });
}

/**
 * The open "Scopes" picker, named by its "Tokens holding all of" heading. It
 * opens at once, but its checklist waits for Gafaelfawr's login info, so query
 * inside it with `find*` first.
 */
function scopePicker(): HTMLElement {
  return screen.getByRole('dialog', { name: 'Tokens holding all of' });
}

/** Whether the table is marked busy: its container's `aria-busy`. */
function isBusy(): boolean {
  return table().closest('[aria-busy]')?.getAttribute('aria-busy') === 'true';
}

/** The token keys of the table's rows, in order. */
function rowKeys(): (string | null | undefined)[] {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.querySelector('code')?.textContent);
}

/** Render the page at `query` and wait for its first listing. */
async function renderLoaded(query = '') {
  location.set(query);
  const gafaelfawr = fakeGafaelfawr();
  renderPage();
  await screen.findByRole('table', { name: 'Service tokens' });
  return gafaelfawr;
}

/** Check the page while a new listing is held: the old table, marked busy. */
function expectPreviousRowsBusy(previousKeys: (string | null | undefined)[]) {
  expect(table()).toBeInTheDocument();
  expect(isBusy()).toBe(true);
  expect(rowKeys()).toEqual(previousKeys);
  expect(screen.queryByText(/loading service tokens/i)).not.toBeInTheDocument();
}

beforeEach(() => {
  resetDevUserTokens();
});

afterEach(() => {
  location.releasePushes();
  vi.unstubAllGlobals();
  // A test that takes the browser offline must not leave it so.
  onlineManager.setOnline(true);
});

describe('ServiceTokenPageClient loading a new listing', () => {
  test('shows "Loading service tokens…" on the first load, with no rows yet', async () => {
    location.set('');
    const release = fakeGafaelfawr().holdListings();
    renderPage();

    expect(screen.getByText(/loading service tokens/i)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    release();
    expect(
      await screen.findByText('Showing 50 of 53 tokens')
    ).toBeInTheDocument();
    expect(isBusy()).toBe(false);
  });

  test('shows "Loading service tokens…", not an empty list, while the first load waits offline', async () => {
    location.set('');
    fakeGafaelfawr();
    // TanStack Query pauses, rather than sends or fails, a request made
    // offline.
    onlineManager.setOnline(false);
    renderPage();

    expect(screen.getByText(/loading service tokens/i)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(
      screen.queryByText('No service tokens exist.')
    ).not.toBeInTheDocument();

    act(() => onlineManager.setOnline(true));
    expect(
      await screen.findByText('Showing 50 of 53 tokens')
    ).toBeInTheDocument();
  });

  test('keeps the previous rows on screen, busy, while a header click re-sorts', async () => {
    const user = userEvent.setup();
    const gafaelfawr = await renderLoaded();
    const byUsername = rowKeys();

    const release = gafaelfawr.holdListings();
    await user.click(screen.getByRole('button', { name: /^Created/ }));

    expectPreviousRowsBusy(byUsername);

    release();
    await waitFor(() => expect(isBusy()).toBe(false));
    expect(rowKeys()).not.toEqual(byUsername);
    expect(
      screen.getByRole('columnheader', { name: /^Created/ })
    ).toHaveAttribute('aria-sort', 'ascending');
  });

  test.each([
    ['Enter', '{Enter}'],
    ['Space', ' '],
  ])(
    'keeps focus on a header activated with %s once the new rows arrive',
    async (_label, key) => {
      const user = userEvent.setup();
      const gafaelfawr = await renderLoaded();
      const byUsername = rowKeys();
      const created = screen.getByRole('button', { name: /^Created/ });
      created.focus();

      const release = gafaelfawr.holdListings();
      await user.keyboard(key);

      expectPreviousRowsBusy(byUsername);
      expect(created).toHaveFocus();

      release();
      await waitFor(() => expect(isBusy()).toBe(false));
      expect(rowKeys()).not.toEqual(byUsername);
      expect(screen.getByRole('button', { name: /^Created/ })).toHaveFocus();
    }
  );

  test.each<[string, string, (user: UserEvent) => Promise<void>]>([
    [
      'applying a bot-user filter',
      '',
      async (user) => {
        await user.type(
          screen.getByRole('textbox', { name: 'Bot user' }),
          'bot-mo{Enter}'
        );
      },
    ],
    [
      'clearing the filters',
      'username_prefix=bot-mo',
      async (user) => {
        await user.click(
          screen.getByRole('button', { name: /clear filters/i })
        );
      },
    ],
    [
      'toggling "Exact match"',
      'username_prefix=bot-mobu',
      async (user) => {
        await user.click(screen.getByRole('checkbox', { name: 'Exact match' }));
      },
    ],
    [
      'adding a scope',
      '',
      async (user) => {
        await user.click(screen.getByRole('button', { name: 'Scopes' }));
        await user.click(
          await within(scopePicker()).findByRole('checkbox', {
            name: 'read:tap',
          })
        );
        // The open picker hides the rest of the page from assistive
        // technology.
        await user.keyboard('{Escape}');
      },
    ],
    [
      'removing a scope',
      'scope=read%3Atap',
      async (user) => {
        await user.click(
          screen.getByRole('button', { name: 'Remove scope read:tap' })
        );
      },
    ],
  ])(
    'keeps the previous rows on screen, busy, after %s',
    async (_label, query, change) => {
      const user = userEvent.setup();
      const gafaelfawr = await renderLoaded(query);
      const before = rowKeys();
      const search = location.getSearch().toString();

      const release = gafaelfawr.holdListings();
      await change(user);

      // The change is a new listing...
      expect(location.getSearch().toString()).not.toBe(search);
      // ...but the previous one stays on screen until it arrives.
      expectPreviousRowsBusy(before);

      release();
      await waitFor(() => expect(isBusy()).toBe(false));
    }
  );

  test('says the new listing is loading, not empty, after leaving an empty filtered one', async () => {
    const user = userEvent.setup();
    const gafaelfawr = await renderLoaded('username_prefix=bot-zz');
    expect(
      within(table()).getByText('No service tokens match your filters.')
    ).toBeInTheDocument();

    const release = gafaelfawr.holdListings();
    await user.click(screen.getByRole('button', { name: /clear filters/i }));

    // The previous listing's emptiness stands in, but is not reported as the
    // new listing's.
    expect(isBusy()).toBe(true);
    expect(within(table()).getByText(/loading service tokens/i)).toBeVisible();
    expect(
      screen.queryByText('No service tokens exist.')
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('No service tokens match your filters.')
    ).not.toBeInTheDocument();

    release();
    expect(
      await screen.findByText('Showing 50 of 53 tokens')
    ).toBeInTheDocument();
    expect(isBusy()).toBe(false);
  });

  test('holds back "Load more" and Delete until the new rows arrive', async () => {
    const user = userEvent.setup();
    const gafaelfawr = await renderLoaded();
    const loadMore = () => screen.getByRole('button', { name: /load more/i });
    const deleteButtons = () =>
      screen.getAllByRole('button', { name: /^Delete token/ });

    const release = gafaelfawr.holdListings();
    await user.click(screen.getByRole('button', { name: /^Created/ }));

    // "Load more" is pending, which keeps it focusable; Delete is disabled.
    expect(loadMore()).toHaveAttribute('aria-disabled', 'true');
    for (const button of deleteButtons()) {
      expect(button).toBeDisabled();
    }

    release();
    await waitFor(() =>
      expect(loadMore()).not.toHaveAttribute('aria-disabled')
    );
    for (const button of deleteButtons()) {
      expect(button).toBeEnabled();
    }
  });

  test('shows the error with Retry, not the previous rows, when the new listing fails', async () => {
    const user = userEvent.setup();
    const gafaelfawr = await renderLoaded();

    const release = gafaelfawr.holdListings();
    await user.click(screen.getByRole('button', { name: /^Created/ }));
    release({ status: 422, message: 'Invalid cursor' });

    expect(
      await screen.findByText(/failed to load service tokens/i)
    ).toBeInTheDocument();
    expect(screen.getByText('Invalid cursor')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});

describe('ServiceTokenPageClient when "Load more" fails', () => {
  test('keeps the loaded rows, with the error beside them, until Retry loads the next page', async () => {
    const user = userEvent.setup();
    const gafaelfawr = await renderLoaded();
    const firstPage = rowKeys();

    const release = gafaelfawr.holdListings();
    await user.click(screen.getByRole('button', { name: /load more/i }));
    release({ status: 422, message: 'Invalid cursor' });

    expect(
      await screen.findByText(/failed to load more service tokens/i)
    ).toBeInTheDocument();
    expect(screen.getByText('Invalid cursor')).toBeInTheDocument();
    expect(rowKeys()).toEqual(firstPage);
    expect(screen.getByText('Showing 50 of 53 tokens')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /retry/i }));

    expect(
      await screen.findByText('Showing 53 of 53 tokens')
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/failed to load more service tokens/i)
    ).not.toBeInTheDocument();
    // The first page, the failed next page, then the next page again.
    expect(
      gafaelfawr
        .listingRequests()
        .map((request) => request.searchParams.has('cursor'))
    ).toEqual([false, true, true]);
  });
});

describe('ServiceTokenPageClient after a failed delete', () => {
  test('drops the failure once a filter is applied, though the token is still listed', async () => {
    const user = userEvent.setup();
    await renderLoaded();
    const firstRow = screen.getAllByRole('row')[1];
    const key = firstRow.querySelector('code')?.textContent ?? '';
    const username =
      within(firstRow).getByText(/^bot-/, { selector: 'span' }).textContent ??
      '';

    await user.click(
      within(firstRow).getByRole('button', { name: /^Delete token/ })
    );
    await user.click(screen.getByRole('button', { name: 'Delete token' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Permission denied'
    );

    // Narrow the list to the token's own bot user, which keeps it listed.
    await user.type(screen.getByLabelText('Bot user'), `${username}{Enter}`);
    await waitFor(() => expect(isBusy()).toBe(false));

    expect(location.getSearch().get('username_prefix')).toBe(username);
    expect(rowKeys()).toContain(key);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('ServiceTokenPageClient filtering the Scopes picker', () => {
  test('sends no listing request and leaves the URL as it is while the text is typed', async () => {
    const user = userEvent.setup();
    const gafaelfawr = await renderLoaded('scope=read%3Atap');
    const requests = gafaelfawr.listingRequests().length;
    const search = location.getSearch().toString();

    await user.click(screen.getByRole('button', { name: 'Scopes' }));
    const filterBox = await within(scopePicker()).findByRole('textbox', {
      name: 'Filter scopes',
    });
    await user.type(filterBox, 'exec{Enter}');

    expect(
      within(scopePicker())
        .getAllByRole('listitem')
        .map((item) => item.textContent)
    ).toEqual(['exec:notebook']);
    expect(location.getSearch().toString()).toBe(search);
    expect(gafaelfawr.listingRequests()).toHaveLength(requests);

    // The open picker hides the table from assistive technology.
    await user.keyboard('{Escape}');
    expect(isBusy()).toBe(false);
    expect(gafaelfawr.listingRequests()).toHaveLength(requests);
  });
});

describe('ServiceTokenPageClient ticking scopes before the URL follows', () => {
  test('keeps both of two quick scope ticks, in the URL and the listing', async () => {
    const user = userEvent.setup();
    const gafaelfawr = await renderLoaded();
    const scopeItem = (name: string) =>
      within(scopePicker()).getByRole('checkbox', { name });

    location.holdPushes();
    await user.click(screen.getByRole('button', { name: 'Scopes' }));
    await user.click(
      await within(scopePicker()).findByRole('checkbox', { name: 'read:tap' })
    );
    await user.click(scopeItem('exec:notebook'));

    // The URL reaches the first tick while the second is still on its way.
    act(() => location.commitNextPush());
    expect(location.getSearch().getAll('scope')).toEqual(['read:tap']);
    expect(scopeItem('exec:notebook')).toHaveAttribute('aria-checked', 'true');

    act(() => location.commitNextPush());
    expect(location.getSearch().getAll('scope')).toEqual([
      'read:tap',
      'exec:notebook',
    ]);
    await waitFor(() =>
      expect(
        gafaelfawr.listingRequests().at(-1)?.searchParams.getAll('scope')
      ).toEqual(['read:tap', 'exec:notebook'])
    );
  });
});

describe('ServiceTokenPageClient changing the sort and filters before the URL follows', () => {
  /** Tick `name` in the "Scopes" picker, then close it. */
  async function tickScope(user: UserEvent, name: string) {
    await user.click(screen.getByRole('button', { name: 'Scopes' }));
    await user.click(
      await within(scopePicker()).findByRole('checkbox', { name })
    );
    // The open picker hides the rest of the page from assistive technology.
    await user.keyboard('{Escape}');
  }

  /** The text of each selected-scope badge, in order. */
  function badgeScopes(): (string | null)[] {
    const list = screen.queryByRole('list', { name: /selected scopes/i });
    return list
      ? within(list)
          .getAllByRole('listitem')
          .map((item) => item.textContent)
      : [];
  }

  test('keeps a scope tick when a header is clicked before the URL follows', async () => {
    const user = userEvent.setup();
    const gafaelfawr = await renderLoaded();

    location.holdPushes();
    await tickScope(user, 'read:tap');
    await user.click(screen.getByRole('button', { name: /^Created/ }));
    act(() => location.commitLatestPush());

    expect(location.getSearch().getAll('scope')).toEqual(['read:tap']);
    expect(location.getSearch().get('sort')).toBe('created');
    expect(badgeScopes()).toEqual(['read:tap']);
    await waitFor(() => {
      const request = gafaelfawr.listingRequests().at(-1);
      expect(request?.searchParams.getAll('scope')).toEqual(['read:tap']);
      expect(request?.searchParams.get('sort')).toBe('created');
    });
  });

  test('keeps a sort when a bot-user filter is applied before the URL follows', async () => {
    const user = userEvent.setup();
    await renderLoaded();

    location.holdPushes();
    await user.click(screen.getByRole('button', { name: /^Created/ }));
    await user.type(
      screen.getByRole('textbox', { name: 'Bot user' }),
      'bot-mo{Enter}'
    );
    act(() => location.commitLatestPush());

    expect(location.getSearch().get('sort')).toBe('created');
    expect(location.getSearch().get('username_prefix')).toBe('bot-mo');
  });

  test('leaves no scope selected after "Clear filters" drops a tick still on its way', async () => {
    const user = userEvent.setup();
    await renderLoaded('username_prefix=bot-mo&sort=created');

    location.holdPushes();
    await tickScope(user, 'read:tap');
    await user.click(screen.getByRole('button', { name: /clear filters/i }));
    act(() => location.commitLatestPush());

    expect(location.getSearch().toString()).toBe('sort=created');
    expect(badgeScopes()).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Scopes' }));
    expect(
      within(scopePicker()).getByRole('checkbox', { name: 'read:tap' })
    ).toHaveAttribute('aria-checked', 'false');
  });
});
