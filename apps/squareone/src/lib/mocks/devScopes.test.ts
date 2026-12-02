import { describe, expect, it } from 'vitest';

import { AVAILABLE_SCOPES } from './devScopes';

describe('AVAILABLE_SCOPES', () => {
  it('offers the GitHub provisioning scope, so the /dev panel can set up a provisioner', () => {
    expect(AVAILABLE_SCOPES.map((scope) => scope.name)).toContain(
      'admin:github-oidc-provision'
    );
  });

  it('names each scope once', () => {
    const names = AVAILABLE_SCOPES.map((scope) => scope.name);

    expect(new Set(names).size).toBe(names.length);
  });
});
