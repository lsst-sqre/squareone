import React, { useEffect, useRef } from 'react';
import useDisclosure from 'react-a11y-disclosure';

import MobileMenuToggle from './MobileMenuToggle';
import Sidebar from './Sidebar';
import styles from './SidebarLayout.module.css';

export type NavItem = {
  href: string;
  label: string;
  /**
   * Whether the item is highlighted only on its own page. Set it on a
   * section's landing page (such as `/admin` or `/settings`) whose sibling
   * items own the pages beneath its href: without it, a page beneath the
   * href that no other item owns (because that item is hidden, say)
   * highlights the landing page as its ancestor. By default an item is also
   * highlighted, as an ancestor, on every page beneath its href.
   */
  exact?: boolean;
  /**
   * Sub-pages of this item. They render indented beneath it only while the
   * current path is the item's `href` or lies beneath it.
   */
  children?: NavItem[];
};

export type NavSection = {
  label?: string;
  items: NavItem[];
};

export type SidebarLayoutProps = {
  children: React.ReactNode;
  sidebarTitle: string;
  navSections: NavSection[];
  currentPath?: string;
  prefetchPages?: boolean;
  titleHref?: string;
  onNavigate?: (e: React.MouseEvent) => void;
};

/*
 * Generic sidebar layout component for any sidebar + content layout.
 * Manages responsive breakpoint behavior and provides a reusable
 * structure for sidebar-based navigation.
 */
export default function SidebarLayout({
  children,
  sidebarTitle,
  navSections,
  currentPath = '',
  prefetchPages: _prefetchPages = false,
  titleHref,
  onNavigate,
}: SidebarLayoutProps) {
  // Refs for focus management
  const menuToggleRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  // Mobile menu disclosure state - starts closed by default
  const { toggleProps, contentProps, isExpanded } = useDisclosure({
    id: 'mobile-sidebar-menu',
    isExpanded: false,
  });

  // Determine the title href - default to first navigation item if not provided
  const resolvedTitleHref = titleHref || navSections[0]?.items[0]?.href || '#';

  // Keyboard navigation handler
  const handleKeyDown = (event: React.KeyboardEvent) => {
    // Escape key closes mobile menu when expanded
    if (event.key === 'Escape' && isExpanded) {
      toggleProps.onClick();
      // Return focus to menu toggle button after closing
      setTimeout(() => {
        menuToggleRef.current?.focus();
      }, 100);
    }
  };

  // Navigation handler - closes mobile menu when navigation occurs
  const handleNavigateWithEvent = (e: React.MouseEvent) => {
    // Call the custom onNavigate handler if provided
    if (onNavigate) {
      onNavigate(e);
    }

    // We need to manually trigger the toggle if the menu is open
    if (isExpanded) {
      toggleProps.onClick();
    }
  };

  // Navigation handler for child components (without event parameter)
  const handleNavigate = () => {
    // We need to manually trigger the toggle if the menu is open
    if (isExpanded) {
      toggleProps.onClick();
    }
  };

  // Mobile menu toggle handler with focus management
  const handleMobileMenuToggle = () => {
    toggleProps.onClick();
  };

  // Skip-sidebar link handler - moves focus into the page content container,
  // bypassing the sidebar navigation. This provides an in-page bypass without
  // adding a second <main> landmark (the root AppShell owns the only <main>).
  const handleSkipSidebar = (event: React.MouseEvent) => {
    event.preventDefault();
    contentRef.current?.focus();
  };

  // Set up keyboard event listener for the entire layout
  useEffect(() => {
    const handleDocumentKeyDown = (event: KeyboardEvent) => {
      // Escape key closes mobile menu when expanded
      if (event.key === 'Escape' && isExpanded) {
        toggleProps.onClick();
        // Return focus to menu toggle button after closing
        setTimeout(() => {
          menuToggleRef.current?.focus();
        }, 100);
      }
    };

    document.addEventListener('keydown', handleDocumentKeyDown);
    return () => {
      document.removeEventListener('keydown', handleDocumentKeyDown);
    };
  }, [isExpanded, toggleProps]);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: keyboard handler for Escape key to close mobile menu
    <div
      className={styles.layoutContainer}
      data-testid="sidebar-layout"
      onKeyDown={handleKeyDown}
    >
      {/*
       * In-page bypass: because the root AppShell's skip link targets the
       * <main> that wraps this whole layout (including the sidebar nav), this
       * link lets keyboard users jump past the sidebar navigation straight to
       * the page content without introducing a second <main> landmark.
       */}
      {/* biome-ignore lint/a11y/useValidAnchor: skip link is a standard a11y pattern that navigates to #sidebar-page-content */}
      <a
        className={styles.skipLink}
        href="#sidebar-page-content"
        onClick={handleSkipSidebar}
      >
        Skip sidebar navigation
      </a>
      <header className={styles.mobileHeader} data-testid="mobile-header">
        <h2 className={styles.mobileHeaderTitle}>
          <a
            className={styles.mobileHeaderTitleLink}
            href={resolvedTitleHref}
            onClick={handleNavigateWithEvent}
          >
            {sidebarTitle}
          </a>
        </h2>
        <MobileMenuToggle
          ref={menuToggleRef}
          id={toggleProps.id}
          isOpen={isExpanded}
          onClick={handleMobileMenuToggle}
        />
      </header>
      <div
        className={
          isExpanded
            ? styles.sidebarContainerOpen
            : styles.sidebarContainerClosed
        }
        data-testid="sidebar-container"
      >
        <Sidebar
          title={sidebarTitle}
          titleHref={resolvedTitleHref}
          navSections={navSections}
          currentPath={currentPath}
          onNavigate={handleNavigate}
          disclosureId={contentProps.id}
          disclosureAriaLabelledby={contentProps['aria-labelledby']}
        />
      </div>
      {/*
       * The single <main> landmark is owned by the root layout's AppShell, so
       * this is a plain content wrapper (not a <main>) to avoid a duplicate
       * landmark. The root main owns the "Skip to main content" link; this
       * container is the focus target for the local "Skip sidebar navigation"
       * link above, so it carries an id (not 'main-content') and tabIndex={-1}.
       */}
      <div
        ref={contentRef}
        id="sidebar-page-content"
        tabIndex={-1}
        className={styles.mainContentContainer}
        data-testid="main-content"
      >
        {children}
      </div>
    </div>
  );
}
