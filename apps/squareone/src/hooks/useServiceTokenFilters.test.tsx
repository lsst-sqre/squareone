import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import useServiceTokenFilters from './useServiceTokenFilters';

// Mock Next.js App Router navigation hooks
const mockPush = vi.fn();
const mockReplace = vi.fn();
const mockPathname = '/admin/service-tokens';
let mockSearchParams = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
  }),
  usePathname: () => mockPathname,
  useSearchParams: () => mockSearchParams,
}));

describe('useServiceTokenFilters', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockReplace.mockClear();
    mockSearchParams = new URLSearchParams();
  });

  it('defaults to bot username, ascending, when the URL has no sort', () => {
    const { result } = renderHook(() => useServiceTokenFilters());

    expect(result.current.filters).toEqual({ sort: 'username', order: 'asc' });
  });

  it('reads the sort field and order from the URL', () => {
    mockSearchParams = new URLSearchParams({ sort: 'created', order: 'desc' });

    const { result } = renderHook(() => useServiceTokenFilters());

    expect(result.current.filters).toEqual({ sort: 'created', order: 'desc' });
  });

  it.each([
    ['an unknown sort field', { sort: 'bogus' }],
    ['an unknown order', { order: 'sideways' }],
    ['both unknown', { sort: 'expires', order: 'up' }],
    ['empty values', { sort: '', order: '' }],
    ['a differently-cased value', { sort: 'Created', order: 'DESC' }],
  ])('ignores %s and applies the default', (_label, params) => {
    mockSearchParams = new URLSearchParams(params);

    const { result } = renderHook(() => useServiceTokenFilters());

    expect(result.current.filters).toEqual({ sort: 'username', order: 'asc' });
  });

  it('keeps a valid sort field when the order is unknown', () => {
    mockSearchParams = new URLSearchParams({
      sort: 'created',
      order: 'sideways',
    });

    const { result } = renderHook(() => useServiceTokenFilters());

    expect(result.current.filters).toEqual({ sort: 'created', order: 'asc' });
  });

  it('pushes a new sort into the URL as a history entry', () => {
    const { result } = renderHook(() => useServiceTokenFilters());

    act(() => {
      result.current.setSort('created', 'desc');
    });

    expect(mockPush).toHaveBeenCalledWith(
      '/admin/service-tokens?sort=created&order=desc'
    );
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('leaves the URL clean when returning to the default sort', () => {
    mockSearchParams = new URLSearchParams({ sort: 'created', order: 'desc' });

    const { result } = renderHook(() => useServiceTokenFilters());

    act(() => {
      result.current.setSort('username', 'asc');
    });

    expect(mockPush).toHaveBeenCalledWith('/admin/service-tokens');
  });

  it.each([
    ['created', 'asc', '/admin/service-tokens?sort=created'],
    ['username', 'desc', '/admin/service-tokens?order=desc'],
  ] as const)(
    'omits the default half of sort=%s, order=%s',
    (sort, order, url) => {
      const { result } = renderHook(() => useServiceTokenFilters());

      act(() => {
        result.current.setSort(sort, order);
      });

      expect(mockPush).toHaveBeenCalledWith(url);
    }
  );

  it('drops an unknown sort from the URL when the sort changes', () => {
    mockSearchParams = new URLSearchParams({ sort: 'bogus', order: 'up' });

    const { result } = renderHook(() => useServiceTokenFilters());

    act(() => {
      result.current.setSort('username', 'desc');
    });

    expect(mockPush).toHaveBeenCalledWith('/admin/service-tokens?order=desc');
  });

  it('keeps other query parameters when the sort changes', () => {
    mockSearchParams = new URLSearchParams({ username_prefix: 'bot-mo' });

    const { result } = renderHook(() => useServiceTokenFilters());

    act(() => {
      result.current.setSort('created', 'asc');
    });

    expect(mockPush).toHaveBeenCalledWith(
      '/admin/service-tokens?username_prefix=bot-mo&sort=created'
    );
  });
});

