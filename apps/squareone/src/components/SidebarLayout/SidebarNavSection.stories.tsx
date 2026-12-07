import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, userEvent, within } from 'storybook/test';
import SidebarNavSection from './SidebarNavSection';

const meta: Meta<typeof SidebarNavSection> = {
  title: 'Components/SidebarLayout/SidebarNavSection',
  component: SidebarNavSection,
  argTypes: {
    onNavigate: { action: 'navigate' },
  },
};

export default meta;
type Story = StoryObj<typeof SidebarNavSection>;

const mockSectionWithLabel = {
  label: 'Security',
  items: [
    { href: '/settings/sessions', label: 'Sessions' },
    { href: '/settings/access-tokens', label: 'Access Tokens' },
    { href: '/settings/two-factor', label: 'Two-Factor Authentication' },
  ],
};

const mockSectionWithoutLabel = {
  items: [
    { href: '/settings/profile', label: 'Profile' },
    { href: '/settings/account', label: 'Account Settings' },
    { href: '/settings/notifications', label: 'Notifications' },
  ],
};

export const WithLabel: Story = {
  args: {
    section: mockSectionWithLabel,
    sectionIndex: 0,
    currentPath: '/settings/sessions',
    onNavigate: () => {},
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Check that section label is present
    const sectionLabel = canvas.getByTestId('section-label');
    await expect(sectionLabel).toBeInTheDocument();
    await expect(sectionLabel).toHaveTextContent('Security');

    // Verify label is properly styled (visual states tested in browser)
    await expect(sectionLabel).toBeVisible();

    // Check that navigation items are rendered
    const navItems = canvas.getAllByTestId('sidebar-nav-item');
    await expect(navItems).toHaveLength(3);

    // Check active item
    const activeItem = canvas.getByRole('link', { name: /sessions/i });
    await expect(activeItem).toHaveAttribute('aria-current', 'page');
  },
};

export const WithoutLabel: Story = {
  args: {
    section: mockSectionWithoutLabel,
    sectionIndex: 0,
    currentPath: '/settings/profile',
    onNavigate: () => {},
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Check that section label is NOT present
    const sectionLabel = canvas.queryByTestId('section-label');
    await expect(sectionLabel).not.toBeInTheDocument();

    // Check that navigation items are still rendered
    const navItems = canvas.getAllByTestId('sidebar-nav-item');
    await expect(navItems).toHaveLength(3);

    // Check active item
    const activeItem = canvas.getByRole('link', { name: /profile/i });
    await expect(activeItem).toHaveAttribute('aria-current', 'page');
  },
};

export const NoActiveItems: Story = {
  args: {
    section: mockSectionWithLabel,
    sectionIndex: 0,
    currentPath: '/different-path',
    onNavigate: () => {},
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Check that no items have aria-current="page"
    const navItems = canvas.getAllByTestId('sidebar-nav-item');

    for (const item of navItems) {
      await expect(item).not.toHaveAttribute('aria-current', 'page');
    }
  },
};

export const SingleItem: Story = {
  args: {
    section: {
      label: 'Single Item Section',
      items: [{ href: '/single-item', label: 'Single Item' }],
    },
    sectionIndex: 0,
    currentPath: '/single-item',
    onNavigate: () => {},
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Check section has label
    const sectionLabel = canvas.getByTestId('section-label');
    await expect(sectionLabel).toHaveTextContent('Single Item Section');

    // Check only one navigation item
    const navItems = canvas.getAllByTestId('sidebar-nav-item');
    await expect(navItems).toHaveLength(1);

    // Check the single item is active
    const singleItem = canvas.getByRole('link', { name: /single item/i });
    await expect(singleItem).toHaveAttribute('aria-current', 'page');
  },
};

const mockNestedSection = {
  items: [
    { href: '/admin', label: 'Overview', exact: true },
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
};

/**
 * A parent item's children are listed indented beneath it while the current
 * path is inside the parent's section. Here the current page lies beneath the
 * "Templates" child, so the child is highlighted as an ancestor of the page
 * (`aria-current="true"`) and its parent is not highlighted.
 */
export const NestedSection: Story = {
  args: {
    section: mockNestedSection,
    sectionIndex: 0,
    currentPath: '/admin/github-projects/templates/technote',
    onNavigate: () => {},
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const parentLink = canvas.getByRole('link', { name: 'GitHub projects' });
    const childLink = canvas.getByRole('link', { name: 'Templates' });

    // The child is listed in a nested list inside the parent's list item.
    const parentItem = parentLink.closest('li');
    await expect(parentItem).not.toBeNull();
    await expect(
      within(parentItem as HTMLElement).getByRole('list')
    ).toContainElement(childLink);

    // Only the child, the longest prefix match, is highlighted.
    await expect(childLink).toHaveAttribute('aria-current', 'true');
    await expect(parentLink).not.toHaveAttribute('aria-current');
    await expect(
      canvas.getByRole('link', { name: 'Overview' })
    ).not.toHaveAttribute('aria-current');
  },
};

/**
 * On the parent's own page, its children are shown and the parent is the
 * current page.
 */
export const NestedSectionParentPage: Story = {
  args: {
    section: mockNestedSection,
    sectionIndex: 0,
    currentPath: '/admin/github-projects',
    onNavigate: () => {},
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.getByRole('link', { name: 'GitHub projects' })
    ).toHaveAttribute('aria-current', 'page');
    await expect(
      canvas.getByRole('link', { name: 'Templates' })
    ).not.toHaveAttribute('aria-current');
  },
};

/**
 * Outside the parent's section, its children are hidden. A page beneath
 * another item ("OIDC clients" here) highlights that item as an ancestor.
 */
export const NestedSectionCollapsed: Story = {
  args: {
    section: mockNestedSection,
    sectionIndex: 0,
    currentPath: '/admin/oidc-clients/new',
    onNavigate: () => {},
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.queryByRole('link', { name: 'Templates' })
    ).not.toBeInTheDocument();
    await expect(
      canvas.getByRole('link', { name: 'OIDC clients' })
    ).toHaveAttribute('aria-current', 'true');
  },
};

/**
 * "Overview" is the `exact` section root: it is highlighted only on its own
 * page. Here the "GitHub projects" item is hidden (as for an admin without its
 * scopes), so on a page beneath it no item owns the path and nothing is
 * highlighted.
 */
export const SectionRootWithHiddenPage: Story = {
  args: {
    section: {
      items: mockNestedSection.items.filter(
        (item) => item.href !== '/admin/github-projects'
      ),
    },
    sectionIndex: 0,
    currentPath: '/admin/github-projects/3',
    onNavigate: () => {},
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.queryByRole('link', { name: 'GitHub projects' })
    ).not.toBeInTheDocument();
    for (const link of canvas.getAllByRole('link')) {
      await expect(link).not.toHaveAttribute('aria-current');
    }
  },
};

export const InteractionTest: Story = {
  args: {
    section: mockSectionWithLabel,
    sectionIndex: 0,
    currentPath: '',
    onNavigate: (e) => {
      if (e) {
        e.preventDefault();
      }
      console.log('Navigation prevented for Storybook test');
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Test hover interactions on navigation items
    const navItems = canvas.getAllByTestId('sidebar-nav-item');

    // Hover over first item
    await userEvent.hover(navItems[0]);
    await expect(navItems[0]).toBeInTheDocument();

    // Click interaction
    await userEvent.click(navItems[1]);

    // Focus navigation with Tab key
    await userEvent.tab();
  },
};
