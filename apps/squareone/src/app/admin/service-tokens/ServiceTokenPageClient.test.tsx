import type {
  TokenInfo,
  UseAdminTokensReturn,
  UseLoginInfoReturn,
} from '@lsst-sqre/gafaelfawr-client';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

// Only the listing and delete hooks are mocked; the error classes and fixtures
// stay real so the tests exercise the same error classification the app does.
// Deleting, which needs the network, is covered end to end in
// `ServiceTokenPageClient.delete.test.tsx`.
vi.mock('@lsst-sqre/gafaelfawr-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@lsst-sqre/gafaelfawr-client')>()),
  useAdminTokens: vi.fn(),
  useDeleteToken: vi.fn(() => ({
    deleteToken: vi.fn(),
    isDeleting: false,
    error: null,
    reset: vi.fn(),
  })),
}));

vi.mock('../../../hooks/useRepertoireUrl', () => ({
  useRepertoireUrl: vi.fn(() => 'https://example.org/.well-known/repertoire'),
}));

// The "Scopes" picker offers the scopes configured in Gafaelfawr, from its
// login info.
vi.mock('../../../hooks/useLoginInfo', () => ({
  useLoginInfo: vi.fn(),
}));

// The listing's sort lives in the URL (useServiceTokenFilters), so the App
// Router navigation hooks are mocked with a settable query string.
const mockPush = vi.fn();
let mockSearchParams = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => '/admin/service-tokens',
  useSearchParams: () => mockSearchParams,
}));

// Render next/link as a plain anchor so the "Create a service token" link's
// href can be asserted.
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
import {
  GafaelfawrError,
  mockServiceTokens,
  useAdminTokens,
} from '@lsst-sqre/gafaelfawr-client';
import { useLoginInfo } from '../../../hooks/useLoginInfo';
import { useRepertoireUrl } from '../../../hooks/useRepertoireUrl';
import ServiceTokenPageClient from './ServiceTokenPageClient';

/** A `useLoginInfo` return for an admin, with these configured scopes. */
function mockLoginInfo(configuredScopes: string[]): UseLoginInfoReturn {
  return {
    loginInfo: {
      csrf: 'mock-csrf-token',
      username: 'admin',
      scopes: ['admin:token'],
      config: {
        scopes: configuredScopes.map((name) => ({
          name,
          description: `The ${name} scope`,
        })),
      },
    },
    query: null,
    csrfToken: 'mock-csrf-token',
    isLoading: false,
    isPending: false,
    error: null,
    refetch: vi.fn(),
  };
}

/** The scopes the mocked Gafaelfawr is configured with. */
const CONFIGURED_SCOPES = ['admin:token', 'exec:notebook', 'read:tap'];

/** The open "Scopes" picker, named by its "Tokens holding all of" heading. */
const scopePicker = () =>
  screen.getByRole('dialog', { name: 'Tokens holding all of' });

// Every test starts at the default, clean URL, signed in as an admin.
beforeEach(() => {
  mockSearchParams = new URLSearchParams();
  vi.mocked(useLoginInfo).mockReturnValue(mockLoginInfo(CONFIGURED_SCOPES));
});

/** A `useAdminTokens` return with everything at its resting value. */
function mockListing(
  overrides: Partial<UseAdminTokensReturn> = {}
): UseAdminTokensReturn {
  return {
    tokens: [],
    isPending: false,
    isLoading: false,
    isFetching: false,
    isLoadingMore: false,
    isPlaceholderData: false,
    isRefetching: false,
    error: null,
    isLoadMoreError: false,
    hasMore: false,
    totalCount: 0,
    loadMore: vi.fn(),
    refetch: vi.fn(),
    ...overrides,
  };
}

/** Render the page over a listing that returned `tokens`. */
function renderWithTokens(tokens: TokenInfo[], totalCount = tokens.length) {
  vi.mocked(useAdminTokens).mockReturnValue(
    mockListing({ tokens, totalCount })
  );
  render(<ServiceTokenPageClient />);
}