describe('useServiceTokenFilters bot-user filter', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockReplace.mockClear();
    mockSearchParams = new URLSearchParams();
  });

  it('has no bot-user filter when the URL has none', () => {
    const { result } = renderHook(() => useServiceTokenFilters());

    expect(result.current.filters.username).toBeUndefined();
    expect(result.current.filters.usernamePrefix).toBeUndefined();
    expect(result.current.isFiltered).toBe(false);
    expect(result.current.botUserError).toBeNull();
  });

  it('reads a username prefix from the URL', () => {
    mockSearchParams = new URLSearchParams({ username_prefix: 'bot-mo' });

    const { result } = renderHook(() => useServiceTokenFilters());

    expect(result.current.filters).toEqual({
      sort: 'username',
      order: 'asc',
      usernamePrefix: 'bot-mo',
    });
    expect(result.current.isFiltered).toBe(true);
  });

  it('reads an exact username from the URL', () => {
    mockSearchParams = new URLSearchParams({ username: 'bot-mobu' });

    const { result } = renderHook(() => useServiceTokenFilters());

    expect(result.current.filters).toEqual({
      sort: 'username',
      order: 'asc',
      username: 'bot-mobu',
    });
    expect(result.current.isFiltered).toBe(true);
  });

  it('lets the exact username win when the URL has both filters', () => {
    mockSearchParams = new URLSearchParams({
      username_prefix: 'bot-mo',
      username: 'bot-mobu',
    });

    const { result } = renderHook(() => useServiceTokenFilters());

    expect(result.current.filters.username).toBe('bot-mobu');
    expect(result.current.filters.usernamePrefix).toBeUndefined();
  });

  it('keeps the sort alongside a bot-user filter', () => {
    mockSearchParams = new URLSearchParams({
      username_prefix: 'bot-mo',
      sort: 'created',
      order: 'desc',
    });

    const { result } = renderHook(() => useServiceTokenFilters());

    expect(result.current.filters).toEqual({
      sort: 'created',
      order: 'desc',
      usernamePrefix: 'bot-mo',
    });
  });

  it('ignores empty bot-user parameters', () => {
    mockSearchParams = new URLSearchParams({
      username: '',
      username_prefix: '',
    });

    const { result } = renderHook(() => useServiceTokenFilters());

    expect(result.current.filters).toEqual({ sort: 'username', order: 'asc' });
    expect(result.current.isFiltered).toBe(false);
  });

  it('falls back to a non-empty prefix when the username is empty', () => {
    mockSearchParams = new URLSearchParams({
      username: '',
      username_prefix: 'bot-mo',
    });

    const { result } = renderHook(() => useServiceTokenFilters());

    expect(result.current.filters.usernamePrefix).toBe('bot-mo');
  });

  it.each([
    ['prefix', { username_prefix: 'Bot_X' }],
    ['exact username', { username: 'mobu' }],
    ['prefix that is too long', { username_prefix: 'a'.repeat(65) }],
    ['exact username that is too long', { username: `bot-${'a'.repeat(61)}` }],
  ])('reports an invalid %s from the URL', (_label, params) => {
    mockSearchParams = new URLSearchParams(params);

    const { result } = renderHook(() => useServiceTokenFilters());

    expect(result.current.botUserError).toEqual(expect.any(String));
    expect(result.current.isFiltered).toBe(true);
  });

  it('keeps an invalid URL value in the filters so it can be shown', () => {
    mockSearchParams = new URLSearchParams({ username_prefix: 'Bot_X' });

    const { result } = renderHook(() => useServiceTokenFilters());

    expect(result.current.filters.usernamePrefix).toBe('Bot_X');
  });

  it.each([
    ['prefix', { username_prefix: 'bot-mo' }],
    ['exact username', { username: 'bot-mobu' }],
  ])('reports no error for a valid %s', (_label, params) => {
    mockSearchParams = new URLSearchParams(params);

    const { result } = renderHook(() => useServiceTokenFilters());

    expect(result.current.botUserError).toBeNull();
  });

  it('pushes a prefix filter into the URL, keeping the sort', () => {
    mockSearchParams = new URLSearchParams({ sort: 'created' });

    const { result } = renderHook(() => useServiceTokenFilters());

    act(() => {
      result.current.setBotUserFilter('bot-mo', false);
    });

    expect(mockPush).toHaveBeenCalledWith(
      '/admin/service-tokens?sort=created&username_prefix=bot-mo'
    );
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('pushes an exact filter in place of a prefix', () => {
    mockSearchParams = new URLSearchParams({ username_prefix: 'bot-mobu' });

    const { result } = renderHook(() => useServiceTokenFilters());

    act(() => {
      result.current.setBotUserFilter('bot-mobu', true);
    });

    expect(mockPush).toHaveBeenCalledWith(
      '/admin/service-tokens?username=bot-mobu'
    );
  });

  it('pushes a prefix filter in place of an exact one', () => {
    mockSearchParams = new URLSearchParams({ username: 'bot-mobu' });

    const { result } = renderHook(() => useServiceTokenFilters());

    act(() => {
      result.current.setBotUserFilter('bot-mobu', false);
    });

    expect(mockPush).toHaveBeenCalledWith(
      '/admin/service-tokens?username_prefix=bot-mobu'
    );
  });

  it('removes the bot-user filter when set to an empty value', () => {
    mockSearchParams = new URLSearchParams({
      username_prefix: 'bot-mo',
      order: 'desc',
    });

    const { result } = renderHook(() => useServiceTokenFilters());

    act(() => {
      result.current.setBotUserFilter('', false);
    });

    expect(mockPush).toHaveBeenCalledWith('/admin/service-tokens?order=desc');
  });

  it('clears every filter and keeps the sort', () => {
    mockSearchParams = new URLSearchParams({
      username: 'bot-mobu',
      username_prefix: 'bot-mo',
      sort: 'created',
      order: 'desc',
    });

    const { result } = renderHook(() => useServiceTokenFilters());

    act(() => {
      result.current.clearFilters();
    });

    expect(mockPush).toHaveBeenCalledWith(
      '/admin/service-tokens?sort=created&order=desc'
    );
  });

  it('does not push a history entry when there is no filter to clear', () => {
    mockSearchParams = new URLSearchParams({ sort: 'created' });

    const { result } = renderHook(() => useServiceTokenFilters());

    act(() => {
      result.current.clearFilters();
    });

    expect(mockPush).not.toHaveBeenCalled();
  });
});

