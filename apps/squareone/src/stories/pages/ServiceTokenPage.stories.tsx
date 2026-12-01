import {
  mockServiceTokens,
  type TokenInfo,
} from '@lsst-sqre/gafaelfawr-client';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { getRouter } from '@storybook/nextjs-vite/navigation.mock';
import { useEffect, useRef } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import ServiceTokenPageClient from '../../app/admin/service-tokens/ServiceTokenPageClient';
import {
  buildLinkHeader,
  listAdminTokens,
  parseAdminTokenListParams,
} from '../../lib/mocks/adminTokenListing';
import {
  matchesRequest,
  requestMethod,
  requestUrl,
} from '../support/fetchStub';

/** The admin token listing the page calls (Gafaelfawr's default base URL). */
const TOKENS_PATH = '/auth/api/v1/tokens';

/** Gafaelfawr's login info, whose configured scopes fill the "Scopes" picker. */
const LOGIN_PATH = '/auth/api/v1/login';

/** The scopes the mocked Gafaelfawr is configured with. */
const configuredScopes = [
  'admin:token',
  'exec:notebook',
  'exec:portal',
  'read:image',
  'read:tap',
];

/** Login info for an admin holding `admin:token`. */
const mockLoginInfo = {
  csrf: 'mock-csrf-token',
  username: 'admin',
  scopes: ['admin:token', 'exec:admin'],
  config: {
    scopes: configuredScopes.map((name) => ({
      name,
      description: `The ${name} scope`,
    })),
  },
};

/**
 * The per-user token path a delete goes to (`/users/{username}/tokens/{key}`
 * under Gafaelfawr's default base URL), capturing the username and key.
 */
const USER_TOKEN_PATH = /^\/auth\/api\/v1\/users\/([^/]+)\/tokens\/([^/]+)$/;

/**
 * Answers one call to the token listing. `call` counts the listing requests
 * the story has seen so far, starting at 0, so a story can fail first and
 * succeed on a retry.
 */
type ListingResponder = (url: URL, call: number) => Response;

/** Answers a `DELETE` of one user's token. */
type RevokeResponder = (username: string, key: string) => Response;

/** Bot usernames of the mock service tokens, A–Z (the default sort). */
const usernamesAscending = mockServiceTokens.map((t) => t.username).sort();

/**
 * Serve `tokens` the way Gafaelfawr answers the listing, using the dev mock's
 * listing logic: filtered, sorted by the request's `sort` and `order`, `limit`
 * at a time, with the next page's cursor in a `Link` header and the total in
 * `X-Total-Count`.
 */
function pagedListing(tokens: TokenInfo[]): ListingResponder {
  return (url) => {
    const { query } = parseAdminTokenListParams(url.searchParams);
    const page = listAdminTokens(tokens, query);
    const headers = new Headers({
      'Content-Type': 'application/json',
      'X-Total-Count': String(page.totalCount),
      Link: buildLinkHeader(url, page),
    });
    return new Response(JSON.stringify(page.tokens), { status: 200, headers });
  };
}

/** The bot username shown on each table row, top to bottom. */
function rowUsernames(canvas: ReturnType<typeof within>): (string | null)[] {
  return canvas
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.querySelector('td span')?.textContent ?? null);
}

/** Answer with a Gafaelfawr `ErrorModel`. */
function errorListing(status: number, message: string): ListingResponder {
  return () =>
    new Response(
      JSON.stringify({ detail: [{ msg: message, type: 'error' }] }),
      {
        status,
        headers: { 'Content-Type': 'application/json' },
      }
    );
}

/**
 * Tokens a story can delete: the listing serves the current set and a
 * `DELETE` removes the token from it, as Gafaelfawr would. The story's
 * `beforeEach` calls `reset`, so every run starts from `initial`.
 */
function deletableTokens(initial: TokenInfo[]) {
  let tokens = [...initial];
  return {
    reset: () => {
      tokens = [...initial];
    },
    listing: ((url, call) =>
      pagedListing(tokens)(url, call)) as ListingResponder,
    revoke: ((username, key) => {
      tokens = tokens.filter(
        (token) => !(token.username === username && token.token === key)
      );
      return new Response(null, { status: 204 });
    }) as RevokeResponder,
  };
}

