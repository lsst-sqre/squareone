import { validateBotUsername } from './botUsername';

/** The longest bot-username prefix the service-token list filters by. */
export const MAX_USERNAME_PREFIX_LENGTH = 64;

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
 * so it is checked only for the characters a username can hold and a length
 * cap.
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
  if (exact) {
    return validateBotUsername(value);
  }

  if (!USERNAME_PREFIX_PATTERN.test(value)) {
    return 'A bot-user prefix may contain only lowercase letters, digits, and hyphens.';
  }

  if (value.length > MAX_USERNAME_PREFIX_LENGTH) {
    return `A bot-user prefix may be at most ${MAX_USERNAME_PREFIX_LENGTH} characters long.`;
  }

  return null;
}
