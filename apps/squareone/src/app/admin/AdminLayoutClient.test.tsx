import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

// AdminLayoutClient composes AdminRequired (login via useUserInfo, scope gate
// via useUserInfo) and the sidebar, so both auth hooks are mocked.
vi.mock('../../hooks/useUserInfo', () => ({
  useUserInfo: vi.fn(),
}));

vi.mock('../../hooks/useUserScopes', () => ({
  useUserScopes: vi.fn(),
}));

const navigation = vi.hoisted(() => ({ pathname: '/admin/sentry' }));

vi.mock('next/navigation', () => ({
  usePathname: () => navigation.pathname,
}));

// AdminRequired resolves `adminPageScopes` through the config hook rather than
// the config prop this layout threads to the navigation.
vi.mock('../../hooks/useStaticConfig', () => ({
  useStaticConfig: vi.fn(),
}));

import type {
  UseUserInfoReturn,
  UseUserScopesReturn,
} from '@lsst-sqre/gafaelfawr-client';
import {
  type AppConfigContextValue,
  useStaticConfig,
} from '../../hooks/useStaticConfig';
import { useUserInfo } from '../../hooks/useUserInfo';
// Import after mocking.
import { useUserScopes } from '../../hooks/useUserScopes';
import AdminLayoutClient from './AdminLayoutClient';

const config = { siteName: 'Rubin Science Platform' } as AppConfigContextValue;

// Helper: a useUserScopes return reporting the given scopes.
function mockUserScopes(
  scopes: string[],
  isLoading = false
): UseUserScopesReturn {
  return {
    scopes,
    hasScope: (scope: string) => scopes.includes(scope),
    isLoading,
    isPending: false,
    error: null,
    refetch: vi.fn(),
  };
}

function renderWithScopes(scopes: string[]) {
  vi.mocked(useUserInfo).mockReturnValue({
    userInfo: { username: 'testuser' } as UseUserInfoReturn['userInfo'],
    query: null,
    isLoggedIn: true,
    isLoading: false,
    isPending: false,
    error: null,
    refetch: vi.fn(),
  });
  vi.mocked(useUserScopes).mockReturnValue(mockUserScopes(scopes));
  vi.mocked(useStaticConfig).mockReturnValue(config);

  render(<AdminLayoutClient config={config}>Admin Content</AdminLayoutClient>);
}

/** All the admin page scopes, so every sidebar item is listed. */
const ALL_ADMIN_SCOPES = [
  'exec:admin',
  'admin:token',
  'admin:notifications',
  'admin:oidc',
];

/** The admin sidebar links that carry an `aria-current` value. */
function currentSidebarLinks() {
  const nav = screen.getByRole('navigation', { name: 'Admin' });
  return within(nav)
    .getAllByRole('link')
    .filter((link) => link.hasAttribute('aria-current'))
    .map((link) => [link.textContent, link.getAttribute('aria-current')]);
}

