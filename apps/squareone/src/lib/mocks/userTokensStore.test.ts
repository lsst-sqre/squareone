import {
  mockGitHubTokens,
  TokenInfoSchema,
} from '@lsst-sqre/gafaelfawr-client';
import { afterEach, describe, expect, it } from 'vitest';

import { getDevGitHubProjectById } from './githubProjectsStore';
import {
  addDevServiceToken,
  addDevUserToken,
  deleteDevUserToken,
  getAllDevTokens,
  getDevUserTokenByKey,
  getDevUserTokens,
  resetDevUserTokens,
} from './userTokensStore';

afterEach(() => {
  resetDevUserTokens();
});

describe('userTokensStore', () => {
  it('seeds schema-valid tokens for a new username', () => {
    const tokens = getDevUserTokens('vera');

    expect(tokens.length).toBeGreaterThan(0);
    for (const token of tokens) {
      // Must satisfy the client schema so useUserTokens() parses them.
      expect(() => TokenInfoSchema.parse(token)).not.toThrow();
      expect(token.username).toBe('vera');
    }
  });

  it('returns tokens most-recently-created first', () => {
    const tokens = getDevUserTokens('vera');
    const created = tokens.map((token) => token.created ?? 0);
    const sorted = [...created].sort((a, b) => b - a);
    expect(created).toEqual(sorted);
  });

  it('isolates tokens per username', () => {
    const veraKeys = getDevUserTokens('vera').map((t) => t.token);
    addDevUserToken('someone-else', {
      token_name: 'Other user token',
      scopes: ['read:tap'],
    });

    // vera's collection is unaffected by another user's create.
    expect(getDevUserTokens('vera').map((t) => t.token)).toEqual(veraKeys);
  });

  it('looks up a seeded token by key', () => {
    const [first] = getDevUserTokens('vera');
    const found = getDevUserTokenByKey('vera', first.token);
    expect(found).toEqual(first);
  });

  it('returns undefined for an unknown key', () => {
    expect(
      getDevUserTokenByKey('vera', 'gtdoesnotexist1234567')
    ).toBeUndefined();
  });

  it('creates a token with a valid 22-character key and echoes the request', () => {
    const created = addDevUserToken('vera', {
      token_name: 'New token',
      scopes: ['read:tap', 'read:image'],
      expires: null,
    });

    expect(() => TokenInfoSchema.parse(created)).not.toThrow();
    expect(created.token).toHaveLength(22);
    expect(created.token_name).toBe('New token');
    expect(created.scopes).toEqual(['read:tap', 'read:image']);
    expect(created.token_type).toBe('user');

    // The created token is now listed and looked up by key.
    expect(getDevUserTokenByKey('vera', created.token)).toEqual(created);
    expect(getDevUserTokens('vera')[0]).toEqual(created);
  });

  it('generates collision-free keys across creates', () => {
    const a = addDevUserToken('vera', { token_name: 'a', scopes: [] });
    const b = addDevUserToken('vera', { token_name: 'b', scopes: [] });
    expect(a.token).not.toBe(b.token);
  });

  it('gives every seeded persona token a distinct 22-character key', () => {
    getDevUserTokens('vera');
    getDevUserTokens('someone-else');
    getDevUserTokens('rachel');
    const keys = getAllDevTokens().map((token) => token.token);

    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) {
      expect(key).toMatch(/^[A-Za-z0-9_-]{22}$/);
    }
  });

  it('seeds a persona the same keys again after a reset', () => {
    getDevUserTokens('someone-else');
    const keys = getDevUserTokens('vera').map((token) => token.token);
    resetDevUserTokens();

    expect(getDevUserTokens('vera').map((token) => token.token)).toEqual(keys);
  });

  it('deletes a token by key and reports whether one was removed', () => {
    const [first] = getDevUserTokens('vera');

    expect(deleteDevUserToken('vera', first.token)).toBe(true);
    expect(getDevUserTokenByKey('vera', first.token)).toBeUndefined();

    // A second delete of the same key is a no-op.
    expect(deleteDevUserToken('vera', first.token)).toBe(false);
  });

  it('does not seed tokens for a username a delete names for the first time', () => {
    const [veraToken] = getDevUserTokens('vera');
    const before = getAllDevTokens();

    expect(deleteDevUserToken('nobody', veraToken.token)).toBe(false);
    expect(getAllDevTokens()).toEqual(before);
  });
});

describe('userTokensStore seeded github tokens', () => {
  /** The github tokens the store holds for the bot users that own one. */
  function githubTokens() {
    const usernames = new Set(mockGitHubTokens.map((token) => token.username));
    return [...usernames]
      .flatMap((username) => getDevUserTokens(username))
      .filter((token) => token.token_type === 'github');
  }

  it('seeds a schema-valid github token', () => {
    const tokens = githubTokens();

    expect(tokens.length).toBeGreaterThan(0);
    for (const token of tokens) {
      expect(() => TokenInfoSchema.parse(token)).not.toThrow();
    }
  });

  it("owns each github token by a seeded project's bot user", () => {
    for (const token of githubTokens()) {
      const project = getDevGitHubProjectById(token.github_project_id ?? 0);

      expect(project).toBeDefined();
      expect(token.username).toBe(project?.username);
      expect(token.username.startsWith('bot-gh-')).toBe(true);
    }
  });

  it("lists a github token among its bot user's tokens", () => {
    const [token] = githubTokens();

    expect(getDevUserTokens(token.username)).toContainEqual(token);
    expect(getDevUserTokenByKey(token.username, token.token)).toEqual(token);
  });

  it('seeds the github tokens again after a reset', () => {
    const before = githubTokens();
    resetDevUserTokens();

    expect(githubTokens()).toEqual(before);
  });
});