/** Render the page over a listing that failed with `error`. */
function renderWithError(error: Error, refetch = vi.fn()) {
  vi.mocked(useAdminTokens).mockReturnValue(
    mockListing({ tokens: undefined, totalCount: null, error, refetch })
  );
  render(<ServiceTokenPageClient />);
}

describe('ServiceTokenPageClient intro', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAdminTokens).mockReturnValue(mockListing());
  });

  test('renders the page heading', () => {
    render(<ServiceTokenPageClient />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Service tokens' })
    ).toBeInTheDocument();
  });

  test('renders a Lede introducing service tokens as machine access', () => {
    render(<ServiceTokenPageClient />);

    expect(
      screen.getByText(
        'Service tokens provide machine access to the Rubin Science Platform.'
      )
    ).toBeInTheDocument();
  });

  test('explains that a service token is not tied to a user account', () => {
    render(<ServiceTokenPageClient />);

    expect(
      screen.getByText(/not tied to a specific user account/i)
    ).toBeInTheDocument();
  });

  test('links the GafaelfawrServiceToken resource to the external docs', () => {
    render(<ServiceTokenPageClient />);

    const link = screen.getByRole('link', {
      name: 'GafaelfawrServiceToken resource',
    });
    expect(link).toHaveAttribute(
      'href',
      'https://gafaelfawr.lsst.io/user-guide/service-tokens.html'
    );
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noreferrer');
  });

  test('renders a Create a service token link to the /new page', () => {
    render(<ServiceTokenPageClient />);

    const link = screen.getByRole('link', { name: 'Create a service token' });
    expect(link).toHaveAttribute('href', '/admin/service-tokens/new');
  });

  test('notes that Gafaelfawr regenerates a resource-managed token after deletion', () => {
    render(<ServiceTokenPageClient />);

    expect(
      screen.getByText(/regenerated by Gafaelfawr after it is deleted/i)
    ).toBeInTheDocument();
  });

  test('has no bot-user lookup box, only the list filter', () => {
    render(<ServiceTokenPageClient />);

    expect(screen.getAllByRole('textbox')).toEqual([
      screen.getByRole('textbox', { name: 'Bot user' }),
    ]);
    expect(
      screen.queryByRole('button', { name: /look up tokens/i })
    ).not.toBeInTheDocument();
  });
});

describe('ServiceTokenPageClient listing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('lists every service token sorted by bot username, a page at a time', () => {
    renderWithTokens(mockServiceTokens);

    expect(useRepertoireUrl).toHaveBeenCalled();
    expect(useAdminTokens).toHaveBeenCalledWith(
      { tokenType: 'service', sort: 'username', order: 'asc', limit: 50 },
      'https://example.org/.well-known/repertoire'
    );
  });

  test('shows the tokens with a shown-of-total count', () => {
    renderWithTokens(mockServiceTokens.slice(0, 2), 53);

    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText(mockServiceTokens[0].token)).toBeInTheDocument();
    expect(screen.getByText(mockServiceTokens[1].token)).toBeInTheDocument();
    expect(screen.getByText('Showing 2 of 53 tokens')).toBeInTheDocument();
  });

  test('loads the next page from "Load more"', async () => {
    const loadMore = vi.fn();
    vi.mocked(useAdminTokens).mockReturnValue(
      mockListing({
        tokens: mockServiceTokens.slice(0, 2),
        totalCount: 53,
        hasMore: true,
        loadMore,
      })
    );
    render(<ServiceTokenPageClient />);

    await userEvent.click(screen.getByRole('button', { name: /load more/i }));
    expect(loadMore).toHaveBeenCalledTimes(1);
  });

  test('shows a loading state before the first page arrives', () => {
    vi.mocked(useAdminTokens).mockReturnValue(
      mockListing({
        tokens: undefined,
        totalCount: null,
        isPending: true,
        isLoading: true,
      })
    );
    render(<ServiceTokenPageClient />);

    expect(screen.getByText(/loading service tokens/i)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  test('shows the loading state, not an empty list, while the first load is paused offline', () => {
    vi.mocked(useAdminTokens).mockReturnValue(
      mockListing({
        tokens: undefined,
        totalCount: null,
        isPending: true,
        isLoading: false,
      })
    );
    render(<ServiceTokenPageClient />);

    expect(screen.getByText(/loading service tokens/i)).toBeInTheDocument();
    expect(
      screen.queryByText('No service tokens exist.')
    ).not.toBeInTheDocument();
  });

  test('keeps the previous rows, marked busy, while a new listing loads', () => {
    vi.mocked(useAdminTokens).mockReturnValue(
      mockListing({
        tokens: mockServiceTokens.slice(0, 2),
        totalCount: 53,
        hasMore: true,
        isFetching: true,
        isPlaceholderData: true,
      })
    );
    render(<ServiceTokenPageClient />);

    const table = screen.getByRole('table', { name: 'Service tokens' });
    expect(table.closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText(mockServiceTokens[0].token)).toBeInTheDocument();
    expect(
      screen.queryByText(/loading service tokens/i)
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /load more/i })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    for (const button of screen.getAllByRole('button', { name: /^Delete/ })) {
      expect(button).toBeDisabled();
    }
  });

  test('says so when no service tokens exist', () => {
    renderWithTokens([]);

    expect(screen.getByText('No service tokens exist.')).toBeInTheDocument();
  });
});