/** Sixty generated bot service tokens: more than one page of fifty. */
const manyTokens: TokenInfo[] = Array.from({ length: 60 }, (_, index) => {
  const n = String(index + 1).padStart(2, '0');
  return {
    username: `bot-story-${n}`,
    token_type: 'service',
    service: null,
    scopes: ['read:tap'],
    created: 1767225600 + index * 86400,
    expires: null,
    token: `StoryToken${n.padStart(12, '0')}`,
    token_name: null,
    last_used: null,
    parent: null,
  };
});

// Install the fetch stub once, during the first render (top-down, before the
// listing query's child effect fires), and restore it on unmount. The ref
// keeps a re-render from stacking a second stub or resetting the call count.
// Login info gets a fixed admin answer, and a token delete goes to `revoke`
// when the story supplies one; anything other than those and the token
// listing goes to the network as usual.
function MockFetchProvider({
  responder,
  revoke,
  children,
}: {
  responder: ListingResponder;
  revoke?: RevokeResponder;
  children: React.ReactNode;
}) {
  const originalFetch = useRef<typeof window.fetch | null>(null);
  if (originalFetch.current === null) {
    const passThrough = window.fetch;
    originalFetch.current = passThrough;
    let calls = 0;
    window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (matchesRequest(input, init, { pathname: TOKENS_PATH })) {
        const url = new URL(requestUrl(input), window.location.href);
        return responder(url, calls++);
      }
      const revokeMatch =
        revoke && requestMethod(input, init) === 'DELETE'
          ? new URL(requestUrl(input), window.location.href).pathname.match(
              USER_TOKEN_PATH
            )
          : null;
      if (revoke && revokeMatch) {
        return revoke(
          decodeURIComponent(revokeMatch[1]),
          decodeURIComponent(revokeMatch[2])
        );
      }
      if (matchesRequest(input, init, { pathname: LOGIN_PATH })) {
        return new Response(JSON.stringify(mockLoginInfo), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return passThrough(input, init);
    }) as typeof window.fetch;
  }
  useEffect(() => {
    return () => {
      if (originalFetch.current) {
        window.fetch = originalFetch.current;
      }
    };
  }, []);
  return <>{children}</>;
}

const meta: Meta<typeof ServiceTokenPageClient> = {
  title: 'Pages/Admin/ServiceTokenPage',
  component: ServiceTokenPageClient,
  decorators: [
    // biome-ignore lint/suspicious/noExplicitAny: Storybook decorator accepts any Story component
    (Story: any, context) => (
      <MockFetchProvider
        responder={
          (context.parameters.tokenListing as ListingResponder | undefined) ??
          pagedListing(mockServiceTokens)
        }
        revoke={context.parameters.tokenRevoke as RevokeResponder | undefined}
      >
        <Story />
      </MockFetchProvider>
    ),
  ],
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: {
        pathname: '/admin/service-tokens',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof ServiceTokenPageClient>;

/**
 * The landing page: the introduction and "Create a service token" button,
 * then every bot user's service tokens by bot username.
 */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      await canvas.findByRole('heading', { level: 1, name: 'Service tokens' })
    ).toBeInTheDocument();
    // The intro steers admins to a GafaelfawrServiceToken resource for in-cluster
    // services via an external docs link.
    await expect(
      canvas.getByRole('link', { name: 'GafaelfawrServiceToken resource' })
    ).toHaveAttribute(
      'href',
      'https://gafaelfawr.lsst.io/user-guide/service-tokens.html'
    );
    await expect(
      canvas.getByRole('link', { name: 'Create a service token' })
    ).toHaveAttribute('href', '/admin/service-tokens/new');
    await expect(
      canvas.getByText(/regenerated by Gafaelfawr after it is deleted/i)
    ).toBeInTheDocument();
    // No lookup box: the list replaces it, and the only text box filters it.
    await expect(canvas.getAllByRole('textbox')).toEqual([
      canvas.getByRole('textbox', { name: 'Bot user' }),
    ]);

    // Every token is listed, bot usernames A–Z.
    await expect(
      await canvas.findByText('Showing 8 of 8 tokens')
    ).toBeInTheDocument();
    await expect(rowUsernames(canvas)).toEqual(usernamesAscending);
    await expect(
      canvas.getByRole('columnheader', { name: /^Bot user/ })
    ).toHaveAttribute('aria-sort', 'ascending');
  },
};

