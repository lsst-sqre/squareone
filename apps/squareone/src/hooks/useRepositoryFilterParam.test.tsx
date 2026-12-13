import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

// Mock the Next.js App Router navigation hooks; the hook writes the URL with
// the History API, which Next.js folds back into `useSearchParams`.
let mockSearchParams = new URLSearchParams();
vi.mock('next/navigation', () => ({
  usePathname: () => '/admin/github-projects',
  useSearchParams: () => mockSearchParams,
}));

// Import after mocking.
import useRepositoryFilterParam from './useRepositoryFilterParam';

describe('useRepositoryFilterParam', () => {
  let replaceState: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    mockSearchParams = new URLSearchParams();
    window.history.replaceState(null, '', '/admin/github-projects');
    replaceState = vi.spyOn(window.history, 'replaceState');
  });

  afterEach(() => {
    replaceState.mockRestore();
  });

  /**
   * Point the mocked `useSearchParams` at `query` and re-render, as Next.js
   * does when it folds the hook's earlier writes in: the address bar,
   * which the History API updates at once, is already ahead of it.
   */
  function catchUp(query: string, rerender: () => void) {
    mockSearchParams = new URLSearchParams(query);
    rerender();
  }

  /**
   * Navigate to the listing with `query` from outside the hook, such as by a
   * link or Back: the address bar and `useSearchParams` both move to it.
   */
  function navigate(query: string, rerender: () => void) {
    window.history.pushState(
      null,
      '',
      query ? `/admin/github-projects?${query}` : '/admin/github-projects'
    );
    mockSearchParams = new URLSearchParams(query);
    rerender();
  }

  test('is blank when the URL has no q parameter', () => {
    const { result } = renderHook(() => useRepositoryFilterParam());

    expect(result.current.filter).toBe('');
  });

  test('starts from the q parameter, so a shared URL reproduces the view', () => {
    mockSearchParams = new URLSearchParams({ q: 'sqr-' });

    const { result } = renderHook(() => useRepositoryFilterParam());

    expect(result.current.filter).toBe('sqr-');
  });

  test('updates the filter as soon as it is set', () => {
    const { result } = renderHook(() => useRepositoryFilterParam());

    act(() => result.current.setFilter('phal'));

    expect(result.current.filter).toBe('phal');
  });

  test('replaces the URL, rather than pushing a history entry, on each change', () => {
    const pushState = vi.spyOn(window.history, 'pushState');
    const { result } = renderHook(() => useRepositoryFilterParam());

    act(() => result.current.setFilter('phal'));

    expect(replaceState).toHaveBeenCalledWith(
      null,
      '',
      '/admin/github-projects?q=phal'
    );
    expect(pushState).not.toHaveBeenCalled();
  });

  test('drops the q parameter when the filter is cleared', () => {
    mockSearchParams = new URLSearchParams({ q: 'phal' });
    window.history.replaceState(null, '', '/admin/github-projects?q=phal');
    const { result } = renderHook(() => useRepositoryFilterParam());

    act(() => result.current.setFilter(''));

    expect(replaceState).toHaveBeenLastCalledWith(
      null,
      '',
      '/admin/github-projects'
    );
  });

  test('keeps a filter of only spaces, which filters nothing, out of the URL', () => {
    const { result } = renderHook(() => useRepositoryFilterParam());

    act(() => result.current.setFilter('  '));

    expect(result.current.filter).toBe('  ');
    expect(replaceState).not.toHaveBeenCalled();
  });

  test('keeps the other query parameters', () => {
    window.history.replaceState(null, '', '/admin/github-projects?view=all');
    const { result } = renderHook(() => useRepositoryFilterParam());

    act(() => result.current.setFilter('phal'));

    expect(replaceState).toHaveBeenLastCalledWith(
      null,
      '',
      '/admin/github-projects?view=all&q=phal'
    );
  });

  test('keeps the typed filter while the URL catches up with earlier keystrokes', () => {
    const { result, rerender } = renderHook(() => useRepositoryFilterParam());

    act(() => result.current.setFilter('p'));
    act(() => result.current.setFilter('ph'));
    // The URL reaches the first keystroke only after the second was typed.
    catchUp('q=p', rerender);

    expect(result.current.filter).toBe('ph');

    catchUp('q=ph', rerender);

    expect(result.current.filter).toBe('ph');
  });

  test('follows the URL when it changes from outside', () => {
    // For example the sidebar's "GitHub projects" link, which leads to the
    // bare listing while a filter is in place.
    mockSearchParams = new URLSearchParams({ q: 'phal' });
    const { result, rerender } = renderHook(() => useRepositoryFilterParam());

    act(() => result.current.setFilter('phalanx'));
    catchUp('q=phalanx', rerender);
    navigate('', rerender);

    expect(result.current.filter).toBe('');
  });

  /**
   * Type `a`, clear the box and type `a` again, with `useSearchParams`
   * showing only the last of the three writes.
   */
  function writeRepeatedValue(
    result: { current: ReturnType<typeof useRepositoryFilterParam> },
    rerender: () => void
  ) {
    act(() => result.current.setFilter('a'));
    act(() => result.current.setFilter(''));
    act(() => result.current.setFilter('a'));
    catchUp('q=a', rerender);
  }

  test('keeps the typed filter while the URL steps through writes that repeat a value', () => {
    const { result, rerender } = renderHook(() => useRepositoryFilterParam());

    act(() => result.current.setFilter('a'));
    act(() => result.current.setFilter(''));
    act(() => result.current.setFilter('a'));
    // `useSearchParams` shows each write in turn, well after it was made.
    catchUp('q=a', rerender);
    expect(result.current.filter).toBe('a');
    catchUp('', rerender);
    expect(result.current.filter).toBe('a');
    catchUp('q=a', rerender);

    expect(result.current.filter).toBe('a');
  });

  test('follows a link to the bare listing after writes that repeat a value', () => {
    const { result, rerender } = renderHook(() => useRepositoryFilterParam());
    writeRepeatedValue(result, rerender);

    navigate('', rerender);

    expect(result.current.filter).toBe('');
  });

  test('follows a link to another filter after writes that repeat a value', () => {
    const { result, rerender } = renderHook(() => useRepositoryFilterParam());
    writeRepeatedValue(result, rerender);

    navigate('q=other', rerender);

    expect(result.current.filter).toBe('other');
  });
});
