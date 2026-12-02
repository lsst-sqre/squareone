import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

/** The URL query parameter that holds the repository filter. */
export const REPOSITORY_FILTER_PARAM = 'q';

type UseRepositoryFilterParamReturn = {
  /** The filter as typed, or as the URL's `q` parameter gave it. */
  filter: string;
  /** Set the filter, and replace the URL's `q` parameter to match. */
  setFilter: (filter: string) => void;
};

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
 * `useSearchParams` can trail the writes, the values written but not yet seen
 * there are tracked, oldest first: the URL reaching one of them is the hook's
 * own write catching up (as are the older ones it superseded), and anything
 * else is a change from outside.
 *
 * Uses the App Router's `usePathname` and `useSearchParams`, so the caller
 * must sit under a `<Suspense>` boundary.
 */
export default function useRepositoryFilterParam(): UseRepositoryFilterParamReturn {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlFilter = searchParams.get(REPOSITORY_FILTER_PARAM) ?? '';

  const [filter, setFilterState] = useState(urlFilter);
  // The `q` values written to the URL that `useSearchParams` has not shown
  // yet, oldest first ('' for a dropped parameter).
  const unseenWritesRef = useRef<string[]>([]);

  useEffect(() => {
    const unseen = unseenWritesRef.current;
    const reached = unseen.indexOf(urlFilter);
    if (reached !== -1) {
      unseenWritesRef.current = unseen.slice(reached + 1);
      return;
    }
    unseenWritesRef.current = [];
    setFilterState(urlFilter);
  }, [urlFilter]);

  const setFilter = useCallback(
    (value: string) => {
      setFilterState(value);

      // Build on the URL in the address bar, which the History API updates at
      // once, rather than on `useSearchParams`, which can trail it.
      const params = new URLSearchParams(window.location.search);
      const current = params.get(REPOSITORY_FILTER_PARAM) ?? '';
      const next = value.trim() === '' ? '' : value;
      if (next === current) return;

      if (next) {
        params.set(REPOSITORY_FILTER_PARAM, next);
      } else {
        params.delete(REPOSITORY_FILTER_PARAM);
      }
      unseenWritesRef.current = [...unseenWritesRef.current, next];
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
