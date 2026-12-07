import { expect, test } from 'vitest';
import type { AppConfigContextValue } from '../../hooks/useStaticConfig';
import {
  ADMIN_PAGE_IDS,
  DEFAULT_ADMIN_PAGE_SCOPES,
} from '../../lib/config/adminPageScopes';
import { getAdminNavigation } from './adminNavigation';

// Mock AppConfig configuration for testing
const baseConfig: AppConfigContextValue = {
  siteName: 'Rubin Science Platform',
  baseUrl: 'http://localhost:3000',
  environmentName: 'test',
  siteDescription: 'Test site description',
  docsBaseUrl: 'https://rsp.lsst.io',
  timesSquareUrl: 'http://localhost:3000/times-square/api',
  coManageRegistryUrl: 'https://id.lsst.cloud',
  enableAppsMenu: false,
  appLinks: [],
  showPreview: false,
  enableUserNotifications: false,
  userNotificationsPollIntervalSeconds: 300,
  mdxDir: 'src/content/pages',
};

/** Scopes covering every admin page that currently has a nav item. */
const ALL_ADMIN_SCOPES = [
  'admin:notifications',
  'admin:token',
  'admin:oidc',
  'exec:admin',
];

/**
 * The ungated Overview item that leads every admin user's sidebar. It is the
 * section root, highlighted only on its own page.
 */
const OVERVIEW = { href: '/admin', label: 'Overview', exact: true };

/**
 * The GitHub projects item, gated on the `githubProjects` page scopes, with
 * its one sub-page, the templates listing.
 */
const GITHUB_PROJECTS = {
  href: '/admin/github-projects',
  label: 'GitHub projects',
  children: [{ href: '/admin/github-projects/templates', label: 'Templates' }],
};

/** The ungated Service discovery item that ends every admin user's sidebar. */
const SERVICE_DISCOVERY = {
  href: '/admin/discovery',
  label: 'Service discovery',
};

test('generates a single flat section with every admin item in order', () => {
  const navigation = getAdminNavigation(baseConfig, ALL_ADMIN_SCOPES);

  expect(navigation).toHaveLength(1);
  expect(navigation[0]).toEqual({
    items: [
      OVERVIEW,
      { href: '/admin/notifications', label: 'User notifications' },
      { href: '/admin/service-tokens', label: 'Service tokens' },
      { href: '/admin/oidc-clients', label: 'OIDC clients' },
      GITHUB_PROJECTS,
      { href: '/admin/sentry', label: 'Sentry' },
      SERVICE_DISCOVERY,
    ],
  });
});

test('places GitHub projects immediately after OIDC clients', () => {
  const hrefs = getAdminNavigation(baseConfig, ALL_ADMIN_SCOPES)[0].items.map(
    (item) => item.href
  );

  expect(hrefs.indexOf('/admin/github-projects')).toBe(
    hrefs.indexOf('/admin/oidc-clients') + 1
  );
});

test('places OIDC clients immediately after Service tokens', () => {
  const hrefs = getAdminNavigation(baseConfig, ALL_ADMIN_SCOPES)[0].items.map(
    (item) => item.href
  );

  expect(hrefs.indexOf('/admin/oidc-clients')).toBe(
    hrefs.indexOf('/admin/service-tokens') + 1
  );
});

test('shows Overview, OIDC clients, and Service discovery for a user holding admin:oidc alone', () => {
  const navigation = getAdminNavigation(baseConfig, ['admin:oidc']);

  expect(navigation).toEqual([
    {
      items: [
        OVERVIEW,
        { href: '/admin/oidc-clients', label: 'OIDC clients' },
        SERVICE_DISCOVERY,
      ],
    },
  ]);
});

test('highlights Overview only on its own page', () => {
  // Overview is not the parent of the admin pages beside it, so a page whose
  // item the user cannot see must not highlight it.
  const items = getAdminNavigation(baseConfig, ['admin:oidc'])[0].items;

  expect(items[0]).toHaveProperty('exact', true);
  expect(items.filter((item) => item.exact).map((item) => item.href)).toEqual([
    '/admin',
  ]);
});

test('keeps Overview first for every admin user', () => {
  const navigation = getAdminNavigation(baseConfig, ALL_ADMIN_SCOPES);

  expect(navigation[0].items[0]).toEqual(OVERVIEW);
});