describe('ServiceTokenPageClient sorting', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('lists in the sort the URL asks for', () => {
    mockSearchParams = new URLSearchParams({ sort: 'created', order: 'desc' });
    renderWithTokens(mockServiceTokens);

    expect(useAdminTokens).toHaveBeenCalledWith(
      { tokenType: 'service', sort: 'created', order: 'desc', limit: 50 },
      'https://example.org/.well-known/repertoire'
    );
  });

  test('shows the URL sort on the column headers', () => {
    mockSearchParams = new URLSearchParams({ sort: 'created', order: 'desc' });
    renderWithTokens(mockServiceTokens);

    expect(
      screen.getByRole('columnheader', { name: /^Created/ })
    ).toHaveAttribute('aria-sort', 'descending');
    expect(
      screen.getByRole('columnheader', { name: /^Bot user/ })
    ).toHaveAttribute('aria-sort', 'none');
  });

  test('pushes a header click into the URL', async () => {
    renderWithTokens(mockServiceTokens);

    await userEvent.click(screen.getByRole('button', { name: /^Created/ }));

    expect(mockPush).toHaveBeenCalledWith(
      '/admin/service-tokens?sort=created',
      { scroll: false }
    );
  });

  test('falls back to the default sort for unknown URL values', () => {
    mockSearchParams = new URLSearchParams({
      sort: 'bogus',
      order: 'sideways',
    });
    renderWithTokens(mockServiceTokens);

    expect(useAdminTokens).toHaveBeenCalledWith(
      { tokenType: 'service', sort: 'username', order: 'asc', limit: 50 },
      'https://example.org/.well-known/repertoire'
    );
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: /^Bot user/ })
    ).toHaveAttribute('aria-sort', 'ascending');
  });
});

