// In-memory dev store for Gafaelfawr tokens.
//
// Backs the dev mocks of the Gafaelfawr per-user tokens API
// (`/auth/api/v1/users/:username/tokens*`) so `/settings/tokens` and
// `/settings/tokens/new` render and their list / create / detail / delete
// flows are exercisable end-to-end without a live Gafaelfawr. The store is
// keyed by username so switching personas from the `/dev` panel yields that
// persona's own tokens, seeded lazily on first access other than a delete.
//
// The store also holds service tokens for a set of bot users, seeded on first
// use of the store, which back the dev mocks of the admin token listing and
// creation (`GET` / `POST /auth/api/v1/tokens`). They live in the same
// per-username collections so the per-user mocks can delete bot tokens, and a
// service token created through the admin mock is listed beside them.
//
// Beside them sits a `github` token minted by GitHub Actions token exchange,
// owned by the bot user of a project the dev GitHub projects store seeds, so
// that type is listed (`?token_type=github`) and has a change history in dev.
//
// It is colocated with the rest of the dev tooling so it never reaches the
// production build.

import {
  type AdminTokenRequest,
  type CreateTokenRequest,
  mockGitHubTokens,
  type TokenInfo,
} from '@lsst-sqre/gafaelfawr-client';

/** Per-username token collections, seeded lazily (see `collection`). */
const tokensByUser = new Map<string, TokenInfo[]>();

/** Whether the bot users' service and github tokens have been seeded. */
let botTokensSeeded = false;

/** Monotonic counter for deterministic, collision-free keys within a session. */
let counter = 0;

/** Seconds in a day, for building token timestamps. */
const DAY = 86400;

/**
 * Bot users seeded with service tokens: how many tokens each holds and the
 * scope sets its tokens cycle through.
 *
 * There are more than 50 tokens in total so the admin listing spans more than
 * one page at the UI's page size. `bot-mobu` and `bot-mobu-tap` make a
 * `bot-mobu` username prefix match more users than the exact `bot-mobu`
 * username. `bot-mobu` holds the most tokens, so its oldest ones are seeded in
 * same-time pairs (see `seedServiceTokens`), giving tokens that tie on both
 * username and creation time.
 */
const SERVICE_TOKEN_BOTS: ReadonlyArray<{
  username: string;
  count: number;
  scopes: string[][];
}> = [
  {
    username: 'bot-mobu',
    count: 14,
    scopes: [
      ['exec:notebook', 'exec:portal', 'read:image', 'read:tap'],
      ['exec:notebook', 'read:tap'],
      ['read:tap'],
    ],
  },
  {
    username: 'bot-mobu-tap',
    count: 6,
    scopes: [['read:tap'], ['read:image', 'read:tap']],
  },
  {
    username: 'bot-times-square',
    count: 6,
    scopes: [['exec:notebook'], ['exec:notebook', 'read:tap']],
  },
  {
    username: 'bot-noteburst',
    count: 6,
    scopes: [['exec:notebook', 'read:image', 'read:tap']],
  },
  {
    username: 'bot-vo-cutouts',
    count: 5,
    scopes: [['read:image']],
  },
  {
    username: 'bot-portal-monitor',
    count: 5,
    scopes: [['exec:portal', 'read:tap']],
  },
  {
    username: 'bot-nublado',
    count: 4,
    scopes: [['admin:token', 'exec:notebook']],
  },
  {
    username: 'bot-sqrbot',
    count: 4,
    scopes: [['admin:token'], []],
  },
  {
    username: 'bot-semaphore',
    count: 3,
    scopes: [['admin:notifications']],
  },
];

/** Characters of a Gafaelfawr token key (URL-safe base64). */
const KEY_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/**
 * Small seeded pseudo-random generator (mulberry32), so seeded token keys look
 * like real ones yet are the same on every seeding.
 */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Return a generator of realistic-looking 22-character token keys, drawn from
 * a seeded pseudo-random stream so the same seed yields the same keys.
 */
function seededKeyGenerator(seed: number): () => string {
  const random = seededRandom(seed);
  return () =>
    Array.from(
      { length: 22 },
      () => KEY_ALPHABET[Math.floor(random() * KEY_ALPHABET.length)]
    ).join('');
}