test('shows the ungated Overview to a user holding only one page scope', () => {
  // Overview has no page id: the layout's any-admin gate is its only gate, so
  // it does not depend on which page scope the user holds.
  for (const scope of ALL_ADMIN_SCOPES) {
    const items = getAdminNavigation(baseConfig, [scope]).flatMap(
      (section) => section.items
    );

    // Overview, the pages the scope reaches (admin:token reaches two), and
    // Service discovery.
    const pagesReached = ADMIN_PAGE_IDS.filter((pageId) =>
      DEFAULT_ADMIN_PAGE_SCOPES[pageId].includes(scope)
    ).length;
    expect(items[0]).toEqual(OVERVIEW);
    expect(items).toHaveLength(pagesReached + 2);
  }
});

test('places Service discovery last for every admin user', () => {
  // Like Overview, Service discovery has no page id, so whichever single page
  // scope a user holds, it closes their sidebar.
  for (const scope of ALL_ADMIN_SCOPES) {
    const items = getAdminNavigation(baseConfig, [scope]).flatMap(
      (section) => section.items
    );

    expect(items[items.length - 1]).toEqual(SERVICE_DISCOVERY);
  }
});

test('places User notifications first among the gated pages', () => {
  const navigation = getAdminNavigation(baseConfig, ALL_ADMIN_SCOPES);

  expect(navigation[0].items[1]).toEqual({
    href: '/admin/notifications',
    label: 'User notifications',
  });
});

test('keeps Sentry last among the gated pages', () => {
  const navigation = getAdminNavigation(baseConfig, ALL_ADMIN_SCOPES);
  const { items } = navigation[0];

  expect(items[items.length - 2]).toEqual({
    href: '/admin/sentry',
    label: 'Sentry',
  });
});

test('the section is flat (no category label)', () => {
  const navigation = getAdminNavigation(baseConfig, ALL_ADMIN_SCOPES);

  expect(navigation[0]).not.toHaveProperty('label');
});

test('all navigation items have string href and label under /admin', () => {
  const navigation = getAdminNavigation(baseConfig, ALL_ADMIN_SCOPES);

  navigation.forEach((section) => {
    section.items.forEach((item) => {
      expect(typeof item.href).toBe('string');
      expect(typeof item.label).toBe('string');
      expect(item.href).toMatch(/^\/admin/);
    });
  });
});

test('function is pure - repeated calls return identical results', () => {
  expect(getAdminNavigation(baseConfig, ALL_ADMIN_SCOPES)).toEqual(
    getAdminNavigation(baseConfig, ALL_ADMIN_SCOPES)
  );
});

test('nests Templates beneath GitHub projects', () => {
  const items = getAdminNavigation(baseConfig, ALL_ADMIN_SCOPES)[0].items;
  const githubProjects = items.find(
    (item) => item.href === '/admin/github-projects'
  );

  expect(githubProjects?.children).toEqual([
    { href: '/admin/github-projects/templates', label: 'Templates' },
  ]);
  // A sub-page, not a sidebar item of its own.
  expect(items.map((item) => item.href)).not.toContain(
    '/admin/github-projects/templates'
  );
});

test('gives no other admin item sub-pages', () => {
  const items = getAdminNavigation(baseConfig, ALL_ADMIN_SCOPES)[0].items;

  expect(
    items.filter((item) => item.children !== undefined).map((item) => item.href)
  ).toEqual(['/admin/github-projects']);
});

test('gates Templates on the githubProjects page scopes along with its parent', () => {
  // Templates has no page id of its own: it shows wherever GitHub projects
  // does, and nowhere else.
  const config: AppConfigContextValue = {
    ...baseConfig,
    adminPageScopes: { githubProjects: ['admin:github'] },
  };

  const withScope = getAdminNavigation(config, ['admin:github'])[0].items;
  expect(withScope).toContainEqual(GITHUB_PROJECTS);

  const withoutScope = getAdminNavigation(config, ['admin:token'])[0].items;
  expect(JSON.stringify(withoutScope)).not.toContain(
    '/admin/github-projects/templates'
  );
});

test('shows Service tokens and GitHub projects to a user holding admin:token alone', () => {
  // Both pages default to admin:token, the scope Gafaelfawr requires on the
  // token API and on every /github/* admin route alike.
  const navigation = getAdminNavigation(baseConfig, ['admin:token']);

  expect(navigation).toEqual([
    {
      items: [
        OVERVIEW,
        { href: '/admin/service-tokens', label: 'Service tokens' },
        GITHUB_PROJECTS,
        SERVICE_DISCOVERY,
      ],
    },
  ]);
});