/**
 * A sort in the URL (here `?sort=created&order=desc`, newest first) is sent to
 * Gafaelfawr and shown on the headers, so a shared or reloaded URL reproduces
 * the view.
 */
export const SortedFromUrl: Story = {
  name: 'Sorted from the URL',
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: {
        pathname: '/admin/service-tokens',
        query: { sort: 'created', order: 'desc' },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      await canvas.findByText('Showing 8 of 8 tokens')
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole('columnheader', { name: /^Created/ })
    ).toHaveAttribute('aria-sort', 'descending');
    const newestFirst = [...mockServiceTokens]
      .sort((a, b) => (b.created ?? 0) - (a.created ?? 0))
      .map((t) => t.username);
    await expect(rowUsernames(canvas)).toEqual(newestFirst);
  },
};

/** An unknown `sort` / `order` in the URL falls back to the default sort. */
export const UnknownSortInUrl: Story = {
  name: 'Unknown sort in the URL',
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: {
        pathname: '/admin/service-tokens',
        query: { sort: 'bogus', order: 'sideways' },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      await canvas.findByText('Showing 8 of 8 tokens')
    ).toBeInTheDocument();
    await expect(rowUsernames(canvas)).toEqual(usernamesAscending);
    await expect(
      canvas.getByRole('columnheader', { name: /^Bot user/ })
    ).toHaveAttribute('aria-sort', 'ascending');
  },
};

/**
 * Clicking a sortable header pushes the new sort into the URL (a history
 * entry), which is what re-requests the listing.
 */
export const SortFromHeader: Story = {
  name: 'Sort from a header',
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByText('Showing 8 of 8 tokens');
    await userEvent.click(canvas.getByRole('button', { name: /^Created/ }));
    await waitFor(() =>
      expect(getRouter().push).toHaveBeenCalledWith(
        '/admin/service-tokens?sort=created',
        { scroll: false }
      )
    );
  },
};

/**
 * A username prefix in the URL (`?username_prefix=bot-mo`) lists only the bots
 * whose username starts with it, and the count is the filtered total.
 */
export const PrefixFilterFromUrl: Story = {
  name: 'Prefix filter from the URL',
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: {
        pathname: '/admin/service-tokens',
        query: { username_prefix: 'bot-mo' },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      await canvas.findByText('Showing 3 of 3 tokens')
    ).toBeInTheDocument();
    await expect(rowUsernames(canvas)).toEqual([
      'bot-mobu',
      'bot-mobu',
      'bot-mobu-tap',
    ]);
    await expect(canvas.getByRole('textbox', { name: 'Bot user' })).toHaveValue(
      'bot-mo'
    );
    await expect(
      canvas.getByRole('checkbox', { name: 'Exact match' })
    ).not.toBeChecked();
  },
};

/**
 * An exact username in the URL (`?username=bot-mobu`) hides `bot-mobu-tap`,
 * which the same text matches as a prefix.
 */
export const ExactFilterFromUrl: Story = {
  name: 'Exact filter from the URL',
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: {
        pathname: '/admin/service-tokens',
        query: { username: 'bot-mobu' },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      await canvas.findByText('Showing 2 of 2 tokens')
    ).toBeInTheDocument();
    await expect(rowUsernames(canvas)).toEqual(['bot-mobu', 'bot-mobu']);
    await expect(
      canvas.getByRole('checkbox', { name: 'Exact match' })
    ).toBeChecked();
  },
};

