import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

/** The URL query parameter that holds the repository filter. */
export const REPOSITORY_FILTER_PARAM = 'q';

type UseRepositoryFilterParamReturn = {
  /** The filter as typed, or as the URL's `q` parameter gave it. */
  filter: string;
  /** Set the filter, and replace the URL's `q` parameter to match. */
  setFilter: (filter: string) => void;
};

/** The `q` value a filter is written as: '' (no parameter) when blank. */
function toParam(filter: string): string {
  return filter.trim() === '' ? '' : filter;
}

/** The `q` value in the address bar, which the History API updates at once. */
function addressBarFilter(): string {
  return (
    new URLSearchParams(window.location.search).get(REPOSITORY_FILTER_PARAM) ??
    ''
  );
}

/**
 * Keep the GitHub projects listings' repository filter in the URL, as `?q=`,
 * so a filtered view can be shared and opening its URL reproduces it.
 *
 * The filter applies as the admin types, so the box cannot wait on the URL:
 * the filter lives in state, starting from `q`, and each change replaces the
 * URL (no history entry per keystroke, so Back still leaves the page). The
 * URL is written with `window.history.replaceState`, which Next.js folds into
 * `useSearchParams` without the server round trip a `router.replace` makes
 * for every keystroke. A blank filter drops `q`, so the unfiltered listing
 * keeps a clean URL; other query parameters are kept.
 *
 * The filter also follows the URL when it changes from outside, such as the
 * sidebar's link to the bare listing while a filter is in place. Since
 * `useSearchParams` can trail the writes, it is checked against the address
 * bar, which every write (the hook's own, and a navigation's, which Next.js
 * makes before running effects) has already reached. While the two differ,
 * `useSearchParams` is still catching up and is ignored; once they agree, a
 * `q` that the filter would not be written as is a change from outside, and
 * the filter takes it.
 *
 * Uses the App Router's `usePathname` and `useSearchParams`, so the caller
 * must sit under a `<Suspense>` boundary.
 */
export default function useRepositoryFilterParam(): UseRepositoryFilterParamReturn {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlFilter = searchParams.get(REPOSITORY_FILTER_PARAM) ?? '';

  const [filter, setFilterState] = useState(urlFilter);

  useEffect(() => {
    if (urlFilter !== addressBarFilter()) return;
    setFilterState((current) =>
      toParam(current) === urlFilter ? current : urlFilter
    );
  }, [urlFilter]);

  const setFilter = useCallback(
    (value: string) => {
      setFilterState(value);

      // Build on the URL in the address bar, which the History API updates at
      // once, rather than on `useSearchParams`, which can trail it.
      const params = new URLSearchParams(window.location.search);
      const current = params.get(REPOSITORY_FILTER_PARAM) ?? '';
      const next = toParam(value);
      if (next === current) return;

      if (next) {
        params.set(REPOSITORY_FILTER_PARAM, next);
      } else {
        params.delete(REPOSITORY_FILTER_PARAM);
      }
      const query = params.toString();
      window.history.replaceState(
        null,
        '',
        query ? `${pathname}?${query}` : pathname
      );
    },
    [pathname]
  );

  return { filter, setFilter };
}