test('gates GitHub projects on its own page scopes, not those of Service tokens', () => {
  const config: AppConfigContextValue = {
    ...baseConfig,
    adminPageScopes: { githubProjects: ['admin:github'] },
  };

  const tokenOnly = getAdminNavigation(config, ['admin:token']).flatMap(
    (section) => section.items
  );
  expect(tokenOnly).not.toContainEqual(GITHUB_PROJECTS);
  expect(tokenOnly).toContainEqual({
    href: '/admin/service-tokens',
    label: 'Service tokens',
  });

  const githubOnly = getAdminNavigation(config, ['admin:github']).flatMap(
    (section) => section.items
  );
  expect(githubOnly).toEqual([OVERVIEW, GITHUB_PROJECTS, SERVICE_DISCOVERY]);
});

test('hides GitHub projects in an environment that switches the page off', () => {
  // An environment without GitHub Actions token exchange sets
  // `githubProjects: []` rather than offering pages that only ever show the
  // not-configured note.
  const config: AppConfigContextValue = {
    ...baseConfig,
    adminPageScopes: { githubProjects: [] },
  };

  const items = getAdminNavigation(config, ALL_ADMIN_SCOPES).flatMap(
    (section) => section.items
  );

  expect(items.map((item) => item.href)).not.toContain(
    '/admin/github-projects'
  );
});

test('shows Overview, User notifications, and Service discovery for a user holding admin:notifications alone', () => {
  const navigation = getAdminNavigation(baseConfig, ['admin:notifications']);

  expect(navigation).toEqual([
    {
      items: [
        OVERVIEW,
        { href: '/admin/notifications', label: 'User notifications' },
        SERVICE_DISCOVERY,
      ],
    },
  ]);
});

test('shows Overview, Sentry, and Service discovery for a user holding exec:admin alone', () => {
  // exec:admin is the default scope for the Sentry page only — it is no longer
  // a blanket admin scope.
  const navigation = getAdminNavigation(baseConfig, ['exec:admin']);

  expect(navigation).toEqual([
    {
      items: [
        OVERVIEW,
        { href: '/admin/sentry', label: 'Sentry' },
        SERVICE_DISCOVERY,
      ],
    },
  ]);
});

test('hides every gated page from a user with no admin scopes', () => {
  // Only the ungated items remain. Such a user never sees the sidebar: the
  // admin layout's AdminRequired gate turns them away first.
  const navigation = getAdminNavigation(baseConfig, [
    'read:tap',
    'exec:notebook',
  ]);

  expect(navigation).toEqual([{ items: [OVERVIEW, SERVICE_DISCOVERY] }]);
});

test('follows a configured scope override rather than the default', () => {
  const config: AppConfigContextValue = {
    ...baseConfig,
    adminPageScopes: { serviceTokens: ['exec:admin'] },
  };

  const items = getAdminNavigation(config, ['exec:admin']).flatMap(
    (section) => section.items
  );

  expect(items).toContainEqual({
    href: '/admin/service-tokens',
    label: 'Service tokens',
  });
});

test('hides a page configured with an empty scope list', () => {
  const config: AppConfigContextValue = {
    ...baseConfig,
    adminPageScopes: { sentry: [] },
  };

  const items = getAdminNavigation(config, ALL_ADMIN_SCOPES).flatMap(
    (section) => section.items
  );

  expect(items.map((item) => item.href)).toEqual([
    '/admin',
    '/admin/notifications',
    '/admin/service-tokens',
    '/admin/oidc-clients',
    '/admin/github-projects',
    '/admin/discovery',
  ]);
});

test('hides OIDC clients in an environment that switches the page off', () => {
  // An environment without Gafaelfawr's OpenID Connect server sets
  // `oidcClients: []` rather than shipping a nav item that only ever leads to
  // the not-configured note.
  const config: AppConfigContextValue = {
    ...baseConfig,
    adminPageScopes: { oidcClients: [] },
  };

  const items = getAdminNavigation(config, ALL_ADMIN_SCOPES).flatMap(
    (section) => section.items
  );

  expect(items.map((item) => item.href)).not.toContain('/admin/oidc-clients');
});