describe('ServiceTokenPageClient bot-user filter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('lists only bot users with the URL prefix', () => {
    mockSearchParams = new URLSearchParams({ username_prefix: 'bot-mo' });
    renderWithTokens(mockServiceTokens);

    expect(useAdminTokens).toHaveBeenCalledWith(
      {
        tokenType: 'service',
        sort: 'username',
        order: 'asc',
        limit: 50,
        usernamePrefix: 'bot-mo',
      },
      'https://example.org/.well-known/repertoire'
    );
    expect(screen.getByRole('textbox', { name: 'Bot user' })).toHaveValue(
      'bot-mo'
    );
  });

  test('lists only the exact bot user in the URL, keeping the sort', () => {
    mockSearchParams = new URLSearchParams({
      username: 'bot-mobu',
      sort: 'created',
    });
    renderWithTokens(mockServiceTokens);

    expect(useAdminTokens).toHaveBeenCalledWith(
      {
        tokenType: 'service',
        sort: 'created',
        order: 'asc',
        limit: 50,
        username: 'bot-mobu',
      },
      'https://example.org/.well-known/repertoire'
    );
    expect(screen.getByRole('checkbox', { name: 'Exact match' })).toBeChecked();
  });

  test('pushes a submitted prefix into the URL', async () => {
    renderWithTokens(mockServiceTokens);

    await userEvent.type(
      screen.getByRole('textbox', { name: 'Bot user' }),
      'bot-mo{Enter}'
    );

    expect(mockPush).toHaveBeenCalledWith(
      '/admin/service-tokens?username_prefix=bot-mo',
      { scroll: false }
    );
  });

  test('clears the filter from "Clear filters", keeping the sort', async () => {
    mockSearchParams = new URLSearchParams({
      username_prefix: 'bot-mo',
      sort: 'created',
    });
    renderWithTokens(mockServiceTokens);

    await userEvent.click(
      screen.getByRole('button', { name: /clear filters/i })
    );

    expect(mockPush).toHaveBeenCalledWith(
      '/admin/service-tokens?sort=created',
      { scroll: false }
    );
  });

  test.each([
    ['prefix', { username_prefix: 'Bot_X' }],
    ['exact username', { username: 'mobu' }],
    ['exact username that is too long', { username: `bot-${'a'.repeat(61)}` }],
  ])('sends no request for an invalid %s in the URL', (_label, params) => {
    mockSearchParams = new URLSearchParams(params);
    vi.mocked(useAdminTokens).mockReturnValue(mockListing());
    render(<ServiceTokenPageClient />);

    expect(useAdminTokens).not.toHaveBeenCalled();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(
      screen.getByRole('textbox', { name: 'Bot user' })
    ).toHaveAccessibleDescription(/.+/);
  });

  test('pre-fills the exact bot user on the "Create a service token" link', () => {
    mockSearchParams = new URLSearchParams({
      username: 'bot-mobu',
      sort: 'created',
      scope: 'read:tap',
    });
    renderWithTokens(mockServiceTokens);

    expect(
      screen.getByRole('link', { name: 'Create a service token' })
    ).toHaveAttribute('href', '/admin/service-tokens/new?username=bot-mobu');
  });

  test.each([
    ['a prefix filter', { username_prefix: 'bot-mobu' }],
    ['an invalid exact bot user', { username: 'mobu' }],
    ['only a scope filter', { scope: 'read:tap' }],
  ])(
    'leaves the "Create a service token" link empty with %s',
    (_label, params) => {
      mockSearchParams = new URLSearchParams(params);
      renderWithTokens(mockServiceTokens);

      expect(
        screen.getByRole('link', { name: 'Create a service token' })
      ).toHaveAttribute('href', '/admin/service-tokens/new');
    }
  );

  test('says no token matches when a filtered list is empty', () => {
    mockSearchParams = new URLSearchParams({ username_prefix: 'bot-zz' });
    renderWithTokens([]);

    expect(
      screen.getByText('No service tokens match your filters.')
    ).toBeInTheDocument();
    expect(
      screen.queryByText('No service tokens exist.')
    ).not.toBeInTheDocument();
  });
});

