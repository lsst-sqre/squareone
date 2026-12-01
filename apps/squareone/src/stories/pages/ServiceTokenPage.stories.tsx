import {
  mockServiceTokens,
  type TokenInfo,
} from '@lsst-sqre/gafaelfawr-client';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useEffect, useRef } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import ServiceTokenPageClient from '../../app/admin/service-tokens/ServiceTokenPageClient';
import { matchesRequest, requestUrl } from '../support/fetchStub';

/** The admin token listing the page calls (Gafaelfawr's default base URL). */
const TOKENS_PATH = '/auth/api/v1/tokens';

/**
 * Answers one call to the token listing. `call` counts the listing requests
 * the story has seen so far, starting at 0, so a story can fail first and
 * succeed on a retry.
 */
type ListingResponder = (url: URL, call: number) => Response;

/** The mock service tokens in the page's order: bot username A–Z. */
const tokensByUsername = [...mockServiceTokens].sort((a, b) =>
  a.username === b.username
    ? (b.created ?? 0) - (a.created ?? 0)
    : a.username < b.username
      ? -1
      : 1
);

/**
 * Serve `tokens` the way Gafaelfawr pages the listing: `limit` at a time, the
 * next page's cursor in a `Link` header, and the total in `X-Total-Count`.
 * The cursor here is just the next offset.
 */
function pagedListing(tokens: TokenInfo[]): ListingResponder {
  return (url) => {
    const limit = Number(url.searchParams.get('limit') ?? tokens.length);
    const offset = Number(url.searchParams.get('cursor') ?? 0);
    const page = tokens.slice(offset, offset + limit);
    const headers = new Headers({
      'Content-Type': 'application/json',
      'X-Total-Count': String(tokens.length),
    });
    if (offset + limit < tokens.length) {
      const next = new URL(url);
      next.searchParams.set('cursor', String(offset + limit));
      headers.set('Link', `<${next.href}>; rel="next"`);
    }
    return new Response(JSON.stringify(page), { status: 200, headers });
  };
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
          pagedListing(tokensByUsername)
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
    const usernames = canvas
      .getAllByRole('row')
      .slice(1)
      .map((row) => row.querySelector('td span')?.textContent);
    await expect(usernames).toEqual(tokensByUsername.map((t) => t.username));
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
        : pagedListing(tokensByUsername)(url, call)) as ListingResponder,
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
