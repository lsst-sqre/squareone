/**
 * Shared failure copy for the GitHub projects admin pages.
 */
import { toGafaelfawrErrorInfo } from '@lsst-sqre/gafaelfawr-client';

/**
 * The scope Gafaelfawr itself requires on every `/github/*` admin route.
 *
 * Distinct from the `adminPageScopes` mapping that decides who is *offered*
 * these pages: that one is deployment-configurable, while this one is fixed by
 * the API, so a 403 coming back from Gafaelfawr can name it outright.
 */
export const GITHUB_PROJECTS_API_SCOPE = 'admin:token';

/**
 * What a 404 means on the per-project routes: this project is gone, not that
 * the environment lacks token exchange (the collection route's meaning of the
 * same status).
 */
export const GITHUB_PROJECT_GONE_MESSAGE =
  'This GitHub project no longer exists. It may have been deleted by another administrator.';

/**
 * What a 404 means on the per-template routes: this template is gone, not
 * that the environment lacks token exchange.
 */
export const GITHUB_PROJECT_TEMPLATE_GONE_MESSAGE =
  'This GitHub project template no longer exists. It may have been deleted by another administrator.';

/**
 * The advice that follows Gafaelfawr's 409 `template_in_use`, which refuses to
 * delete a template that projects were provisioned from.
 */
export const GITHUB_PROJECT_TEMPLATE_IN_USE_ADVICE =
  'To retire the template, disable it: no new projects can then be provisioned from it, and the projects already provisioned from it keep working.';

/**
 * What a 502 `github_unavailable` means on the project routes: Gafaelfawr's
 * lookup of the repository on GitHub failed before anything was written.
 */
export const GITHUB_UNAVAILABLE_MESSAGE =
  'Gafaelfawr could not reach GitHub to look up the repository, so nothing was changed. Try again in a few minutes.';

/**
 * What a 502 `github_unavailable` means on the template routes: Gafaelfawr's
 * lookup of a template's owners on GitHub failed before anything was written.
 */
export const GITHUB_OWNERS_UNAVAILABLE_MESSAGE =
  "Gafaelfawr could not reach GitHub to look up the template's owners, so nothing was changed. Try again in a few minutes.";

/** What the GitHub projects API's 403 means, naming the scope it requires. */
const FORBIDDEN_MESSAGE = `Gafaelfawr refused this request: your account does not hold the ${GITHUB_PROJECTS_API_SCOPE} scope that the GitHub projects API requires. Contact your administrator to request it.`;

/** A failed GitHub project request, described for the page that made it. */
export type GitHubProjectFailure = {
  /** The sentence to show */
  message: string;
  /**
   * The request field the failure is about, from the `loc` of Gafaelfawr's
   * `ErrorModel` (`['body', 'max_lifetime']` names `max_lifetime`), or null
   * when it concerns the request as a whole
   */
  field: string | null;
  /**
   * Whether sending the same request again can succeed: true for a failure
   * upstream (GitHub unavailable, a 5xx, a network error), false for one the
   * admin has to change something to fix
   */
  retryable: boolean;
};

export type DescribeGitHubProjectFailureOptions = {
  /**
   * What a 404 means at this call site. On the collection routes it means
   * token exchange is not enabled in the environment; on a per-project route
   * it means the project is gone. Neither is derivable from the response.
   */
  notFound: string;
  /**
   * What a 502 `github_unavailable` says. Defaults to
   * {@link GITHUB_UNAVAILABLE_MESSAGE}, the repository lookup of the project
   * routes; the template routes look up owners instead
   * ({@link GITHUB_OWNERS_UNAVAILABLE_MESSAGE}).
   */
  githubUnavailable?: string;
};

/** The request field a Gafaelfawr `loc` names, if it names one. */
function bodyField(loc: (string | number)[] | null | undefined): string | null {
  if (loc?.[0] !== 'body' || typeof loc[1] !== 'string') {
    return null;
  }
  return loc[1];
}

/**
 * Turn a failed GitHub project request into what the page should show: the
 * sentence, the form field it belongs on, and whether a retry can help.
 *
 * Gafaelfawr's own message already says what is wrong with a 409 (an overlap
 * with another project, which it names, or a derived username in use) and a
 * 422 (an unknown repository, a reserved scope, a lifetime over the cap), so
 * those pass through, on the field their `loc` names. The exceptions are the
 * statuses whose message is not actionable on its own: a 403 is really "you
 * are missing the scope the API requires", a 404 depends on the route, and a
 * 502 `github_unavailable` needs to say that nothing was changed.
 *
 * @param error - Anything thrown by a client function or mutation hook
 * @param options - Call-site copy: the 404 sentence, and optionally the 502
 *   `github_unavailable` one
 */
export function describeGitHubProjectFailure(
  error: unknown,
  {
    notFound,
    githubUnavailable = GITHUB_UNAVAILABLE_MESSAGE,
  }: DescribeGitHubProjectFailureOptions
): GitHubProjectFailure {
  const { status, message, errorType, loc } = toGafaelfawrErrorInfo(error);

  if (status === 403) {
    return { message: FORBIDDEN_MESSAGE, field: null, retryable: false };
  }
  if (status === 404) {
    return { message: notFound, field: null, retryable: false };
  }
  if (status === 502 && errorType === 'github_unavailable') {
    return { message: githubUnavailable, field: null, retryable: true };
  }
  return {
    message,
    field: bodyField(loc),
    // Status 0 is a request that never reached Gafaelfawr.
    retryable: status === 0 || status >= 500,
  };
}

