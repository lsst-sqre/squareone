import { TokenTypeSchema } from '@lsst-sqre/gafaelfawr-client';
import { describe, expect, it } from 'vitest';
import { formatTokenType } from './tokenType';

describe('formatTokenType', () => {
  it('names a github token for GitHub', () => {
    expect(formatTokenType('github')).toBe('GitHub');
  });

  it('keeps the names the older token types have always been shown with', () => {
    expect(formatTokenType('session')).toBe('session');
    expect(formatTokenType('user')).toBe('user');
    expect(formatTokenType('notebook')).toBe('notebook');
    expect(formatTokenType('internal')).toBe('internal');
    expect(formatTokenType('service')).toBe('service');
    expect(formatTokenType('oidc')).toBe('oidc');
  });

  it('names every token type the client schema knows', () => {
    for (const type of TokenTypeSchema.options) {
      expect(formatTokenType(type)).not.toBe('');
    }
  });
});
