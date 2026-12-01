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
