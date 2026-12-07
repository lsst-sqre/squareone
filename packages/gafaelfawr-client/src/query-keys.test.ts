/**
 * Tests for query key factory.
 */
import { describe, expect, it } from 'vitest';

import { gafaelfawrKeys } from './query-keys';

describe('gafaelfawrKeys', () => {
  describe('all', () => {
    it('returns root key', () => {
      expect(gafaelfawrKeys.all).toEqual(['gafaelfawr']);
    });
  });

  describe('userInfo', () => {
    it('returns user info key', () => {
      expect(gafaelfawrKeys.userInfo()).toEqual(['gafaelfawr', 'user-info']);
    });

    it('includes root key', () => {
      expect(gafaelfawrKeys.userInfo()[0]).toBe('gafaelfawr');
    });
  });

  describe('loginInfo', () => {
    it('returns login info key', () => {
      expect(gafaelfawrKeys.loginInfo()).toEqual(['gafaelfawr', 'login-info']);
    });
  });

  describe('userScopes', () => {
    it('returns user scopes key', () => {
      expect(gafaelfawrKeys.userScopes()).toEqual([
        'gafaelfawr',
        'user-scopes',
      ]);
    });
  });

  describe('tokens', () => {
    it('returns tokens root key', () => {
      expect(gafaelfawrKeys.tokens()).toEqual(['gafaelfawr', 'tokens']);
    });
  });

  describe('tokensList', () => {
    it('returns tokens list key with username', () => {
      expect(gafaelfawrKeys.tokensList('testuser')).toEqual([
        'gafaelfawr',
        'tokens',
        'list',
        'testuser',
      ]);
    });

    it('handles different usernames', () => {
      expect(gafaelfawrKeys.tokensList('user1')).not.toEqual(
        gafaelfawrKeys.tokensList('user2')
      );
    });
  });

  describe('tokenDetail', () => {
    it('returns token detail key', () => {
      expect(gafaelfawrKeys.tokenDetail('testuser', 'abc123')).toEqual([
        'gafaelfawr',
        'tokens',
        'detail',
        'testuser',
        'abc123',
      ]);
    });
  });

  describe('tokenHistory', () => {
    it('returns token history root key', () => {
      expect(gafaelfawrKeys.tokenHistory()).toEqual([
        'gafaelfawr',
        'token-history',
      ]);
    });
  });

  describe('tokenHistoryList', () => {
    it('returns history list key with username', () => {
      expect(gafaelfawrKeys.tokenHistoryList('testuser')).toEqual([
        'gafaelfawr',
        'token-history',
        'testuser',
        {},
      ]);
    });

    it('includes filters in key', () => {
      const filters = { tokenType: 'user', limit: 20 };
      expect(gafaelfawrKeys.tokenHistoryList('testuser', filters)).toEqual([
        'gafaelfawr',
        'token-history',
        'testuser',
        filters,
      ]);
    });

    it('different filters produce different keys', () => {
      const key1 = gafaelfawrKeys.tokenHistoryList('testuser', { limit: 10 });
      const key2 = gafaelfawrKeys.tokenHistoryList('testuser', { limit: 20 });
      expect(key1).not.toEqual(key2);
    });
  });

  describe('adminTokens', () => {
    it('returns the admin token listing root key under the tokens key', () => {
      expect(gafaelfawrKeys.adminTokens()).toEqual([
        'gafaelfawr',
        'tokens',
        'admin',
      ]);
    });
  });

  describe('adminTokensList', () => {
    const filters = {
      tokenType: 'service' as const,
      usernamePrefix: 'bot-',
      scopes: ['read:tap'],
      sort: 'username' as const,
      order: 'asc' as const,
      limit: 50,
    };

    it('keys a listing by base URL and filters', () => {
      expect(gafaelfawrKeys.adminTokensList('/auth/api/v1', filters)).toEqual([
        'gafaelfawr',
        'tokens',
        'admin',
        '/auth/api/v1',
        filters,
      ]);
    });

    it('differs when the filters differ', () => {
      expect(
        gafaelfawrKeys.adminTokensList('/auth/api/v1', filters)
      ).not.toEqual(
        gafaelfawrKeys.adminTokensList('/auth/api/v1', {
          ...filters,
          order: 'desc',
        })
      );
    });

    it('separates deployments', () => {
      expect(
        gafaelfawrKeys.adminTokensList('/auth/api/v1', filters)
      ).not.toEqual(
        gafaelfawrKeys.adminTokensList(
          'https://data-dev.example.org/auth/api/v1',
          filters
        )
      );
    });
  });

  describe('github', () => {
    it('roots all GitHub token exchange data under one key', () => {
      expect(gafaelfawrKeys.github()).toEqual(['gafaelfawr', 'github']);
    });
  });

  describe('githubProjects', () => {
    it('keys every project listing of one deployment', () => {
      expect(gafaelfawrKeys.githubProjects('/auth/api/v1')).toEqual([
        'gafaelfawr',
        'github',
        'projects',
        '/auth/api/v1',
      ]);
    });
  });

  describe('githubProjectsList', () => {
    it('keys one listing by base URL and filters', () => {
      expect(
        gafaelfawrKeys.githubProjectsList('/auth/api/v1', {
          template: 'technote',
        })
      ).toEqual([
        'gafaelfawr',
        'github',
        'projects',
        '/auth/api/v1',
        { template: 'technote' },
      ]);
    });

    it('nests under the deployment listing root', () => {
      const root = gafaelfawrKeys.githubProjects('/auth/api/v1');
      const list = gafaelfawrKeys.githubProjectsList('/auth/api/v1', {
        repository: 'lsst-sqre/sqr-062',
      });
      expect(list.slice(0, root.length)).toEqual(root);
    });

    it('drops empty filters so an unfiltered listing has one key', () => {
      expect(
        gafaelfawrKeys.githubProjectsList('/auth/api/v1', {
          repository: '',
          template: undefined,
        })
      ).toEqual(gafaelfawrKeys.githubProjectsList('/auth/api/v1', {}));
    });
  });

  describe('githubProject', () => {
    it('keys a project by base URL and id', () => {
      expect(gafaelfawrKeys.githubProject('/auth/api/v1', 42)).toEqual([
        'gafaelfawr',
        'github',
        'project',
        '/auth/api/v1',
        42,
      ]);
    });

    it('is not under the listing root, so list invalidation spares it', () => {
      const root = gafaelfawrKeys.githubProjects('/auth/api/v1');
      const detail = gafaelfawrKeys.githubProject('/auth/api/v1', 42);
      expect(detail.slice(0, root.length)).not.toEqual(root);
      expect(detail.slice(0, 2)).toEqual(gafaelfawrKeys.github());
    });
  });

  describe('githubProjectTemplates', () => {
    it('keys the template listing of one deployment', () => {
      expect(gafaelfawrKeys.githubProjectTemplates('/auth/api/v1')).toEqual([
        'gafaelfawr',
        'github',
        'project-templates',
        '/auth/api/v1',
      ]);
    });

    it('is not under the project listing root', () => {
      const projects = gafaelfawrKeys.githubProjects('/auth/api/v1');
      const templates = gafaelfawrKeys.githubProjectTemplates('/auth/api/v1');
      expect(templates.slice(0, projects.length)).not.toEqual(projects);
    });
  });

  describe('githubProjectTemplate', () => {
    it('keys a template by base URL and name', () => {
      expect(
        gafaelfawrKeys.githubProjectTemplate('/auth/api/v1', 'technote')
      ).toEqual([
        'gafaelfawr',
        'github',
        'project-template',
        '/auth/api/v1',
        'technote',
      ]);
    });

    it('is not under the template listing, so list invalidation spares it', () => {
      const root = gafaelfawrKeys.githubProjectTemplates('/auth/api/v1');
      const detail = gafaelfawrKeys.githubProjectTemplate(
        '/auth/api/v1',
        'technote'
      );
      expect(detail.slice(0, root.length)).not.toEqual(root);
      expect(detail.slice(0, 2)).toEqual(gafaelfawrKeys.github());
    });
  });

  describe('oidcClients', () => {
    it('keys the list by the resolved Gafaelfawr base URL', () => {
      expect(gafaelfawrKeys.oidcClients('/auth/api/v1')).toEqual([
        'gafaelfawr',
        'oidc-clients',
        '/auth/api/v1',
      ]);
    });

    it('separates deployments', () => {
      expect(gafaelfawrKeys.oidcClients('/auth/api/v1')).not.toEqual(
        gafaelfawrKeys.oidcClients('https://data-dev.example.org/auth/api/v1')
      );
    });
  });

  describe('oidcClient', () => {
    it('keys a detail by base URL and client id', () => {
      expect(gafaelfawrKeys.oidcClient('/auth/api/v1', 'abc')).toEqual([
        'gafaelfawr',
        'oidc-client',
        '/auth/api/v1',
        'abc',
      ]);
    });

    it('is not a prefix match of the list key', () => {
      const list = gafaelfawrKeys.oidcClients('/auth/api/v1');
      const detail = gafaelfawrKeys.oidcClient('/auth/api/v1', 'abc');
      expect(detail.slice(0, list.length)).not.toEqual(list);
    });
  });

  describe('key hierarchy', () => {
    it('user info key starts with all key', () => {
      expect(gafaelfawrKeys.userInfo().slice(0, 1)).toEqual(gafaelfawrKeys.all);
    });

    it('tokens list key starts with tokens key', () => {
      expect(gafaelfawrKeys.tokensList('user').slice(0, 2)).toEqual(
        gafaelfawrKeys.tokens()
      );
    });

    it('token detail key starts with tokens key', () => {
      expect(gafaelfawrKeys.tokenDetail('user', 'key').slice(0, 2)).toEqual(
        gafaelfawrKeys.tokens()
      );
    });

    it('admin token keys nest under the tokens key', () => {
      const list = gafaelfawrKeys.adminTokensList('/auth/api/v1', {});
      const admin = gafaelfawrKeys.adminTokens();

      expect(list.slice(0, admin.length)).toEqual(admin);
      expect(admin.slice(0, 2)).toEqual(gafaelfawrKeys.tokens());
    });

    it('history list key starts with history key', () => {
      expect(gafaelfawrKeys.tokenHistoryList('user').slice(0, 2)).toEqual(
        gafaelfawrKeys.tokenHistory()
      );
    });

    it('oidc keys start with the root key', () => {
      expect(gafaelfawrKeys.oidcClients('/auth/api/v1').slice(0, 1)).toEqual(
        gafaelfawrKeys.all
      );
      expect(
        gafaelfawrKeys.oidcClient('/auth/api/v1', 'abc').slice(0, 1)
      ).toEqual(gafaelfawrKeys.all);
    });
  });
});
