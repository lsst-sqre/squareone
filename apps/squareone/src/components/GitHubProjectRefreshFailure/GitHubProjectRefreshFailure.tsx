import { Button, Note } from '@lsst-sqre/squared';

import styles from './GitHubProjectRefreshFailure.module.css';

export type GitHubProjectRefreshFailureProps = {
  /**
   * What the page shows, as it reads after "Could not refresh": "this GitHub
   * project", "the GitHub project templates".
   */
  subject: string;
  /**
   * Why the refresh failed; its message is Gafaelfawr's. Omitted when the
   * fetch says only that nothing came back, as login info's does.
   */
  error?: Error;
  /** Fetch again. */
  onRetry: () => void;
  /** The retry button's label, "Retry" by default. */
  retryLabel?: string;
  /** Class name for the warning, such as the page's spacing. */
  className?: string;
};

/**
 * The warning a GitHub project admin page shows above what it has loaded
 * when a later fetch of it fails: a background refetch (the browser tab
 * regaining focus, say) or a retry of one.
 *
 * TanStack Query keeps the loaded data when a refetch fails, so the page
 * keeps showing it, with any edit form and what was typed in it, and this
 * says that it may be out of date, with Gafaelfawr's message and a Retry
 * button. Whatever the status, the page stays: only a page with nothing
 * loaded gives its place to the load failure (and a detail page to its
 * not-found note, on a 404). It goes once a fetch succeeds.
 *
 * A page with a form also shows it for login info whose refresh came back
 * empty, which `useLastLoadedLoginInfo` keeps as last loaded; that fetch gives
 * no reason, so the warning names none.
 */
export default function GitHubProjectRefreshFailure({
  subject,
  error,
  onRetry,
  retryLabel = 'Retry',
  className,
}: GitHubProjectRefreshFailureProps) {
  const rootClassName = [styles.root, className].filter(Boolean).join(' ');
  return (
    <div role="alert" className={rootClassName}>
      <Note type="warning" className={styles.note}>
        <p>
          <strong>Could not refresh {subject}.</strong>
          {error ? ` ${error.message}` : null}
        </p>
        <p>The page shows what was last loaded.</p>
        <div className={styles.actions}>
          <Button
            appearance="outline"
            tone="secondary"
            size="sm"
            onClick={onRetry}
          >
            {retryLabel}
          </Button>
        </div>
      </Note>
    </div>
  );
}
