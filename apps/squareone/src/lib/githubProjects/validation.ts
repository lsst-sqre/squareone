/**
 * Client-side checks of the GitHub project form fields, mirroring the input
 * rules of Gafaelfawr's `GitHubProjectCreate` model so that a malformed value
 * is caught before any request is sent.
 *
 * Each validator takes the raw input, ignores surrounding whitespace, and
 * returns an error message, or null when the value can be sent. Optional
 * fields accept a blank value.
 */
import {
  GITHUB_BOT_USERNAME_PATTERN,
  GITHUB_OWNER_PATTERN,
  GITHUB_PROJECT_TEMPLATE_NAME_PATTERN,
  GITHUB_REPOSITORY_PATTERN,
} from '@lsst-sqre/gafaelfawr-client';

import { parseTemplateOwners } from './templateFormValues';

/** The prefix every GitHub project's bot username starts with. */
export const GITHUB_BOT_USERNAME_PREFIX = 'bot-gh-';

/** The directory every GitHub Actions workflow file lives in. */
const WORKFLOWS_DIRECTORY = '.github/workflows/';

/** Gafaelfawr's length limits on the fields it constrains. */
const MAX_REPOSITORY_LENGTH = 140;
const MAX_USERNAME_LENGTH = 64;
const MAX_REQUESTED_BY_LENGTH = 256;
const MAX_TEMPLATE_NAME_LENGTH = 64;
const MAX_OWNER_LENGTH = 39;

/**
 * The template name the create page's own URL ends in. A template of that
 * name would be created, but its page, `/admin/github-projects/templates/new`,
 * would open the create form instead.
 */
const RESERVED_TEMPLATE_NAME = 'new';

/**
 * Check the required repository is `owner/name`, as GitHub spells them: an
 * owner of letters, digits and single interior hyphens, and a name of
 * letters, digits, `.`, `_` and `-`.
 */
export function validateRepository(value: string): string | null {
  const repository = value.trim();
  if (repository === '') {
    return 'Repository is required.';
  }
  if (repository.length > MAX_REPOSITORY_LENGTH) {
    return `Repository must be at most ${MAX_REPOSITORY_LENGTH} characters.`;
  }
  if (!GITHUB_REPOSITORY_PATTERN.test(repository)) {
    return 'Repository must be a GitHub repository as owner/name, such as lsst-sqre/sqr-120.';
  }
  return null;
}

/**
 * Check an optional bot username starts with `bot-gh-` and is otherwise a
 * valid Gafaelfawr username.
 */
export function validateGitHubBotUsername(value: string): string | null {
  const username = value.trim();
  if (username === '') {
    return null;
  }
  if (!username.startsWith(GITHUB_BOT_USERNAME_PREFIX)) {
    return `Bot username must start with "${GITHUB_BOT_USERNAME_PREFIX}".`;
  }
  if (username.length > MAX_USERNAME_LENGTH) {
    return `Bot username must be at most ${MAX_USERNAME_LENGTH} characters.`;
  }
  if (!GITHUB_BOT_USERNAME_PATTERN.test(username)) {
    return `Bot username must continue after "${GITHUB_BOT_USERNAME_PREFIX}" with lowercase letters, digits and single hyphens, ending in a letter or digit.`;
  }
  return null;
}

/**
 * Check an optional workflow constraint has one of the two forms Gafaelfawr
 * accepts: `.github/workflows/<file>` for a workflow in the project's own
 * repository, or `<owner>/<repo>/.github/workflows/<file>` for a reusable
 * workflow in another repository, with no `@<ref>` suffix.
 */