/** Hash a string to a 32-bit seed (FNV-1a). */
function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Build the bot users' service tokens.
 *
 * Bots are interleaved round-robin and each consecutive pair of tokens shares
 * a creation time, so the tokens are spread over a couple of years and
 * sorting by creation time has to fall back on the token key. Every fourth
 * token expires; the rest never do.
 */
function seedServiceTokens(): TokenInfo[] {
  const now = Math.floor(Date.now() / 1000);
  const generateKey = seededKeyGenerator(57284);

  const maxCount = Math.max(...SERVICE_TOKEN_BOTS.map((bot) => bot.count));
  const tokens: TokenInfo[] = [];
  for (let round = 0; round < maxCount; round += 1) {
    for (const bot of SERVICE_TOKEN_BOTS) {
      if (round >= bot.count) {
        continue;
      }
      const i = tokens.length;
      tokens.push({
        username: bot.username,
        token_type: 'service',
        service: null,
        scopes: [...bot.scopes[round % bot.scopes.length]],
        created: now - (Math.floor(i / 2) * 23 + 1) * DAY,
        expires: i % 4 === 1 ? now + (14 + i * 9) * DAY : null,
        token: generateKey(),
        token_name: null,
        last_used: null,
        parent: null,
      });
    }
  }
  return tokens;
}

/**
 * Build the tokens GitHub Actions token exchange has minted: the client's
 * {@link mockGitHubTokens}, each owned by the bot user of a project the dev
 * GitHub projects store seeds and carrying that project's id, so the `github`
 * token type and its project link show up in `pnpm dev`.
 */
function seedGitHubTokens(): TokenInfo[] {
  return mockGitHubTokens.map((token) => ({
    ...token,
    scopes: [...token.scopes],
  }));
}

/** Seed the bot users' service and github tokens into the store, once. */
function ensureBotTokensSeeded(): void {
  if (botTokensSeeded) {
    return;
  }
  botTokensSeeded = true;
  for (const token of [...seedServiceTokens(), ...seedGitHubTokens()]) {
    const tokens = tokensByUser.get(token.username);
    if (tokens) {
      tokens.push(token);
    } else {
      tokensByUser.set(token.username, [token]);
    }
  }
}

/** Characters used to pad generated 22-character token keys. */
const KEY_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';

/**
 * Generate a 22-character token key (the `token` field of `TokenInfo`).
 *
 * Deterministic within a dev session: derived from the monotonic counter and
 * padded to the schema-required 22 characters, so created tokens never collide.
 */
function generateTokenKey(): string {
  counter += 1;
  const seed = `dev${counter}`;
  let key = seed;
  let i = 0;
  while (key.length < 22) {
    key += KEY_CHARS.charAt(i % KEY_CHARS.length);
    i += 1;
  }
  return key.slice(0, 22);
}

/**
 * Build the seed set of tokens for a freshly-encountered username.
 *
 * The keys are derived from the username, so each persona's keys differ from
 * every other user's (barring a 32-bit hash collision) and a persona gets the
 * same keys whichever users the store saw first, and again after a reset.
 */
function seedTokens(username: string): TokenInfo[] {
  const now = Math.floor(Date.now() / 1000);
  const generateKey = seededKeyGenerator(hashString(username));
  return [
    {
      username,
      token_type: 'user',
      service: null,
      scopes: ['read:tap'],
      created: now - 86400 * 30,
      expires: now + 86400 * 335,
      token: generateKey(),
      token_name: 'TAP access token',
      last_used: now - 3600,
      parent: null,
    },
    {
      username,
      token_type: 'user',
      service: null,
      scopes: ['read:tap', 'read:image'],
      created: now - 86400 * 7,
      expires: null,
      token: generateKey(),
      token_name: 'CI Pipeline Token',
      last_used: null,
      parent: null,
    },
    {
      username,
      token_type: 'session',
      service: null,
      scopes: ['read:tap', 'exec:notebook', 'read:image'],
      created: now - 86400,
      expires: now + 86400 * 6,
      token: generateKey(),
      token_name: null,
      last_used: now - 60,
      parent: null,
    },
  ];
}

