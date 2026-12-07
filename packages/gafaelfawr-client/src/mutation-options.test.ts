/**
 * Tests for Gafaelfawr mutation configurations.
 */
import type { InfiniteData } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { mockServiceTokens } from './mock-data';
import {
  createServiceTokenMutationConfig,
  deleteTokenMutationConfig,
  pruneAdminTokenListing,
  pruneTokenList,
} from './mutation-options';
import { gafaelfawrKeys } from './query-keys';
import type { TokenInfo } from './schemas';
import type { AdminTokenListPage } from './types';

describe('createServiceTokenMutationConfig', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds a service-token request and posts it to the admin endpoint', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ token: 'gt-bot-token' }),
    });
    vi.stubGlobal('fetch', mockFetch);

    const expires = new Date('2024-01-01T00:00:00Z');
    const result = await createServiceTokenMutationConfig.mutationFn({
      username: 'bot-example',
      scopes: ['read:tap'],
      expires,
      csrfToken: 'csrf-token',
      baseUrl: '/auth/api/v1',
    });

    expect(result.token).toBe('gt-bot-token');

    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe('/auth/api/v1/tokens');
    expect(init.method).toBe('POST');
    expect(init.headers['x-csrf-token']).toBe('csrf-token');

    const body = JSON.parse(init.body);
    expect(body).toEqual({
      username: 'bot-example',
      token_type: 'service',
      scopes: ['read:tap'],
      expires: Math.floor(expires.getTime() / 1000),
    });
    // Gafaelfawr's service path rejects a token_name; it must not be sent.
    expect(body).not.toHaveProperty('token_name');
  });

  it('includes optional metadata when supplied', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ token: 'gt-bot-token' }),
    });
    vi.stubGlobal('fetch', mockFetch);

    await createServiceTokenMutationConfig.mutationFn({
      username: 'bot-example',
      scopes: [],
      expires: null,
      name: 'Example Bot',
      email: 'bot@example.com',
      uid: 90000,
      gid: 90000,
      groups: [{ name: 'bots', id: 90000 }],
      csrfToken: 'csrf-token',
      baseUrl: '/auth/api/v1',
    });

    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.name).toBe('Example Bot');
    expect(body.email).toBe('bot@example.com');
    expect(body.uid).toBe(90000);
    expect(body.gid).toBe(90000);
    expect(body.groups).toEqual([{ name: 'bots', id: 90000 }]);
    expect(body.expires).toBeNull();
  });

  it('omits optional metadata when not supplied', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ token: 'gt-bot-token' }),
    });
    vi.stubGlobal('fetch', mockFetch);

    await createServiceTokenMutationConfig.mutationFn({
      username: 'bot-example',
      scopes: [],
      expires: null,
      csrfToken: 'csrf-token',
      baseUrl: '/auth/api/v1',
    });

    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body).not.toHaveProperty('name');
    expect(body).not.toHaveProperty('email');
    expect(body).not.toHaveProperty('uid');
    expect(body).not.toHaveProperty('gid');
    expect(body).not.toHaveProperty('groups');
  });

  it('invalidates the bot user token list on success', () => {
    expect(
      createServiceTokenMutationConfig.getInvalidateKeys('bot-example')
    ).toContainEqual(gafaelfawrKeys.tokensList('bot-example'));
  });

  it('invalidates every admin token listing on success', () => {
    // A service token created on /admin/service-tokens/new must show up in the
    // service-token list on returning to it, whatever that list's filters.
    expect(
      createServiceTokenMutationConfig.getInvalidateKeys('bot-example')
    ).toContainEqual(gafaelfawrKeys.adminTokens());
  });
});

describe('deleteTokenMutationConfig', () => {
  it('invalidates every admin token listing on success', () => {
    // An admin deleting a bot's token from the service-token list must see the
    // list refresh, whatever its filters; the listings are not under the
    // per-user token list key, so they need naming separately.
    expect(
      deleteTokenMutationConfig.getInvalidateKeys(
        'bot-mobu',
        'gt-bot-mobu-key-000000'
      )
    ).toContainEqual(gafaelfawrKeys.adminTokens());
  });
});

/**
 * An admin token listing of `mockServiceTokens` three to a page, as TanStack
 * Query caches it after two "Load more" presses: three pages, each with the
 * total Gafaelfawr gave with it.
 */
