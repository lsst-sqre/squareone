import { describe, expect, test } from 'vitest';
import {
  isNavItemExpanded,
  isPathWithin,
  resolveActiveNavItem,
} from './activeNavItem';
import type { NavSection } from './SidebarLayout';

const adminSections: NavSection[] = [
  {
    items: [
      { href: '/admin', label: 'Overview', exact: true },
      { href: '/admin/notifications', label: 'User notifications' },
      { href: '/admin/oidc-clients', label: 'OIDC clients' },
      {
        href: '/admin/github-projects',
        label: 'GitHub projects',
        children: [
          { href: '/admin/github-projects/templates', label: 'Templates' },
        ],
      },
      { href: '/admin/discovery', label: 'Service discovery' },
    ],
  },
];

describe('isPathWithin', () => {
  test('is true for the href itself', () => {
    expect(isPathWithin('/admin/oidc-clients', '/admin/oidc-clients')).toBe(
      true
    );
  });

  test('is true for a path beneath the href', () => {
    expect(isPathWithin('/admin/oidc-clients/new', '/admin/oidc-clients')).toBe(
      true
    );
  });

  test('matches whole path segments, not string prefixes', () => {
    expect(isPathWithin('/admin/foobar', '/admin/foo')).toBe(false);
  });

  test('ignores trailing slashes', () => {
    expect(isPathWithin('/admin/foo/', '/admin/foo')).toBe(true);
    expect(isPathWithin('/admin/foo', '/admin/foo/')).toBe(true);
  });

  test('is false for a path outside the href', () => {
    expect(isPathWithin('/settings/tokens', '/admin')).toBe(false);
  });

  test('is false for a parent of the href', () => {
    expect(isPathWithin('/admin', '/admin/oidc-clients')).toBe(false);
  });

  test('is false for an empty current path', () => {
    expect(isPathWithin('', '/')).toBe(false);
  });

  test('ignores the query string and fragment of the href', () => {
    expect(isPathWithin('/settings/tokens/new', '/settings/tokens?x=1')).toBe(
      true
    );
    expect(isPathWithin('/settings/tokens', '/settings/tokens#list')).toBe(
      true
    );
  });

  test('only matches an external href exactly', () => {
    expect(isPathWithin('/example.com', 'https://example.com')).toBe(false);
    expect(isPathWithin('https://example.com', 'https://example.com')).toBe(
      true
    );
  });
});

