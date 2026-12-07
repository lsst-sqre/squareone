import type { TokenType } from '@lsst-sqre/gafaelfawr-client';

/**
 * How each Gafaelfawr token type is named where a token is shown: the Type
 * row of a token's details, and "Created GitHub token …" in a change history
 * that mixes types.
 *
 * Keyed on every {@link TokenType}, so a type the client schema gains fails
 * type-checking until it is named here. The older types keep the lowercase
 * names the pages have always shown; `github` tokens, minted by GitHub
 * Actions token exchange for a GitHub project's bot user, read as "GitHub".
 */
const TOKEN_TYPE_NAMES: Record<TokenType, string> = {
  session: 'session',
  user: 'user',
  notebook: 'notebook',
  internal: 'internal',
  service: 'service',
  oidc: 'oidc',
  github: 'GitHub',
};

/** The name a token of this type is shown with. */
export function formatTokenType(type: TokenType): string {
  return TOKEN_TYPE_NAMES[type];
}