/** A filter that matches nothing says so, rather than that no tokens exist. */
export const NoMatch: Story = {
  name: 'No match',
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: {
        pathname: '/admin/service-tokens',
        query: { username_prefix: 'bot-zz' },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      await canvas.findByText('No service tokens match your filters.')
    ).toBeInTheDocument();
  },
};

/** Spy on the listing requests of the invalid-filter story. */
const invalidFilterListing = fn(pagedListing(mockServiceTokens));

/**
 * An invalid filter in a hand-edited URL (`?username_prefix=Bot_X`) is shown
 * with an inline error, and the list is not requested at all.
 */
export const InvalidFilterFromUrl: Story = {
  name: 'Invalid filter from the URL',
  parameters: {
    tokenListing: invalidFilterListing,
    nextjs: {
      appDirectory: true,
      navigation: {
        pathname: '/admin/service-tokens',
        query: { username_prefix: 'Bot_X' },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      await canvas.findByText(/lowercase letters, digits, and hyphens/)
    ).toBeInTheDocument();
    await expect(canvas.getByRole('textbox', { name: 'Bot user' })).toHaveValue(
      'Bot_X'
    );
    await expect(canvas.queryByRole('table')).toBeNull();
    await expect(canvas.queryByText(/loading service tokens/i)).toBeNull();
    await expect(invalidFilterListing).not.toHaveBeenCalled();
  },
};

/**
 * Submitting the "Bot user" box pushes the filter into the URL (a history
 * entry), keeping the sort; typing alone pushes nothing.
 */
export const FilterFromBox: Story = {
  name: 'Filter from the box',
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: {
        pathname: '/admin/service-tokens',
        query: { sort: 'created' },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByText('Showing 8 of 8 tokens');
    const box = canvas.getByRole('textbox', { name: 'Bot user' });
    await userEvent.type(box, 'bot-mo');
    await expect(getRouter().push).not.toHaveBeenCalled();

    await userEvent.type(box, '{Enter}');
    await waitFor(() =>
      expect(getRouter().push).toHaveBeenCalledWith(
        '/admin/service-tokens?sort=created&username_prefix=bot-mo',
        { scroll: false }
      )
    );
  },
};

/**
 * Scopes in the URL (`?scope=read:tap&scope=exec:notebook`, repeated) list only
 * the tokens holding both, and are shown as badges.
 */
export const ScopeFilterFromUrl: Story = {
  name: 'Scope filter from the URL',
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: {
        pathname: '/admin/service-tokens',
        query: [
          ['scope', 'read:tap'],
          ['scope', 'exec:notebook'],
        ],
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      await canvas.findByText('Showing 3 of 3 tokens')
    ).toBeInTheDocument();
    await expect(rowUsernames(canvas)).toEqual([
      'bot-mobu',
      'bot-mobu',
      'bot-noteburst',
    ]);
    const badges = canvas.getByRole('list', { name: 'Selected scopes' });
    await expect(
      within(badges)
        .getAllByRole('listitem')
        .map((item) => item.textContent)
    ).toEqual(['read:tap', 'exec:notebook']);
  },
};

/**
 * The scope filter combines with the bot-user filter and the sort
 * (`?username_prefix=bot-mo&scope=exec:notebook&sort=created`): `bot-mobu-tap`
 * matches the prefix but lacks the scope.
 */
export const ScopesWithBotUserAndSort: Story = {
  name: 'Scopes with a bot-user filter and sort',
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: {
        pathname: '/admin/service-tokens',
        query: [
          ['username_prefix', 'bot-mo'],
          ['scope', 'exec:notebook'],
          ['sort', 'created'],
        ],
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      await canvas.findByText('Showing 2 of 2 tokens')
    ).toBeInTheDocument();
    await expect(rowUsernames(canvas)).toEqual(['bot-mobu', 'bot-mobu']);
    await expect(
      canvas.getByRole('columnheader', { name: /^Created/ })
    ).toHaveAttribute('aria-sort', 'ascending');
  },
};

/** Spy on the listing requests of the unlisted-scope story. */
const unlistedScopeListing = fn(pagedListing(mockServiceTokens));