/**
 * A {@link GitHubProjectFailure} thrown from a form's submit handler, so the
 * form can put the message on its field and offer a retry when one can help.
 */
export class GitHubProjectFailureError extends Error {
  readonly field: string | null;
  readonly retryable: boolean;

  constructor({ message, field, retryable }: GitHubProjectFailure) {
    super(message);
    this.name = 'GitHubProjectFailureError';
    this.field = field;
    this.retryable = retryable;
  }
}

/**
 * A failed disable, enable or delete of a GitHub project or template that
 * Gafaelfawr answered with a 404: the project or template is gone, deleted by
 * another administrator, say. The client hooks then refetch the listings, so
 * its row is about to leave them; a listing that shows the failure in that
 * row keeps the message readable once the row has gone.
 */
export class GitHubProjectGoneError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GitHubProjectGoneError';
  }
}

/**
 * The `Error` a disable, enable or delete of a GitHub project or template
 * rejects with: `message`, the sentence to show for `error`, as a
 * {@link GitHubProjectGoneError} when `error` is Gafaelfawr's 404, and as a
 * plain `Error` otherwise.
 *
 * @param error - Anything thrown by a mutation hook
 * @param message - The sentence to show, such as
 *   {@link describeGitHubProjectActionFailure}'s
 */
export function toGitHubProjectActionError(
  error: unknown,
  message: string
): Error {
  return toGafaelfawrErrorInfo(error).status === 404
    ? new GitHubProjectGoneError(message)
    : new Error(message);
}

/**
 * Turn a failed disable, enable or delete of a GitHub project into the
 * sentence to show where the admin acted: in the confirmation, or in the
 * project's row.
 *
 * As {@link describeGitHubProjectFailure}, with a 404 meaning the project was
 * deleted in the meantime. Gafaelfawr's message for the 409 refusing to
 * enable a project whose constraints overlap another enabled project's names
 * that project, so it passes through verbatim.
 *
 * @param error - Anything thrown by a client function or mutation hook
 * @returns A sentence to render inline
 */
export function describeGitHubProjectActionFailure(error: unknown): string {
  return describeGitHubProjectFailure(error, {
    notFound: GITHUB_PROJECT_GONE_MESSAGE,
  }).message;
}

/** `sentence` ending in a full stop, unless it ends in punctuation already. */
function asSentence(sentence: string): string {
  return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`;
}

/**
 * Turn a failed disable, enable or delete of a GitHub project template into
 * the sentence to show where the admin acted: in the delete confirmation, in
 * the template's row, or beside the template page's buttons.
 *
 * As {@link describeGitHubProjectFailure}, with a 404 meaning the template
 * was deleted in the meantime. Gafaelfawr's 409 `template_in_use`, refusing
 * to delete a template that projects were provisioned from (Gafaelfawr's
 * message counts them), is followed by the advice to disable the template
 * instead ({@link GITHUB_PROJECT_TEMPLATE_IN_USE_ADVICE}).
 *
 * @param error - Anything thrown by a client function or mutation hook
 * @returns A sentence to render inline
 */
export function describeGitHubProjectTemplateActionFailure(
  error: unknown
): string {
  const { message } = describeGitHubProjectFailure(error, {
    notFound: GITHUB_PROJECT_TEMPLATE_GONE_MESSAGE,
    githubUnavailable: GITHUB_OWNERS_UNAVAILABLE_MESSAGE,
  });
  const { status, errorType } = toGafaelfawrErrorInfo(error);
  if (status === 409 && errorType === 'template_in_use') {
    return `${asSentence(message)} ${GITHUB_PROJECT_TEMPLATE_IN_USE_ADVICE}`;
  }
  return message;
}

/**
 * Turn a failed provisioning of a GitHub project from a template into what
 * the registration form should show, as {@link describeGitHubProjectFailure}
 * does for a direct registration.
 *
 * A 404 on the provisioning route means the template is gone: the page only
 * offers templates it has just loaded, so the environment does have token
 * exchange. Gafaelfawr's 409 `template_disabled` is followed by what the
 * admin can do about it. Its refusals of the repository (422
 * `repository_not_allowed` or `unknown_repository`, a 409 overlap) go on the
 * repository field through their `loc`, and a 502 `github_unavailable` says
 * that nothing was changed, as for a direct registration.
 *
 * @param error - Anything thrown by the provisioning mutation
 * @param templateName - The template the project was provisioned from
 */
export function describeGitHubProjectProvisionFailure(
  error: unknown,
  templateName: string
): GitHubProjectFailure {
  const failure = describeGitHubProjectFailure(error, {
    notFound: `The ${templateName} template no longer exists. It may have been deleted by another administrator. Choose another template, or register the project directly.`,
  });
  const { status, errorType } = toGafaelfawrErrorInfo(error);
  if (status === 409 && errorType === 'template_disabled') {
    return {
      ...failure,
      message: `${asSentence(failure.message)} Enable it on the template's page, or choose another template.`,
    };
  }
  return failure;
}
