/**
 * Tests that the package's public entry points export the symbols apps rely
 * on. A missing export here compiles fine inside the package but breaks every
 * consumer, so the barrels get their own coverage.
 */
import { describe, expect, it } from 'vitest';

import * as hooksIndex from './hooks';
import * as packageIndex from './index';

describe('package index exports', () => {
  it('exports the service-token schema, client fn, and mutation config', () => {
    expect(packageIndex.AdminTokenRequestSchema).toBeDefined();
    expect(packageIndex.createServiceToken).toBeDefined();
    expect(packageIndex.createServiceTokenMutationConfig).toBeDefined();
  });

  it('re-exports the useCreateServiceToken hook from the package index', () => {
    expect(packageIndex.useCreateServiceToken).toBeDefined();
  });

  it('exports the TAP quota schema', () => {
    expect(packageIndex.TapQuotaSchema).toBeDefined();
  });

  it('exports the mock github tokens and their history', () => {
    expect(packageIndex.mockGitHubTokens).toBeDefined();
    expect(packageIndex.mockGitHubTokenHistory).toBeDefined();
  });
});

describe('hooks index exports', () => {
  it('exports the useCreateServiceToken hook', () => {
    expect(hooksIndex.useCreateServiceToken).toBeDefined();
  });
});

describe('OpenID Connect client exports', () => {
  it('exports the schemas and their client functions', () => {
    expect(packageIndex.OIDCClientSchema).toBeDefined();
    expect(packageIndex.OIDCClientWithSecretSchema).toBeDefined();
    expect(packageIndex.OIDCClientUpdateSchema).toBeDefined();
    expect(packageIndex.fetchOidcClients).toBeDefined();
    expect(packageIndex.fetchOidcClient).toBeDefined();
    expect(packageIndex.createOidcClient).toBeDefined();
    expect(packageIndex.updateOidcClient).toBeDefined();
    expect(packageIndex.deleteOidcClient).toBeDefined();
  });

  it('exports the not-configured error and its guard', () => {
    expect(packageIndex.OidcNotConfiguredError).toBeDefined();
    expect(packageIndex.isOidcNotConfiguredError).toBeDefined();
  });

  it('exports the query and mutation options', () => {
    expect(packageIndex.oidcClientsQueryOptions).toBeDefined();
    expect(packageIndex.oidcClientQueryOptions).toBeDefined();
    expect(packageIndex.createOidcClientMutationConfig).toBeDefined();
    expect(packageIndex.updateOidcClientMutationConfig).toBeDefined();
    expect(packageIndex.deleteOidcClientMutationConfig).toBeDefined();
  });

  it('exports the mock clients used to seed dev and story fixtures', () => {
    expect(packageIndex.mockOidcClients).toBeDefined();
  });

  it('exports the hooks from both the package and hooks indexes', () => {
    for (const index of [packageIndex, hooksIndex]) {
      expect(index.useOidcClients).toBeDefined();
      expect(index.useOidcClient).toBeDefined();
      expect(index.useCreateOidcClient).toBeDefined();
      expect(index.useUpdateOidcClient).toBeDefined();
      expect(index.useDeleteOidcClient).toBeDefined();
    }
  });
});

describe('admin token listing exports', () => {
  it('exports the client fn, query options, and mock service tokens', () => {
    expect(packageIndex.fetchAdminTokens).toBeDefined();
    expect(packageIndex.adminTokensQueryOptions).toBeDefined();
    expect(packageIndex.mockServiceTokens).toBeDefined();
    expect(packageIndex.gafaelfawrKeys.adminTokens()).toEqual([
      'gafaelfawr',
      'tokens',
      'admin',
    ]);
  });

  it('exports the hook from both the package and hooks indexes', () => {
    for (const index of [packageIndex, hooksIndex]) {
      expect(index.useAdminTokens).toBeDefined();
    }
  });
});

