import { render, screen, within } from '@testing-library/react';
import React from 'react';
import { expect, test, vi } from 'vitest';
import type { NavSection } from './SidebarLayout';
import SidebarNavSection from './SidebarNavSection';

const mockSectionWithLabel: NavSection = {
  label: 'Security',
  items: [
    { href: '/settings/tokens', label: 'Access Tokens' },
    { href: '/settings/privacy', label: 'Privacy' },
  ],
};

const mockSectionWithoutLabel: NavSection = {
  items: [
    { href: '/settings/profile', label: 'Profile' },
    { href: '/settings/account', label: 'Account Settings' },
  ],
};

const defaultProps = {
  section: mockSectionWithLabel,
  sectionIndex: 0,
  currentPath: '',
  onNavigate: vi.fn((e) => {
    if (e) e.preventDefault();
  }),
};

test('renders section with label', () => {
  render(<SidebarNavSection {...defaultProps} />);

  expect(screen.getByText('Security')).toBeInTheDocument();
  expect(screen.getByTestId('section-label')).toBeInTheDocument();
});

test('renders section without label when not provided', () => {
  render(
    <SidebarNavSection {...defaultProps} section={mockSectionWithoutLabel} />
  );

  expect(screen.queryByTestId('section-label')).not.toBeInTheDocument();
});

test('renders all navigation items in section', () => {
  render(<SidebarNavSection {...defaultProps} />);

  expect(screen.getByText('Access Tokens')).toBeInTheDocument();
  expect(screen.getByText('Privacy')).toBeInTheDocument();
});

test('passes correct props to navigation items', () => {
  render(
    <SidebarNavSection {...defaultProps} currentPath="/settings/tokens" />
  );

  const activeLink = screen.getByRole('link', { name: 'Access Tokens' });
  expect(activeLink).toHaveAttribute('aria-current', 'page');

  const inactiveLink = screen.getByRole('link', { name: 'Privacy' });
  expect(inactiveLink).not.toHaveAttribute('aria-current', 'page');
});

test('has correct test id with section index', () => {
  render(<SidebarNavSection {...defaultProps} sectionIndex={2} />);

  expect(screen.getByTestId('nav-section-2')).toBeInTheDocument();
});