function threePageListing(
  totalCount: number | null = mockServiceTokens.length
): InfiniteData<AdminTokenListPage, string | null> {
  return {
    pages: [
      {
        tokens: mockServiceTokens.slice(0, 3),
        nextCursor: 'cursor-3',
        totalCount,
      },
      {
        tokens: mockServiceTokens.slice(3, 6),
        nextCursor: 'cursor-6',
        totalCount,
      },
      { tokens: mockServiceTokens.slice(6), nextCursor: null, totalCount },
    ],
    pageParams: [null, 'cursor-3', 'cursor-6'],
  };
}

/** Prune `token` from `data`, as a successful delete of it does. */
function pruneListing(data: unknown, token: TokenInfo) {
  return pruneAdminTokenListing(data, token.username, token.token);
}

describe('pruneAdminTokenListing', () => {
  it('removes the token from the page holding it, leaving the other pages as they were', () => {
    const listing = threePageListing();
    const target = mockServiceTokens[4];

    const pruned = pruneListing(listing, target);

    expect(pruned?.pages.map((page) => page.tokens)).toEqual([
      listing.pages[0].tokens,
      listing.pages[1].tokens.filter((token) => token !== target),
      listing.pages[2].tokens,
    ]);
  });

  it("lowers every page's total by one", () => {
    const pruned = pruneListing(threePageListing(8), mockServiceTokens[4]);

    expect(pruned?.pages.map((page) => page.totalCount)).toEqual([7, 7, 7]);
  });

  it('leaves an unknown total unknown', () => {
    const pruned = pruneListing(threePageListing(null), mockServiceTokens[4]);

    expect(pruned?.pages.map((page) => page.totalCount)).toEqual([
      null,
      null,
      null,
    ]);
  });

  it('never lowers a total below zero', () => {
    // A total from before the token was created, say, already short of it.
    const pruned = pruneListing(threePageListing(0), mockServiceTokens[4]);

    expect(pruned?.pages.map((page) => page.totalCount)).toEqual([0, 0, 0]);
  });

  it('keeps every page, cursor, and page param, even a page left empty', () => {
    const listing = threePageListing();
    const lastPageOnly: InfiniteData<AdminTokenListPage, string | null> = {
      ...listing,
      pages: [
        ...listing.pages.slice(0, 2),
        { ...listing.pages[2], tokens: [mockServiceTokens[6]] },
      ],
    };

    const pruned = pruneListing(lastPageOnly, mockServiceTokens[6]);

    expect(pruned?.pages).toHaveLength(3);
    expect(pruned?.pages[2].tokens).toEqual([]);
    expect(pruned?.pages.map((page) => page.nextCursor)).toEqual([
      'cursor-3',
      'cursor-6',
      null,
    ]);
    expect(pruned?.pageParams).toBe(listing.pageParams);
  });

  it('changes nothing, returning undefined, when no page holds the token', () => {
    const listing = threePageListing();

    expect(
      pruneListing(
        { ...listing, pages: listing.pages.slice(0, 1) },
        mockServiceTokens[4]
      )
    ).toBeUndefined();
  });

  it("leaves another user's token with the same key", () => {
    const target = mockServiceTokens[4];
    const listing = threePageListing();

    expect(
      pruneAdminTokenListing(listing, 'bot-someone-else', target.token)
    ).toBeUndefined();
  });

  it('changes nothing, returning undefined, without an infinite listing', () => {
    const target = mockServiceTokens[4];

    expect(pruneListing(undefined, target)).toBeUndefined();
    // A plain token list cached under an admin listing's key.
    expect(pruneListing(mockServiceTokens, target)).toBeUndefined();
    expect(pruneListing({ pages: 'not pages' }, target)).toBeUndefined();
  });
});

describe('pruneTokenList', () => {
  it('removes the token from the list', () => {
    const target = mockServiceTokens[4];

    expect(
      pruneTokenList(mockServiceTokens, target.username, target.token)
    ).toEqual(mockServiceTokens.filter((token) => token !== target));
  });

  it('changes nothing, returning undefined, when the list does not hold the token', () => {
    const target = mockServiceTokens[4];

    expect(
      pruneTokenList(
        mockServiceTokens.slice(0, 3),
        target.username,
        target.token
      )
    ).toBeUndefined();
    expect(
      pruneTokenList(undefined, target.username, target.token)
    ).toBeUndefined();
  });
});