describe('ServiceTokenPageClient scope filter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useLoginInfo).mockReturnValue(mockLoginInfo(CONFIGURED_SCOPES));
  });

  test('lists only tokens holding every URL scope, with the other filters and sort', () => {
    mockSearchParams = new URLSearchParams([
      ['username_prefix', 'bot-mo'],
      ['scope', 'read:tap'],
      ['scope', 'exec:notebook'],
      ['sort', 'created'],
    ]);
    renderWithTokens(mockServiceTokens);

    expect(useAdminTokens).toHaveBeenCalledWith(
      {
        tokenType: 'service',
        sort: 'created',
        order: 'asc',
        limit: 50,
        usernamePrefix: 'bot-mo',
        scopes: ['read:tap', 'exec:notebook'],
      },
      'https://example.org/.well-known/repertoire'
    );
  });

  test('ignores a malformed scope in the URL', () => {
    mockSearchParams = new URLSearchParams([
      ['scope', 'read tap'],
      ['scope', 'exec:notebook'],
    ]);
    renderWithTokens(mockServiceTokens);

    expect(useAdminTokens).toHaveBeenCalledWith(
      {
        tokenType: 'service',
        sort: 'username',
        order: 'asc',
        limit: 50,
        scopes: ['exec:notebook'],
      },
      'https://example.org/.well-known/repertoire'
    );
  });

  test('offers the scopes configured in Gafaelfawr in the Scopes picker', async () => {
    renderWithTokens(mockServiceTokens);

    await userEvent.click(screen.getByRole('button', { name: 'Scopes' }));

    expect(
      within(scopePicker())
        .getAllByRole('listitem')
        .map((item) => item.textContent)
    ).toEqual(CONFIGURED_SCOPES);
  });

  test('offers no scopes while login info is unavailable', async () => {
    vi.mocked(useLoginInfo).mockReturnValue({
      ...mockLoginInfo([]),
      loginInfo: null,
      isLoading: true,
    });
    renderWithTokens(mockServiceTokens);

    await userEvent.click(screen.getByRole('button', { name: 'Scopes' }));

    expect(within(scopePicker()).queryByRole('checkbox')).toBeNull();
    expect(
      within(scopePicker()).getByText('No scopes to choose from')
    ).toBeInTheDocument();
  });

  test('pushes a ticked scope into the URL, keeping the other filters', async () => {
    mockSearchParams = new URLSearchParams([
      ['username_prefix', 'bot-mo'],
      ['scope', 'read:tap'],
    ]);
    renderWithTokens(mockServiceTokens);

    await userEvent.click(screen.getByRole('button', { name: 'Scopes' }));
    await userEvent.click(
      within(scopePicker()).getByRole('checkbox', { name: 'exec:notebook' })
    );

    expect(mockPush).toHaveBeenCalledWith(
      '/admin/service-tokens?username_prefix=bot-mo&scope=read%3Atap&scope=exec%3Anotebook',
      { scroll: false }
    );
  });

  test('shows an unlisted URL scope as a badge and removes it from the URL', async () => {
    mockSearchParams = new URLSearchParams([
      ['scope', 'some:unlisted'],
      ['scope', 'read:tap'],
    ]);
    renderWithTokens(mockServiceTokens);

    const badges = screen.getByRole('list', { name: /selected scopes/i });
    expect(within(badges).getByText('some:unlisted')).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: 'Remove scope some:unlisted' })
    );

    expect(mockPush).toHaveBeenCalledWith(
      '/admin/service-tokens?scope=read%3Atap',
      { scroll: false }
    );
  });

  test('resets the bot-user and scope filters together from "Clear filters"', async () => {
    mockSearchParams = new URLSearchParams([
      ['username', 'bot-mobu'],
      ['scope', 'read:tap'],
      ['order', 'desc'],
    ]);
    renderWithTokens(mockServiceTokens);

    await userEvent.click(
      screen.getByRole('button', { name: /clear filters/i })
    );

    expect(mockPush).toHaveBeenCalledWith('/admin/service-tokens?order=desc', {
      scroll: false,
    });
  });

  test('says no token matches when a scope-filtered list is empty', () => {
    mockSearchParams = new URLSearchParams({ scope: 'admin:token' });
    renderWithTokens([]);

    expect(
      screen.getByText('No service tokens match your filters.')
    ).toBeInTheDocument();
  });
});