describe('useServiceTokenFilters scope filter', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockReplace.mockClear();
    mockSearchParams = new URLSearchParams();
  });

  it('has no scope filter when the URL has none', () => {
    const { result } = renderHook(() => useServiceTokenFilters());

    expect(result.current.filters.scopes).toBeUndefined();
    expect(result.current.isFiltered).toBe(false);
  });

  it('reads repeated scope parameters from the URL, in order', () => {
    mockSearchParams = new URLSearchParams([
      ['scope', 'read:tap'],
      ['scope', 'exec:notebook'],
    ]);

    const { result } = renderHook(() => useServiceTokenFilters());

    expect(result.current.filters).toEqual({
      sort: 'username',
      order: 'asc',
      scopes: ['read:tap', 'exec:notebook'],
    });
    expect(result.current.isFiltered).toBe(true);
  });

  it('ignores scope values that fail the Gafaelfawr scope pattern', () => {
    mockSearchParams = new URLSearchParams([
      ['scope', 'read tap'],
      ['scope', 'read:tap'],
      ['scope', 'bad/scope'],
      ['scope', ''],
      ['scope', 'user.token_1-x'],
    ]);

    const { result } = renderHook(() => useServiceTokenFilters());

    expect(result.current.filters.scopes).toEqual([
      'read:tap',
      'user.token_1-x',
    ]);
  });

  it('has no scope filter when every scope value is malformed', () => {
    mockSearchParams = new URLSearchParams([
      ['scope', 'read tap'],
      ['scope', ''],
    ]);

    const { result } = renderHook(() => useServiceTokenFilters());

    expect(result.current.filters).toEqual({ sort: 'username', order: 'asc' });
    expect(result.current.isFiltered).toBe(false);
  });

  it('lists a repeated scope once', () => {
    mockSearchParams = new URLSearchParams([
      ['scope', 'read:tap'],
      ['scope', 'read:tap'],
    ]);

    const { result } = renderHook(() => useServiceTokenFilters());

    expect(result.current.filters.scopes).toEqual(['read:tap']);
  });

  it('combines the scope filter with a bot-user filter and the sort', () => {
    mockSearchParams = new URLSearchParams([
      ['username_prefix', 'bot-mo'],
      ['scope', 'read:tap'],
      ['sort', 'created'],
    ]);

    const { result } = renderHook(() => useServiceTokenFilters());

    expect(result.current.filters).toEqual({
      sort: 'created',
      order: 'asc',
      usernamePrefix: 'bot-mo',
      scopes: ['read:tap'],
    });
    expect(result.current.botUserError).toBeNull();
  });

  it('pushes the scopes into the URL as repeated parameters', () => {
    mockSearchParams = new URLSearchParams({
      username_prefix: 'bot-mo',
      sort: 'created',
    });

    const { result } = renderHook(() => useServiceTokenFilters());

    act(() => {
      result.current.setScopes(['read:tap', 'exec:notebook']);
    });

    expect(mockPush).toHaveBeenCalledWith(
      '/admin/service-tokens?username_prefix=bot-mo&sort=created&scope=read%3Atap&scope=exec%3Anotebook'
    );
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('replaces the scopes in the URL, dropping malformed ones', () => {
    mockSearchParams = new URLSearchParams([
      ['scope', 'read:tap'],
      ['scope', 'bad scope'],
    ]);

    const { result } = renderHook(() => useServiceTokenFilters());

    act(() => {
      result.current.setScopes(['exec:notebook']);
    });

    expect(mockPush).toHaveBeenCalledWith(
      '/admin/service-tokens?scope=exec%3Anotebook'
    );
  });

  it('removes the scope filter when set to no scopes', () => {
    mockSearchParams = new URLSearchParams([
      ['scope', 'read:tap'],
      ['order', 'desc'],
    ]);

    const { result } = renderHook(() => useServiceTokenFilters());

    act(() => {
      result.current.setScopes([]);
    });

    expect(mockPush).toHaveBeenCalledWith('/admin/service-tokens?order=desc');
  });

  it('clears the scopes together with the bot-user filter', () => {
    mockSearchParams = new URLSearchParams([
      ['username', 'bot-mobu'],
      ['scope', 'read:tap'],
      ['scope', 'exec:notebook'],
      ['sort', 'created'],
    ]);

    const { result } = renderHook(() => useServiceTokenFilters());

    act(() => {
      result.current.clearFilters();
    });

    expect(mockPush).toHaveBeenCalledWith('/admin/service-tokens?sort=created');
  });

  it('clears a scope-only filter', () => {
    mockSearchParams = new URLSearchParams({ scope: 'read:tap' });

    const { result } = renderHook(() => useServiceTokenFilters());

    act(() => {
      result.current.clearFilters();
    });

    expect(mockPush).toHaveBeenCalledWith('/admin/service-tokens');
  });
});