describe('userTokensStore seeded service tokens', () => {
  function serviceTokens() {
    return getAllDevTokens().filter((token) => token.token_type === 'service');
  }

  it('seeds more than one 50-token page of schema-valid service tokens', () => {
    const tokens = serviceTokens();

    expect(tokens.length).toBeGreaterThan(50);
    for (const token of tokens) {
      expect(() => TokenInfoSchema.parse(token)).not.toThrow();
      expect(token.username.startsWith('bot-')).toBe(true);
      // Service tokens never have a name or a parent.
      expect(token.token_name).toBeNull();
      expect(token.parent).toBeNull();
    }
  });

  it('includes bot-mobu and bot-mobu-tap so prefix and exact filters differ', () => {
    const usernames = new Set(serviceTokens().map((token) => token.username));

    expect(usernames).toContain('bot-mobu');
    expect(usernames).toContain('bot-mobu-tap');
    expect(usernames.size).toBeGreaterThan(3);
  });

  it('varies scopes, creation times, and expirations', () => {
    const tokens = serviceTokens();

    const scopeSets = new Set(tokens.map((token) => token.scopes.join(',')));
    expect(scopeSets.size).toBeGreaterThan(3);
    expect(new Set(tokens.map((token) => token.created)).size).toBeGreaterThan(
      tokens.length / 3
    );
    const now = Date.now() / 1000;
    const expiring = tokens.filter((token) => token.expires !== null);
    expect(expiring.length).toBeGreaterThan(0);
    expect(expiring.length).toBeLessThan(tokens.length);
    for (const token of expiring) {
      expect(token.expires).toBeGreaterThan(now);
    }
  });

  it('seeds ties on creation time, including within one username', () => {
    const tokens = serviceTokens();
    const byCreated = new Map<number | undefined, string[]>();
    for (const token of tokens) {
      byCreated.set(token.created, [
        ...(byCreated.get(token.created) ?? []),
        token.username,
      ]);
    }
    const ties = [...byCreated.values()].filter((names) => names.length > 1);

    // Sorting by creation time must fall back on the token key, and sorting
    // by username must fall back on the creation time and then the key.
    expect(ties.some((names) => new Set(names).size > 1)).toBe(true);
    expect(ties.some((names) => new Set(names).size === 1)).toBe(true);
  });

  it('gives every token a unique 22-character key', () => {
    const keys = getAllDevTokens().map((token) => token.token);

    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) {
      expect(key).toMatch(/^[A-Za-z0-9_-]{22}$/);
    }
  });

  it('seeds the same tokens again after a reset', () => {
    const keys = serviceTokens().map((token) => token.token);
    resetDevUserTokens();

    expect(serviceTokens().map((token) => token.token)).toEqual(keys);
  });

  it('shares the bot tokens with the per-user token functions', () => {
    const mobu = getDevUserTokens('bot-mobu');
    expect(mobu.length).toBeGreaterThan(1);
    expect(mobu.every((token) => token.token_type === 'service')).toBe(true);

    const [first] = mobu;
    expect(deleteDevUserToken('bot-mobu', first.token)).toBe(true);
    expect(getAllDevTokens().some((token) => token.token === first.token)).toBe(
      false
    );
  });

  it('creates a schema-valid service token for a new bot user', () => {
    const created = addDevServiceToken({
      username: 'bot-new-service',
      token_type: 'service',
      scopes: ['read:tap', 'exec:notebook'],
      expires: null,
    });

    expect(() => TokenInfoSchema.parse(created)).not.toThrow();
    expect(created).toMatchObject({
      username: 'bot-new-service',
      token_type: 'service',
      scopes: ['read:tap', 'exec:notebook'],
      expires: null,
      token_name: null,
      parent: null,
    });
    expect(created.token).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(getAllDevTokens()).toContainEqual(created);
    // A bot user holds only its service tokens; it is not seeded like a
    // persona.
    expect(getDevUserTokens('bot-new-service')).toEqual([created]);
  });

  it('adds a service token beside a seeded bot user’s tokens', () => {
    const before = getDevUserTokens('bot-mobu').length;

    const created = addDevServiceToken({
      username: 'bot-mobu',
      token_type: 'service',
      scopes: ['read:tap'],
      expires: 2000000000,
    });

    expect(created.expires).toBe(2000000000);
    expect(getDevUserTokens('bot-mobu')).toHaveLength(before + 1);
    expect(getDevUserTokens('bot-mobu')[0]).toEqual(created);
  });

  it('lists the tokens of personas seen so far alongside the bots', () => {
    const veraKeys = getDevUserTokens('vera').map((token) => token.token);
    const allKeys = getAllDevTokens().map((token) => token.token);

    for (const key of veraKeys) {
      expect(allKeys).toContain(key);
    }
  });
});