describe('ServiceTokenPageClient failures', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('names the scope the API requires on a 403, without a retry', () => {
    renderWithError(new GafaelfawrError('Permission denied', 403));

    expect(screen.getByText('admin:token')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    // A 403 is not retryable: the answer will not change on a second try.
    expect(
      screen.queryByRole('button', { name: /retry/i })
    ).not.toBeInTheDocument();
  });

  test.each([405, 404])(
    'explains a %i as a Gafaelfawr without token listing, without a retry',
    (status) => {
      renderWithError(new GafaelfawrError('Method Not Allowed', status));

      expect(
        screen.getByText(/does not support listing service tokens yet/i)
      ).toBeInTheDocument();
      expect(screen.queryByText('Method Not Allowed')).not.toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: /retry/i })
      ).not.toBeInTheDocument();
    }
  );

  test.each([
    ['a server error', new GafaelfawrError('Gafaelfawr is unavailable', 500)],
    ['a validation error', new GafaelfawrError('Invalid cursor', 422)],
    ['a network failure', new TypeError('Failed to fetch')],
  ])('shows the message and a working Retry on %s', async (_label, error) => {
    const refetch = vi.fn();
    renderWithError(error, refetch);

    expect(
      screen.getByText(/failed to load service tokens/i)
    ).toBeInTheDocument();
    expect(screen.getByText(error.message)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});

describe('ServiceTokenPageClient failures over a loaded listing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  /**
   * Render the page over two loaded tokens of 53 whose latest fetch failed
   * with `error`: the next page when `isLoadMoreError`, otherwise a background
   * refetch. TanStack Query keeps the loaded pages either way.
   */
  function renderLoadedWithError(
    error: Error,
    overrides: Partial<UseAdminTokensReturn> = {}
  ) {
    vi.mocked(useAdminTokens).mockReturnValue(
      mockListing({
        tokens: mockServiceTokens.slice(0, 2),
        totalCount: 53,
        hasMore: true,
        error,
        ...overrides,
      })
    );
    render(<ServiceTokenPageClient />);
  }

  test('keeps the loaded rows when "Load more" fails, with the error beside them', () => {
    renderLoadedWithError(new GafaelfawrError('Bad Gateway', 502), {
      isLoadMoreError: true,
    });

    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText(mockServiceTokens[0].token)).toBeInTheDocument();
    expect(screen.getByText('Showing 2 of 53 tokens')).toBeInTheDocument();
    expect(
      screen.getByText(/failed to load more service tokens/i)
    ).toBeInTheDocument();
    expect(screen.getByText('Bad Gateway')).toBeInTheDocument();
  });

  test('retries a failed "Load more" by loading the next page', async () => {
    const loadMore = vi.fn();
    const refetch = vi.fn();
    renderLoadedWithError(new GafaelfawrError('Bad Gateway', 502), {
      isLoadMoreError: true,
      loadMore,
      refetch,
    });

    await userEvent.click(screen.getByRole('button', { name: /retry/i }));

    expect(loadMore).toHaveBeenCalledTimes(1);
    expect(refetch).not.toHaveBeenCalled();
  });

  test.each([
    ['a server error', new GafaelfawrError('Bad Gateway', 502)],
    ['a 403', new GafaelfawrError('Permission denied', 403)],
    ['a 405', new GafaelfawrError('Method Not Allowed', 405)],
    ['a network failure', new TypeError('Failed to fetch')],
  ])(
    'keeps the loaded rows when a refresh fails with %s, with the error beside them',
    (_label, error) => {
      renderLoadedWithError(error);

      expect(screen.getByRole('table')).toBeInTheDocument();
      expect(screen.getByText(mockServiceTokens[0].token)).toBeInTheDocument();
      expect(screen.getByText('Showing 2 of 53 tokens')).toBeInTheDocument();
      expect(
        screen.getByText(/failed to refresh service tokens/i)
      ).toBeInTheDocument();
      expect(screen.getByText(error.message)).toBeInTheDocument();
      // Not the full-page states for a listing that never loaded.
      expect(
        screen.queryByText(/failed to load service tokens/i)
      ).not.toBeInTheDocument();
      expect(screen.queryByText('admin:token')).not.toBeInTheDocument();
      expect(
        screen.queryByText(/does not support listing service tokens yet/i)
      ).not.toBeInTheDocument();
    }
  );

  test('retries a failed refresh by refetching the listing', async () => {
    const loadMore = vi.fn();
    const refetch = vi.fn();
    renderLoadedWithError(new GafaelfawrError('Bad Gateway', 502), {
      loadMore,
      refetch,
    });

    await userEvent.click(screen.getByRole('button', { name: /retry/i }));

    expect(refetch).toHaveBeenCalledTimes(1);
    expect(loadMore).not.toHaveBeenCalled();
  });
});