test('handles empty items array', () => {
  const emptySection: NavSection = {
    label: 'Empty Section',
    items: [],
  };

  render(<SidebarNavSection {...defaultProps} section={emptySection} />);

  expect(screen.getByText('Empty Section')).toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

test('renders proper semantic HTML structure', () => {
  render(<SidebarNavSection {...defaultProps} />);

  // Section should be wrapped in appropriate container
  expect(screen.getByTestId('nav-section-0')).toBeInTheDocument();

  // Should have a list structure
  const list = screen.getByRole('list');
  expect(list).toBeInTheDocument();

  // List items should exist
  const listItems = screen.getAllByRole('listitem');
  expect(listItems).toHaveLength(2);
});

test('section label has proper heading semantics', () => {
  render(<SidebarNavSection {...defaultProps} />);

  const sectionLabel = screen.getByRole('heading', { name: 'Security' });
  expect(sectionLabel).toBeInTheDocument();
  expect(sectionLabel.tagName).toBe('H3');
});

test('handles single item in section', () => {
  const singleItemSection: NavSection = {
    label: 'Single Item',
    items: [{ href: '/single', label: 'Only Item' }],
  };

  render(<SidebarNavSection {...defaultProps} section={singleItemSection} />);

  expect(screen.getByText('Single Item')).toBeInTheDocument();
  expect(screen.getByText('Only Item')).toBeInTheDocument();
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
});

test('handles long section labels', () => {
  const longLabelSection: NavSection = {
    label:
      'This is a very long section label that might wrap to multiple lines',
    items: [{ href: '/test', label: 'Test Item' }],
  };

  render(<SidebarNavSection {...defaultProps} section={longLabelSection} />);

  expect(
    screen.getByText(
      'This is a very long section label that might wrap to multiple lines'
    )
  ).toBeInTheDocument();
});

test('passes onNavigate handler to all navigation items', () => {
  const mockOnNavigate = vi.fn((e) => {
    if (e) e.preventDefault();
  });
  render(<SidebarNavSection {...defaultProps} onNavigate={mockOnNavigate} />);

  const firstLink = screen.getByText('Access Tokens');
  firstLink.click();

  expect(mockOnNavigate).toHaveBeenCalledTimes(1);
});

const nestedSection: NavSection = {
  items: [
    { href: '/admin', label: 'Overview', exact: true },
    {
      href: '/admin/github-projects',
      label: 'GitHub projects',
      children: [
        { href: '/admin/github-projects/templates', label: 'Templates' },
      ],
    },
    { href: '/admin/discovery', label: 'Service discovery' },
  ],
};

test('highlights an item as an ancestor on a page beneath it', () => {
  render(
    <SidebarNavSection {...defaultProps} currentPath="/settings/tokens/new" />
  );

  expect(screen.getByRole('link', { name: 'Access Tokens' })).toHaveAttribute(
    'aria-current',
    'true'
  );
  expect(screen.getByRole('link', { name: 'Privacy' })).not.toHaveAttribute(
    'aria-current'
  );
});

test('does not highlight an item whose href is only a string prefix of the path', () => {
  render(
    <SidebarNavSection {...defaultProps} currentPath="/settings/tokensets" />
  );

  expect(
    screen.getByRole('link', { name: 'Access Tokens' })
  ).not.toHaveAttribute('aria-current');
});

test('highlights the section root only on an exact match', () => {
  const { rerender } = render(
    <SidebarNavSection
      {...defaultProps}
      section={nestedSection}
      currentPath="/admin"
    />
  );

  expect(screen.getByRole('link', { name: 'Overview' })).toHaveAttribute(
    'aria-current',
    'page'
  );

  rerender(
    <SidebarNavSection
      {...defaultProps}
      section={nestedSection}
      currentPath="/admin/discovery"
    />
  );

  expect(screen.getByRole('link', { name: 'Overview' })).not.toHaveAttribute(
    'aria-current'
  );
  expect(
    screen.getByRole('link', { name: 'Service discovery' })
  ).toHaveAttribute('aria-current', 'page');
});

test('highlights nothing on a page beneath an exact section root that no item owns', () => {
  // The GitHub projects item is hidden (as for an admin without its scopes),
  // so only the Overview section root contains the path.
  const section: NavSection = {
    items: [
      { href: '/admin', label: 'Overview', exact: true },
      { href: '/admin/discovery', label: 'Service discovery' },
    ],
  };

  render(
    <SidebarNavSection
      {...defaultProps}
      section={section}
      currentPath="/admin/github-projects/3"
    />
  );

  for (const link of screen.getAllByRole('link')) {
    expect(link).not.toHaveAttribute('aria-current');
  }
});

test('highlights a section root without `exact` as the ancestor of a page no other item owns', () => {
  const section: NavSection = {
    items: [
      { href: '/admin', label: 'Overview' },
      { href: '/admin/discovery', label: 'Service discovery' },
    ],
  };

  render(
    <SidebarNavSection
      {...defaultProps}
      section={section}
      currentPath="/admin/github-projects/3"
    />
  );

  expect(screen.getByRole('link', { name: 'Overview' })).toHaveAttribute(
    'aria-current',
    'true'
  );
});

test('hides an item’s children while the current path is outside it', () => {
  render(
    <SidebarNavSection
      {...defaultProps}
      section={nestedSection}
      currentPath="/admin/discovery"
    />
  );

  expect(
    screen.queryByRole('link', { name: 'Templates' })
  ).not.toBeInTheDocument();
});

test('shows an item’s children as a nested list on the item’s page', () => {
  render(
    <SidebarNavSection
      {...defaultProps}
      section={nestedSection}
      currentPath="/admin/github-projects"
    />
  );

  const parentLink = screen.getByRole('link', { name: 'GitHub projects' });
  const parentListItem = parentLink.closest('li');
  expect(parentListItem).not.toBeNull();
  const childList = within(parentListItem as HTMLElement).getByRole('list');
  expect(
    within(childList).getByRole('link', { name: 'Templates' })
  ).toHaveAttribute('href', '/admin/github-projects/templates');
  expect(parentLink).toHaveAttribute('aria-current', 'page');
});

test('shows an item’s children on a page beneath the item', () => {
  render(
    <SidebarNavSection
      {...defaultProps}
      section={nestedSection}
      currentPath="/admin/github-projects/42"
    />
  );

  expect(screen.getByRole('link', { name: 'Templates' })).not.toHaveAttribute(
    'aria-current'
  );
  expect(screen.getByRole('link', { name: 'GitHub projects' })).toHaveAttribute(
    'aria-current',
    'true'
  );
});

test('highlights only the child when both a parent and its child match', () => {
  render(
    <SidebarNavSection
      {...defaultProps}
      section={nestedSection}
      currentPath="/admin/github-projects/templates/technote"
    />
  );

  expect(screen.getByRole('link', { name: 'Templates' })).toHaveAttribute(
    'aria-current',
    'true'
  );
  expect(
    screen.getByRole('link', { name: 'GitHub projects' })
  ).not.toHaveAttribute('aria-current');
  expect(screen.getByRole('link', { name: 'Overview' })).not.toHaveAttribute(
    'aria-current'
  );
});

test('highlights the active item given by the sidebar instead of resolving its own', () => {
  render(
    <SidebarNavSection
      {...defaultProps}
      currentPath="/settings/tokens/new"
      activeMatch={null}
    />
  );

  expect(
    screen.getByRole('link', { name: 'Access Tokens' })
  ).not.toHaveAttribute('aria-current');
});
