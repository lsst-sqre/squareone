import { Button, Note } from '@lsst-sqre/squared';

import styles from './GitHubProjectRefreshFailure.module.css';

export type GitHubProjectRefreshFailureProps = {
  /**
   * What the page shows, as it reads after "Could not refresh": "this GitHub
   * project", "the GitHub project templates".
   */
  subject: string;
  /** Why the refresh failed; its message is Gafaelfawr's. */
  error: Error;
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
          <strong>Could not refresh {subject}.</strong> {error.message}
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