/**
 * A scope Gafaelfawr is not configured with (`?scope=some:unlisted`) still
 * filters the list and shows as a removable badge, while a malformed one
 * (`?scope=bad scope`) is ignored and never sent.
 */
export const UnlistedAndMalformedScopes: Story = {
  name: 'Unlisted and malformed scopes in the URL',
  parameters: {
    tokenListing: unlistedScopeListing,
    nextjs: {
      appDirectory: true,
      navigation: {
        pathname: '/admin/service-tokens',
        query: [
          ['scope', 'some:unlisted'],
          ['scope', 'bad scope'],
        ],
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      await canvas.findByText('No service tokens match your filters.')
    ).toBeInTheDocument();
    const badges = canvas.getByRole('list', { name: 'Selected scopes' });
    await expect(
      within(badges)
        .getAllByRole('listitem')
        .map((item) => item.textContent)
    ).toEqual(['some:unlisted']);
    const [listingUrl] = unlistedScopeListing.mock.lastCall ?? [];
    await expect(listingUrl?.searchParams.getAll('scope')).toEqual([
      'some:unlisted',
    ]);

    await userEvent.click(
      canvas.getByRole('button', { name: 'Remove scope some:unlisted' })
    );
    await waitFor(() =>
      expect(getRouter().push).toHaveBeenCalledWith('/admin/service-tokens', {
        scroll: false,
      })
    );
  },
};

/**
 * The "Scopes" picker lists the scopes configured in Gafaelfawr's login info
 * under a "Filter scopes" box. Typing narrows the list without touching the
 * URL; ticking a scope pushes it into the URL as a `scope` parameter (a
 * history entry).
 */
export const PickScope: Story = {
  name: 'Pick a scope',
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);

    await canvas.findByText('Showing 8 of 8 tokens');
    await userEvent.click(canvas.getByRole('button', { name: 'Scopes' }));
    const picker = await body.findByRole('dialog', {
      name: 'Tokens holding all of',
    });
    const filterBox = await within(picker).findByRole('textbox', {
      name: 'Filter scopes',
    });
    const listedScopes = () =>
      within(picker)
        .getAllByRole('listitem')
        .map((item) => item.textContent);
    await expect(listedScopes()).toEqual(configuredScopes);

    await userEvent.type(filterBox, 'tap');
    await expect(listedScopes()).toEqual(['read:tap']);
    await expect(getRouter().push).not.toHaveBeenCalled();

    await userEvent.click(
      within(picker).getByRole('checkbox', { name: 'read:tap' })
    );
    await waitFor(() =>
      expect(getRouter().push).toHaveBeenCalledWith(
        '/admin/service-tokens?scope=read%3Atap',
        { scroll: false }
      )
    );
  },
};

/**
 * "Clear filters" removes the bot-user and scope filters from the URL together
 * and keeps the sort.
 */
export const ClearFilters: Story = {
  name: 'Clear filters',
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: {
        pathname: '/admin/service-tokens',
        query: [
          ['username', 'bot-mobu'],
          ['scope', 'read:tap'],
          ['order', 'desc'],
        ],
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByText('Showing 2 of 2 tokens');
    await userEvent.click(
      canvas.getByRole('button', { name: /clear filters/i })
    );
    await waitFor(() =>
      expect(getRouter().push).toHaveBeenCalledWith(
        '/admin/service-tokens?order=desc',
        { scroll: false }
      )
    );
  },
};

/**
 * More than one page of tokens: "Load more" appends the next page until every
 * token is shown, then disappears.
 */
export const LoadMore: Story = {
  name: 'Load more',
  parameters: {
    tokenListing: pagedListing(manyTokens),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      await canvas.findByText('Showing 50 of 60 tokens')
    ).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: /load more/i }));
    await expect(
      await canvas.findByText('Showing 60 of 60 tokens')
    ).toBeInTheDocument();
    await expect(canvas.getByText('bot-story-60')).toBeInTheDocument();
    await expect(
      canvas.queryByRole('button', { name: /load more/i })
    ).toBeNull();
  },
};