export function validateWorkflow(value: string): string | null {
  const workflow = value.trim();
  if (workflow === '') {
    return null;
  }
  if (workflow.includes('@')) {
    return 'Workflow must be a file path without a ref such as @refs/heads/main.';
  }

  let path = workflow;
  if (!workflow.startsWith('.github/')) {
    const [owner, name = '', ...rest] = workflow.split('/');
    path = rest.join('/');
    if (!GITHUB_REPOSITORY_PATTERN.test(`${owner}/${name}`)) {
      path = '';
    }
  }
  const file = path.startsWith(WORKFLOWS_DIRECTORY)
    ? path.slice(WORKFLOWS_DIRECTORY.length)
    : '';
  if (file === '' || file.includes('/')) {
    return `Workflow must be ${WORKFLOWS_DIRECTORY}<file> or <owner>/<repo>/${WORKFLOWS_DIRECTORY}<file>.`;
  }
  return null;
}

/**
 * Check an optional Git ref constraint starts with `refs/` and names
 * something after it.
 */
export function validateGitRef(value: string): string | null {
  const ref = value.trim();
  if (ref === '') {
    return null;
  }
  if (!ref.startsWith('refs/') || ref.length < 'refs/'.length + 1) {
    return 'Ref must start with refs/, such as refs/heads/main or the prefix refs/tags/.';
  }
  return null;
}

/** Check the optional requested-by identifier fits Gafaelfawr's limit. */
export function validateRequestedBy(value: string): string | null {
  if (value.trim().length > MAX_REQUESTED_BY_LENGTH) {
    return `Requested by must be at most ${MAX_REQUESTED_BY_LENGTH} characters.`;
  }
  return null;
}

/**
 * Check the required template name is a lowercase slug Gafaelfawr accepts:
 * lowercase letters, digits and single interior hyphens, at most 64
 * characters. The name is part of the template's URL and cannot be changed
 * once the template exists.
 *
 * `new` is refused although Gafaelfawr allows it, since its page would be the
 * address of this site's create form.
 */
export function validateTemplateName(value: string): string | null {
  const name = value.trim();
  if (name === '') {
    return 'Name is required.';
  }
  if (name.length > MAX_TEMPLATE_NAME_LENGTH) {
    return `Name must be at most ${MAX_TEMPLATE_NAME_LENGTH} characters.`;
  }
  if (!GITHUB_PROJECT_TEMPLATE_NAME_PATTERN.test(name)) {
    return 'Name must be lowercase letters, digits and single hyphens, starting and ending with a letter or digit, such as technote.';
  }
  if (name === RESERVED_TEMPLATE_NAME) {
    return `The name "${RESERVED_TEMPLATE_NAME}" is reserved for this site's page that creates templates.`;
  }
  return null;
}

/**
 * Check the required owners of a template, entered one per line
 * ({@link parseTemplateOwners}): at least one, each a GitHub organization or
 * user name as Gafaelfawr validates it (letters, digits and single interior
 * hyphens, at most 39 characters), and none listed twice, ignoring case, as
 * GitHub logins do. Whether each exists is Gafaelfawr's check, on GitHub.
 */
export function validateTemplateOwners(value: string): string | null {
  const owners = parseTemplateOwners(value);
  if (owners.length === 0) {
    return 'Enter at least one GitHub organization or user.';
  }
  const seen = new Set<string>();
  for (const owner of owners) {
    if (owner.length > MAX_OWNER_LENGTH) {
      return `"${owner}" is longer than the ${MAX_OWNER_LENGTH} characters of a GitHub organization or user name.`;
    }
    if (!GITHUB_OWNER_PATTERN.test(owner)) {
      return `"${owner}" is not a GitHub organization or user name: use letters, digits and single hyphens, one owner per line.`;
    }
    const key = owner.toLowerCase();
    if (seen.has(key)) {
      return `"${owner}" is listed more than once.`;
    }
    seen.add(key);
  }
  return null;
}

/**
 * The bot username Gafaelfawr derives for a repository when none is given:
 * `bot-gh-<owner>-<repo>`, lowercased, with each run of characters other than
 * letters and digits replaced by one hyphen and hyphens trimmed from the ends.
 *
 * Gafaelfawr refuses a derived name that is not a valid username, or that a
 * project for another repository already has; this only predicts the name.
 */
export function derivedBotUsername(repository: string): string {
  const slug = repository
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${GITHUB_BOT_USERNAME_PREFIX}${slug}`;
}
