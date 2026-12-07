import {
  mockGitHubTokens,
  TokenChangeHistoryEntrySchema,
} from '@lsst-sqre/gafaelfawr-client';
import { afterEach, describe, expect, it } from 'vitest';

import { getDevState, setDevState } from '@/lib/mocks/devstate';
import {
  getDevUserTokens,
  resetDevUserTokens,
} from '@/lib/mocks/userTokensStore';

import { GET } from './route.dev';

const ROUTE_URL =
  'http://localhost:3000/api/dev/gafaelfawr/v1/users/vera/token-change-history';

const [githubToken] = mockGitHubTokens;

const initialState = { ...getDevState() };
afterEach(() => {
  setDevState(initialState);
  resetDevUserTokens();
});

function get(username: string, query = '') {
  return GET(new Request(`${ROUTE_URL}${query ? `?${query}` : ''}`), {
    params: Promise.resolve({ username }),
  });
}

describe('GET /api/dev/gafaelfawr/v1/users/:username/token-change-history', () => {
  it('returns 401 when logged out', async () => {
    setDevState({ loggedIn: false });

    expect((await get('vera')).status).toBe(401);
  });

  it("returns 403 for another user's history without admin:token", async () => {
    setDevState({ loggedIn: true, username: 'vera', scopes: ['read:tap'] });

    const response = await get('someone-else');

    expect(response.status).toBe(403);
    expect(Array.isArray((await response.json()).detail)).toBe(true);
  });

  it("returns the history of the user's own tokens, newest first", async () => {
    setDevState({ loggedIn: true, username: 'vera' });

    const response = await get('vera');

    expect(response.status).toBe(200);
    const entries = TokenChangeHistoryEntrySchema.array().parse(
      await response.json()
    );
    expect(entries.map((entry) => entry.token)).toEqual(
      getDevUserTokens('vera').map((token) => token.token)
    );
    for (const entry of entries) {
      expect(entry.username).toBe('vera');
      expect(entry.action).toBe('create');
    }
  });

  it("returns a bot user's github token entry to a token admin", async () => {
    setDevState({
      loggedIn: true,
      username: 'vera',
      scopes: ['admin:token'],
    });

    const response = await get(githubToken.username, 'token_type=github');

    expect(response.status).toBe(200);
    const entries = TokenChangeHistoryEntrySchema.array().parse(
      await response.json()
    );
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      token: githubToken.token,
      token_type: 'github',
      actor: githubToken.username,
      github_project_id: githubToken.github_project_id,
    });
  });

  it('filters by token key', async () => {
    setDevState({ loggedIn: true, username: 'vera' });
    const [, second] = getDevUserTokens('vera');

    const response = await get('vera', `key=${second.token}`);

    const entries = await response.json();
    expect(entries.map((entry: { token: string }) => entry.token)).toEqual([
      second.token,
    ]);
  });

  it('answers 422 for an unknown token type', async () => {
    setDevState({ loggedIn: true, username: 'vera' });

    const response = await get('vera', 'token_type=gitlab');

    expect(response.status).toBe(422);
    const body = await response.json();
    expect(body.detail[0].loc).toEqual(['query', 'token_type']);
  });
});