describe('GitHub project exports', () => {
  it('exports the schemas and their client functions', () => {
    expect(packageIndex.GitHubProjectSchema).toBeDefined();
    expect(packageIndex.GitHubProjectCreateSchema).toBeDefined();
    expect(packageIndex.GitHubProjectUpdateSchema).toBeDefined();
    expect(packageIndex.GITHUB_REPOSITORY_PATTERN).toBeDefined();
    expect(packageIndex.GITHUB_BOT_USERNAME_PATTERN).toBeDefined();
    expect(packageIndex.fetchGitHubProjects).toBeDefined();
    expect(packageIndex.fetchGitHubProject).toBeDefined();
    expect(packageIndex.createGitHubProject).toBeDefined();
    expect(packageIndex.updateGitHubProject).toBeDefined();
    expect(packageIndex.deleteGitHubProject).toBeDefined();
  });

  it('exports the query and mutation options and the list pruner', () => {
    expect(packageIndex.githubProjectsQueryOptions).toBeDefined();
    expect(packageIndex.githubProjectQueryOptions).toBeDefined();
    expect(packageIndex.createGitHubProjectMutationConfig).toBeDefined();
    expect(packageIndex.updateGitHubProjectMutationConfig).toBeDefined();
    expect(packageIndex.deleteGitHubProjectMutationConfig).toBeDefined();
    expect(packageIndex.pruneGitHubProjectList).toBeDefined();
    expect(packageIndex.replaceGitHubProjectInList).toBeDefined();
    expect(packageIndex.gafaelfawrKeys.github()).toEqual([
      'gafaelfawr',
      'github',
    ]);
  });

  it('exports the mock projects used to seed dev and story fixtures', () => {
    expect(packageIndex.mockGitHubProjects).toBeDefined();
  });

  it('exports the hooks from both the package and hooks indexes', () => {
    for (const index of [packageIndex, hooksIndex]) {
      expect(index.useGitHubProjects).toBeDefined();
      expect(index.useGitHubProject).toBeDefined();
      expect(index.useCreateGitHubProject).toBeDefined();
      expect(index.useUpdateGitHubProject).toBeDefined();
      expect(index.useDeleteGitHubProject).toBeDefined();
    }
  });
});

describe('GitHub project template and provisioning exports', () => {
  it('exports the schemas and patterns', () => {
    expect(packageIndex.GitHubOwnerSchema).toBeDefined();
    expect(packageIndex.GitHubProjectTemplateSchema).toBeDefined();
    expect(packageIndex.GitHubProjectTemplateCreateSchema).toBeDefined();
    expect(packageIndex.GitHubProjectTemplateUpdateSchema).toBeDefined();
    expect(packageIndex.GitHubProjectProvisionSchema).toBeDefined();
    expect(packageIndex.GITHUB_PROJECT_TEMPLATE_NAME_PATTERN).toBeDefined();
    expect(packageIndex.GITHUB_OWNER_PATTERN).toBeDefined();
  });

  it('exports the client functions', () => {
    expect(packageIndex.fetchGitHubProjectTemplates).toBeDefined();
    expect(packageIndex.fetchGitHubProjectTemplate).toBeDefined();
    expect(packageIndex.createGitHubProjectTemplate).toBeDefined();
    expect(packageIndex.updateGitHubProjectTemplate).toBeDefined();
    expect(packageIndex.deleteGitHubProjectTemplate).toBeDefined();
    expect(packageIndex.provisionGitHubProject).toBeDefined();
  });

  it('exports the query and mutation options and the list pruner', () => {
    expect(packageIndex.githubProjectTemplatesQueryOptions).toBeDefined();
    expect(packageIndex.githubProjectTemplateQueryOptions).toBeDefined();
    expect(
      packageIndex.createGitHubProjectTemplateMutationConfig
    ).toBeDefined();
    expect(
      packageIndex.updateGitHubProjectTemplateMutationConfig
    ).toBeDefined();
    expect(
      packageIndex.deleteGitHubProjectTemplateMutationConfig
    ).toBeDefined();
    expect(packageIndex.provisionGitHubProjectMutationConfig).toBeDefined();
    expect(packageIndex.pruneGitHubProjectTemplateList).toBeDefined();
    expect(packageIndex.replaceGitHubProjectTemplateInList).toBeDefined();
  });

  it('exports the mock templates used to seed dev and story fixtures', () => {
    expect(packageIndex.mockGitHubProjectTemplates).toBeDefined();
  });

  it('exports the hooks from both the package and hooks indexes', () => {
    for (const index of [packageIndex, hooksIndex]) {
      expect(index.useGitHubProjectTemplates).toBeDefined();
      expect(index.useGitHubProjectTemplate).toBeDefined();
      expect(index.useCreateGitHubProjectTemplate).toBeDefined();
      expect(index.useUpdateGitHubProjectTemplate).toBeDefined();
      expect(index.useDeleteGitHubProjectTemplate).toBeDefined();
      expect(index.useProvisionGitHubProject).toBeDefined();
    }
  });
});

describe('user scopes exports', () => {
  it('exports the token-info client fn and the user-scopes query options', () => {
    expect(packageIndex.fetchTokenInfo).toBeDefined();
    expect(packageIndex.userScopesQueryOptions).toBeDefined();
    expect(packageIndex.gafaelfawrKeys.userScopes()).toEqual([
      'gafaelfawr',
      'user-scopes',
    ]);
  });

  it('exports the hook from both the package and hooks indexes', () => {
    for (const index of [packageIndex, hooksIndex]) {
      expect(index.useUserScopes).toBeDefined();
    }
  });
});