/** No service tokens at all. */
export const Empty: Story = {
  parameters: {
    tokenListing: pagedListing([]),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      await canvas.findByText('No service tokens exist.')
    ).toBeInTheDocument();
  },
};

/** Gafaelfawr answers 403: a warning names the scope the API requires. */
export const Forbidden: Story = {
  parameters: {
    tokenListing: errorListing(403, 'Permission denied'),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(await canvas.findByText('admin:token')).toBeInTheDocument();
    await expect(canvas.queryByRole('button', { name: /retry/i })).toBeNull();
  },
};

/**
 * Gafaelfawr predates the listing endpoint (405): an informational note, with
 * no retry.
 */
export const ListingUnsupported: Story = {
  name: 'Listing unsupported',
  parameters: {
    tokenListing: errorListing(405, 'Method Not Allowed'),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      await canvas.findByText(/does not support listing service tokens yet/i)
    ).toBeInTheDocument();
    await expect(canvas.queryByRole('button', { name: /retry/i })).toBeNull();
  },
};

/**
 * Any other failure shows Gafaelfawr's message and a Retry button; here the
 * retry succeeds.
 */
export const ErrorWithRetry: Story = {
  name: 'Error with retry',
  parameters: {
    tokenListing: ((url, call) =>
      call === 0
        ? errorListing(422, 'Invalid cursor')(url, call)
        : pagedListing(mockServiceTokens)(url, call)) as ListingResponder,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(await canvas.findByText('Invalid cursor')).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: /retry/i }));
    await expect(
      await canvas.findByText('Showing 8 of 8 tokens')
    ).toBeInTheDocument();
  },
};

/** The token the deletion stories delete: bot-times-square's. */
const deletedToken = mockServiceTokens[1];

/** Choose a row's Delete action and confirm it in the dialog. */
async function deleteFromRow(canvasElement: HTMLElement, token: TokenInfo) {
  const canvas = within(canvasElement);
  const body = within(canvasElement.ownerDocument.body);
  await userEvent.click(
    canvas.getByRole('button', {
      name: `Delete token ${token.token} of ${token.username}`,
    })
  );
  const dialog = await body.findByRole('dialog');
  await expect(dialog).toHaveAccessibleDescription(
    new RegExp(`token ${token.token} of ${token.username}`)
  );
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Delete token' })
  );
}

/** The deletable tokens behind the delete story. */
const deleteStoryTokens = deletableTokens(mockServiceTokens);

/**
 * Deleting a token from its row, once confirmed, revokes it as its bot user;
 * the list then refreshes in place, without the row and with a lower count.
 */
export const DeleteToken: Story = {
  name: 'Delete a token',
  parameters: {
    tokenListing: deleteStoryTokens.listing,
    tokenRevoke: deleteStoryTokens.revoke,
  },
  beforeEach: () => {
    deleteStoryTokens.reset();
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByText('Showing 8 of 8 tokens');
    await deleteFromRow(canvasElement, deletedToken);

    await expect(
      await canvas.findByText('Showing 7 of 7 tokens')
    ).toBeInTheDocument();
    await expect(canvas.queryByText(deletedToken.token)).toBeNull();
    await expect(canvas.queryByRole('alert')).toBeNull();
  },
};

/**
 * A delete Gafaelfawr refuses shows its error above the table, and the row
 * and count stay as they were.
 */
export const DeleteFailed: Story = {
  name: 'Delete failed',
  parameters: {
    tokenRevoke: (() =>
      new Response(
        JSON.stringify({
          detail: [{ msg: 'Permission denied', type: 'permission_denied' }],
        }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      )) as RevokeResponder,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByText('Showing 8 of 8 tokens');
    await deleteFromRow(canvasElement, deletedToken);

    const alert = await canvas.findByRole('alert');
    await expect(alert).toHaveTextContent(deletedToken.token);
    await expect(alert).toHaveTextContent('Permission denied');
    await expect(canvas.getByText(deletedToken.token)).toBeInTheDocument();
    await expect(canvas.getByText('Showing 8 of 8 tokens')).toBeInTheDocument();
  },
};
