import { describe, expect, it } from 'vitest';
import {
  MAX_USERNAME_PREFIX_LENGTH,
  validateBotUserFilter,
} from './botUserFilter';

describe('validateBotUserFilter as a prefix', () => {
  it.each(['bot-mo', 'bot', 'b', 'bot-', 'bot--x', '42'])(
    'accepts %j',
    (prefix) => {
      expect(validateBotUserFilter(prefix, false)).toBeNull();
    }
  );

  it.each(['Bot_X', 'bot_x', 'BOT', 'bot mo', 'bot.mo', 'bot:mo'])(
    'rejects %j, naming the allowed characters',
    (prefix) => {
      expect(validateBotUserFilter(prefix, false)).toMatch(
        /lowercase letters, digits, and hyphens/
      );
    }
  );

  it('accepts a prefix of the maximum length', () => {
    const prefix = 'a'.repeat(MAX_USERNAME_PREFIX_LENGTH);

    expect(validateBotUserFilter(prefix, false)).toBeNull();
  });

  it('rejects a prefix longer than the maximum, naming the limit', () => {
    const prefix = 'a'.repeat(MAX_USERNAME_PREFIX_LENGTH + 1);

    expect(validateBotUserFilter(prefix, false)).toMatch(/64 characters/);
  });

  it('caps prefixes at 64 characters', () => {
    expect(MAX_USERNAME_PREFIX_LENGTH).toBe(64);
  });
});

describe('validateBotUserFilter as an exact username', () => {
  it.each(['bot-mobu', 'bot-mobu-tap', 'bot-test-42'])(
    'accepts the bot username %j',
    (username) => {
      expect(validateBotUserFilter(username, true)).toBeNull();
    }
  );

  it('rejects a username without the bot- prefix', () => {
    expect(validateBotUserFilter('mobu', true)).toContain('bot-');
  });

  it.each(['bot-', 'bot-mo-', 'Bot_X', 'bot--mobu'])(
    'rejects %j with the bot-username validator’s message',
    (username) => {
      expect(validateBotUserFilter(username, true)).not.toBeNull();
    }
  );

  it('rejects a prefix-only entry that is not a whole username', () => {
    // Valid as a prefix, but no bot username ends in a hyphen.
    expect(validateBotUserFilter('bot-', false)).toBeNull();
    expect(validateBotUserFilter('bot-', true)).not.toBeNull();
  });
});