describe('AdminLayoutClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    navigation.pathname = '/admin/sentry';
  });

  test('highlights only Overview, as the current page, on /admin', () => {
    navigation.pathname = '/admin';
    renderWithScopes(ALL_ADMIN_SCOPES);

    expect(currentSidebarLinks()).toEqual([['Overview', 'page']]);
  });

  test('highlights OIDC clients, not Overview, on /admin/oidc-clients/new', () => {
    navigation.pathname = '/admin/oidc-clients/new';
    renderWithScopes(ALL_ADMIN_SCOPES);

    expect(currentSidebarLinks()).toEqual([['OIDC clients', 'true']]);
  });

  test('highlights User notifications on a notification’s detail page', () => {
    navigation.pathname = '/admin/notifications/abc123';
    renderWithScopes(ALL_ADMIN_SCOPES);

    expect(currentSidebarLinks()).toEqual([['User notifications', 'true']]);
  });

  test('highlights Service tokens as the current page on /admin/service-tokens', () => {
    navigation.pathname = '/admin/service-tokens';
    renderWithScopes(ALL_ADMIN_SCOPES);

    expect(currentSidebarLinks()).toEqual([['Service tokens', 'page']]);
  });

  test('highlights GitHub projects as the current page on /admin/github-projects', () => {
    navigation.pathname = '/admin/github-projects';
    renderWithScopes(['admin:token']);

    expect(currentSidebarLinks()).toEqual([['GitHub projects', 'page']]);
  });

  test('highlights Templates, not GitHub projects, on the templates listing', () => {
    navigation.pathname = '/admin/github-projects/templates';
    renderWithScopes(['admin:token']);

    expect(currentSidebarLinks()).toEqual([['Templates', 'page']]);
  });

  test('keeps GitHub projects highlighted on a project’s page', () => {
    navigation.pathname = '/admin/github-projects/42';
    renderWithScopes(['admin:token']);

    expect(currentSidebarLinks()).toEqual([['GitHub projects', 'true']]);
  });

  test.each([
    '/admin/github-projects/new',
    '/admin/github-projects/3',
    '/admin/github-projects/templates/new',
    '/admin/github-projects/templates/technote',
    '/admin/github-projects/templates/technote/projects',
  ])('keeps GitHub projects or Templates highlighted on %s', (pathname) => {
    navigation.pathname = pathname;
    renderWithScopes(['admin:token']);

    const expected = pathname.startsWith('/admin/github-projects/templates/')
      ? 'Templates'
      : 'GitHub projects';
    expect(currentSidebarLinks()).toEqual([[expected, 'true']]);
  });

  test.each([
    '/admin/github-projects',
    '/admin/github-projects/3',
    '/admin/github-projects/templates',
  ])('highlights no item on %s while GitHub projects is hidden', (pathname) => {
    // Overview is the section root, not the parent of the pages beside it, so
    // it must not claim a page whose own item the user cannot see.
    navigation.pathname = pathname;
    renderWithScopes(['admin:oidc']);

    expect(currentSidebarLinks()).toEqual([]);
  });

  test('shows Templates beneath GitHub projects while on a GitHub projects page', () => {
    navigation.pathname = '/admin/github-projects';
    renderWithScopes(['admin:token']);

    const templates = screen.getByRole('link', { name: 'Templates' });
    expect(templates).toHaveAttribute(
      'href',
      '/admin/github-projects/templates'
    );
    // Indented beneath its parent: the sub-page list sits inside the parent's
    // list item.
    const parentItem = screen
      .getByRole('link', { name: 'GitHub projects' })
      .closest('li');
    expect(parentItem).toContainElement(templates);
  });

  test('hides Templates away from the GitHub projects pages', () => {
    navigation.pathname = '/admin/service-tokens';
    renderWithScopes(['admin:token']);

    expect(
      screen.getByRole('link', { name: 'GitHub projects' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Templates' })
    ).not.toBeInTheDocument();
  });

  test('offers neither GitHub projects nor Templates without the githubProjects scopes', () => {
    navigation.pathname = '/admin/github-projects/templates';
    renderWithScopes(['admin:oidc']);

    expect(
      screen.queryByRole('link', { name: 'GitHub projects' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Templates' })
    ).not.toBeInTheDocument();
  });

  test('offers GitHub projects only to holders of its page scopes', () => {
    renderWithScopes(['admin:oidc', 'exec:admin']);

    expect(
      screen.queryByRole('link', { name: 'GitHub projects' })
    ).not.toBeInTheDocument();
  });

  test('lists only the admin pages the user holds scopes for', () => {
    renderWithScopes(['exec:admin', 'admin:token']);

    expect(
      screen.getByRole('link', { name: 'Service tokens' })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sentry' })).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'User notifications' })
    ).not.toBeInTheDocument();
  });

  test('lists every admin page for a user holding all the admin scopes', () => {
    renderWithScopes(['exec:admin', 'admin:token', 'admin:notifications']);

    expect(
      screen.getByRole('link', { name: 'User notifications' })
    ).toBeInTheDocument();
  });

  test('lists Overview first for a user holding a single page scope', () => {
    renderWithScopes(['admin:oidc']);

    const nav = screen.getByRole('navigation', { name: 'Admin' });
    const links = within(nav).getAllByRole('link');
    expect(links[0]).toHaveAccessibleName('Overview');
    expect(links[0]).toHaveAttribute('href', '/admin');
    expect(
      screen.getByRole('link', { name: 'OIDC clients' })
    ).toBeInTheDocument();
  });

  test('lists Service discovery last for a user holding a single page scope', () => {
    renderWithScopes(['admin:token']);

    const nav = screen.getByRole('navigation', { name: 'Admin' });
    const links = within(nav).getAllByRole('link');
    expect(links[links.length - 1]).toHaveAccessibleName('Service discovery');
    expect(links[links.length - 1]).toHaveAttribute('href', '/admin/discovery');
  });

  test('shows the unauthorized message, not the sidebar, to a user with no admin scope', () => {
    renderWithScopes(['read:tap']);

    expect(
      screen.getByRole('heading', { name: 'Unauthorized' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Overview' })
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Admin Content')).not.toBeInTheDocument();
  });
});
