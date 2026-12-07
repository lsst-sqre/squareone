import { validateBotUsername } from './botUsername';

/**
 * The longest bot-user filter, exact username or prefix, the service-token
 * list sends to Gafaelfawr.
 */
export const MAX_BOT_USER_FILTER_LENGTH = 64;

/**
 * The characters a bot-username prefix may hold: those of a Gafaelfawr
 * username, without the rules about where hyphens may fall (a prefix such as
 * `bot-` ends where a username cannot).
 */
const USERNAME_PREFIX_PATTERN = /^[a-z0-9-]+$/;

/**
 * Validate a bot-user filter for the service-token list before it is sent to
 * Gafaelfawr.
 *
 * An exact entry (`username`) must be a whole bot username, checked by
 * {@link validateBotUsername}. A prefix (`username_prefix`) may stop anywhere,
 * so it is checked only for the characters a username can hold. Either is
 * capped at {@link MAX_BOT_USER_FILTER_LENGTH} characters, beyond which
 * Gafaelfawr refuses the listing with a 422.
 *
 * @param value - The entry, already trimmed and non-empty.
 * @param exact - Whether it is matched as an exact username rather than a
 *   prefix.
 * @returns `null` when the entry may be sent, otherwise a message saying why
 *   not.
 */
export function validateBotUserFilter(
  value: string,
  exact: boolean
): string | null {
  const formatError = exact
    ? validateBotUsername(value)
    : validateUsernamePrefix(value);
  if (formatError !== null) {
    return formatError;
  }

  if (value.length > MAX_BOT_USER_FILTER_LENGTH) {
    const entry = exact ? 'A bot username' : 'A bot-user prefix';
    return `${entry} may be at most ${MAX_BOT_USER_FILTER_LENGTH} characters long.`;
  }

  return null;
}

/** Why `prefix` holds characters no username can, or `null`. */
function validateUsernamePrefix(prefix: string): string | null {
  if (!USERNAME_PREFIX_PATTERN.test(prefix)) {
    return 'A bot-user prefix may contain only lowercase letters, digits, and hyphens.';
  }
  return null;
}