describe('resolveActiveNavItem', () => {
  test('resolves an exact match', () => {
    expect(resolveActiveNavItem(adminSections, '/admin/oidc-clients')).toEqual({
      href: '/admin/oidc-clients',
      exact: true,
    });
  });

  test('resolves an ancestor match for a page beneath an item', () => {
    expect(
      resolveActiveNavItem(adminSections, '/admin/oidc-clients/new')
    ).toEqual({ href: '/admin/oidc-clients', exact: false });
  });

  test('resolves an ancestor match for a detail page beneath an item', () => {
    expect(
      resolveActiveNavItem(adminSections, '/admin/notifications/abc123')
    ).toEqual({ href: '/admin/notifications', exact: false });
  });

  test('resolves the section root only on an exact match', () => {
    expect(resolveActiveNavItem(adminSections, '/admin')).toEqual({
      href: '/admin',
      exact: true,
    });
    expect(resolveActiveNavItem(adminSections, '/admin/discovery')?.href).toBe(
      '/admin/discovery'
    );
  });

  test('does not resolve an exact section root on a page beneath it whose item is hidden', () => {
    // The admin sidebar of a user without the GitHub projects scopes: that
    // item is filtered out, so no item owns its pages.
    const sections: NavSection[] = [
      {
        items: [
          { href: '/admin', label: 'Overview', exact: true },
          { href: '/admin/oidc-clients', label: 'OIDC clients' },
          { href: '/admin/discovery', label: 'Service discovery' },
        ],
      },
    ];

    expect(resolveActiveNavItem(sections, '/admin/github-projects')).toBeNull();
    expect(
      resolveActiveNavItem(sections, '/admin/github-projects/3')
    ).toBeNull();
    expect(
      resolveActiveNavItem(sections, '/admin/github-projects/templates')
    ).toBeNull();
    expect(resolveActiveNavItem(sections, '/admin')).toEqual({
      href: '/admin',
      exact: true,
    });
  });

  test('still resolves the children of an exact item beneath it', () => {
    const sections: NavSection[] = [
      {
        items: [
          {
            href: '/a',
            label: 'A',
            exact: true,
            children: [{ href: '/a/b', label: 'B' }],
          },
        ],
      },
    ];

    expect(resolveActiveNavItem(sections, '/a/b/1')).toEqual({
      href: '/a/b',
      exact: false,
    });
    expect(resolveActiveNavItem(sections, '/a/c')).toBeNull();
  });

  test('picks the longest prefix, so a child wins over its parent', () => {
    expect(
      resolveActiveNavItem(
        adminSections,
        '/admin/github-projects/templates/technote'
      )
    ).toEqual({ href: '/admin/github-projects/templates', exact: false });
  });

  test('keeps a child highlighted on pages nested deeper beneath it', () => {
    expect(
      resolveActiveNavItem(
        adminSections,
        '/admin/github-projects/templates/technote/projects'
      )
    ).toEqual({ href: '/admin/github-projects/templates', exact: false });
  });

  test('resolves the parent for a page beneath it but outside its children', () => {
    expect(
      resolveActiveNavItem(adminSections, '/admin/github-projects/42')
    ).toEqual({ href: '/admin/github-projects', exact: false });
  });

  test('does not match a sibling whose href is a string prefix of the path', () => {
    const sections: NavSection[] = [
      {
        items: [
          { href: '/admin/foo', label: 'Foo' },
          { href: '/admin/foobar', label: 'Foobar' },
        ],
      },
    ];

    expect(resolveActiveNavItem(sections, '/admin/foobar/1')).toEqual({
      href: '/admin/foobar',
      exact: false,
    });
  });

  test('picks the longest prefix across sections', () => {
    const sections: NavSection[] = [
      { items: [{ href: '/settings', label: 'Account' }] },
      {
        label: 'Security',
        items: [{ href: '/settings/tokens', label: 'Access tokens' }],
      },
    ];

    expect(resolveActiveNavItem(sections, '/settings/tokens/new')).toEqual({
      href: '/settings/tokens',
      exact: false,
    });
  });

  test('returns null when no item matches', () => {
    expect(resolveActiveNavItem(adminSections, '/settings/tokens')).toBeNull();
  });

  test('returns null for an empty current path', () => {
    expect(resolveActiveNavItem(adminSections, '')).toBeNull();
  });

  test('ignores a child that lies outside its hidden parent', () => {
    const sections: NavSection[] = [
      {
        items: [
          {
            href: '/a',
            label: 'A',
            children: [{ href: '/b', label: 'B' }],
          },
        ],
      },
    ];

    expect(resolveActiveNavItem(sections, '/b')).toBeNull();
  });
});

describe('isNavItemExpanded', () => {
  const parent = adminSections[0].items[3];

  test('is true on the parent page', () => {
    expect(isNavItemExpanded(parent, '/admin/github-projects')).toBe(true);
  });

  test('is true beneath the parent page', () => {
    expect(
      isNavItemExpanded(parent, '/admin/github-projects/templates/technote')
    ).toBe(true);
  });

  test('is false outside the parent page', () => {
    expect(isNavItemExpanded(parent, '/admin/oidc-clients')).toBe(false);
  });

  test('is false for an item without children', () => {
    expect(
      isNavItemExpanded(adminSections[0].items[2], '/admin/oidc-clients')
    ).toBe(false);
  });

  test('is false for an item with an empty children list', () => {
    expect(
      isNavItemExpanded({ href: '/a', label: 'A', children: [] }, '/a')
    ).toBe(false);
  });
});