/** Return (seeding if needed) the token collection for a username. */
function collection(username: string): TokenInfo[] {
  ensureBotTokensSeeded();
  let tokens = tokensByUser.get(username);
  if (!tokens) {
    tokens = seedTokens(username);
    tokensByUser.set(username, tokens);
  }
  return tokens;
}

/**
 * Return all tokens for a user, most-recently-created first.
 *
 * Mirrors `GET /auth/api/v1/users/:username/tokens`.
 */
export function getDevUserTokens(username: string): TokenInfo[] {
  return [...collection(username)].sort(
    (a, b) => (b.created ?? 0) - (a.created ?? 0)
  );
}

/**
 * Return every stored token of every user, in no particular order.
 *
 * Backs `GET /auth/api/v1/tokens`, the admin token listing: the seeded bot
 * service tokens plus the tokens of every persona seen so far.
 */
export function getAllDevTokens(): TokenInfo[] {
  ensureBotTokensSeeded();
  return [...tokensByUser.values()].flat();
}

/**
 * Return a single token by its 22-character key, or undefined if not found.
 *
 * Mirrors `GET /auth/api/v1/users/:username/tokens/:key`.
 */
export function getDevUserTokenByKey(
  username: string,
  key: string
): TokenInfo | undefined {
  return collection(username).find((token) => token.token === key);
}

/**
 * Create a new user token and return the created record.
 *
 * Mirrors the server's create behavior: the server assigns the key, creation
 * time, and (null) last-used, storing the record and returning it. Callers that
 * need the one-time full token string derive it from the returned key.
 */
export function addDevUserToken(
  username: string,
  request: CreateTokenRequest
): TokenInfo {
  const now = Math.floor(Date.now() / 1000);
  const record: TokenInfo = {
    username,
    token_type: 'user',
    service: null,
    scopes: request.scopes,
    created: now,
    expires: request.expires ?? null,
    token: generateTokenKey(),
    token_name: request.token_name,
    last_used: null,
    parent: null,
  };
  collection(username).unshift(record);
  return record;
}

/**
 * Create a new service token for a bot user and return the created record.
 *
 * Mirrors `POST /auth/api/v1/tokens` (the admin token creation) for a service
 * token: the server assigns the key and creation time, and a service token
 * never has a name. A bot user seen for the first time gets a collection
 * holding just this token, not a persona's seeded tokens, so it is listed like
 * the seeded bots. Callers that need the one-time full token string derive it
 * from the returned key.
 */
export function addDevServiceToken(request: AdminTokenRequest): TokenInfo {
  ensureBotTokensSeeded();
  const now = Math.floor(Date.now() / 1000);
  const record: TokenInfo = {
    username: request.username,
    token_type: 'service',
    service: null,
    scopes: [...request.scopes],
    created: now,
    expires: request.expires ?? null,
    token: generateTokenKey(),
    token_name: null,
    last_used: null,
    parent: null,
  };
  const tokens = tokensByUser.get(request.username);
  if (tokens) {
    tokens.unshift(record);
  } else {
    tokensByUser.set(request.username, [record]);
  }
  return record;
}

/**
 * Delete (revoke) a token by key. Returns true if a token was removed.
 *
 * Mirrors `DELETE /auth/api/v1/users/:username/tokens/:key`. Unlike a read, a
 * delete never seeds a persona's tokens: a username the store has not seen has
 * no tokens to remove.
 */
export function deleteDevUserToken(username: string, key: string): boolean {
  ensureBotTokensSeeded();
  const tokens = tokensByUser.get(username);
  if (!tokens) {
    return false;
  }
  const index = tokens.findIndex((token) => token.token === key);
  if (index === -1) {
    return false;
  }
  tokens.splice(index, 1);
  return true;
}

/** Reset all stored tokens to the unseeded state. Primarily for tests. */
export function resetDevUserTokens(): void {
  tokensByUser.clear();
  botTokensSeeded = false;
  counter = 0;
}
