import {
  mockGitHubTokens,
  TokenChangeHistoryEntrySchema,
  type TokenInfo,
} from '@lsst-sqre/gafaelfawr-client';
import { describe, expect, it } from 'vitest';

import {
  listTokenChangeHistory,
  parseTokenChangeHistoryParams,
  tokenCreationEntry,
} from './tokenChangeHistory';

const [githubToken] = mockGitHubTokens;

const userToken: TokenInfo = {
  username: 'vera',
  token_type: 'user',
  service: null,
  scopes: ['read:tap'],
  created: 1764000000,
  expires: null,
  token: 'UsErToKeN0123456789abc',
  token_name: 'TAP access token',
  last_used: null,
  parent: null,
};

const sessionToken: TokenInfo = {
  ...userToken,
  token_type: 'session',
  created: 1764500000,
  expires: 1765000000,
  token: 'SeSsIoNtOkEn0123456789',
  token_name: null,
};

describe('tokenCreationEntry', () => {
  it("records a github token's creation with its project id", () => {
    const entry = tokenCreationEntry(githubToken);

    expect(TokenChangeHistoryEntrySchema.parse(entry)).toEqual(entry);
    expect(entry).toMatchObject({
      token: githubToken.token,
      username: githubToken.username,
      token_type: 'github',
      scopes: githubToken.scopes,
      expires: githubToken.expires,
      actor: githubToken.username,
      action: 'create',
      event_time: githubToken.created,
      github_project_id: githubToken.github_project_id,
    });
  });

  it('leaves out the fields a token does not have, as Gafaelfawr does', () => {
    const entry = tokenCreationEntry(sessionToken);

    expect(TokenChangeHistoryEntrySchema.parse(entry)).toEqual(entry);
    expect(entry).not.toHaveProperty('github_project_id');
    expect(entry).not.toHaveProperty('token_name');
    expect(entry).not.toHaveProperty('parent');
    expect(entry).not.toHaveProperty('service');
  });

  it("keeps a user token's name", () => {
    expect(tokenCreationEntry(userToken).token_name).toBe('TAP access token');
  });
});

describe('listTokenChangeHistory', () => {
  const tokens = [userToken, githubToken, sessionToken];

  it('lists one creation entry per token, newest first', () => {
    const entries = listTokenChangeHistory(tokens, {});

    expect(entries.map((entry) => entry.token)).toEqual([
      githubToken.token,
      sessionToken.token,
      userToken.token,
    ]);
  });

  it('filters by token type', () => {
    const entries = listTokenChangeHistory(tokens, { tokenType: 'github' });

    expect(entries).toEqual([tokenCreationEntry(githubToken)]);
  });

  it('filters by token key', () => {
    const entries = listTokenChangeHistory(tokens, { key: userToken.token });

    expect(entries.map((entry) => entry.token)).toEqual([userToken.token]);
  });

  it('filters by event time, inclusively', () => {
    const entries = listTokenChangeHistory(tokens, {
      since: userToken.created,
      until: sessionToken.created,
    });

    expect(entries.map((entry) => entry.token)).toEqual([
      sessionToken.token,
      userToken.token,
    ]);
  });
});

describe('parseTokenChangeHistoryParams', () => {
  it('reads every token type the client schema knows', () => {
    const { query, errors } = parseTokenChangeHistoryParams(
      new URLSearchParams({ token_type: 'github' })
    );

    expect(errors).toEqual([]);
    expect(query.tokenType).toBe('github');
  });

  it('reads the key and the time bounds', () => {
    const { query, errors } = parseTokenChangeHistoryParams(
      new URLSearchParams({
        key: userToken.token,
        since: '2025-11-24T16:00:00Z',
        until: '2025-11-30T00:00:00.000Z',
        ip_address: '192.0.2.10',
      })
    );

    expect(errors).toEqual([]);
    expect(query).toEqual({
      key: userToken.token,
      since: 1764000000,
      until: 1764460800,
      ipAddress: '192.0.2.10',
    });
  });

  it('reports an unknown token type like FastAPI', () => {
    const { errors } = parseTokenChangeHistoryParams(
      new URLSearchParams({ token_type: 'gitlab' })
    );

    expect(errors).toEqual([
      expect.objectContaining({ loc: ['query', 'token_type'], type: 'enum' }),
    ]);
    expect(errors[0].msg).toContain("'github'");
  });

  it('reports a key that is not 22 characters long', () => {
    const { errors } = parseTokenChangeHistoryParams(
      new URLSearchParams({ key: 'short' })
    );

    expect(errors).toEqual([
      expect.objectContaining({
        loc: ['query', 'key'],
        type: 'string_too_short',
      }),
    ]);
  });

  it('reports a time bound that is not a date-time', () => {
    const { errors } = parseTokenChangeHistoryParams(
      new URLSearchParams({ since: 'yesterday' })
    );

    expect(errors).toEqual([
      expect.objectContaining({
        loc: ['query', 'since'],
        type: 'datetime_from_date_parsing',
      }),
    ]);
  });
});
