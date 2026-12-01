import {
  mockServiceTokens,
  type TokenInfo,
} from '@lsst-sqre/gafaelfawr-client';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { getRouter } from '@storybook/nextjs-vite/navigation.mock';
import { useEffect, useRef } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import ServiceTokenPageClient from '../../app/admin/service-tokens/ServiceTokenPageClient';
import {
  buildLinkHeader,
  listAdminTokens,
  parseAdminTokenListParams,
} from '../../lib/mocks/adminTokenListing';
import { matchesRequest, requestUrl } from '../support/fetchStub';

/** The admin token listing the page calls (Gafaelfawr's default base URL). */
const TOKENS_PATH = '/auth/api/v1/tokens';

/**
 * Answers one call to the token listing. `call` counts the listing requests
 * the story has seen so far, starting at 0, so a story can fail first and
 * succeed on a retry.
 */
type ListingResponder = (url: URL, call: number) => Response;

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
// Anything other than the token listing goes to the network as usual.
function MockFetchProvider({
  responder,
  children,
}: {
  responder: ListingResponder;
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
    // No lookup box: the list replaces it.
    await expect(canvas.queryByRole('textbox')).toBeNull();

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
        '/admin/service-tokens?sort=created'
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
